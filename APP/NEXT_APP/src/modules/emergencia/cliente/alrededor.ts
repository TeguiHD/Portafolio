import type { Hoy, Rios, Sismos } from "@/modules/mapa/tipos";
import { diceDistancia, metros, rumbo } from "@/lib/evacuacion";

/** Lo que se midió cerca, con su hora y quién lo midió. La lista completa de Chile se baja igual para todos y la distancia se saca aquí: la ubicación no viaja. */
export interface Dato { t: string; de: string }
type P = { la: number; lo: number };
const COLOR = ["azul", "amarilla", "roja"] as const, SISMO_M = 200_000, FOCO_M = 100_000, RIO_M = 40_000;
export const hace = (min: number, ahora: number) => { const m = Math.max(0, Math.round(ahora / 60_000 - min)); return m < 60 ? `hace ${m} min` : m < 48 * 60 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} días`; };
const cerca = <T extends P>(l: readonly T[], p: P, max: number) => l.map((x) => ({ x, m: metros(p.la, p.lo, x.la, x.lo) })).filter((y) => y.m <= max).sort((a, b) => a.m - b.m);
const km = (m: number) => diceDistancia(Math.round(m / 1000) * 1000 || m);

export function deSismos(s: Sismos | null, p: P, ahora: number): Dato {
    if (!s) return { t: "Sismos: no se pudo leer la lista", de: "Centro Sismológico Nacional" };
    const l = cerca(s.sismos, p, SISMO_M).sort((a, b) => b.x.t - a.x.t), u = l[0];
    return u ? { t: `Último sismo: ${u.x.m.toLocaleString("es-CL", { minimumFractionDigits: 1 })} a ${km(u.m)}, ${hace(u.x.t, ahora)}`, de: `${u.x.s === "CSN" || !u.x.s ? "Centro Sismológico Nacional" : u.x.s}, a ${u.x.k} km de profundidad` }
        : { t: "Ningún sismo informado a menos de 200 km", de: `Centro Sismológico Nacional, leído ${s.fuente.revisado ? hace(s.fuente.revisado, ahora) : "sin hora"}` };
}
export function deFocos(h: Hoy | null, p: P, ahora: number): Dato {
    if (!h) return { t: "Fuego: no se pudo leer lo que vio el satélite", de: "NASA FIRMS" };
    const nota = "El satélite pasa unas pocas veces al día: un fuego nuevo puede no aparecer", f = cerca(h.lugares.flatMap((x) => x.p.map(([la, lo, t]) => ({ la, lo, t }))), p, FOCO_M)[0];
    return f ? { t: `Foco de calor a ${km(f.m)} hacia el ${rumbo(p.la, p.lo, f.x.la, f.x.lo)}, ${hace(f.x.t, ahora)}`, de: `NASA FIRMS. ${nota}` } : { t: "El satélite no vio focos de calor a menos de 100 km", de: `NASA FIRMS, última pasada ${h.fuentes.focos.visto ? hace(h.fuentes.focos.visto, ahora) : "sin hora"}. ${nota}` };
}
export function deRios(r: Rios | null, p: P, ahora: number): Dato[] {
    if (!r) return [{ t: "Ríos: no se pudo leer el nivel", de: "Dirección General de Aguas" }];
    return cerca(r.alertas, p, RIO_M).slice(0, 2).map(({ x, m }) => ({ t: `${x.n}: alerta ${COLOR[x.nivel - 1]!} a ${km(m)}`, de: `Dirección General de Aguas, medido ${hace(x.t, ahora)}${x.en ? ` en ${x.en}` : ""}` }));
}
const lee = async <T>(que: string): Promise<T | null> => { try { const r = await fetch(`/api/mapa/${que}`, { signal: AbortSignal.timeout(12_000) }); return r.ok ? ((await r.json()) as T) : null; } catch { return null; } };
export async function alrededor(p: P): Promise<Dato[]> {
    const [s, h, r] = await Promise.all([lee<Sismos>("sismos"), lee<Hoy>("hoy"), lee<Rios>("rios")]), ahora = Date.now();
    return !s && !h && !r ? [{ t: "Sin conexión: no se pudo leer lo que pasa ahora", de: "El plano de tsunami y los teléfonos funcionan igual" }] : [deSismos(s, p, ahora), deFocos(h, p, ahora), ...deRios(r, p, ahora)];
}
