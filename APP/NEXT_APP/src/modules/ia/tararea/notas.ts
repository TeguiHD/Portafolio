/**
 * «Tararea», la parte sin modelo: cortar el audio en las ventanas que espera basic-pitch, juntar sus salidas, pasar las
 * activaciones a notas, dejar una nota a la vez (una voz no canta acordes), nombrarlas en solfeo, estimar la tonalidad y
 * escribir el MIDI.
 *
 * Las ventanas, el desenvolver, los tiempos y el paso de activaciones a notas son una traducción de basic-pitch
 * (Spotify, Apache-2.0: basic_pitch/inference.py y note_creation.py, v0.4.0), con sus mismos valores por omisión.
 */
export const HZ = 22_050;
const SALTO_FFT = 256;
/** Muestras por ventana: 2 s menos un salto. */
export const MUESTRAS = HZ * 2 - SALTO_FFT;
/** Cuadros por ventana a la salida del modelo, y por segundo. */
const CUADROS = 172;
const CPS = Math.floor(HZ / SALTO_FFT);
const TRASLAPE = 30;
const LARGO_TRASLAPE = TRASLAPE * SALTO_FFT;
const PASO = MUESTRAS - LARGO_TRASLAPE;
/** 88 teclas desde La0 (MIDI 21). */
const TECLAS = 88;
const MIDI_BASE = 21;

/** Una nota en segundos (o, a la salida de notasDe, en cuadros). `fuerza` es la activación media, de 0 a 1. */
export interface Nota { inicio: number; fin: number; midi: number; fuerza: number }

/** El audio (mono, 22 050 Hz) en ventanas de MUESTRAS, con medio traslape de ceros al inicio y la última completada con ceros. */
export function ventanas(audio: Float32Array): Float32Array[] {
    const con = new Float32Array(audio.length + LARGO_TRASLAPE / 2);
    con.set(audio, LARGO_TRASLAPE / 2);
    const vs: Float32Array[] = [];
    for (let i = 0; i < con.length; i += PASO) {
        const v = new Float32Array(MUESTRAS);
        v.set(con.subarray(i, i + MUESTRAS));
        vs.push(v);
    }
    return vs;
}

/** Las salidas de cada ventana (CUADROS × ancho) en una sola matriz, sin la mitad del traslape por lado y al largo del audio. */
export function desenvolver(salidas: Float32Array[], largo: number, ancho = TECLAS): Float32Array {
    const quitar = TRASLAPE / 2, utiles = CUADROS - 2 * quitar;
    const total = Math.min(salidas.length * utiles, Math.floor(largo * (CPS / HZ)));
    const m = new Float32Array(total * ancho);
    for (let k = 0; k < salidas.length; k++) {
        const desde = k * utiles;
        if (desde >= total) break;
        const n = Math.min(utiles, total - desde);
        m.set(salidas[k].subarray(quitar * ancho, (quitar + n) * ancho), desde * ancho);
    }
    return m;
}

/** El segundo de cada cuadro, con la corrección entre ventanas de basic-pitch (incluido su número mágico). */
export function cuadroATiempo(i: number): number {
    const desfase = (SALTO_FFT / HZ) * (CUADROS - MUESTRAS / SALTO_FFT) + 0.0018;
    return (i * SALTO_FFT) / HZ - desfase * Math.floor(i / CUADROS);
}

export interface OpcionesNotas {
    umbralInicio?: number;
    umbralCuadro?: number;
    /** En cuadros: 11 son ~128 ms. */
    largoMin?: number;
    /** El registro que se considera, en MIDI (por omisión, de Do2 a Do6: el de una voz que tararea). */
    midiMin?: number;
    midiMax?: number;
    tolerancia?: number;
    /** Sumar inicios inferidos de las subidas de energía (basic-pitch lo hace por omisión). */
    inferir?: boolean;
}

/**
 * Las notas desde las activaciones de nota y de inicio (n cuadros × 88): `output_to_notes_polyphonic` de basic-pitch, con
 * los inicios inferidos de los saltos de energía y el truco de Melodia. Los tiempos van en cuadros.
 */
