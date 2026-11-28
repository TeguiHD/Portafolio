/**
 * Síntesis de los sonidos del escritorio, sin archivos y sin DOM: cada función devuelve las muestras (mono, -1 a 1) y el
 * reproductor (sonido.ts) las pasa a un AudioBuffer. Al no depender del navegador, las pruebas miden el sonido en Node.
 *
 * El clic «Mouse» imita un microinterruptor de mouse: el roce del dedo, un golpe seco con la energía entre 5 y 11 kHz, un
 * golpe sordo grave muy por debajo, los rebotes del resorte y la resonancia de la carcasa. Es el clic de bait.cl que le
 * gusta al dueño: el 28-11 se ajustaron los parámetros de este modelo contra sus medidas (bandas de tercio de octava y
 * envolvente en ventanas de 1 ms). La grabación no se usa ni se copia: el sonido sale de modos y ruido al azar.
 */
export type TipoClic = "mouse" | "silencioso" | "retro";
export type Fase = "presionar" | "soltar";

/** Forma del espectro: nivel en dB por frecuencia (Hz), interpolado en escala logarítmica. */
type Perfil = [number, number][];

interface Receta {
    /** Dónde caen los modos (Hz) y cuánto pesa cada frecuencia. */
    desde: number; hasta: number; perfil: Perfil; modos: number;
    /** Caída de cada modo (s), entre estos dos valores. */
    caida: [number, number];
    /** Golpes sordos graves: frecuencia (Hz), amplitud relativa a los modos y caída (s). */
    sordos: [number, number, number][];
    /** Rebotes del resorte: [segundos después del golpe, amplitud relativa]. */
    rebotes: [number, number][];
    /** Pico final de la muestra. */
    pico: number;
    /** Roce del dedo antes del golpe: [duración (s), nivel (dB) respecto del golpe]. */
    previo?: [number, number];
    /** Resonancia de la carcasa después del golpe: [amplitud, caída (s)]. */
    cola?: [number, number];
    /** Amplitud del filo de ruido de cada golpe (1,1 si no se dice). Con `previo` o `cola`, el ruido va más filtrado. */
    filo?: number;
}

const RECETAS: Record<TipoClic, Record<Fase, Receta>> = {
    mouse: {
        // Ajustado el 28-11 contra las medidas del clic de bait.cl (bandas de tercio de octava y envolvente en ventanas de
        // 1 ms, cuatro semillas): roce previo, golpe, rebotes y cola. Son parámetros de este modelo, no la grabación.
        presionar: {
            desde: 2400, hasta: 12000, modos: 32, caida: [0.0027, 0.0038],
            perfil: [[2500, -45], [3150, -45], [4000, -24.0], [5000, -10.6], [6300, -8.9], [8000, -5.6], [10000, 0], [12500, -45], [16000, -24.6]],
            sordos: [[85, 0.112, 0.012]],
            rebotes: [[0.0024, 0.182], [0.0093, 0.032], [0.0178, 0.029], [0.0266, 0.02]], pico: 0.95,
            previo: [0.0062, -13.7], cola: [0.0001, 0.0005], filo: 0.0,
        },
        soltar: {
            desde: 2400, hasta: 11500, modos: 32, caida: [0.0033, 0.0031],
            perfil: [[2500, -45], [3150, -45], [4000, -41.8], [5000, -23.3], [6300, -18.3], [8000, -15.9], [10000, 0], [12500, -45], [16000, -17.4]],
            sordos: [[85, 0.097, 0.012]],
            rebotes: [[0.0036, 0.101], [0.0103, 0.042], [0.008, 0.038], [0.0212, 0.03]], pico: 0.62,
            previo: [0.007, -10.1], cola: [0.0053, 0.0039], filo: 0.0,
        },
    },
    silencioso: {
        presionar: {
            desde: 600, hasta: 6000, modos: 12, caida: [0.0015, 0.0035],
            perfil: [[1000, -6], [1600, 0], [2500, -3], [4000, -12], [6400, -24]],
            sordos: [[95, 0.3, 0.009]], rebotes: [], pico: 0.6,
        },
        soltar: {
            desde: 800, hasta: 6000, modos: 10, caida: [0.0012, 0.003],
            perfil: [[1000, -8], [1800, 0], [2800, -3], [4000, -12], [6400, -24]],
            sordos: [[110, 0.26, 0.008]], rebotes: [], pico: 0.42,
        },
    },
    retro: {
        presionar: {
            desde: 1400, hasta: 9000, modos: 16, caida: [0.0012, 0.0028],
            perfil: [[1600, -12], [2500, -4], [3200, 0], [4000, -2], [5000, -6], [6400, -12], [8000, -20]],
            sordos: [[85, 0.11, 0.012]], rebotes: [[0.011, 0.12]], pico: 0.85,
        },
        soltar: {
            desde: 1600, hasta: 9500, modos: 14, caida: [0.001, 0.0024],
            perfil: [[1600, -14], [2500, -6], [3600, 0], [4500, -2], [5600, -6], [7000, -12], [8000, -20]],
            sordos: [[95, 0.09, 0.009]], rebotes: [[0.009, 0.1]], pico: 0.58,
        },
    },
};

