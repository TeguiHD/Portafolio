/**
 * Lo que «Trino» hace con el audio antes y después del modelo (Perch v2 podado a las aves y anfibios de Chile, en
 * public/ia/trino.worker.js). Sin DOM: lo usan el componente y sus pruebas.
 *
 * Medido con 194 grabaciones de Chile subidas a iNaturalist después de que se publicó el modelo (83 especies): sin la
 * región acierta a la primera el 74 % y entre las tres primeras el 87 %; con la región, 76 % y 89 %.
 */
export const HZ = 32000;
/** El modelo escucha de a 5 segundos. */
export const VENTANA = 5 * HZ;
export const SALTO = VENTANA / 2;
export const MAX_S = 60;
/** Por debajo de este puntaje (el más alto entre las aves) no se oye un ave con claridad: el ruido y la voz quedan bajo 6,2. */
export const UMBRAL = 6.5;
/** Cuánto pesa lo que se ha registrado en la zona: 0,3 fue lo que mejor anduvo en la medición. */
const PESO_PREVIA = 0.3;
/** Una ventana cuyo máximo no llega a esto (unos −50 dB) es silencio: normalizarla solo agrandaría el ruido. */
const SILENCIO = 0.003;

export interface DatosAves {
    regiones: string[];
    /** n: nombre científico; c: nombre común; t: registros en Chile; r: por región, en el orden de `regiones`; a: anfibio. */
    especies: { n: string; c: string; t: number; r: number[]; a?: 1 }[];
    /** Los sonidos que no son animales silvestres (voz, perro, lluvia...), en el orden de sus salidas, después de las especies. */
    sonidos: string[];
}
export interface Ventana { desde: number; datos: Float32Array }
export interface Especie { i: number; nombre: string; cientifico: string; p: number; anfibio: boolean }
export interface Lectura {
    /** Si alguna ventana pasó el umbral. Si no, `especies` dice solo a qué se parece más. */
    claro: boolean;
    especies: Especie[];
    /** El sonido que más se oye, si se oye alguno (voz, tráfico, lluvia...). */
    sonido: string | null;
    /** En qué tramos canta cada especie (solo las ventanas que pasan el umbral). */
    momentos: { desde: number; hasta: number; nombre: string }[];
}

/** Ventanas de 5 segundos cada 2,5, llevadas a un máximo de 0,25 como en el entrenamiento de Perch. */
export function ventanas(audio: Float32Array): Ventana[] {
    const sale: Ventana[] = [];
    const largo = Math.max(audio.length, VENTANA);
    for (let de = 0; de + VENTANA <= largo; de += SALTO) {
        const datos = new Float32Array(VENTANA);
        datos.set(audio.subarray(de, Math.min(audio.length, de + VENTANA)));
        let pico = 0;
        for (const x of datos) pico = Math.max(pico, Math.abs(x));
        if (pico < SILENCIO) continue;
        for (let i = 0; i < VENTANA; i++) datos[i] *= 0.25 / pico;
        sale.push({ desde: de / HZ, datos });
    }
    return sale;
}

/** 0,3 · log de la proporción de registros de cada especie, en la región o en todo Chile. */
export function previa(d: DatosAves, region: number | null): Float32Array {
    const n = d.especies.map((e) => (region === null ? e.t : e.r[region] ?? 0)), total = n.reduce((a, b) => a + b, 0) || 1;
    return Float32Array.from(n, (x) => PESO_PREVIA * Math.log((x + 1) / total));
}

export const confianza = (p: number) => (p >= 0.85 ? "Casi seguro" : p >= 0.6 ? "Probable" : "Puede ser");

/** De los puntajes del modelo (uno por ventana) a las especies más probables, el sonido de fondo y la línea de tiempo. */
export function leer(logits: Float32Array[], d: DatosAves, region: number | null, desdes = logits.map((_, k) => (k * SALTO) / HZ)): Lectura {
    const nb = d.especies.length, pr = previa(d, region), mayor = new Float32Array(nb).fill(-Infinity);
    let sonido = -1, mejorSonido = 3, claro = false;
    const momentos: Lectura["momentos"] = [];
    logits.forEach((l, k) => {
        let tope = -Infinity, cual = 0;
        for (let i = 0; i < nb; i++) {
            mayor[i] = Math.max(mayor[i], l[i]);
            if (l[i] > tope) tope = l[i];
            if (l[i] + pr[i] > l[cual] + pr[cual]) cual = i;
        }
        for (let j = 0; j < d.sonidos.length; j++) if (l[nb + j] > mejorSonido) { mejorSonido = l[nb + j]; sonido = j; }
        if (tope < UMBRAL) return;
        claro = true;
        const nombre = d.especies[cual].c || d.especies[cual].n, ultimo = momentos.at(-1);
        if (ultimo?.nombre === nombre && desdes[k] <= ultimo.hasta) ultimo.hasta = desdes[k] + VENTANA / HZ;
        else momentos.push({ desde: desdes[k], hasta: desdes[k] + VENTANA / HZ, nombre });
    });
    // Probabilidad: softmax de lo más alto de cada especie más su previa (medido: calza con el acierto real).
    const p = Array.from(mayor, (x, i) => x + pr[i]), mx = Math.max(...p), ex = p.map((x) => Math.exp(x - mx)), s = ex.reduce((a, b) => a + b, 0);
    const especies = ex.map((x, i) => ({ i, nombre: d.especies[i].c || d.especies[i].n, cientifico: d.especies[i].n, p: x / s, anfibio: !!d.especies[i].a }))
        .sort((a, b) => b.p - a.p).slice(0, 5);
    return { claro, especies, sonido: sonido >= 0 ? d.sonidos[sonido] : null, momentos };
}
