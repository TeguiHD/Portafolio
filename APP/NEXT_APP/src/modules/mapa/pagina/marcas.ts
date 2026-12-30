/** Lo que se escribe sobre el mapa y en la lista: un nombre corto, una cifra y hace cuánto. */
import { ESTACIONES } from "../datos/estaciones";
import { cortaVista, diceVista, orden, pocaVista, seSabe } from "./aeropuertos";
import type { Medido, Minuto, Rio } from "../tipos";
import type { Tono } from "./fondo";
import { grados, num, uno, type Datos, type Indicador } from "./filas";
export { hace } from "./filas";
import type { Campo } from "./malla";
import { lee } from "./malla";
import { mp25, type Centros } from "./pinturas";

export interface Marca {
    id: string; de: string; la: number; lo: number;
    /** El nombre y la cifra, tal como van en el mapa. */
    n: string; v: string;
    /** Lo mismo en una frase, para la lista. */
    dice: string;
    t: Minuto | null;
    /** Importancia: si no caben todos, quedan los mayores. */
    p: number;
    tono: Tono;
    /** Radio de su dibujo, para que el nombre no lo tape. */
    r: number;
    /** Pronóstico y no medición: el punto va hueco. */
    hueca?: boolean;
    /** La cifra sin escribir, para ordenar. */
    valor?: number;
}

export const TONO: Record<Indicador, Tono> = { fuego: "fuego", viento: "viento", temperatura: "fuego", lluvia: "agua", aire: "aire", luz: "luz", rios: "agua", sismos: "sismo", aeropuertos: "aire" };

const ALERTA = ["azul", "amarilla", "roja"] as const;

const foco = (n: number) => `${num(n)} ${n === 1 ? "foco" : "focos"}`, cliente = (n: number) => (n === 1 ? "cliente" : "clientes");
function deFuego(d: Datos, ahora: Minuto): Marca[] {
    return (d.hoy?.lugares ?? []).map((l) => ({ id: `f${l.la},${l.lo}`, de: "fuego", la: l.la, lo: l.lo, n: l.n, v: foco(l.f), dice: `${foco(l.f)} de calor`, t: l.u, p: 40 + Math.min(40, l.f) - Math.min(20, (ahora - l.u) / 60), tono: "fuego", r: 6 + Math.sqrt(l.f) * 1.6 }));
}
const deSismos = (d: Datos, ahora: Minuto, minima: number, horas: number): Marca[] => (d.sismos?.sismos ?? []).filter((s) => s.m >= minima && ahora - s.t <= horas * 60).map((s) => ({
    id: `s${s.t},${s.la}`, de: "sismos", la: s.la, lo: s.lo, n: s.n, v: uno(s.m), dice: `Sismo de ${uno(s.m)} a ${num(s.k)} km de profundidad`, t: s.t, p: s.m * 15 - (ahora - s.t) / 1440, tono: "sismo", r: 3 + 0.9 * 2 ** (s.m - 2.5),
}));
const deRios = (l: readonly Rio[]): Marca[] => l.map((r) => ({ id: `r${r.k}`, de: "rios", la: r.la, lo: r.lo, n: r.n, v: `alerta ${ALERTA[r.nivel - 1]!}`, dice: `Alerta ${ALERTA[r.nivel - 1]!}${r.en ? `, ${/^antes/.test(r.en) ? r.en : `en ${r.en}`}` : ""}`, t: r.t, p: 30 + r.nivel * 15, tono: (["azul", "amarilla", "roja"] as const)[r.nivel - 1]!, r: 11 }));
/** En una ciudad con varias estaciones vale la más alta. */
function deAire(d: Datos, sobre: number): Marca[] {
    const por = new Map<string, Marca>();
    for (const e of d.aire?.estaciones ?? []) {
        const m = mp25(e), n = e.c || e.n, ya = por.get(n);
        if (!m || m.x <= sobre || (ya && ya.p >= m.x)) continue;
        por.set(n, { id: `a${n}`, de: "aire", la: e.la, lo: e.lo, n, v: `${num(Math.round(m.x))} µg/m³`, dice: `${num(Math.round(m.x))} µg/m³ de polvo fino`, t: m.t, p: m.x, tono: "aire", r: 8 });
    }
    return [...por.values()];
}
const deLuz = (d: Datos, centros: Centros, desde: number, dice: (n: number) => string): Marca[] => (d.luz?.comunas ?? []).flatMap(([k, n]) => { const c = centros.get(k); return c && n >= desde ? [{ id: `l${k}`, de: "luz", la: c.la, lo: c.lo, n: c.n, v: dice(n), dice: `${num(n)} ${cliente(n)} sin luz`, t: d.luz!.fuente.visto, p: Math.min(99, 20 + Math.sqrt(n) / 2), tono: "luz" as const, r: 6 }] : []; });