/** Generador con semilla (mulberry32): la misma semilla da el mismo sonido. */
function azar(semilla: number): () => number {
    let a = (semilla >>> 0) || 1;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function nivel(perfil: Perfil, f: number): number {
    if (f <= perfil[0][0]) return perfil[0][1];
    const ultimo = perfil[perfil.length - 1];
    if (f >= ultimo[0]) return ultimo[1];
    for (let i = 1; i < perfil.length; i++) {
        const [f1, d1] = perfil[i - 1], [f2, d2] = perfil[i];
        if (f <= f2) return d1 + ((d2 - d1) * Math.log(f / f1)) / Math.log(f2 / f1);
    }
    return ultimo[1];
}

/** Suma un modo amortiguado (seno que se apaga) desde la muestra `ini`. */
function modo(y: Float32Array, sr: number, ini: number, f: number, amp: number, caida: number, fase = 0) {
    const fin = Math.min(y.length, ini + Math.ceil(caida * 9 * sr));
    const w = (2 * Math.PI * f) / sr, k = Math.exp(-1 / (caida * sr)), subida = 1 - Math.exp(-1 / (0.00025 * sr));
    let env = amp, entrada = 0;
    for (let n = ini; n < fin; n++) {
        entrada += (1 - entrada) * subida; // subida de 0,25 ms: el filo lo pone el chasquido, no el arranque de cada modo
        y[n] += env * entrada * Math.sin(w * (n - ini) + fase);
        env *= k;
    }
}

/** Ruido muy corto y filtrado hacia los agudos: el filo del golpe. */
function chasquido(y: Float32Array, sr: number, ini: number, amp: number, caida: number, r: () => number) {
    const fin = Math.min(y.length, ini + Math.ceil(caida * 8 * sr));
    let a1 = 0, a2 = 0, bajo = 0, env = amp;
    const k = Math.exp(-1 / (caida * sr)), alfa = 1 - Math.exp((-2 * Math.PI * 10000) / sr);
    for (let n = ini; n < fin; n++) {
        const blanco = r() * 2 - 1;
        // Segunda diferencia (paso alto, para no ensuciar los medios) y un paso bajo a 10 kHz (para no chirriar).
        bajo += alfa * ((blanco - 2 * a1 + a2) / 4 - bajo);
        y[n] += bajo * env;
        a2 = a1; a1 = blanco;
        env *= k;
    }
}

/**
 * Ruido entre los medios y los 8 kHz, con la envolvente que se le dé: el roce antes del golpe, el filo y la cola del clic
 * de mouse. Lleva dos pasos bajos a 8 kHz: con uno solo quedaba demasiado sobre 11 kHz y el clic chirriaba.
 */
function ruidoSuave(y: Float32Array, sr: number, ini: number, fin: number, env: (n: number) => number, r: () => number) {
    let a1 = 0, a2 = 0, b1 = 0, b2 = 0;
    const alfa = 1 - Math.exp((-2 * Math.PI * 8000) / sr);
    for (let n = Math.max(0, ini); n < Math.min(y.length, fin); n++) {
        const blanco = r() * 2 - 1;
        b1 += alfa * ((blanco - 2 * a1 + a2) / 4 - b1);
        b2 += alfa * (b1 - b2);
        y[n] += 2 * b2 * env(n);
        a2 = a1; a1 = blanco;
    }
}

function normalizar(y: Float32Array, pico: number): Float32Array {
    let m = 0;
    for (let i = 0; i < y.length; i++) m = Math.max(m, Math.abs(y[i]));
    if (m > 0) for (let i = 0; i < y.length; i++) y[i] *= pico / m;
    return y;
}

/**
 * Un golpe de modos al azar dentro del perfil, más su filo de ruido. Las frecuencias se sortean con la forma del perfil
 * (se acepta cada una con probabilidad igual a su potencia): así el espectro sigue al perfil aunque haya pocos modos.
 */
function golpe(y: Float32Array, sr: number, ini: number, receta: Receta, amp: number, r: () => number) {
    const { desde, hasta, perfil, modos, caida } = receta;
    if (receta.previo || receta.cola) {
        // Una frecuencia por tramo, con la amplitud del perfil: el mismo espectro promedio que sortear, pero cada variante
        // se parece a las otras (sorteando, en unas soltar tenía más cuerpo que presionar). La escala deja la potencia
        // total como si todos los modos pesaran lo mismo, para no mover el equilibrio con el roce, el sordo y la cola.
        const fs = Array.from({ length: modos }, (_, i) => desde * (hasta / desde) ** ((i + r()) / modos));
        const pot = fs.map((f) => 10 ** (nivel(perfil, f) / 10)), escala = Math.sqrt(modos / pot.reduce((a, b) => a + b, 0));
        fs.forEach((f, i) => modo(y, sr, ini, f, (0.6 + 0.4 * r()) * amp * escala * Math.sqrt(pot[i]), caida[0] + (caida[1] - caida[0]) * r()));
    } else for (let i = 0; i < modos; i++) {
        let f = desde, intentos = 0;
        do f = desde * (hasta / desde) ** r(); while (r() > 10 ** (nivel(perfil, f) / 10) && ++intentos < 64);
        modo(y, sr, ini, f, (0.6 + 0.4 * r()) * amp, caida[0] + (caida[1] - caida[0]) * r());
    }
    if (receta.previo || receta.cola) {
        const k = Math.exp(-1 / (0.00022 * sr)), filo = (receta.filo ?? 1.1) * amp;
        ruidoSuave(y, sr, ini, ini + Math.ceil(0.00022 * 8 * sr), (n) => filo * k ** (n - ini), r);
    } else chasquido(y, sr, ini, (receta.filo ?? 1.1) * amp, 0.00022, r);
}

/** Un clic: presionar o soltar, con su variante según la semilla (cuatro variantes bastan para que no suene a máquina). */
export function sintetizarClic(tipo: TipoClic, fase: Fase, semilla: number, sr: number): Float32Array {
    const receta = RECETAS[tipo][fase];
    const r = azar(semilla * 7919 + (fase === "soltar" ? 104729 : 0) + (tipo === "mouse" ? 0 : tipo === "silencioso" ? 31337 : 65521));
    const y = new Float32Array(Math.ceil((receta.previo || receta.cola ? 0.085 : 0.05) * sr));
    const roce = Math.round((receta.previo?.[0] ?? 0) * sr), ini = roce + Math.round(0.0004 * sr);
    // El roce sube en curva hasta el golpe.
    if (receta.previo && roce > 0) {
        const tope = 6 * 10 ** (receta.previo[1] / 20);
        ruidoSuave(y, sr, 0, ini, (n) => tope * Math.exp((-4 * (ini - n)) / roce), r);
    }
    golpe(y, sr, ini, receta, 1, r);
    for (const [fs, as, cs] of receta.sordos) modo(y, sr, ini, fs * (0.92 + 0.16 * r()), as * receta.modos ** 0.5, cs);
    for (const [t, a] of receta.rebotes) golpe(y, sr, ini + Math.round((t + (r() - 0.5) * 0.002) * sr), receta, a, r);
    if (receta.cola) {
        const [amp, caida] = receta.cola, k = Math.exp(-1 / (caida * sr));
        ruidoSuave(y, sr, ini, y.length, (n) => 6 * amp * k ** (n - ini), r);
    }
    return normalizar(y, receta.pico * (0.94 + 0.06 * r()));
}

/** Una tecla de teclado mecánico: golpe grave del fondo, choque de la tapa y chasquido del interruptor. */
export function sintetizarTecla(semilla: number, sr: number): Float32Array {
    const r = azar(semilla * 15485863 + 7);
    const y = new Float32Array(Math.ceil(0.07 * sr));
    const ini = Math.round(0.0004 * sr);
    modo(y, sr, ini, 90 + 90 * r(), 0.4, 0.009);
    modo(y, sr, ini, 180 + 60 * r(), 0.22, 0.006);
    for (let i = 0; i < 7; i++) modo(y, sr, ini, 1300 * 2.8 ** r(), 0.3 + 0.3 * r(), 0.002 + 0.003 * r());
    for (let i = 0; i < 10; i++) modo(y, sr, ini, 4800 * 2.2 ** r(), 0.45 + 0.35 * r(), 0.0009 + 0.0013 * r());
    chasquido(y, sr, ini, 1.6, 0.0004, r);
    return normalizar(y, 0.8 * (0.9 + 0.1 * r()));
}

/** Notas suaves y propias: dos para una notificación, tres para entrar al escritorio. */
export function sintetizarAviso(tipo: "notificacion" | "inicio", sr: number): Float32Array {
    const notas: [number, number, number][] = tipo === "notificacion"
        ? [[0, 784, 0.6], [0.11, 1175, 0.5]] // sol y re, una quinta arriba
        : [[0, 523.25, 0.45], [0.09, 783.99, 0.4], [0.18, 1318.5, 0.32]]; // do, sol y mi: acorde abierto que sube
    const largo = tipo === "notificacion" ? 0.9 : 1.4;
    const y = new Float32Array(Math.ceil(largo * sr));
    const ataque = tipo === "notificacion" ? 0.006 : 0.035, caida = tipo === "notificacion" ? 0.22 : 0.45;
    for (const [t, f, a] of notas) {
        const ini = Math.round(t * sr), w = (2 * Math.PI * f) / sr;
        for (let n = ini; n < y.length; n++) {
            const s = (n - ini) / sr;
            const env = a * Math.min(1, s / ataque) * Math.exp(-s / caida);
            y[n] += env * (Math.sin(w * (n - ini)) + 0.12 * Math.sin(2 * w * (n - ini)));
        }
    }
    // Cola sin cortes: los últimos 30 ms bajan a cero.
    const cola = Math.round(0.03 * sr);
    for (let i = 0; i < cola; i++) y[y.length - 1 - i] *= i / cola;
    return normalizar(y, 0.7);
}

/** FFT de raíz 2 en sitio (para medir; no se usa al reproducir). */
function fft(re: Float64Array, im: Float64Array) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) {
        let b = n >> 1;
        for (; j & b; b >>= 1) j ^= b;
        j ^= b;
        if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
    }
    for (let len = 2; len <= n; len <<= 1) {
        const ang = (-2 * Math.PI) / len, mitad = len >> 1;
        for (let i = 0; i < n; i += len) {
            for (let k = 0; k < mitad; k++) {
                const c = Math.cos(ang * k), s = Math.sin(ang * k);
                const vr = re[i + k + mitad] * c - im[i + k + mitad] * s, vi = re[i + k + mitad] * s + im[i + k + mitad] * c;
                re[i + k + mitad] = re[i + k] - vr; im[i + k + mitad] = im[i + k] - vi;
                re[i + k] += vr; im[i + k] += vi;
            }
        }
    }
}

