import type { Calce, Editor } from "./motor";

/** Adónde lleva una flecha del buscador: al resultado que sigue desde el cursor (1) o al anterior (-1). En las puntas da la vuelta. */
export function vecino(calces: Calce[], [desde, hasta]: [number, number], d: 1 | -1): number {
    const n = calces.length, en = calces.findIndex((c) => c.start === desde && c.end === hasta);
    if (en >= 0) return (en + d + n) % n;
    return d > 0 ? Math.max(0, calces.findIndex((c) => c.start >= desde)) : (calces.findLastIndex((c) => c.end <= desde) + n) % n;
}

/* Reemplazar de a uno. Lo que se acaba de poner puede volver a calzar («Juan» dentro de «Juan Pérez»), así que se anota dónde quedó cada cambio. */

/** Suma un cambio a los ya hechos: `puesto` es lo que se cambió y `crece`, cuánto se alargó el texto. Los de más abajo se corren. */
const anotar = (hechos: Calce[], puesto: Calce, crece: number): Calce[] => [
    ...hechos.map((h) => ({ start: h.start >= puesto.end ? h.start + crece : h.start, end: h.end >= puesto.end ? h.end + crece : h.end })), { start: puesto.start, end: puesto.end + crece },
];
/** Los ya hechos, puestos al día si el documento cambió por otro lado (se corrigió una palabra o se deshizo): se corren los de más abajo y se olvida solo el que se tocó. */
export function alDia(hechos: Calce[], antes: string, ahora: string): Calce[] {
    if (antes === ahora) return hechos;
    const tope = Math.min(antes.length, ahora.length); let i = 0, j = 0;
    while (i < tope && antes[i] === ahora[i]) i++;
    while (j < tope - i && antes[antes.length - 1 - j] === ahora[ahora.length - 1 - j]) j++;
    const fin = antes.length - j, crece = ahora.length - antes.length;
    return hechos.filter((h) => h.end <= i || h.start >= fin).map((h) => (h.start >= fin ? { start: h.start + crece, end: h.end + crece } : h));
}
/** Los resultados que todavía no se cambian. */
export const faltan = (calces: Calce[], hechos: Calce[]): Calce[] => calces.filter((c) => !hechos.some((h) => c.start < h.end && c.end > h.start));
/** Un clic en «Reemplazar»: cambia lo marcado, si es un resultado, y marca el próximo hacia abajo (`va`, su número). Al llegar al final se detiene y dice cuántos faltan más arriba; solo el primer clic, sin nada cambiado, puede partir por ahí. */
export function reemplazarUno(e: Editor, q: string, por: string, matchCase: boolean, hechos: Calce[]): { hechos: Calce[]; va: number; arriba: number } {
    const m = e.model, buscar = () => m.findMatches(q, { matchCase }), [desde, hasta] = m.range, marcado = faltan(buscar(), hechos).find((c) => c.start === desde && c.end === hasta), largo = m.text.length;
    if (marcado) { e.replaceMatches(q, por, { matchCase }, false); hechos = anotar(hechos, marcado, m.text.length - largo); }
    // Los lugares de antes del cambio ya no sirven: se busca de nuevo.
    const calces = buscar(), f = faltan(calces, hechos), cursor = marcado ? m.range[1] : desde, sigue = f.find((c) => c.start >= cursor) ?? (hechos.length ? undefined : f[0]);
    if (sigue) e.selectMatch(sigue);
    return { hechos, va: sigue ? calces.indexOf(sigue) : -1, arriba: sigue ? 0 : f.length };
}
/** Cambia de una vez los que faltan y dice cuántos fueron. El motor cambia todo lo que encuentra: durante este paso no encuentra lo ya cambiado. */
export function reemplazarResto(e: Editor, q: string, por: string, matchCase: boolean, hechos: Calce[]): number {
    const m = e.model, buscar = m.findMatches;
    m.findMatches = (...x) => faltan(buscar.apply(m, x), hechos);
    try { return e.replaceMatches(q, por, { matchCase }, true); } finally { m.findMatches = buscar; }
}
