/** Qué dos fotos se comparan: de la misma época del año, con años de distancia y despejadas justo en el lugar. Sin red. */
import { compara, type Aire } from "./aire";
import { aUtm } from "../utm";
import type { Ventana } from "./tiff";

/** El lado de la foto en píxeles de 10 m: 5,1 km. */
export const LADO = 512;
/** La mayor diferencia de época entre las dos, en días. */
export const EPOCA = 35;
const DIA = 86_400_000, ANCHO = 10_980;

export interface Escena { id: string; /** El cuadro de 110 km en que Europa reparte el mundo: dos fotos del mismo calzan píxel a píxel. */ cuadro: string; huso: number; sur: boolean; /** Días desde 1970, a la hora del sol de ese lugar. */ dia: number; /** Porcentaje de nubes en la foto entera, de 110 km. */ nube: number; /** Altura del sol, en grados. */ sol: number }
/** Qué parte de la ventana es cada cosa, de 0 a 1. */
export interface Cielo { /** Nubes y las sombras que dejan. */ nube: number; /** Zonas enteras que la Agencia no supo clasificar: suele ser bruma. */ bruma: number; nieve: number; vacio: number; /** Dónde están, si son pocas. */ manchas: ReadonlySet<number>; /** El espesor de polvo y humo, y la banda azul. Solo se bajan si lo demás está despejado. */ polvo?: number; azul?: Uint16Array }
export interface Par { antes: Escena; despues: Escena; costo: number }

const ID = /^S2[A-D]_(\d{1,2})([C-HJ-NP-X])([A-HJ-NP-Z]{2})_(20\d\d)(\d\d)\d\d_\d_L2A$/;
export const SERVIDOR = "sentinel-cogs.s3.us-west-2.amazonaws.com";
/** Los archivos que se piden de una pasada: el color, la clasificación, el espesor de polvo y la banda azul. */
export type Que = "TCI" | "SCL" | "AOT" | "B01";
/** La dirección se arma con el nombre de la foto, que se revisa entero. Las direcciones que manda el buscador no se usan. */
export function direccion(id: string, que: Que): string | null {
    const m = ID.exec(id);
    return m && `https://${SERVIDOR}/sentinel-s2-l2a-cogs/${m[1]}/${m[2]}/${m[3]}/${m[4]}/${Number(m[5])}/${id}/${que}.tif`;
}

const objeto = (x: unknown): Record<string, unknown> => (x && typeof x === "object" ? (x as Record<string, unknown>) : {});
/** Las fotos que entrega el buscador. Lo que no se entiende se deja fuera. */
export function escenasDe(j: unknown, lon: number): Escena[] {
    const l = objeto(j).features, sale = new Map<string, Escena>();
    if (!Array.isArray(l)) return [];
    for (const f of l.slice(0, 300)) {
        const { id, properties } = objeto(f), p = objeto(properties), m = typeof id === "string" ? ID.exec(id) : null, t = Date.parse(String(p.datetime)), nube = p["eo:cloud_cover"], sol = p["view:sun_elevation"];
        if (!m || !Number.isFinite(t) || typeof nube !== "number" || !(nube >= 0 && nube <= 100)) continue;
        const e: Escena = { id: id as string, cuadro: m[1]! + m[2] + m[3], huso: Number(m[1]), sur: m[2]! < "N", dia: Math.floor((t + (lon / 15) * 3_600_000) / DIA), nube, sol: typeof sol === "number" && sol > -90 && sol <= 90 ? sol : 45 };
        // La misma pasada viene varias veces cuando Europa la procesó de nuevo: queda la última.
        const k = `${e.cuadro}${e.dia}`, ya = sale.get(k); if (!ya || ya.id.slice(-5) < e.id.slice(-5)) sale.set(k, e);
    }
    return [...sale.values()];
}

/** La esquina de arriba a la izquierda de un cuadro, en metros UTM. Las letras se repiten cada 2.000 km: `y` dice en cuál vuelta va. */
function esquina(cuadro: string, huso: number, y: number): { x: number; y: number } {
    const col = "ABCDEFGHJKLMNPQRSTUVWXYZ".indexOf(cuadro.at(-2)!) % 8, fila = ("ABCDEFGHJKLMNPQRSTUV".indexOf(cuadro.at(-1)!) + (huso % 2 ? 20 : 15)) % 20, abajo = fila * 100_000;
    return { x: (col + 1) * 100_000, y: abajo + Math.round((y - 50_000 - abajo) / 2_000_000) * 2_000_000 + 100_000 };
}
/** Lo más que se corre la ventana, en píxeles: así el kilómetro a la redonda del lugar queda entero en la foto. */
const CORRE = 100;
/**
 * La ventana de una foto alrededor del punto. Se corre hasta 1 km si así cae en menos bloques del archivo, que son lo que pesa. Va en números pares, para calzar con la clasificación, que tiene la mitad de los píxeles. Null si el punto está fuera del cuadro. `corrida`: cuánto quedó del centro, en píxeles. `este` y `norte`: su esquina de arriba a la izquierda, en metros UTM.
 */
