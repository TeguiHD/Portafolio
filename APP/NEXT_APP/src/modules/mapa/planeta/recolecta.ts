/**
 * Una vuelta del recolector de focos: baja, junta con lo guardado y resume. Sin disco ni reloj propios, para poder probarla.
 *
 * Manda la NASA (FIRMS). Lo que trajo cada vuelta queda guardado 24 horas: si un satélite no se puede leer, sigue lo suyo de antes y se dice cuál
 * falta. Si FIRMS se cae o se atrasa, se bajan de la NOAA, pasada por pasada, las que vinieron después de lo guardado.
 */
import { gunzipSync, gzipSync } from "node:zlib";
import { capaFocos, FIRMS, pedirFirms } from "./capas";
import { aMinuto, km, pedirTexto, texto, type Minuto, type Pedir } from "./comun";
import { celdas, SATELITES, type Celdas } from "./cuadros";
import { AQUA, completar, DEPOSITO, Focos, horasDe, N20, N21, pasadasDe, pedirPasada, TERRA, urlEfire, type Pasada } from "./focos";
import { dondeQueda } from "./lugares";
import type { Indice, Zona } from "./paquete";
import { resumir, type Resumen } from "./resumir";
import { repartir, type FocosPaises } from "../pais/focos-paises";

const DIA = 1440;
/** A quién le toca cada archivo de FIRMS, en su mismo orden. */
const DE_FIRMS = [N20, N21, AQUA] as const;
/** Desde esta edad FIRMS ya no basta y se busca en la NOAA. */
const ATRASO = 6 * 60;

export interface Guardado { firms: Focos; noaa: Focos; /** Pasadas ya leídas, aunque no trajeran focos. */ hechas: Set<string> }
export const vacio = (): Guardado => ({ firms: new Focos(), noaa: new Focos(), hechas: new Set() });

const desde = (f: Focos, t: Minuto, sirve: (sat: number) => boolean = () => true): Focos => {
    const s = new Focos();
    s.junta(f, (i) => f.t[i]! > t && sirve(f.sat[i]!));
    return s;
};
const masNuevoDe = (f: Focos, sat: number): Minuto => {
    let m = 0;
    for (let i = 0; i < f.n; i++) if (f.sat[i] === sat && f.t[i]! > m) m = f.t[i]!;
    return m;
};

export interface Vuelta { paises: FocosPaises; indice: Omit<Indice, "v" | "previa">; resumen: Resumen; guardado: Guardado; fallas: string[] }

