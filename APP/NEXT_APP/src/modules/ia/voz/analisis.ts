/**
 * Lo que «Voz» mide de una grabación, sin DOM: con la transcripción (cada palabra con su inicio y su fin, en segundos)
 * y el audio en mono. Son mediciones, no juicios sobre la persona: ritmo, pausas, muletillas, tono y volumen.
 *
 * Whisper suele omitir los «eh» y los «mmm»: las muletillas que cuenta son las que quedaron escritas.
 */
export interface Palabra { texto: string; inicio: number; fin: number }
export interface Pausa { inicio: number; fin: number }
export interface Muletilla { forma: string; veces: number }
export interface Tono { medianaHz: number; rangoSemitonos: number }
export interface Volumen { medianaDb: number; rangoDb: number }

export interface Analisis {
    /** Segundos de la grabación. */
    duracion: number;
    palabras: number;
    /** Palabras por minuto sobre el tiempo hablado (de la primera a la última palabra, sin las pausas). */
    ppm: number;
    pausas: Pausa[];
    muletillas: Muletilla[];
    tono: Tono | null;
    volumen: Volumen | null;
}

/** Una pausa: el silencio entre dos palabras desde este largo (s). */
export const PAUSA_MIN = 0.6;

/** El texto de una palabra, sin signos ni mayúsculas ni tildes («¿Qué» → «que»). */
const limpia = (t: string) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zñ]/g, "");
/** ¿La palabra termina en coma, puntos suspensivos o punto? (una muletilla suele quedar así: «este,»). */
const conCorte = (t: string) => /[,.…;:!?]+$/.test(t.trim());

export function pausas(lista: Palabra[], minimo = PAUSA_MIN): Pausa[] {
    const r: Pausa[] = [];
    for (let i = 1; i < lista.length; i++) {
        const inicio = lista[i - 1].fin, fin = lista[i].inicio;
        if (fin - inicio >= minimo) r.push({ inicio: redondear(inicio), fin: redondear(fin) });
    }
    return r;
}

const redondear = (x: number) => Math.round(x * 1000) / 1000;

/**
 * Las muletillas del español de Chile que se reconocen sin dudar: «eh», «mmm», «o sea», «cachai», «po», «como que»; y
 * «este» y «tipo» solo cuando van sueltos (seguidos de una coma, de una pausa, o «tipo» sin «de»), para no contar
 * «este libro» ni «qué tipo de libro».
 */
export function muletillas(lista: Palabra[]): Muletilla[] {
    const cuenta = new Map<string, number>();
    const sumar = (forma: string) => cuenta.set(forma, (cuenta.get(forma) ?? 0) + 1);
    const w = lista.map((p) => limpia(p.texto));
    for (let i = 0; i < lista.length; i++) {
        const x = w[i], siguiente = w[i + 1], hueco = i + 1 < lista.length ? lista[i + 1].inicio - lista[i].fin : Infinity;
        const suelta = conCorte(lista[i].texto) || hueco >= 0.25;
        if (/^(e+h+|e+m+|m+|e+h+m+|m+h+)$/.test(x)) sumar("eh / mm");
        else if (x === "o" && siguiente === "sea") sumar("o sea");
        else if (x === "cachai" || x === "cachay") sumar("cachai");
        else if (x === "po" || x === "pos") sumar("po");
        else if (x === "como" && siguiente === "que") sumar("como que");
        else if (x === "este" && suelta) sumar("este");
        else if (x === "tipo" && suelta && siguiente !== "de") sumar("tipo");
    }
    return [...cuenta].map(([forma, veces]) => ({ forma, veces })).sort((a, b) => b.veces - a.veces || a.forma.localeCompare(b.forma, "es"));
}

/** Tramos de 64 ms cada 32 ms (a 16 kHz: 1024 y 512 muestras). */
const tramos = (audio: Float32Array, hz: number) => {
    const largo = Math.round(hz * 0.064), paso = Math.round(hz * 0.032);
    const r: Float32Array[] = [];
    for (let i = 0; i + largo <= audio.length; i += paso) r.push(audio.subarray(i, i + largo));
    return r;
};
const rms = (x: Float32Array) => {
    let s = 0;
    for (let i = 0; i < x.length; i++) s += x[i] * x[i];
    return Math.sqrt(s / x.length);
};
const db = (x: number) => 20 * Math.log10(x);
const percentil = (ordenados: number[], p: number) => ordenados[Math.min(ordenados.length - 1, Math.max(0, Math.round(p * (ordenados.length - 1))))];
/** Los tramos que se miran para el tono: con más (unos 3 minutos), se reparten parejo por la grabación; la mediana no cambia y la página no se pega. */
const MAX_TRAMOS_TONO = 5600;
/** Bajo esto (dBFS) un tramo es silencio. */
const SILENCIO_DB = -50;