export function notasDe(cuadros: Float32Array, inicios: Float32Array, n: number, op: OpcionesNotas = {}): Nota[] {
    const { umbralInicio = 0.5, umbralCuadro = 0.3, largoMin = 11, midiMin = 36, midiMax = 84, tolerancia = 11, inferir = true } = op;
    const F = TECLAS, fMin = Math.max(0, midiMin - MIDI_BASE), fMax = Math.min(F - 1, midiMax - MIDI_BASE);
    const en = (t: number, f: number) => t * F + f;
    const frames = cuadros.slice(0, n * F), onsets = inicios.slice(0, n * F);
    for (let t = 0; t < n; t++) for (let f = 0; f < F; f++) if (f < fMin || f > fMax) { frames[en(t, f)] = 0; onsets[en(t, f)] = 0; }

    // Inicios inferidos: la menor de las subidas a 1 y 2 cuadros, reescalada al máximo de los inicios del modelo.
    let maxOnset = 0, maxDif = 0;
    const dif = new Float32Array(n * F);
    for (let t = 2; t < n; t++) {
        for (let f = 0; f < F; f++) {
            const d = Math.max(0, Math.min(frames[en(t, f)] - frames[en(t - 1, f)], frames[en(t, f)] - frames[en(t - 2, f)]));
            dif[en(t, f)] = d;
            if (d > maxDif) maxDif = d;
        }
    }
    for (let i = 0; i < onsets.length; i++) if (onsets[i] > maxOnset) maxOnset = onsets[i];
    if (inferir && maxDif > 0) for (let i = 0; i < onsets.length; i++) onsets[i] = Math.max(onsets[i], (maxOnset * dif[i]) / maxDif);

    // Picos en el tiempo sobre el umbral, de atrás hacia adelante (como basic-pitch).
    const picos: [number, number][] = [];
    for (let t = n - 2; t >= 1; t--) {
        for (let f = F - 1; f >= 0; f--) {
            const v = onsets[en(t, f)];
            if (v >= umbralInicio && v > onsets[en(t - 1, f)] && v > onsets[en(t + 1, f)]) picos.push([t, f]);
        }
    }

    const resto = frames.slice();
    const media = (a: number, b: number, f: number) => { let s = 0; for (let t = a; t < b; t++) s += frames[en(t, f)]; return s / Math.max(1, b - a); };
    const apagar = (t: number, f: number) => {
        resto[en(t, f)] = 0;
        if (f < F - 1) resto[en(t, f + 1)] = 0;
        if (f > 0) resto[en(t, f - 1)] = 0;
    };
    const notas: Nota[] = [];
    for (const [ini, f] of picos) {
        if (ini >= n - 1) continue;
        let i = ini + 1, k = 0;
        while (i < n - 1 && k < tolerancia) { k = resto[en(i, f)] < umbralCuadro ? k + 1 : 0; i++; }
        i -= k;
        if (i - ini <= largoMin) continue;
        for (let t = ini; t < i; t++) apagar(t, f);
        notas.push({ inicio: ini, fin: i, midi: f + MIDI_BASE, fuerza: media(ini, i, f) });
    }

    // Melodia: la energía que quedó sin inicio, de la más fuerte a la más débil. Como solo se apaga (a 0), el máximo de lo
    // que queda es siempre el siguiente de esta lista que siga encendido.
    const candidatos: number[] = [];
    for (let i = 0; i < resto.length; i++) if (resto[i] > umbralCuadro) candidatos.push(i);
    candidatos.sort((a, b) => resto[b] - resto[a] || a - b);
    for (const c of candidatos) {
        if (resto[c] <= umbralCuadro) continue;
        const medio = Math.floor(c / F), f = c % F;
        resto[c] = 0;
        let i = medio + 1, k = 0;
        while (i < n - 1 && k < tolerancia) { k = resto[en(i, f)] < umbralCuadro ? k + 1 : 0; apagar(i, f); i++; }
        const fin = i - 1 - k;
        i = medio - 1; k = 0;
        while (i > 0 && k < tolerancia) { k = resto[en(i, f)] < umbralCuadro ? k + 1 : 0; apagar(i, f); i--; }
        const ini = i + 1 + k;
        if (fin - ini <= largoMin) continue;
        notas.push({ inicio: ini, fin, midi: f + MIDI_BASE, fuerza: media(ini, fin, f) });
    }
    return notas.sort((a, b) => a.inicio - b.inicio || a.midi - b.midi);
}