export async function recolecta(p: Pedir, previo: Guardado, { ahora = Date.now, maxPasadas = 300, juntas = 4 } = {}): Promise<Vuelta> {
    const t0 = aMinuto(ahora());
    const corte = t0 - DIA;
    const fallas: string[] = [];
    const frescos = new Focos();
    /** El día anterior, visto hasta la misma hora de cada satélite: así se compara lo mismo con lo mismo. */
    const previos = new Focos(); let previosEnteros = true;
    const caidos = new Set<number>();
    // De a uno: es el mismo servidor y cada archivo pesa hasta 6 MB.
    for (const [i, url] of FIRMS.entries()) {
        const sat = DE_FIRMS[i]!;
        try {
            const todo = await pedirFirms(p, url, ahora)(), nuevo = todo.masNuevo ?? 0;
            const f = desde(todo, corte);
            frescos.junta(f);
            previos.junta(todo, (k) => todo.t[k]! > corte - DIA && todo.t[k]! <= nuevo - DIA);
            // Aqua pasa menos y a veces no ve fuego en horas; los otros dos entregan siempre.
            if (sat !== AQUA && t0 - (f.masNuevo ?? 0) > ATRASO) throw new Error(`${SATELITES[sat]}: FIRMS atrasado`);
        } catch (e) {
            caidos.add(sat);
            previosEnteros = false;
            fallas.push(texto(e instanceof Error ? e.message : "falla", 160));
        }
    }

    const noaa = desde(previo.noaa, corte);
    // Lo de antes sirve solo para el satélite que esta vez no se pudo leer; el archivo de Aqua es también el de Terra.
    const sinLeer = new Set(caidos);
    const viejos = desde(previo.firms, corte, (sat) => sinLeer.has(sat === TERRA ? AQUA : sat));
    const hechas = new Set([...previo.hechas].filter((k) => (horasDe(k)?.hasta ?? 0) > ahora() - DIA * 60_000));
    let pendientes = 0;
    for (const d of DEPOSITO) {
        if (!caidos.has(d.sat)) continue;
        const sabido = Math.max(corte, masNuevoDe(frescos, d.sat), masNuevoDe(viejos, d.sat));
        try {
            const faltan = (await lista(p, d, sabido * 60_000, ahora())).filter((x) => !hechas.has(x.clave));
            // Primero las más nuevas: si no alcanza, lo que queda fuera es lo más viejo y entra en la vuelta siguiente.
            faltan.sort((a, b) => b.desde - a.desde);
            const van = faltan.slice(0, maxPasadas);
            pendientes += faltan.length - van.length;
            await deA(juntas, van, async (x) => {
                try {
                    noaa.junta((await pedirPasada(p, d, x)).focos);
                    hechas.add(x.clave);
                } catch (e) {
                    pendientes++;
                    if (fallas.length < 12) fallas.push(texto(e instanceof Error ? e.message : "falla", 160));
                }
            });
            if (van.length && van.some((x) => hechas.has(x.clave))) caidos.delete(d.sat);
        } catch (e) {
            fallas.push(texto(e instanceof Error ? e.message : "falla", 160));
        }
    }

    const firmsSirve = async () => {
        if (!frescos.n) throw new Error("FIRMS no contesta");
        return frescos;
    };
    const capa = await capaFocos(firmsSirve, completar(viejos, noaa), ahora);
    if (!capa.datos || capa.hasta === null) throw new Error(`sin focos: ${[...fallas, ...capa.fallas.map((f) => `${f.fuente} ${f.por}`)].join("; ")}`);
    const resumen = resumir(capa.datos, t0);
    let primero = t0;
    for (let i = 0; i < capa.datos.n; i++) if (capa.datos.t[i]! > corte && capa.datos.t[i]! < primero) primero = capa.datos.t[i]!;
    const hasta = capa.datos.masNuevo ?? capa.hasta;
    return {
        paises: { hecho: t0, hasta, ...repartir(capa.datos, previosEnteros ? previos : null, t0) },
        indice: {
            hecho: t0, hasta, horas: Math.min(24, Math.ceil((t0 - primero) / 60)), total: resumen.total, bajas: resumen.bajas, fijas: resumen.fijas,
            fuente: !capa.respaldo ? "NASA FIRMS" : viejos.n ? "NOAA y lo último de NASA FIRMS" : "NOAA", respaldo: capa.respaldo, porque: capa.porque, faltan: [...caidos].sort().map((s) => SATELITES[s]!), pendientes, zonas: zonas(resumen),
        },
        resumen,
        guardado: { firms: completar(frescos, viejos), noaa, hechas },
        fallas: [...fallas, ...capa.fallas.map((f) => `${f.fuente}: ${f.por}`)],
    };
}

/** Las pasadas publicadas desde una hora, en uno o dos días del depósito. */
async function lista(p: Pedir, d: (typeof DEPOSITO)[number], desdeMs: number, ahora: number): Promise<Pasada[]> {
    const salen: Pasada[] = [];
    for (let dia = Math.floor(desdeMs / 864e5) * 864e5; dia <= ahora; dia += 864e5) {
        for (let clave = "", k = 0; k < 4; k++) {
            const l = pasadasDe(await pedirTexto(p, urlEfire(d, dia, clave), { maxBytes: 3_000_000, plazo: 40_000 }));
            salen.push(...l);
            if (l.length < 900) break;
            clave = l.at(-1)!.clave;
        }
    }
    return salen.filter((x) => x.desde > desdeMs && x.hasta <= ahora + 600_000);
}

