import type { Minuto, Rio } from "../tipos";
import { aMinuto, desdeChile } from "./hora";
import { nombreRio } from "./nombre-rio";
import { numero, objeto, pedirJson, texto, type Pedir } from "./red";

const URL_DGA = "https://rest-sit.mop.gob.cl/arcgis/rest/services/DGA/ALERTAS/MapServer/0/query";
interface Fila { k: string; n: string; c: number; la: number; lo: number; nivel: number; x: number | null; umbral: number | null; t: Minuto }

/** El servicio rotula como UTC una hora que es de Chile: 19:41 significa 19:41 en el reloj de acá. */
function horaDga(ms: number): Minuto { const f = new Date(ms); return aMinuto(desdeChile(f.getUTCFullYear(), f.getUTCMonth() + 1, f.getUTCDate(), f.getUTCHours(), f.getUTCMinutes())); }

export function leerFilas(j: unknown): Fila[] {
    const o = objeto(j);
    // Cuando se cae responde 200 y adentro un error: hay que mirarlo, o parecería que no hay alertas.
    if (o.error) throw new Error(`DGA: error ${numero(objeto(o.error).code) ?? "sin código"}`);
    if (!Array.isArray(o.features)) throw new Error("DGA: respuesta sin estaciones");
    if (o.exceededTransferLimit === true) throw new Error("DGA: respuesta incompleta");
    const salen: Fila[] = [];
    for (const f of o.features) {
        const a = Object.fromEntries(Object.entries(objeto(objeto(f).attributes)).map(([k, v]) => [k.slice(k.lastIndexOf(".") + 1), v])), g = objeto(objeto(f).geometry);
        const k = texto(a.CODBNA, 20), n = texto(a.NOMBRERED), la = numero(g.y), lo = numero(g.x), ms = numero(a.mod_fechra), nivel = numero(a.mod_indale);
        if (!k || !n || la === null || lo === null || ms === null || nivel === null) continue;
        salen.push({ k, n, c: numero(a.CODCOMUNA) ?? 0, la, lo, nivel, x: numero(a.mod_valor), umbral: numero(a.mod_alerta), t: horaDga(ms) });
    }
    if (o.features.length && !salen.length) throw new Error("DGA: ninguna fila reconocible");
    return salen;
}
/** Una estación puede venir dos veces, con lecturas de distinta media hora: vale la más nueva, aunque ya no esté en alerta. */
export function alertasDe(filas: readonly Fila[]): Rio[] {
    const m = new Map<string, Fila>(); for (const f of filas) { const y = m.get(f.k); if (!y || f.t > y.t) m.set(f.k, f); }
    return [...m.values()].flatMap((f): Rio[] => { const { nivel } = f; if (nivel !== 1 && nivel !== 2 && nivel !== 3) return []; const { rio, en } = nombreRio(f.n); return [{ ...f, n: rio, en, nivel, la: Math.round(f.la * 1e4) / 1e4, lo: Math.round(f.lo * 1e4) / 1e4 }]; }).sort((a, b) => b.nivel - a.nivel || b.t - a.t);
}
export const alDia = (rios: readonly Rio[], ahora: Minuto) => rios.filter((r) => r.t <= ahora + 60 && ahora - r.t <= 1440);

/**
 * El servicio corta en 1.000 filas y hay más. En vez de paginar se piden las que están en alerta y luego todas las lecturas de esas
 * mismas estaciones, por si la más nueva ya bajó de nivel.
 */
export const pedirRios = (p: Pedir) => async (): Promise<Rio[]> => {
    const pide = async (where: string) => leerFilas(await pedirJson(p, `${URL_DGA}?${new URLSearchParams({ where, outFields: "*", returnGeometry: "true", outSR: "4326", f: "json" })}`, { maxBytes: 3_000_000 }));
    const primeras = await pide("mod_alerta<>0"), codigos = [...new Set(primeras.map((f) => f.k))].filter((k) => /^[\dA-Za-z-]{1,20}$/.test(k));
    if (!codigos.length) return [];
    // Si solo falla esta segunda consulta, se entregan igual las alertas: a lo más, una que bajó hace media hora sigue un rato.
    return alertasDe([...primeras, ...await pide(`CODBNA IN (${codigos.map((k) => `'${k}'`).join(",")})`).catch(() => [])]);
};
