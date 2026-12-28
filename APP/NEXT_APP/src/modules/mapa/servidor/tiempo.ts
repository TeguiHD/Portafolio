import type { CabeceraTiempo, ClaveCapa, Fuente, Minuto, SerieTiempo } from "../tipos";
import { CAPAS, capa, nodoDe, valorEn, type Enteros } from "../capas";
import { rumbo } from "../geo";
import { leerGrib, type CampoGrib } from "./grib";
import { aMinuto } from "./hora";
import type { Pedir } from "./red";
import type { VientoEn } from "./focos";

const HORA = 3_600_000, TRAMO = 3 * HORA, CICLO = 6 * HORA;
export const PASOS = 17;
/** El GFS tarda entre 3 h 30 y 5 h en publicar cada corrida; antes de eso ni se pregunta. */
const DEMORA = 3.5 * HORA, RETROCESOS = 3, A_LA_VEZ = 3;

/** La corrida todavía no está completa en el servidor: no es una falla, se usa la anterior. */
export class NoPublicada extends Error { constructor(m: string) { super(m); this.name = "NoPublicada"; } }

const dos = (n: number) => String(n).padStart(2, "0"), fechaDe = (c: number) => { const d = new Date(c); return `${d.getUTCFullYear()}${dos(d.getUTCMonth() + 1)}${dos(d.getUTCDate())}`; }, cicloDe = (c: number) => dos(new Date(c).getUTCHours());
/** Solo las seis variables y solo el recorte de Chile: 87 KB por hora en vez de los 500 MB del archivo entero. Desde 79° O entra Juan Fernández. */
export function urlGfs(corrida: number, f: number): string {
    const q = new URLSearchParams({ dir: `/gfs.${fechaDe(corrida)}/${cicloDe(corrida)}/atmos`, file: `gfs.t${cicloDe(corrida)}z.pgrb2.0p25.f${String(f).padStart(3, "0")}` });
    for (const v of ["var_UGRD", "var_VGRD", "var_GUST", "var_TMP", "var_RH", "var_APCP", "lev_10_m_above_ground", "lev_2_m_above_ground", "lev_surface"]) q.set(v, "on");
    q.set("subregion", ""); for (const [k, v] of Object.entries({ toplat: -17, leftlon: 281, rightlon: 294, bottomlat: -57 })) q.set(k, String(v));
    return `https://nomads.ncep.noaa.gov/cgi-bin/filter_gfs_0p25.pl?${q}`;
}

type Malla = Pick<CabeceraTiempo, "lat0" | "lon0" | "paso" | "nx" | "ny">;
interface Acumulado { desde: number; mm: Float32Array }
export interface Paso { hasta: number; malla: Malla; capas: Record<Exclude<ClaveCapa, "lluvia">, Int8Array>; acumulados: Acumulado[] }

const chico = (x: number) => Math.max(-127, Math.min(127, Math.round(x)));
export function leerPaso(b: Uint8Array, corrida: number, f: number): Paso {
    const campos = leerGrib(b, { maxPuntos: 20_000 }), hasta = corrida + f * HORA;
    const busca = (categoria: number, numero: number, nivelTipo: number, nivel?: number) => campos.filter((c) => c.disciplina === 0 && c.categoria === categoria && c.numero === numero && c.nivelTipo === nivelTipo && (nivel === undefined || c.nivel === nivel));
    const uno = (que: string, ...a: Parameters<typeof busca>): CampoGrib => busca(...a)[0] ?? (() => { throw new Error(`GFS: falta ${que}`); })();
    const u = uno("el viento", 2, 2, 103, 10), v = uno("el viento", 2, 3, 103, 10), g = uno("la ráfaga", 2, 22, 1), t = uno("la temperatura", 0, 0, 103, 2), h = uno("la humedad", 1, 1, 103, 2), lluvia = busca(1, 8, 1);
    for (const c of [u, v, g, t, h, ...lluvia]) {
        if (c.corrida !== corrida || c.hasta !== hasta) throw new Error("GFS: la hora del campo no es la pedida");
        if (c.nx !== u.nx || c.ny !== u.ny || c.lat0 !== u.lat0 || c.lon0 !== u.lon0 || Math.abs(c.pasoLat - .25) > 1e-6 || Math.abs(c.pasoLon - .25) > 1e-6) throw new Error("GFS: mallas distintas");
        if (c.valores.some(Number.isNaN)) throw new Error("GFS: campo con huecos");
    }
    const n = u.nx * u.ny, viento = new Int8Array(2 * n);
    for (let i = 0; i < n; i++) { viento[i] = chico(u.valores[i]! * 3.6); viento[n + i] = chico(v.valores[i]! * 3.6); }
    return {
        hasta, malla: { lat0: u.lat0, lon0: u.lon0, paso: .25, nx: u.nx, ny: u.ny },
        capas: { viento, rafaga: Int8Array.from(g.valores, (x) => chico(x * 3.6 / capa("rafaga").escala)), temperatura: Int8Array.from(t.valores, (x) => chico((x - 273.15) / capa("temperatura").escala)), humedad: Int8Array.from(h.valores, (x) => chico(Math.min(100, Math.max(0, x)))) },
        acumulados: lluvia.map((c) => ({ desde: c.desde, mm: c.valores })).sort((a, b) => b.desde - a.desde),
    };
}