export function ventanaDe(e: Pick<Escena, "cuadro" | "huso" | "sur">, lat: number, lon: number, bloque = 1024): (Ventana & { corrida: number; este: number; norte: number }) | null {
    const p = aUtm(lat, lon, e.huso, e.sur), o = esquina(e.cuadro, e.huso, p.y), eje = (c: number): number => {
        const s = Math.round(c / 2) * 2 - LADO / 2, b = Math.ceil(s / bloque) * bloque, izq = s + LADO - b, der = b - s;
        const corre = izq <= 0 || der === 0 ? 0 : Math.min(izq, der) <= CORRE ? (izq < der ? -izq : der) : 0;
        return Math.min(ANCHO - LADO, Math.max(0, s + corre));
    };
    const cx = (p.x - o.x) / 10, cy = (o.y - p.y) / 10; if (!(cx >= 0 && cy >= 0 && cx < ANCHO && cy < ANCHO)) return null;
    const x = eje(cx), y = eje(cy);
    return { x, y, lado: LADO, este: o.x + x * 10, norte: o.y - y * 10, corrida: Math.round(Math.max(Math.abs(x + LADO / 2 - cx), Math.abs(y + LADO / 2 - cy))) };
}

const delAnio = (dia: number): number => { const d = new Date(dia * DIA); return (d.getTime() - Date.UTC(d.getUTCFullYear(), 0, 1)) / DIA; };
const vuelta = (a: number, b: number): number => { const d = Math.abs(a - b); return Math.min(d, 365.25 - d); };
/** Cuántos días separan a dos fechas sin mirar el año: del 20 de diciembre al 5 de enero hay 16. */
export const entreEpocas = (a: number, b: number): number => vuelta(delAnio(a), delAnio(b));

/** Lo que cuesta cambiar la foto que se quería conservar: se hace solo si con ella no hay otra despejada. */
const CAMBIA = 8;
/** Todos los pares posibles, del mejor al peor. Un sol bajo deja la foto oscura y llena de sombras; lejos del centro, el lugar casi se sale. `queda`: la foto que se trata de conservar. */
export function pares(antes: readonly Escena[], despues: readonly Escena[], corrida: (cuadro: string) => number | null, queda: (e: Escena) => boolean = () => true): Par[] {
    const sol = (e: Escena) => Math.max(0, 35 - e.sol) / 8, sale: Par[] = [], hoy = Math.max(...despues.map((e) => e.dia), 0), primero = Math.min(...antes.map((e) => e.dia), Infinity);
    const solo = (e: Escena, anios: number) => e.nube / 20 + sol(e) + anios * 0.7;
    const lejos = new Map([...new Set(antes.map((e) => e.cuadro))].map((c) => [c, corrida(c)]));
    const nuevas = despues.map((d) => ({ d, epoca: delAnio(d.dia), suyo: solo(d, (hoy - d.dia) / 365) + (queda(d) ? 0 : CAMBIA) }));
    for (const a of antes) {
        const l = lejos.get(a.cuadro), epoca = delAnio(a.dia); if (l === null || l === undefined) continue;
        const ca = solo(a, (a.dia - primero) / 365) + Math.max(0, l - CORRE) / 40 + (queda(a) ? 0 : CAMBIA);
        for (const { d, epoca: suya, suyo } of nuevas) {
            const e = a.cuadro === d.cuadro ? vuelta(epoca, suya) : Infinity;
            if (e <= EPOCA) sale.push({ antes: a, despues: d, costo: ca + suyo + e / 10 });
        }
    }
    return sale.sort((x, y) => x.costo - y.costo);
}

/** Con más nubes que esto no se anota dónde están: la foto no sirve. */
const POCAS = 0.01;
/** Desde este espesor de polvo o humo, o si casi todo se ve bastante más claro que en los días limpios, la foto está lavada por la bruma: no se muestra. */
export const TOPE_POLVO = 0.35, TOPE_VELO = 0.4;
/** ¿Se puede usar, según la clasificación? Falta mirar si las manchas son nubes. */
export const sirve = (v: Cielo): boolean => v.vacio <= 0.005 && v.bruma <= 0.1 && v.nube <= POCAS;
/**
 * La clasificación de la Agencia Espacial Europea, píxel a píxel: 0 y 1 sin dato, 3 sombra de nube, 7 no se sabe, 8 a 10 nube, 11 nieve. También llama nube a un
 * techo claro o a la espuma de una ola; por eso una nube cuenta solo donde sus ocho vecinos también lo son: quedan las de más de 60 metros.
 */