async function deA<T>(n: number, l: readonly T[], haz: (x: T) => Promise<void>) {
    let i = 0;
    await Promise.all(Array.from({ length: n }, async () => { while (i < l.length) await haz(l[i++]!); }));
}

/** Hasta dónde llega una zona desde su celda más cargada. */
const ZONA_KM = 100;
/** Dónde hay más focos: se toma la celda más cargada, se le suman las que quedan a menos de 100 km y se sigue con las que sobran. */
export function zonas(r: Resumen, cuantas = 50): Zona[] {
    const mundo = r.niveles[0]!.get("0-0") as Celdas | undefined;
    if (!mundo) return [];
    const quedan = [...celdas(0, "0-0", mundo)].sort((a, b) => b.n - a.n);
    const salen: Zona[] = [];
    while (quedan.length && salen.length < cuantas) {
        const centro = quedan[0]!;
        let [n, p, min, la, lo] = [0, 0, Infinity, 0, 0];
        for (let i = quedan.length - 1; i >= 0; i--) {
            const c = quedan[i]!;
            if (Math.abs(c.la - centro.la) > 1 || km(centro.la, centro.lo, c.la, c.lo) > ZONA_KM) continue;
            n += c.n;
            p = Math.max(p, c.p);
            min = Math.min(min, c.min);
            la += c.la * c.n;
            // En saltos desde el centro: al cruzar el meridiano 180, promediar longitudes daría un punto en África.
            lo += ((((c.lo - centro.lo + 540) % 360) + 360) % 360 - 180) * c.n;
            quedan.splice(i, 1);
        }
        const z = { la: Math.round((la / n) * 100) / 100, lo: Math.round((((centro.lo + lo / n + 540) % 360) - 180) * 100) / 100 };
        salen.push({ ...z, d: dondeQueda(z.la, z.lo), n, p, u: r.hecho - min });
    }
    return salen.sort((a, b) => b.n - a.n);
}

// — Lo que queda para la vuelta siguiente —
const COLUMNAS = ["la", "lo", "t", "frp", "sat", "fija", "conf"] as const;
const guarda = (f: Focos) => Object.fromEntries(COLUMNAS.map((c) => [c, Buffer.from(f[c].buffer, f[c].byteOffset, f.n * f[c].BYTES_PER_ELEMENT).toString("base64")]));
function abre(x: Record<string, string> | undefined): Focos {
    const f = new Focos();
    const b = COLUMNAS.map((c) => Buffer.from(x?.[c] ?? "", "base64"));
    const n = b[4]!.length;
    if (COLUMNAS.some((c, i) => b[i]!.length !== n * f[c].BYTES_PER_ELEMENT)) throw new Error("focos guardados ilegibles");
    const entero = (i: number, k: number) => b[i]!.readInt32LE(k * 4);
    for (let k = 0; k < n; k++) f.pon(entero(0, k) / 1e5, entero(1, k) / 1e5, entero(2, k), b[3]!.readUInt32LE(k * 4) / 100, b[4]![k]!, b[6]![k]! as 0 | 1 | 2 | 3, b[5]![k]!);
    return f;
}
export const escribeGuardado = (g: Guardado): Uint8Array => gzipSync(JSON.stringify({ firms: guarda(g.firms), noaa: guarda(g.noaa), hechas: [...g.hechas] }));
/** Si no se entiende, se parte de cero: es una ayuda, no el dato. */
export function leeGuardado(b: Uint8Array | null): Guardado {
    if (!b) return vacio();
    try {
        const j = JSON.parse(gunzipSync(b, { maxOutputLength: 80_000_000 }).toString()) as { firms: Record<string, string>; noaa: Record<string, string>; hechas: unknown };
        return { firms: abre(j.firms), noaa: abre(j.noaa), hechas: new Set(Array.isArray(j.hechas) ? j.hechas.filter((x): x is string => typeof x === "string") : []) };
    } catch {
        return vacio();
    }
}