/** Espectro de potencia: [frecuencia, potencia] por cada línea de la FFT. */
function potencias(x: Float32Array, sr: number): [number, number][] {
    let n = 4096;
    while (n < x.length) n <<= 1;
    const re = new Float64Array(n), im = new Float64Array(n);
    re.set(x);
    fft(re, im);
    const out: [number, number][] = [];
    for (let k = 0; k < n / 2; k++) out.push([(k * sr) / n, re[k] * re[k] + im[k] * im[k]]);
    return out;
}

/** Centro de gravedad del espectro de potencia (Hz): qué tan agudo se oye. */
export function centroide(x: Float32Array, sr: number): number {
    let num = 0, den = 0;
    for (const [f, p] of potencias(x, sr)) { num += f * p; den += p; }
    return den > 0 ? num / den : 0;
}

/** Energía entre dos frecuencias (Hz), en unidades de la FFT: sirve para comparar bandas de un mismo sonido. */
export function energiaEntre(x: Float32Array, sr: number, desde: number, hasta: number): number {
    let e = 0;
    for (const [f, p] of potencias(x, sr)) if (f >= desde && f < hasta) e += p;
    return e;
}

/** Hasta qué segundo la envolvente (ventanas de 1 ms) sigue por encima de `db` respecto de su pico. */
export function duracionSobre(x: Float32Array, sr: number, db: number): number {
    const v = Math.max(1, Math.round(sr / 1000)), niveles: number[] = [];
    for (let i = 0; i + v <= x.length; i += v) {
        let s = 0;
        for (let j = 0; j < v; j++) s += x[i + j] * x[i + j];
        niveles.push(Math.sqrt(s / v));
    }
    const pico = Math.max(...niveles), umbral = pico * 10 ** (db / 20);
    let ultimo = 0;
    niveles.forEach((nv, i) => { if (nv >= umbral) ultimo = i; });
    return ((ultimo + 1) * v) / sr;
}
