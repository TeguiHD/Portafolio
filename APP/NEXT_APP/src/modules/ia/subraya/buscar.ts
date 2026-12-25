/**
 * Se busca en dos pasos. Primero se eligen quince pasajes: los que más se parecen por sentido (los 384 números con que un modelo resume cada uno) y
 * los que tienen las palabras (BM25, que no falla con un nombre, un número o un artículo). Después otro modelo relee esos quince junto con la
 * pregunta y les pone nota. Medido con 264 preguntas en docs/superpowers/specs/2026-12-25-panel-util-design.md.
 */
export const DIMENSION = 384;

const plano = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const VACIAS = new Set(("a al algo ante como con cual cuales cuando cuanta cuantas cuanto cuantos de del desde donde e el ella ellas ellos en entre era es esa ese eso esta estan estas este esto estos fue fueron ha han hasta hay la las le les lo los mas me mi mis muy ni no nos o para pero por porque puede pueden puedo que quien quienes se sea ser si sin sobre son su sus tambien te tengo ti tiene tienen tu tus u un una unas uno unos y ya yo "
    + "the of and to in is are was were be by for from how what when where which who why with do does did an at as it its on or that this can you your my").split(" "));
const FINALES = /(?:amientos?|imientos?|aciones|acion|iciones|icion|mente|idades|idad|adores|ador|adoras?|ados|adas|ado|ada|idos|idas|ido|ida|ando|iendo|aron|ieron|ar|er|ir|es|os|as|s|a|o|e)$/;
/** Las palabras que cuentan, sin tilde y sin la terminación: «trabajadores» y «trabajador» son la misma. */
export const palabras = (t: string): string[] => (plano(t).match(/[\p{L}\p{N}]+/gu) ?? []).filter((p) => (p.length > 1 || /\d/.test(p)) && !VACIAS.has(p)).map((p) => (/\d/.test(p) || p.length < 4 ? p : p.length > 5 ? p.replace(FINALES, "") : p.replace(/e?s$/, "")));

export interface Indice { largo: number; puntos: (consulta: string) => number[] }
export function indice(textos: readonly string[]): Indice {
    const listas = textos.map(palabras), medio = listas.reduce((s, l) => s + l.length, 0) / Math.max(1, listas.length) || 1, en = new Map<string, Map<number, number>>();
    listas.forEach((l, i) => { for (const p of l) { let m = en.get(p); if (!m) en.set(p, (m = new Map())); m.set(i, (m.get(i) ?? 0) + 1); } });
    return { largo: textos.length, puntos(consulta) {
        const sale = new Array<number>(textos.length).fill(0);
        for (const p of new Set(palabras(consulta))) {
            const m = en.get(p); if (!m) continue;
            const peso = Math.log(1 + (textos.length - m.size + 0.5) / (m.size + 0.5));
            for (const [i, f] of m) sale[i]! += peso * f * 2.2 / (f + 1.2 * (0.25 + 0.75 * listas[i]!.length / medio));
        }
        return sale;
    } };
}

/** Los vectores vienen de largo 1: el producto punto es el parecido. */
export function parecidos(consulta: Float32Array, huellas: Float32Array): number[] {
    const n = huellas.length / DIMENSION, sale = new Array<number>(n);
    for (let i = 0; i < n; i++) { let s = 0; for (let k = 0, j = i * DIMENSION; k < DIMENSION; k++, j++) s += consulta[k]! * huellas[j]!; sale[i] = s; }
    return sale;
}

const mayores = (p: readonly number[], n: number) => p.map((_, i) => i).sort((a, b) => p[b]! - p[a]!).slice(0, n);
/** Los pasajes que vale la pena releer: diez por sentido y hasta cinco por palabras. */
export const candidatos = (sentido: readonly number[], porPalabras: readonly number[]): number[] => [...new Set([...mayores(sentido, 10), ...mayores(porPalabras, 5).filter((i) => porPalabras[i]! > 0)])];
/** La nota del que relee va de −10 a 10, y el parecido casi siempre entre 0,7 y 0,9: así pesan los dos. */
export const nota = (releido: number, sentido: number) => releido + 20 * sentido;

/**
 * Bajo esta nota, lo más probable es que el documento no lo diga. Se fijó con 100 preguntas y se comprobó con otras 198: con la respuesta en el
 * texto avisa de más en el 5 %, y con la respuesta sacada avisa en el 92 %.
 */
export const LO_DICE = 13.8;