/** Cuánto se parece un tramo a sí mismo corrido en cada desfase de `de` a `a` (1 = igual); la energía de la parte corrida se lleva de un desfase al siguiente. */
function parecido(t: Float32Array, n: number, de: number, a: number): Float32Array {
    const r = new Float32Array(a - de + 1);
    let base = 0, e = 0;
    for (let i = 0; i < n; i++) { base += t[i] * t[i]; e += t[i + de] * t[i + de]; }
    for (let lag = de; lag <= a; lag++) {
        let s = 0;
        for (let i = 0; i < n; i++) s += t[i] * t[i + lag];
        r[lag - de] = s / Math.sqrt(base * e || 1);
        e = Math.max(0, e - t[lag] * t[lag] + (lag < a ? t[lag + n] * t[lag + n] : 0));
    }
    return r;
}

/** La búsqueda gruesa va con una de cada cuatro muestras (el promedio de las cuatro): dieciséis veces menos cuentas. */
const GRUESO = 4;

/**
 * El tono de la voz: la frecuencia fundamental de cada tramo con sonido, por autocorrelación normalizada entre 70 y
 * 400 Hz (el rango de la voz hablada), con interpolación parabólica del pico. Los picos se buscan a grandes rasgos y se
 * afinan con todas las muestras. Devuelve la mediana y el rango entre los percentiles 10 y 90, en semitonos. Sin tramos con voz, null.
 */
export function tonoDe(audio: Float32Array, hz: number): Tono | null {
    const minLag = Math.floor(hz / 400), maxLag = Math.ceil(hz / 70), de = Math.floor(minLag / GRUESO) - 1, a = Math.ceil(maxLag / GRUESO) + 1;
    const f0: number[] = [];
    const todos = tramos(audio, hz), salto = Math.max(1, todos.length / MAX_TRAMOS_TONO), chico = new Float32Array(Math.floor(Math.round(hz * 0.064) / GRUESO));
    for (let k = 0; k < todos.length; k += salto) {
        const t = todos[Math.floor(k)];
        if (db(rms(t)) < SILENCIO_DB + 10) continue;
        const n = t.length - maxLag - 1;
        if (n <= 0) continue;
        for (let i = 0; i < chico.length; i++) { let s = 0; for (let j = 0; j < GRUESO; j++) s += t[i * GRUESO + j]; chico[i] = s / GRUESO; }
        const vista = parecido(chico, chico.length - a, de, a);
        /** El pico con todas las muestras, cerca de un desfase grueso: [desfase afinado, parecido]. */
        const afinar = (g: number): [number, number] | null => {
            const i0 = Math.max(minLag, g * GRUESO - GRUESO), i1 = Math.min(maxLag, g * GRUESO + GRUESO), c = parecido(t, n, i0 - 1, i1 + 1);
            let m = 1;
            for (let i = 2; i < c.length - 1; i++) if (c[i] > c[m]) m = i;
            if (c[m] < c[m - 1] || c[m] < c[m + 1]) return null;
            const curva = c[m - 1] - 2 * c[m] + c[m + 1];
            return [i0 - 1 + m + (curva === 0 ? 0 : (0.5 * (c[m - 1] - c[m + 1])) / curva), c[m]];
        };
        const picos: number[] = [];
        for (let i = 1; i < vista.length - 1; i++) if (vista[i] >= vista[i - 1] && vista[i] >= vista[i + 1]) picos.push(i);
        if (!picos.length) continue;
        const alto = picos.reduce((x, y) => (vista[y] > vista[x] ? y : x)), tope = afinar(de + alto);
        if (!tope || tope[1] < 0.6) continue;
        // El primer pico alto evita confundir la fundamental con su subarmónico.
        let mejor = tope;
        for (const i of picos) {
            if (i >= alto) break;
            const p = vista[i] >= 0.8 * vista[alto] ? afinar(de + i) : null;
            if (p && p[1] >= 0.9 * tope[1]) { mejor = p; break; }
        }
        f0.push(hz / mejor[0]);
    }
    if (f0.length < 5) return null;
    f0.sort((x, y) => x - y);
    const p10 = percentil(f0, 0.1), p90 = percentil(f0, 0.9);
    return { medianaHz: Math.round(percentil(f0, 0.5) * 10) / 10, rangoSemitonos: Math.round(12 * Math.log2(p90 / p10) * 10) / 10 };
}

