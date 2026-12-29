/** Lo que se dice de un país, o del mundo, antes de abrir la lista. De un país sin red propia no se dice nada: no es un cero, es que no se sabe. */
import type { Estado } from "../planeta/tipos";
import type { Minuto } from "../tipos";
import { REDES } from "./fuentes";
import { medio } from "./memoria";
import { EDAD, type Ambiente, type Que } from "./tipos";

export const QUE: readonly Que[] = ["aire", "radiacion", "vertidos"];
export interface Resumen extends Estado {
    /** Cuántas estaciones miden, o cuántos desagües vierten. */
    n: number; menor: number | null; medio: number | null; mayor: number | null;
    /** La cifra de la línea, ayer a esta hora. */
    ayer: number | null;
    /** Solo en vertidos: cuántos sensores hay y cuántos están sin señal. */
    sensores?: number; mudos?: number;
    redes: { n: string; url: string }[]; paises: string[];
}
const Y = new Intl.ListFormat("es-CL");
const paisDeRed = (id: string): string | undefined => { const r = REDES.find((x) => x.id === id); return !r ? undefined : r.que === "vertidos" ? "GB" : r.pais; };

/** Null si nadie mide eso ahí. `iso` null: el mundo. */
export function resumen(x: Ambiente, que: Que, iso: string | null, t: Minuto): Resumen | null {
    const l = x.lugares[que].filter((y) => (!iso || y.p === iso) && t - y.t <= EDAD[que]), con = new Set(l.map((y) => y.f));
    const redes = x.fuentes.filter((f) => f.que === que && (!iso || paisDeRed(f.id) === iso || con.has(f.id)));
    if (!redes.length) return null;
    const v = l.map((y) => y.x), caidas = redes.filter((f) => f.falla).map((f) => f.nombre), vivas = redes.some((f) => !f.falla), hasta = redes.reduce<Minuto | null>((m, f) => (f.hasta !== null && (m === null || f.hasta > m) ? f.hasta : m), null);
    const suma = (k: "sensores" | "mudos") => redes.reduce((s, f) => s + (f[k] ?? 0), 0);
    // Sin ningún vertido y con las compañías contestando, el cero es verdadero. Sin mediciones de aire o radiación, no hay cero que valga.
    const hay = l.length > 0 || (que === "vertidos" && vivas), falta = caidas.length ? `No ${caidas.length > 1 ? "contestan" : "contesta"} ${caidas.length > 3 ? `${caidas.length} fuentes` : Y.format(caidas)}${hay ? ": pueden faltar datos." : "."}` : "";
    // La comparación es de la misma cifra que se muestra: la mayor en el aire, la del medio en la radiación y cuántos son en los vertidos.
    const dos = que === "aire" ? l.filter((y) => y.a !== undefined) : [];
    // Con una red caída hoy, la cuenta de ayer es de más lugares: no se comparan.
    const ayer = que !== "aire" && caidas.length ? null : que === "aire" ? (dos.length * 2 >= l.length && dos.length ? Math.max(...dos.map((y) => y.a!)) : null) : iso || que === "vertidos" ? (x.ayer?.[que][iso ?? "GB"] ?? null) : null;
    return {
        estado: !hay ? "sin-dato" : "al-dia", fuente: Y.format(redes.slice(0, 3).map((f) => f.nombre)), respaldo: false, hasta: hay ? hasta : null, dice: falta || (hay ? "" : "Ahora no hay mediciones de las últimas tres horas."),
        n: l.length, menor: v.length ? Math.min(...v) : null, medio: medio(v), mayor: v.length ? Math.max(...v) : null, ayer, ...(que === "vertidos" && { sensores: suma("sensores"), mudos: suma("mudos") }),
        redes: redes.map((f) => ({ n: f.nombre, url: f.url })), paises: [...new Set(l.map((y) => y.p))].sort(),
    };
}
/** Las lecturas, una fila corta por lugar: son más de dos mil. La fuente va por su número en `redes`. */
export type Fila = [k: string, n: string, la: number, lo: number, p: string, x: number, t: Minuto, red: number, b: number, a: number];
export interface Lecturas { hecho: Minuto; que: Que; redes: { n: string; url: string }[]; filas: Fila[] }
export function lecturas(x: Ambiente, que: Que, t: Minuto): Lecturas {
    const f = x.fuentes.filter((y) => y.que === que), i = new Map(f.map((y, k) => [y.id, k]));
    return { hecho: x.hecho, que, redes: f.map((y) => ({ n: y.nombre, url: y.url })), filas: x.lugares[que].filter((y) => t - y.t <= EDAD[que]).map((y): Fila => [y.k, y.n, y.la, y.lo, y.p, y.x, y.t, i.get(y.f)!, y.b ?? 0, y.a ?? -1]) };
}
