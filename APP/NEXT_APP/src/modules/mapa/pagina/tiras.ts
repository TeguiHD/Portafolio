/** Chile acostado: cada indicador se resume en una tira de norte (0) a sur (1). */
export const NORTE = -17.4, SUR = -56.2;
export const enTira = (la: number) => Math.max(0, Math.min(1, (NORTE - la) / (NORTE - SUR)));
export const desdeTira = (p: number) => NORTE - p * (NORTE - SUR);

export interface Raya { p: number; alto: number; tono: string; la: number; lo: number }
export type Tira = { forma: "rayas"; rayas: Raya[] } | { forma: "perfil"; bajo: (number | null)[]; alto: (number | null)[]; min: number; max: number } | { forma: "doble"; /** El período elegido y el otro. */ a: (number | null)[]; b: (number | null)[] | null; min: number; max: number };

/** Lo que ocurre en lugares sueltos. El alto crece con la raíz, para que uno enorme no borre a los demás. */
export function rayas<T extends { la: number; lo: number }>(l: readonly T[], cuanto: (x: T) => number, tono: (x: T) => string): Tira {
    const tope = Math.max(...l.map(cuanto), 1e-9);
    return { forma: "rayas", rayas: l.map((x) => ({ p: enTira(x.la), alto: Math.max(0.22, Math.sqrt(Math.max(0, cuanto(x)) / tope)), tono: tono(x), la: x.la, lo: x.lo })).sort((a, b) => a.alto - b.alto) };
}

/** Lo que existe en todas partes: el menor y el mayor valor de cada tramo de latitud. */
export function perfil(l: readonly { la: number; v: number }[], tramos = 78): Tira {
    const bajo: (number | null)[] = Array(tramos).fill(null), alto: (number | null)[] = Array(tramos).fill(null);
    for (const { la, v } of l) {
        const i = Math.min(tramos - 1, Math.floor(enTira(la) * tramos));
        bajo[i] = Math.min(bajo[i] ?? Infinity, v); alto[i] = Math.max(alto[i] ?? -Infinity, v);
    }
    const hay = l.map((x) => x.v);
    return { forma: "perfil", bajo, alto, min: Math.min(...hay), max: Math.max(...hay) };
}

/** El trazo del perfil en una caja de `tramos` × 100; un tramo sin dato corta la figura. */
export function trazaPerfil(t: Extract<Tira, { forma: "perfil" }>, desde = t.min): string {
    const y = (v: number) => (100 - (92 * (v - desde)) / Math.max(1e-9, t.max - desde)).toFixed(1), n = t.alto.length;
    let d = "";
    for (let i = 0; i < n;) {
        if (t.alto[i] === null) { i++; continue; }
        let j = i;
        while (j < n && t.alto[j] !== null) j++;
        const arriba = [], abajo = [];
        for (let k = i; k < j; k++) { arriba.push(`${k} ${y(t.alto[k]!)}L${k + 1} ${y(t.alto[k]!)}`); abajo.unshift(`${k + 1} ${y(desde < t.min ? desde : t.bajo[k]!)}L${k} ${y(desde < t.min ? desde : t.bajo[k]!)}`); }
        d += `M${arriba.join("L")}L${abajo.join("L")}Z`;
        i = j;
    }
    return d;
}

/** El período elegido como barras llenas y el otro como una línea por encima, en la misma escala. Parte de cero, salvo donde el cero no significa «nada»: la temperatura. */
export function trazaDoble(t: Extract<Tira, { forma: "doble" }>, sinCero = false): { a: string; b: string } {
    const base = sinCero ? t.min - (t.max - t.min) * 0.15 : Math.min(0, t.min), y = (v: number) => (100 - (94 * (v - base)) / Math.max(1e-9, t.max - base)).toFixed(1);
    let b = "", sigue = false;
    (t.b ?? []).forEach((v, i) => { if (v === null) { sigue = false; return; } b += `${sigue ? "L" : "M"}${i} ${y(v)}L${i + 1} ${y(v)}`; sigue = true; });
    return { a: t.a.map((v, i) => (v === null ? "" : `M${i} 100V${y(v)}H${i + 1}V100Z`)).join(""), b };
}
