/**
 * El tiempo del GFS para todo el planeta, cada 3 horas: desde 18 horas antes de la corrida, para tener el día entero, hasta 84 después. El archivo entero de cada hora pesa 130 MB: el índice que lo acompaña
 * dice en qué octetos está cada variable, y se bajan solo esos (1 MB). Queda un archivo con los puntos uno tras otro, así que la web lee 210
 * octetos para contestar por un lugar y no guarda el planeta en memoria.
 */
import { leerGrib, type CampoGrib } from "../servidor/grib";
import { pedirBytes, pedirTexto, type Pedir } from "./comun";
import { ANTES, GRADO, NX, NY, PASOS, TRAMO } from "./tiempo-capas";

const HORA = 3_600_000, CICLO = 6 * HORA;
export { ANTES, GRADO, NX, NY, PASOS, TRAMO };
export const PUNTOS = NX * NY;
/** Octetos por punto y hora: temperatura (2, en décimas de grado), viento hacia el este y hacia el norte (km/h), lluvia de las 3 horas, y nubes con nieve. */
export const POR_PASO = 6, POR_PUNTO = PASOS * POR_PASO, ARCHIVO = "tiempo.bin", CABECERA = 64;
const MARCA = 0x47465331; // «GFS1»
export const HOST = "noaa-gfs-bdp-pds.s3.amazonaws.com";
/** Una corrida se publica completa cerca de 5 horas después; antes de 3 y media ni se pregunta. */
const DEMORA = 3.5 * HORA, RETROCESOS = 3;

const dos = (n: number) => String(n).padStart(2, "0");
export function urlDe(corrida: number, f: number): string {
    const d = new Date(corrida), h = dos(d.getUTCHours());
    return `https://${HOST}/gfs.${d.getUTCFullYear()}${dos(d.getUTCMonth() + 1)}${dos(d.getUTCDate())}/${h}/atmos/gfs.t${h}z.pgrb2.0p50.f${String(f).padStart(3, "0")}`;
}

export type Variable = "temperatura" | "este" | "norte" | "lluvia" | "nubes" | "nieve";
/** El modelo acumula la lluvia desde la última hora múltiplo de 6: a las 3, 9, 15… son 3 horas; en las otras, 6. */
export const desdeLluvia = (f: number) => f - (f % 6 || 6);
/** Dónde está cada variable, según el índice. Cada línea parte con su número y su primer octeto; termina donde empieza la siguiente. */
export function tramosDe(indice: string, f: number): Record<Variable, [number, number]> {
    const lineas = indice.trim().split("\n").map((l) => l.split(":")), hora = f === 0 ? "anl" : `${f} hour fcst`;
    const donde = (que: string, nivel: string, cuando: string): [number, number] => {
        const i = lineas.findIndex((l) => l[3] === que && l[4] === nivel && l[5] === cuando), a = Number(lineas[i]?.[1]), b = Number(lineas[i + 1]?.[1]);
        if (i < 0 || !Number.isSafeInteger(a) || !Number.isSafeInteger(b) || a < 0 || b <= a) throw new Error(`GFS: el índice no trae ${que}`);
        return [a, b - 1];
    };
    return {
        temperatura: donde("TMP", "2 m above ground", hora), este: donde("UGRD", "10 m above ground", hora), norte: donde("VGRD", "10 m above ground", hora),
        lluvia: donde("APCP", "surface", `${desdeLluvia(f)}-${f} hour acc fcst`), nubes: donde("TCDC", "entire atmosphere", hora), nieve: donde("CSNOW", "surface", hora),
    };
}
const CODIGO: Record<Variable, readonly [categoria: number, numero: number]> = { temperatura: [0, 0], este: [2, 2], norte: [2, 3], lluvia: [1, 8], nubes: [6, 1], nieve: [1, 195] };

function campo(b: Uint8Array, que: Variable, corrida: number, f: number): Float32Array {
    const c: CampoGrib | undefined = leerGrib(b, { maxPuntos: PUNTOS, maxCampos: 1 })[0], [categoria, numero] = CODIGO[que];
    if (!c || c.disciplina !== 0 || c.categoria !== categoria || c.numero !== numero) throw new Error(`GFS: ese tramo no trae ${que}`);
    if (c.corrida !== corrida || c.hasta !== corrida + f * HORA || (que === "lluvia" && c.desde !== corrida + desdeLluvia(f) * HORA)) throw new Error(`GFS: la hora de ${que} no es la pedida`);
    if (c.nx !== NX || c.ny !== NY || c.lat0 !== 90 || c.lon0 !== 0 || Math.abs(c.pasoLat - GRADO) > 1e-6 || Math.abs(c.pasoLon - GRADO) > 1e-6) throw new Error(`GFS: malla distinta en ${que}`);
    if (c.valores.some(Number.isNaN)) throw new Error(`GFS: ${que} con huecos`);
    return c.valores;
}