export function cieloDe(clases: Uint8Array): Cielo {
    const T = clases.length, L = Math.sqrt(T), tipo = Uint8Array.from({ length: 256 }, (_, c) => (c >= 8 && c <= 10 ? 1 : c === 3 ? 2 : c === 7 ? 3 : 0)), manchas = new Set<number>(); let nube = 0, bruma = 0, nieve = 0, vacio = 0;
    for (let i = 0; i < T; i++) {
        const c = clases[i]!, t = tipo[c]!, x = i % L, y = (i - x) / L;
        if (c < 2) vacio++; else if (c === 11) nieve++;
        if (!t || !x || !y || x === L - 1 || y === L - 1) continue;
        let k = 0; for (let j = i - L; j <= i + L; j += L) for (let d = -1; d < 2; d++) if (tipo[clases[j + d]!] === t) k++;
        if (k < 9) continue;
        if (t === 3) bruma++; else if (++nube <= T * POCAS) manchas.add(i);
    }
    return { nube: nube / T, bruma: bruma / T, nieve: nieve / T, vacio: vacio / T, manchas };
}
/** Una milésima de la foto son 26.000 m²: una nube suelta de 160 metros ya no pasa. */
export const TOPE_NUBE = 0.001;

/**
 * El mejor par con las dos fotos despejadas en el lugar. `mira` baja la clasificación de una foto (null si no se pudo). Se miran de a pocas,
 * empezando por las del mejor par, y a lo más `tope`: si ninguna combinación sirve, no hay par. `visto` guarda lo ya mirado.
 */
export async function elige(lista: readonly Par[], mira: (e: Escena) => Promise<Cielo | null>, visto = new Map<string, { e: Escena; v: Cielo | null }>(), tope = 60, lote = 10): Promise<Par | null> {
    for (;;) {
        // Lo que está en el mismo punto otro día casi despejado no es una nube: es un techo, una playa o una roca.
        const pocas = [...visto.values()].filter((x) => x.v && x.v.nube <= POCAS), real = new Map<string, number>(), aire = new Map<string, Aire>(), sucio: number[] = [];
        for (const l of Map.groupBy([...visto.values()].filter((x) => x.v?.azul), (x) => x.e.cuadro).values()) compara(l.map((x) => x.v!.azul!)).forEach((a, i) => aire.set(l[i]!.e.id, a));
        for (const { e, v } of visto.values()) {
            const { velo, manchas } = aire.get(e.id) ?? { velo: 0, manchas: 0 }, polvo = v?.polvo ?? 0;
            if (!v || !sirve(v) || polvo > TOPE_POLVO || velo > TOPE_VELO) { real.set(e.id, Infinity); continue; }
            const otras = v.nube > 0 ? pocas.filter((x) => x.e.cuadro === e.cuadro && x.e.dia !== e.dia).map((x) => x.v!.manchas) : [];
            const n = [...v.manchas].filter((i) => !otras.some((o) => o.has(i))).length / (v.nube > 0 ? v.manchas.size / v.nube : 1);
            const suyo = n * 1500 + v.bruma * 10 + v.nieve * 2 + Math.max(0, polvo - 0.1) * 15 + Math.max(0, velo - 0.1) * 8 + Math.log2(1 + manchas / 4) * 1.5;
            if (n > TOPE_NUBE) real.set(e.id, Infinity); else { real.set(e.id, suyo - e.nube / 20); sucio.push(suyo); }
        }
        // De una que no se ha mirado se espera lo mismo que de las otras del lugar: si se la supusiera perfecta, donde siempre hay algo de bruma se mirarían todas.
        const espera = sucio.sort((a, b) => a - b)[sucio.length >> 2] ?? 0;
        const nieve = (e: Escena) => visto.get(e.id)?.v?.nieve, costo = (p: Par) => { const a = nieve(p.antes), d = nieve(p.despues); return p.costo + (real.get(p.antes.id) ?? espera) + (real.get(p.despues.id) ?? espera) + (a !== undefined && d !== undefined ? Math.abs(a - d) * 6 : 0); };
        const orden = lista.map((par) => ({ par, c: costo(par) })).filter((x) => x.c < Infinity).sort((x, y) => x.c - y.c), ya = (p: Par) => visto.has(p.antes.id) && visto.has(p.despues.id);
        if (!orden.length || ya(orden[0]!.par)) return orden[0]?.par ?? null;
        const faltan = [...new Map(orden.flatMap(({ par }) => [par.antes, par.despues]).filter((e) => !visto.has(e.id)).map((e) => [e.id, e])).values()].slice(0, Math.min(lote, tope - visto.size));
        if (!faltan.length) return orden.find((x) => ya(x.par))?.par ?? null;
        await Promise.all(faltan.map(async (e) => { visto.set(e.id, { e, v: await mira(e) }); }));
    }
}