/**
 * Lluvia de las 3 horas que terminan en este paso, en décimas de milímetro. El modelo entrega lo acumulado desde la última hora múltiplo
 * de 6: a las 3, 9, 15… ya es de 3 horas; en las otras hay que restarle lo del paso anterior.
 */
export function lluviaDelTramo(p: Paso, previo: Paso | undefined): Int16Array {
    const decimas = (x: number) => Math.min(32_767, Math.round(Math.max(0, x) / capa("lluvia").escala)), desde = p.hasta - TRAMO, justo = p.acumulados.find((a) => a.desde === desde);
    if (justo) return Int16Array.from(justo.mm, decimas);
    for (const a of p.acumulados) { const b = previo?.hasta === desde ? previo.acumulados.find((x) => x.desde === a.desde) : undefined; if (b && a.desde < desde) return Int16Array.from(a.mm, (x, i) => decimas(x - b.mm[i]!)); }
    throw new Error("GFS: no se puede calcular la lluvia del tramo");
}

export interface Tiempo { v: string; corrida: number; malla: Malla; horas: number[]; capas: Record<ClaveCapa, Enteros>; pasos: Map<number, Paso>; comprimidos: Map<string, Buffer> }
export function armarTiempo(corrida: number, f0: number, pasos: Map<number, Paso>): Tiempo {
    const lista = Array.from({ length: PASOS }, (_, i) => pasos.get(f0 + 3 * i)!), malla = lista[0]!.malla, n = malla.nx * malla.ny;
    if (lista.some((p) => p.malla.nx !== malla.nx || p.malla.ny !== malla.ny || p.malla.lat0 !== malla.lat0 || p.malla.lon0 !== malla.lon0)) throw new Error("GFS: mallas distintas entre horas");
    const junta = (k: Exclude<ClaveCapa, "lluvia">) => { const c = capa(k), s = new Int8Array(n * c.canales * PASOS); lista.forEach((p, i) => s.set(p.capas[k], i * n * c.canales)); return s; };
    const lluvia = new Int16Array(n * PASOS); lista.forEach((p, i) => lluvia.set(lluviaDelTramo(p, pasos.get(f0 + 3 * i - 3)), i * n));
    return { v: `${fechaDe(corrida)}${cicloDe(corrida)}-${String(f0).padStart(3, "0")}`, corrida, malla, horas: lista.map((p) => p.hasta), capas: { viento: junta("viento"), rafaga: junta("rafaga"), temperatura: junta("temperatura"), humedad: junta("humedad"), lluvia }, pasos, comprimidos: new Map() };
}