const entre = (x: number, a: number, b: number) => Math.min(b, Math.max(a, Math.round(x)));
/** Milímetros en un octeto: de a décima hasta 10 y de a uno hasta 165. Más que eso en 3 horas queda en 165. */
export const guardaLluvia = (mm: number) => (mm < 10 ? entre(mm * 10, 0, 100) : entre(90 + mm, 100, 255)), sacaLluvia = (x: number) => (x <= 100 ? x / 10 : x - 90);

export interface Mundo { corrida: number; desde: number; datos: Uint8Array }
/** De qué corrida y a cuántas horas de ella sale cada hora. Lo que ya pasó, de la corrida que estaba más cerca; lo que viene, de la última. */
export function deCual(hora: number, ultima: number): { corrida: number; f: number } {
    const corrida = Math.min(ultima, Math.floor((hora - TRAMO) / CICLO) * CICLO); return { corrida, f: (hora - corrida) / HORA };
}
/** Baja la corrida más nueva que esté completa, o null si ya es la que se tiene. */
export async function bajaMundo(p: Pedir, previa: { corrida: number } | null, ahora = Date.now()): Promise<Mundo | null> {
    const nueva = Math.floor((ahora - DEMORA) / CICLO) * CICLO;
    for (let i = 0; i < RETROCESOS; i++) {
        const corrida = nueva - i * CICLO, desde = corrida - ANTES * TRAMO;
        if (previa && previa.corrida >= corrida) return null;
        // Si la última hora no está, la corrida se sigue publicando: sirve la anterior.
        const r = await p(`${urlDe(corrida, 3 * (PASOS - 1 - ANTES))}.idx`, { maxBytes: 200_000, seguido: true });
        if (r.estado === 404 || r.estado === 403) continue;
        if (r.estado !== 200) throw new Error(`GFS: respuesta ${r.estado}`);
        return { corrida, desde, datos: await arma(p, corrida, desde) };
    }
    throw new Error("GFS: ninguna corrida completa");
}
async function arma(p: Pedir, ultima: number, desde: number): Promise<Uint8Array> {
    const datos = new Uint8Array(PUNTOS * POR_PUNTO), v = new DataView(datos.buffer);
    let antes: { corrida: number; f: number; mm: Float32Array } | null = null;
    // La lluvia de una hora múltiplo de 6 es la acumulada menos la de 3 horas antes: el paso −1 se baja solo para esa resta.
    for (let paso = -1; paso < PASOS; paso++) {
        const { corrida, f } = deCual(desde + paso * TRAMO, ultima), resta = f % 6 === 0;
        if (paso < 0 && deCual(desde, ultima).f % 6 !== 0) continue;
        const url = urlDe(corrida, f), donde = tramosDe(await pedirTexto(p, `${url}.idx`, { maxBytes: 200_000, seguido: true }), f);
        const trae = async (que: Variable) => campo(await pedirBytes(p, url, { maxBytes: 1_500_000, plazo: 30_000, seguido: true, tramo: donde[que] }), que, corrida, f);
        const mm = await trae("lluvia"), previa = antes; antes = { corrida, f, mm };
        if (paso < 0) continue;
        if (resta && (previa?.corrida !== corrida || previa.f !== f - 3)) throw new Error("GFS: no se puede calcular la lluvia del tramo");
        const [t, u, n, nubes, nieve] = [await trae("temperatura"), await trae("este"), await trae("norte"), await trae("nubes"), await trae("nieve")];
        for (let i = 0; i < PUNTOS; i++) {
            const o = i * POR_PUNTO + paso * POR_PASO;
            v.setInt16(o, entre((t[i]! - 273.15) * 10, -999, 999)); v.setInt8(o + 2, entre(u[i]! * 3.6, -127, 127)); v.setInt8(o + 3, entre(n[i]! * 3.6, -127, 127));
            datos[o + 4] = guardaLluvia(Math.max(0, mm[i]! - (resta ? previa!.mm[i]! : 0))); datos[o + 5] = entre(nubes[i]!, 0, 100) | (nieve[i]! > 0.5 ? 128 : 0);
        }
    }
    return datos;
}

