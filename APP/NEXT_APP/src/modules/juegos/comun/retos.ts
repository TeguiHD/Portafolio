import type { SlugJuego } from "@/lib/juegos";
import type { Almacen } from "./marcador";

/**
 * Los retos del día: siete juegos que traen lo mismo para todo el mundo y cambian a medianoche. Cada juego anota aquí lo que
 * lograste, solo en tu navegador, y /juegos lo muestra junto con los días seguidos. Sin DOM: el almacén se inyecta.
 */
export interface Reto { slug: SlugJuego; nombre: string; /** Qué trae hoy, en pocas palabras. */ que: string }
export const RETOS: readonly Reto[] = [
    { slug: "sudoku", nombre: "Sudoku", que: "Uno de nivel medio" },
    { slug: "cinco-letras", nombre: "Cinco letras", que: "Una palabra, seis intentos" },
    { slug: "comuna", nombre: "Comuna", que: "Una silueta, seis intentos" },
    { slug: "antes-o-despues", nombre: "Antes o después", que: "Ocho hechos por ordenar" },
    { slug: "empalme", nombre: "Empalme", que: "Enciende la florería" },
    { slug: "colectivo", nombre: "Colectivo", que: "Dos pasajeros cruzados" },
    { slug: "la-feria", nombre: "La Feria", que: "El mismo cajón para todos" },
];
export type Dias = Record<string, Partial<Record<SlugJuego, string>>>;
const CLAVE = "juegos:retos", FECHA = /^\d{4}-\d{2}-\d{2}$/, GUARDA = 400;

export function leerRetos(a: Almacen | null): Dias {
    try {
        const x = JSON.parse(a?.getItem(CLAVE) ?? "null") as { v?: unknown; dias?: unknown } | null;
        if (x?.v !== 1 || typeof x.dias !== "object" || x.dias === null) return {};
        const dias: Dias = {};
        for (const [f, d] of Object.entries(x.dias)) {
            if (!FECHA.test(f) || typeof d !== "object" || d === null) continue;
            const buenos = Object.entries(d).filter(([s, t]) => RETOS.some((r) => r.slug === s) && typeof t === "string" && t.length <= 40);
            if (buenos.length) dias[f] = Object.fromEntries(buenos);
        }
        return dias;
    } catch { return {}; }
}
/** Anota el reto de esa fecha con su resultado en palabras («4:12», «En 3 intentos»). El último vale. */
export function anotarReto(a: Almacen | null, slug: SlugJuego, fecha: string, resultado: string): void {
    if (!a || !FECHA.test(fecha)) return;
    const dias = leerRetos(a);
    dias[fecha] = { ...dias[fecha], [slug]: resultado.slice(0, 40) };
    const quedan = Object.keys(dias).sort().slice(-GUARDA);
    try { a.setItem(CLAVE, JSON.stringify({ v: 1, dias: Object.fromEntries(quedan.map((f) => [f, dias[f]])) })); } catch { /* sin espacio: el juego sigue igual */ }
}
const ayer = (f: string) => new Date(Date.parse(`${f}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
/** Días seguidos con al menos un reto. Si hoy todavía no hay ninguno, la racha de ayer sigue viva. */
export function rachaDe(dias: Dias, hoy: string): number {
    let f = dias[hoy] ? hoy : ayer(hoy), n = 0;
    while (dias[f]) { n++; f = ayer(f); }
    return n;
}
/** El texto para mandarle a alguien. */
export function textoRetos(dias: Dias, hoy: string, origen: string): string {
    const d = dias[hoy] ?? {}, n = RETOS.filter((r) => d[r.slug]).length, racha = rachaDe(dias, hoy), [a, m, dd] = hoy.split("-");
    return [`Retos de hoy (${Number(dd)}-${m}-${a}): ${n} de ${RETOS.length}`, RETOS.map((r) => (d[r.slug] ? "💡" : "⚫")).join(""), ...RETOS.filter((r) => d[r.slug]).map((r) => `${r.nombre}: ${d[r.slug]}`), ...(racha > 1 ? [`${racha} días seguidos`] : []), `${origen}/juegos#hoy`].join("\n");
}
/** La página pide abrir el del día (/juegos/sudoku?reto#jugar). */
export const pideReto = (): boolean => new URLSearchParams(location.search).has("reto");