/** Las notas de notasDe, en segundos. */
export const aSegundos = (ns: Nota[]): Nota[] => ns.map((x) => ({ ...x, inicio: cuadroATiempo(x.inicio), fin: cuadroATiempo(x.fin) }));

/** Una nota a la vez: en cada momento suena la más fuerte; lo que queda más corto que `minimo` segundos se descarta. */
export function monofonica(ns: Nota[], minimo = 0.06): Nota[] {
    // Se recorre el tiempo por tramos entre todos los inicios y fines: en cada tramo suena solo la nota más fuerte de las
    // que están sonando. Tramos seguidos de la misma nota se juntan; así nunca quedan dos notas a la vez.
    const bordes = [...new Set(ns.flatMap((n) => [n.inicio, n.fin]))].sort((a, b) => a - b);
    const salida: Nota[] = [];
    let ultima: { nota: Nota; pieza: Nota } | null = null;
    for (let k = 0; k + 1 < bordes.length; k++) {
        const a = bordes[k], b = bordes[k + 1];
        let mejor: Nota | null = null;
        for (const n of ns) if (n.inicio <= a && n.fin >= b && (!mejor || n.fuerza > mejor.fuerza)) mejor = n;
        if (!mejor) { ultima = null; continue; }
        if (ultima && ultima.nota === mejor && ultima.pieza.fin === a) ultima.pieza.fin = b;
        else {
            const pieza: Nota = { ...mejor, inicio: a, fin: b };
            salida.push(pieza);
            ultima = { nota: mejor, pieza };
        }
    }
    return salida.filter((x) => x.fin - x.inicio >= minimo);
}

/** El nivel (RMS) del audio entre dos segundos. */
function nivel(audio: Float32Array, hz: number, desde: number, hasta: number) {
    const a = Math.max(0, Math.floor(desde * hz)), b = Math.min(audio.length, Math.ceil(hasta * hz));
    let s = 0;
    for (let i = a; i < b; i++) s += audio[i] * audio[i];
    return b > a ? Math.sqrt(s / (b - a)) : 0;
}

/**
 * Dos notas iguales y pegadas son una sola si la voz no se cortó entre ellas: el modelo a veces parte una nota larga
 * (con vibrato, por ejemplo). Se mira el nivel en tramos de 20 ms alrededor del corte contra el de cada nota.
 */
export function unirSinPausa(ns: Nota[], audio: Float32Array, hz: number): Nota[] {
    const salida: Nota[] = [];
    for (const x of ns) {
        const a = salida.at(-1);
        if (a && a.midi === x.midi && x.inicio - a.fin < 0.05) {
            let valle = Infinity;
            for (let t = a.fin - 0.05; t <= x.inicio + 0.05; t += 0.01) valle = Math.min(valle, nivel(audio, hz, t, t + 0.02));
            const cuerpo = Math.min(nivel(audio, hz, a.inicio, a.fin), nivel(audio, hz, x.inicio, x.fin));
            if (valle > 0.5 * cuerpo) {
                const da = a.fin - a.inicio, dx = x.fin - x.inicio;
                salida[salida.length - 1] = { inicio: a.inicio, fin: x.fin, midi: a.midi, fuerza: (a.fuerza * da + x.fuerza * dx) / (da + dx) };
                continue;
            }
        }
        salida.push({ ...x });
    }
    return salida;
}