/** Lo que va delante de los puntos: marca, corrida y primera hora, para que nadie lea un archivo de otra forma ni sin saber de cuándo es. */
export function cabeceraDe(m: Pick<Mundo, "corrida" | "desde">): Uint8Array {
    const b = new Uint8Array(CABECERA), v = new DataView(b.buffer);
    v.setUint32(0, MARCA); v.setUint16(4, NX); v.setUint16(6, NY); v.setUint16(8, PASOS); v.setUint16(10, POR_PASO); v.setFloat64(16, m.corrida); v.setFloat64(24, m.desde);
    return b;
}
export function leeCabecera(b: Uint8Array): { corrida: number; desde: number } | null {
    if (b.length < CABECERA) return null;
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength), corrida = v.getFloat64(16), desde = v.getFloat64(24);
    if (v.getUint32(0) !== MARCA || v.getUint16(4) !== NX || v.getUint16(6) !== NY || v.getUint16(8) !== PASOS || v.getUint16(10) !== POR_PASO) return null;
    return Number.isSafeInteger(corrida) && Number.isSafeInteger(desde) && corrida > 0 && corrida % CICLO === 0 && desde === corrida - ANTES * TRAMO ? { corrida, desde } : null;
}

/** Las cuatro esquinas de la celda donde cae el punto y cuánto pesa cada una. Pasa por el cero y por los 180° sin saltos. */
export function esquinas(la: number, lo: number): [punto: number, peso: number][] {
    const y = Math.min(NY - 1, Math.max(0, (90 - la) / GRADO)), x = (((lo % 360) + 360) % 360) / GRADO, y0 = Math.min(NY - 2, Math.floor(y)), x0 = Math.floor(x) % NX, x1 = (x0 + 1) % NX, fy = y - y0, fx = x - Math.floor(x);
    return [[y0 * NX + x0, (1 - fy) * (1 - fx)], [y0 * NX + x1, (1 - fy) * fx], [(y0 + 1) * NX + x0, fy * (1 - fx)], [(y0 + 1) * NX + x1, fy * fx]];
}

export interface Hora { hora: number; temperatura: number; este: number; norte: number; lluvia: number; nubes: number; nieve: boolean }
/** La serie de un lugar, promediando las esquinas según cuán cerca están. `trozos` va en el orden de `esquinas`. */
export function serie(trozos: readonly Uint8Array[], pesos: readonly number[], desde: number): Hora[] {
    const v = trozos.map((b) => { if (b.length !== POR_PUNTO) throw new Error("tiempo.bin: punto cortado"); return new DataView(b.buffer, b.byteOffset, b.byteLength); });
    const suma = (lee: (d: DataView) => number) => v.reduce((s, d, i) => s + lee(d) * pesos[i]!, 0);
    return Array.from({ length: PASOS }, (_, k) => {
        const o = k * POR_PASO;
        return { hora: desde + k * TRAMO, temperatura: suma((d) => d.getInt16(o)) / 10, este: suma((d) => d.getInt8(o + 2)), norte: suma((d) => d.getInt8(o + 3)), lluvia: suma((d) => sacaLluvia(d.getUint8(o + 4))), nubes: suma((d) => d.getUint8(o + 5) & 127), nieve: suma((d) => d.getUint8(o + 5) >> 7) >= 0.5 };
    });
}
/** Entre dos horas del modelo, en línea recta. La lluvia no se interpola: es la del tramo en que cae ese momento. */
export function enElMomento(s: readonly Hora[], ms: number): Hora | null {
    const k = (ms - (s[0]?.hora ?? NaN)) / TRAMO; if (!(k >= 0) || k > s.length - 1) return null;
    const i = Math.min(s.length - 2, Math.floor(k)), a = s[i]!, b = s[i + 1]!, f = k - i, entre2 = (q: "temperatura" | "este" | "norte" | "nubes") => a[q] + (b[q] - a[q]) * f;
    return { hora: ms, temperatura: entre2("temperatura"), este: entre2("este"), norte: entre2("norte"), nubes: entre2("nubes"), lluvia: b.lluvia, nieve: b.nieve };
}
