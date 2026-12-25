/**
 * «Encuentra», la parte sin modelo: el tokenizador de SigLIP 2 (BPE con bytes de respaldo, sobre la tabla podada por
 * scripts/modelos/encuentra-podar.py) y el orden de las fotos por parecido. Los modelos corren en public/ia/encuentra.worker.js.
 */
/** SigLIP 2 lee siempre 64 piezas: el texto, la de fin (1) y relleno (0). Resume la frase en la última posición. */
export const LARGO = 64;
const FIN = 1, RELLENO = 0, DESCONOCIDA = 3;

export interface Vocab { model: { vocab: Record<string, number>; merges: ([string, string] | string)[] } }

/** SigLIP 2 se entrenó con texto en minúsculas. */
export const normalizar = (t: string) => t.normalize("NFC").toLowerCase().trim().replace(/\s+/g, " ");

export class Tokenizador {
    private id: Map<string, number>;
    private rango = new Map<string, number>();
    constructor(v: Vocab) {
        this.id = new Map(Object.entries(v.model.vocab));
        v.model.merges.forEach((m, r) => { const [a, b] = typeof m === "string" ? m.split(" ") : m; this.rango.set(`${a} ${b}`, r); });
    }
    /** BPE sobre la frase entera (los espacios ya son «▁»): se funde siempre el par de menor rango, el de más a la izquierda. */
    piezas(texto: string): number[] {
        const s: { p: string; fija: boolean }[] = [];
        for (const c of normalizar(texto).replaceAll(" ", "▁")) {
            if (this.id.has(c)) { s.push({ p: c, fija: false }); continue; }
            // Lo que no está en la tabla va como sus bytes UTF-8: <0xF0><0x9F>...
            for (const b of new TextEncoder().encode(c)) s.push({ p: `<0x${b.toString(16).toUpperCase().padStart(2, "0")}>`, fija: true });
        }
        for (;;) {
            let mejor = -1, r = Infinity;
            for (let i = 0; i + 1 < s.length; i++) {
                if (s[i].fija || s[i + 1].fija) continue;
                const k = this.rango.get(`${s[i].p} ${s[i + 1].p}`);
                if (k !== undefined && k < r) { r = k; mejor = i; }
            }
            if (mejor < 0) break;
            s.splice(mejor, 2, { p: s[mejor].p + s[mejor + 1].p, fija: false });
        }
        return s.map((x) => this.id.get(x.p) ?? DESCONOCIDA);
    }
    /** Las 64 piezas que lee el modelo. */
    codificar(texto: string): number[] {
        const ids = [...this.piezas(texto).slice(0, LARGO - 1), FIN];
        while (ids.length < LARGO) ids.push(RELLENO);
        return ids;
    }
}

/** Las `n` fotos más parecidas a la consulta (vectores ya normalizados: el producto punto es el coseno). */
export function mejores(consulta: Float32Array, fotos: (Float32Array | null)[], n: number): { i: number; parecido: number }[] {
    const r: { i: number; parecido: number }[] = [];
    fotos.forEach((f, i) => {
        if (!f) return;
        let s = 0; for (let k = 0; k < f.length; k++) s += f[k] * consulta[k];
        r.push({ i, parecido: s });
    });
    return r.sort((a, b) => b.parecido - a.parecido).slice(0, n);
}