const PESO = { 1: 3, 2: 2, 3: 1 } as const;
/** Todos los que informan, primero los más tapados. El que no mide la visibilidad lo dice: callarlo se leería como que está despejado. */
export const deAeropuertos = (d: Datos): (Marca & { que: "poca" | "bien" | "no" })[] => { const por = new Map(ESTACIONES.map((e) => [e[0], e])); return (d.medido?.estaciones ?? []).toSorted((a, b) => orden(a) - orden(b)).flatMap((x) => { const e = por.get(x.k); if (!e) return []; const [, n, la, lo, p] = e, v = cortaVista(x), que = pocaVista(x) ? "poca" as const : seSabe(x) ? "bien" as const : "no" as const; return [{ id: `e${x.k}`, de: "aeropuertos", que, la, lo, n, v, dice: diceVista(x), t: x.t, p: (pocaVista(x) ? 100 : seSabe(x) ? 20 : 0) + PESO[p] * 5, tono: "aire" as const, r: pocaVista(x) ? 10 : 6 }]; }); };

/** Desde aquí un sismo o un corte de luz entra en «Todo»: lo menor casi no se siente, y está en su propio filtro. */
export const SISMO_TODO = 4, LUZ_TODO = 500;
/** Primero lo mayor de cada tipo, después lo segundo de cada uno, y así: los ríos se miden a cada rato y taparían el resto. En cada vuelta, lo más nuevo arriba. Si en el mapa no caben todos los nombres, se escriben en ese mismo orden. */
export function marcasDeTodo(d: Datos, ahora: Minuto, centros: Centros, norma: number): Marca[] {
    const tipos = [deSismos(d, ahora, SISMO_TODO, 24), deFuego(d, ahora), deRios((d.rios?.alertas ?? []).filter((r) => r.nivel > 1)), deAire(d, norma), deLuz(d, centros, LUZ_TODO, (n) => `${num(n)} sin luz`)];
    return tipos.flatMap((l) => l.toSorted((a, b) => b.p - a.p).map((x, vuelta) => ({ x, vuelta }))).sort((a, b) => a.vuelta - b.vuelta || (b.x.t ?? 0) - (a.x.t ?? 0)).map(({ x, vuelta }) => ({ ...x, p: 1000 - vuelta * 10 + Math.min(9, x.p / 20) }));
}

export function marcasDe(id: Indicador, d: Datos, ahora: Minuto, centros: Centros, norma: number): Marca[] {
    if (id === "fuego") return deFuego(d, ahora);
    if (id === "sismos") return deSismos(d, ahora, 0, 7 * 24);
    if (id === "rios") return deRios(d.rios?.alertas ?? []);
    if (id === "aire") return deAire(d, -1).map((x) => (x.p > norma ? { ...x, p: x.p + 1000 } : x)).sort((a, b) => b.p - a.p);
    if (id === "aeropuertos") return deAeropuertos(d);
    if (id === "luz") return deLuz(d, centros, 1, (n) => `${num(n)} ${cliente(n)}`).sort((a, b) => b.p - a.p);
    return [];
}

const CAE = { lluvia: "llueve", nieve: "nieva", tormenta: "tormenta", niebla: "", "": "" } as const;
type DelTiempo = "viento" | "temperatura" | "lluvia";
/** Lo que miden ahora los aeropuertos, de norte a sur. */
export function deMediciones(id: DelTiempo, m: Medido | null | undefined): Marca[] {
    const por = new Map(m?.estaciones.map((x) => [x.k, x]));
    return ESTACIONES.flatMap(([k, n, la, lo, p]): Marca[] => {
        const x = por.get(k), v = !x ? "" : id === "temperatura" ? (x.c === null ? "" : grados(x.c)) : id === "viento" ? (x.v === null ? "" : `${num(x.v)} km/h`) : CAE[x.x];
        return x && v ? [{ id: `m${k}`, de: id, la, lo, n, v, dice: v, t: x.t, p: PESO[p] * 10 + (id === "viento" ? x.v! / 10 : 0), tono: TONO[id], r: 5, valor: (id === "viento" ? x.v : x.c) ?? 0 }] : [];
    });
}
/** Lo pronosticado en esos mismos lugares, para una hora que todavía no llega. */
export const dePronostico = (id: DelTiempo, c: Campo): Marca[] => ESTACIONES.flatMap(([k, n, la, lo, p]): Marca[] => {
    const a = lee(c, la, lo), b = id === "viento" ? lee(c, la, lo, 1) : 0;
    if (a === null || b === null || (id === "lluvia" && a < 0.2)) return [];
    const v = id === "temperatura" ? grados(a) : id === "viento" ? `${num(Math.round(Math.hypot(a, b)))} km/h` : `${uno(a)} mm`;
    return [{ id: `p${k}`, de: id, la, lo, n, v, dice: v, t: null, p: PESO[p] * 10, tono: TONO[id], r: 5, hueca: true }];
});
