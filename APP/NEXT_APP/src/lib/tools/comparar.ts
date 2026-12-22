import { diffLines, diffWordsWithSpace } from "diff";

export interface Trozo { texto: string; cambia: boolean }
/** Una línea del resultado: igual, agregada o quitada, con su número en cada texto y, si cambió solo una parte, esa parte marcada. */
export interface Linea { tipo: "igual" | "mas" | "menos"; a: number | null; b: number | null; trozos: Trozo[] }
export interface Comparacion { lineas: Linea[]; mas: number; menos: number }

const partir = (t: string) => { const l = t.split("\n"); if (l.at(-1) === "") l.pop(); return l; };
/** Qué tan parecidas son dos líneas, de 0 a 1: si casi no comparten nada, marcar palabra por palabra confunde más de lo que ayuda. */
const parecido = (partes: { value: string; added?: boolean; removed?: boolean }[], largo: number) => partes.filter((p) => !p.added && !p.removed).reduce((s, p) => s + p.value.trim().length, 0) * 2 / Math.max(1, largo);

/** Compara línea por línea y, dentro de cada par de líneas que cambió, palabra por palabra. Null si los textos son demasiado distintos y largos. */
export function comparar(a: string, b: string, { ignorarEspacios = false, ignorarMayusculas = false } = {}): Comparacion | null {
    const A = a.replace(/\r\n?/g, "\n"), B = b.replace(/\r\n?/g, "\n"), fin = (t: string) => (t && !t.endsWith("\n") ? `${t}\n` : t);
    const limpiar = (t: string) => { let s = t; if (ignorarEspacios) s = s.split("\n").map((l) => l.trim().replace(/\s+/g, " ")).join("\n"); return ignorarMayusculas ? s.toLocaleLowerCase("es") : s; };
    const cambios = diffLines(fin(limpiar(A)), fin(limpiar(B)), { timeout: 4000 });
    if (!cambios) return null;
    // Se compara el texto limpio, pero se muestra el original.
    const la = partir(fin(A)), lb = partir(fin(B)), lineas: Linea[] = [];
    let i = 0, j = 0, mas = 0, menos = 0;
    for (let k = 0; k < cambios.length; k++) {
        const c = cambios[k]!, n = c.count ?? partir(c.value).length;
        if (!c.added && !c.removed) { for (let q = 0; q < n; q++) lineas.push({ tipo: "igual", a: ++i, b: ++j, trozos: [{ texto: lb[j - 1] ?? "", cambia: false }] }); continue; }
        const sig = cambios[k + 1], quita = c.removed ? n : 0, pone = c.added ? n : c.removed && sig?.added ? sig.count ?? partir(sig.value).length : 0;
        if (c.removed && sig?.added) k++;
        const viejas = la.slice(i, i + quita), nuevas = lb.slice(j, j + pone), izq: Linea[] = [], der: Linea[] = [];
        for (let q = 0; q < Math.max(quita, pone); q++) {
            const v = viejas[q], w = nuevas[q], p = v !== undefined && w !== undefined ? diffWordsWithSpace(v, w) : null, fino = p && parecido(p, v!.length + w!.length) > 0.35;
            if (v !== undefined) izq.push({ tipo: "menos", a: i + q + 1, b: null, trozos: fino ? p.filter((x) => !x.added).map((x) => ({ texto: x.value, cambia: !!x.removed })) : [{ texto: v, cambia: false }] });
            if (w !== undefined) der.push({ tipo: "mas", a: null, b: j + q + 1, trozos: fino ? p.filter((x) => !x.removed).map((x) => ({ texto: x.value, cambia: !!x.added })) : [{ texto: w, cambia: false }] });
        }
        lineas.push(...izq, ...der); i += quita; j += pone; mas += pone; menos += quita;
    }
    return { lineas, mas, menos };
}

/** Junta en un salto las líneas iguales que quedan lejos de un cambio. */
export function resumirIguales(lineas: readonly Linea[], contexto = 3): (Linea | { salto: number })[] {
    const cerca = new Uint8Array(lineas.length);
    lineas.forEach((l, i) => { if (l.tipo !== "igual") for (let k = Math.max(0, i - contexto); k <= Math.min(lineas.length - 1, i + contexto); k++) cerca[k] = 1; });
    const sale: (Linea | { salto: number })[] = [];
    let salto = 0;
    lineas.forEach((l, i) => { if (cerca[i]) { if (salto) sale.push({ salto }); salto = 0; sale.push(l); } else salto++; });
    if (salto) sale.push({ salto });
    return sale;
}