/** El volumen: la mediana y el rango (percentiles 10 a 90) del nivel de los tramos con sonido, en dBFS. */
export function volumenDe(audio: Float32Array, hz: number): Volumen | null {
    const niveles = tramos(audio, hz).map((t) => db(rms(t))).filter((x) => x > SILENCIO_DB).sort((a, b) => a - b);
    if (niveles.length < 3) return null;
    return {
        medianaDb: Math.round(percentil(niveles, 0.5) * 10) / 10,
        rangoDb: Math.round((percentil(niveles, 0.9) - percentil(niveles, 0.1)) * 10) / 10,
    };
}

export function analizar(lista: Palabra[], audio: Float32Array, hz: number): Analisis {
    const ps = pausas(lista);
    let hablado = 0;
    if (lista.length > 0) {
        hablado = lista[lista.length - 1].fin - lista[0].inicio - ps.reduce((s, p) => s + (p.fin - p.inicio), 0);
    }
    return {
        duracion: Math.round((audio.length / hz) * 100) / 100,
        palabras: lista.length,
        ppm: hablado > 0 ? Math.round((lista.length / hablado) * 60) : 0,
        pausas: ps,
        muletillas: muletillas(lista),
        tono: tonoDe(audio, hz),
        volumen: volumenDe(audio, hz),
    };
}

/** «00:01:02,345». */
const tiempoSrt = (s: number) => {
    const ms = Math.round(s * 1000);
    const h = Math.floor(ms / 3_600_000), m = Math.floor((ms % 3_600_000) / 60_000), seg = Math.floor((ms % 60_000) / 1000);
    const d = (n: number, k = 2) => String(n).padStart(k, "0");
    return `${d(h)}:${d(m)}:${d(seg)},${d(ms % 1000, 3)}`;
};

/** Quién dijo cada palabra, para ponerle nombre a los subtítulos. */
export interface Voces { quien: number[]; nombres: string[] }

/** Subtítulos SRT: una línea por frase, cortando en las pausas, al final de una oración, cada 8 palabras o cuando habla otra persona. */
export function srt(lista: Palabra[], voces?: Voces): string {
    const bloques: { quien: string; palabras: Palabra[] }[] = [];
    let actual: Palabra[] = [];
    lista.forEach((p, i) => {
        actual.push(p);
        const siguiente = lista[i + 1];
        const corta = !siguiente || siguiente.inicio - p.fin >= PAUSA_MIN || /[.!?…]$/.test(p.texto.trim()) || actual.length >= 8 || (voces && voces.quien[i + 1] !== voces.quien[i]);
        if (corta) { bloques.push({ quien: voces ? `${voces.nombres[voces.quien[i]]}: ` : "", palabras: actual }); actual = []; }
    });
    return bloques.map(({ quien, palabras: b }, i) => `${i + 1}\n${tiempoSrt(b[0].inicio)} --> ${tiempoSrt(b[b.length - 1].fin)}\n${quien}${b.map((p) => p.texto.trim()).join(" ")}\n`).join("\n");
}

/** La conversación escrita, con el nombre y el minuto en que parte cada turno. */
export function textoPorTurnos(lista: Palabra[], turnos: { quien: number; inicio: number; desde: number; hasta: number }[], nombres: string[]): string {
    const minuto = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
    return turnos.map((t) => `${nombres[t.quien]} (${minuto(t.inicio)})\n${lista.slice(t.desde, t.hasta).map((p) => p.texto.trim()).join(" ")}\n`).join("\n");
}

/** Whisper lee de a 30 s: se le dan trozos de hasta 28 s cortados en el momento más callado de los últimos 10, para no partir palabras. */
export function trozos(audio: Float32Array, hz: number): [number, number][] {
    const maximo = 28 * hz, minimo = 18 * hz, cuadro = Math.round(hz * 0.2), paso = Math.round(hz * 0.05), r: [number, number][] = [];
    let de = 0;
    while (audio.length - de > maximo) {
        let mejor = de + maximo, menos = Infinity;
        for (let o = de + minimo; o + cuadro <= de + maximo; o += paso) { const e = rms(audio.subarray(o, o + cuadro)); if (e < menos) { menos = e; mejor = o + (cuadro >> 1); } }
        r.push([de, mejor]); de = mejor;
    }
    r.push([de, audio.length]);
    return r;
}
