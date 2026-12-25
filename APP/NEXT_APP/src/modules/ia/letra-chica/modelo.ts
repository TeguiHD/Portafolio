/**
 * El modelo que reconoce de qué habla una cláusula y si tira para el lado malo. Es una regresión logística sobre palabras y pares de palabras: pesa
 * unos KB, corre al instante y se entrenó aquí (scripts/letra-chica/entrenar.mjs) con cláusulas escritas para eso. Este archivo no importa nada: lo
 * usan igual el entrenamiento y la página.
 */
export type Tipo = "trabajo" | "arriendo" | "servicios";
/** Por punto, una fila con el sesgo y luego [palabra, peso]: `tema` dice si la cláusula habla de eso; `malo`, si va contra la persona. */
export interface Pesos { voz: string[]; idf: number[]; puntos: string[]; tema: number[][]; malo: number[][] }

const plano = (t: string) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
/** Palabras cortadas en seis letras («arrendador» y «arrendadora» son la misma) y pares seguidos; los números, todos iguales. */
export function piezas(t: string): string[] {
    const w = (plano(t).replace(/\d[\d.,:]*/g, " # ").match(/[a-z]+|#/g) ?? []).map((x) => x.slice(0, 6)), s = new Set<string>();
    w.forEach((x, i) => { s.add(x); if (i) s.add(`${w[i - 1]}_${x}`); });
    return [...s];
}

type Fila = { sesgo: number; w: Map<number, number> };
const fila = (f: number[]): Fila => { const w = new Map<number, number>(); for (let i = 1; i < f.length; i += 2) w.set(f[i]!, f[i + 1]!); return { sesgo: f[0]!, w }; };
export class Lector {
    private m: Pesos; private indice: Map<string, number>; private tema: Fila[]; private malo: Fila[];
    constructor(m: Pesos) { this.m = m; this.indice = new Map(m.voz.map((v, i) => [v, i])); this.tema = m.tema.map(fila); this.malo = m.malo.map(fila); }
    /** Qué tan seguro está, por punto: sobre 0, más bien sí. */
    leer(t: string): { punto: string; tema: number; malo: number }[] {
        const w: [number, number][] = []; let n = 0;
        for (const q of piezas(t)) { const i = this.indice.get(q); if (i === undefined) continue; const v = this.m.idf[i]!; w.push([i, v]); n += v * v; }
        n = Math.sqrt(n) || 1; const suma = (f: Fila) => w.reduce((s, [i, v]) => s + (f.w.get(i) ?? 0) * v / n, f.sesgo);
        return this.m.puntos.map((punto, k) => ({ punto, tema: suma(this.tema[k]!), malo: suma(this.malo[k]!) }));
    }
}
