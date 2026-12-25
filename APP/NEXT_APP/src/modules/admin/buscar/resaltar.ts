import { sinTildes } from "./consulta";

/** Sin tildes, letra por letra: conserva el largo, así las posiciones valen en el texto original. */
const plano = (t: string) => [...t].map((c) => { const p = sinTildes(c); return p.length === c.length ? p : c; }).join("");

/** El texto partido en lo que calza y lo que no. Lo que se pisa se junta. */
export function resaltar(texto: string, palabras: readonly string[]): { v: string; si: boolean }[] {
    const t = plano(texto), tramos: [number, number][] = [];
    for (const p of palabras) if (p) for (let i = t.indexOf(p); i >= 0; i = t.indexOf(p, i + p.length)) tramos.push([i, i + p.length]);
    tramos.sort((a, b) => a[0] - b[0]);
    const sal: { v: string; si: boolean }[] = []; let va = 0;
    for (const [a, b] of tramos) {
        if (b <= va) continue;
        if (a > va) sal.push({ v: texto.slice(va, a), si: false });
        const desde = Math.max(a, va), ultimo = sal.at(-1);
        if (ultimo?.si && desde === va) ultimo.v += texto.slice(desde, b); else sal.push({ v: texto.slice(desde, b), si: true });
        va = b;
    }
    if (va < texto.length) sal.push({ v: texto.slice(va), si: false });
    return sal;
}

/** Un pedazo de una línea con la palabra adentro, cortado entre palabras. */
export function trozoCon(texto: string, palabra: string, antes = 50, largo = 150): string {
    const t = texto.replace(/&nbsp;|\s+/g, " ").trim(), i = Math.max(0, plano(t).indexOf(palabra));
    let desde = Math.max(0, i - antes), hasta = Math.min(t.length, desde + largo);
    if (desde) { const e = t.indexOf(" ", desde); if (e >= 0 && e < i) desde = e + 1; }
    if (hasta < t.length) { const e = t.lastIndexOf(" ", hasta); if (e > i + palabra.length) hasta = e; }
    // El trozo ya venía cortado de la base: los puntos suspensivos van igual en los bordes.
    return `${desde || texto.length >= 250 ? "…" : ""}${t.slice(desde, hasta)}${hasta < t.length || texto.length >= 250 ? "…" : ""}`;
}