/** Trae la corrida más nueva que esté completa, reusando las horas que ya se bajaron de la misma. */
export const pedirTiempo = (p: Pedir, ahora = Date.now) => async (previo: Tiempo | null): Promise<Tiempo> => {
    const t0 = Math.floor(ahora() / TRAMO) * TRAMO, nueva = Math.floor((ahora() - DEMORA) / CICLO) * CICLO; let error: unknown = null;
    for (let i = 0; i < RETROCESOS; i++) {
        const corrida = nueva - i * CICLO, f0 = (t0 - corrida) / HORA, ya = previo?.corrida === corrida ? previo.pasos : new Map<number, Paso>();
        const horas = Array.from({ length: PASOS }, (_, k) => f0 + 3 * k); if (f0 % 6 === 0) horas.unshift(f0 - 3); // para restar la primera lluvia
        const faltan = horas.filter((f) => !ya.has(f));
        if (!faltan.length && previo && !error) return previo.horas[0] === t0 ? previo : armarTiempo(corrida, f0, ya);
        if (!faltan.length) break;
        try {
            const pasos = new Map([...ya].filter(([f]) => f >= horas[0]!)), trae = async (f: number) => { pasos.set(f, leerPaso(await bajar(p, corrida, f), corrida, f)); };
            // Primero la última hora: si esa no está, la corrida se está publicando y no vale la pena pedir las demás.
            const cola = faltan.reverse(); await trae(cola.shift()!);
            await Promise.all(Array.from({ length: A_LA_VEZ }, async () => { for (let f; (f = cola.shift()) !== undefined;) await trae(f); }));
            return armarTiempo(corrida, f0, pasos);
        } catch (e) { if (!(e instanceof NoPublicada)) error = e; }
    }
    throw error ?? new Error("GFS: ninguna corrida publicada");
};
async function bajar(p: Pedir, corrida: number, f: number): Promise<Uint8Array> {
    const r = await p(urlGfs(corrida, f), { maxBytes: 1_000_000, plazo: 10_000 }); if (r.estado === 200) return r.cuerpo;
    // Pedir una corrida futura da 403 con este texto; un 403 distinto sí sería un rechazo y no se insiste.
    if (r.estado === 404 || (r.estado === 403 && /not yet available|future data/i.test(new TextDecoder().decode(r.cuerpo.subarray(0, 5000))))) throw new NoPublicada(`GFS: f${f} no está`);
    throw new Error(`GFS: respuesta ${r.estado}`);
}

export const cabeceraDe = (t: Tiempo, hecho: Minuto, fuente: Fuente): CabeceraTiempo => ({ hecho, fuente, v: t.v, corrida: aMinuto(t.corrida), ...t.malla, horas: t.horas.map(aMinuto), capas: [...CAPAS] });

// El modelo calcula la ráfaga por otro camino y a veces le da menos que el viento medio: al entregar un punto, nunca va por debajo.
const r1 = (x: number) => Math.round(x * 10) / 10;
export function serieDe(t: Tiempo, nodo: number): SerieTiempo | null {
    const { nx, ny, lat0, lon0, paso } = t.malla; if (!Number.isInteger(nodo) || nodo < 0 || nodo >= nx * ny) return null;
    const lista = (k: ClaveCapa, canal = 0) => t.horas.map((_, h) => r1(valorEn(t.capas[k], capa(k), t.malla, h, nodo, canal))), u = lista("viento"), v = lista("viento", 1), viento = u.map((x, i) => Math.round(Math.hypot(x, v[i]!)));
    return { v: t.v, corrida: aMinuto(t.corrida), la: lat0 - Math.floor(nodo / nx) * paso, lo: lon0 + (nodo % nx) * paso, horas: t.horas.map(aMinuto), viento, rumbo: u.map((x, i) => Math.round(rumbo(x, v[i]!)) % 360), rafaga: lista("rafaga").map((x, i) => Math.max(x, viento[i]!)), temperatura: lista("temperatura"), humedad: lista("humedad"), lluvia: lista("lluvia") };
}
/** Viento en un punto y a una hora, entre los dos pasos que la rodean y en el nodo más cercano (la malla es de unos 25 km). */
export const vientoEn = (t: Tiempo | null): VientoEn => (la, lo, min) => {
    if (!t) return null; const nodo = nodoDe(t.malla, la, lo), x = (min * 60_000 - t.horas[0]!) / TRAMO; if (nodo < 0 || x < 0 || x > PASOS - 1) return null;
    const i = Math.min(PASOS - 2, Math.floor(x)), w = x - i, en = (k: ClaveCapa, canal = 0) => valorEn(t.capas[k], capa(k), t.malla, i, nodo, canal) * (1 - w) + valorEn(t.capas[k], capa(k), t.malla, i + 1, nodo, canal) * w;
    const u = en("viento"), v = en("viento", 1), f = Math.round(Math.hypot(u, v)); return [f, Math.round(rumbo(u, v)) % 360, Math.max(f, Math.round(en("rafaga")))];
};