/** Negras por minuto: la mediana de la distancia entre inicios, llevada a 70–160 doblando o partiendo. null con muy pocas notas. */
export function tempo(ns: Nota[]): number | null {
    const d = ns.slice(1).map((x, k) => x.inicio - ns[k].inicio).filter((x) => x > 0.12 && x < 2.5).sort((a, b) => a - b);
    if (d.length < 3) return null;
    let bpm = 60 / d[Math.floor(d.length / 2)];
    while (bpm < 70) bpm *= 2;
    while (bpm > 160) bpm /= 2;
    return Math.round(bpm);
}

const SOLFEO = ["Do", "Do♯", "Re", "Re♯", "Mi", "Fa", "Fa♯", "Sol", "Sol♯", "La", "La♯", "Si"];

/** «Do4» para MIDI 60 (el Do central), «La4» para 69. */
export const nombreNota = (midi: number) => `${SOLFEO[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;

// Perfiles de Krumhansl y Kessler (1982): cuánto pesa cada grado en una tonalidad mayor y en una menor.
const MAYOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MENOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

function correlacion(a: number[], b: number[]) {
    const ma = a.reduce((s, x) => s + x, 0) / a.length, mb = b.reduce((s, x) => s + x, 0) / b.length;
    let num = 0, da = 0, db = 0;
    for (let i = 0; i < a.length; i++) { num += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2; }
    return da && db ? num / Math.sqrt(da * db) : 0;
}

/** La tonalidad más probable (algoritmo de Krumhansl-Schmuckler, con la duración de cada nota); null si hay muy pocas notas. */
export function tonalidad(ns: Nota[]): { nombre: string; correlacion: number } | null {
    const peso = new Array<number>(12).fill(0);
    for (const x of ns) peso[x.midi % 12] += x.fin - x.inicio;
    if (peso.filter((p) => p > 0).length < 3) return null;
    let mejor = { nombre: "", correlacion: -Infinity };
    for (let t = 0; t < 12; t++) {
        for (const [perfil, modo] of [[MAYOR, "mayor"], [MENOR, "menor"]] as const) {
            const r = correlacion(peso, peso.map((_, i) => perfil[(i - t + 12) % 12]));
            if (r > mejor.correlacion) mejor = { nombre: `${SOLFEO[t]} ${modo}`, correlacion: r };
        }
    }
    return mejor;
}

/** Un archivo MIDI estándar (formato 0, una pista, 480 pulsos por negra) con las notas y el tempo dado. */
export function archivoMidi(ns: Nota[], bpm = 120): Uint8Array<ArrayBuffer> {
    const PPQ = 480;
    const pulso = (s: number) => Math.max(0, Math.round((s * bpm * PPQ) / 60));
    const eventos: { t: number; orden: number; bytes: number[] }[] = [];
    for (const x of ns) {
        const vel = Math.max(1, Math.min(127, Math.round(40 + x.fuerza * 87)));
        const a = pulso(x.inicio), b = Math.max(a + 1, pulso(x.fin));
        eventos.push({ t: a, orden: 1, bytes: [0x90, x.midi, vel] }, { t: b, orden: 0, bytes: [0x80, x.midi, 0] });
    }
    eventos.sort((p, q) => p.t - q.t || p.orden - q.orden);
    const vlq = (v: number) => {
        const out = [v & 0x7f];
        while ((v >>= 7)) out.unshift((v & 0x7f) | 0x80);
        return out;
    };
    const mpqn = Math.round(60_000_000 / bpm);
    const pista: number[] = [0, 0xff, 0x51, 0x03, (mpqn >> 16) & 0xff, (mpqn >> 8) & 0xff, mpqn & 0xff, 0, 0xc0, 0];
    let antes = 0;
    for (const e of eventos) { pista.push(...vlq(e.t - antes), ...e.bytes); antes = e.t; }
    pista.push(0, 0xff, 0x2f, 0x00);
    const n = pista.length;
    return new Uint8Array([
        0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, (PPQ >> 8) & 0xff, PPQ & 0xff,
        0x4d, 0x54, 0x72, 0x6b, (n >>> 24) & 0xff, (n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff,
        ...pista,
    ]);
}
