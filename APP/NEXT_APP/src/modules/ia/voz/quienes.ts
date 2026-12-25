/**
 * Quién habla en cada momento, sin DOM. Dos modelos (public/ia/quienes.worker.js) hacen lo difícil: uno marca dónde hay voz y dónde cambia,
 * por ventanas de 10 s, y el otro resume cada pedazo corto en una huella de 256 números. Aquí se cortan los pedazos, se calculan las bandas
 * de frecuencia que lee el segundo modelo y se juntan las huellas que se parecen.
 *
 * La primera versión le creía al modelo de los cambios también para saber quién era quién, y con dos voces parecidas las daba por una: por eso
 * la persona la decide siempre la huella. Medido con 17 conversaciones reales de VoxConverse (1 a 5 personas): 98 % del tiempo bien asignado.
 */
export const HZ = 16_000;
const VENTANA = 10 * HZ, CLASES = 7;
/** Cuadros por segundo con que se anota dónde hay voz. */
const FPS = 50;

/** Las bandas de frecuencia de WeSpeaker, como las de Kaldi: 80 bandas mel cada 10 ms, sobre ventanas de 25 ms. */
const NFFT = 512, LARGO = 400, SALTO = 160;
export const BANDAS = 80;
const mel = (f: number) => 1127 * Math.log(1 + f / 700);
const FILTROS = Array.from({ length: BANDAS }, (_, b) => {
    const base = mel(20), d = (mel(HZ / 2) - base) / (BANDAS + 1), izq = base + b * d, centro = izq + d, der = centro + d, pesos: [number, number][] = [];
    for (let i = 0; i < NFFT / 2; i++) {
        const m = mel((i * HZ) / NFFT);
        if (m > izq && m < der) pesos.push([i, m <= centro ? (m - izq) / d : (der - m) / d]);
    }
    return pesos;
});
const HAMMING = Float32Array.from({ length: LARGO }, (_, i) => 0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (LARGO - 1)));
const COS = Float64Array.from({ length: NFFT / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / NFFT));
const SEN = Float64Array.from({ length: NFFT / 2 }, (_, i) => Math.sin((2 * Math.PI * i) / NFFT));
const INVERSO = Uint16Array.from({ length: NFFT }, (_, i) => { let r = 0; for (let b = 0; b < 9; b++) r |= ((i >> b) & 1) << (8 - b); return r; });

function fft(re: Float64Array, im: Float64Array) {
    for (let i = 0; i < NFFT; i++) { const j = INVERSO[i]; if (j > i) { const x = re[i]; re[i] = re[j]; re[j] = x; } }
    im.fill(0);
    for (let t = 2; t <= NFFT; t <<= 1) {
        const m = t >> 1, paso = NFFT / t;
        for (let i = 0; i < NFFT; i += t) for (let k = 0; k < m; k++) {
            const c = COS[k * paso], s = -SEN[k * paso], a = i + k, b = a + m, xr = re[b] * c - im[b] * s, xi = re[b] * s + im[b] * c;
            re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
        }
    }
}

/** Las bandas de un audio, restándole a cada una su promedio (así no pesa el micrófono). `cuadros` × 80. */
export function bandas(x: Float32Array): { datos: Float32Array; cuadros: number } {
    const cuadros = Math.max(0, Math.floor((x.length - LARGO) / SALTO) + 1), datos = new Float32Array(cuadros * BANDAS), re = new Float64Array(NFFT), im = new Float64Array(NFFT);
    const promedio = new Float64Array(BANDAS);
    for (let t = 0; t < cuadros; t++) {
        const o = t * SALTO; let media = 0;
        for (let i = 0; i < LARGO; i++) media += x[o + i];
        media /= LARGO; re.fill(0);
        for (let i = 0; i < LARGO; i++) re[i] = ((x[o + i] - media) - 0.97 * (x[o + Math.max(0, i - 1)] - media)) * 32768 * HAMMING[i];
        fft(re, im);
        for (let b = 0; b < BANDAS; b++) {
            let s = 0; for (const [i, w] of FILTROS[b]) s += w * (re[i] * re[i] + im[i] * im[i]);
            const v = Math.log(Math.max(s, 1.1920929e-7)); datos[t * BANDAS + b] = v; promedio[b] += v / cuadros;
        }
    }
    for (let i = 0; i < datos.length; i++) datos[i] -= promedio[i % BANDAS];
    return { datos, cuadros };
}

const largoDe = (v: ArrayLike<number>) => { let s = 0; for (let i = 0; i < v.length; i++) s += v[i] * v[i]; return Math.sqrt(s) || 1; };
const unitario = (v: ArrayLike<number>) => { const l = largoDe(v); return Float32Array.from(v, (x) => x / l); };
const punto = (a: Float32Array, b: Float32Array) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };

export interface Modelos {
    /** 10 s de audio → un puntaje por cuadro y por clase: nadie, la voz 1, la 2, la 3, o dos a la vez. */
    segmentar: (audio: Float32Array) => Promise<Float32Array>;
    /** Las bandas de un pedazo → su huella. */
    huella: (bandas: Float32Array, cuadros: number) => Promise<Float32Array>;
}
/** Un pedazo de voz, en cuadros de 20 ms. `sigue`: viene pegado al anterior, sin silencio ni cambio entremedio. */
export interface Pedazo { de: number; a: number; sigue: boolean; huella: Float32Array }
export interface Tramo { inicio: number; fin: number; quien: number }

/** Dónde hay voz (0 a 1) y dónde cambia de persona, juntando ventanas que se pisan a la mitad: pesa más la que tiene el instante al centro. */
async function actividad(audio: Float32Array, segmentar: Modelos["segmentar"], alAvanzar: (x: number) => void) {
    const total = Math.ceil((audio.length / HZ) * FPS), voz = new Float32Array(total), cambio = new Float32Array(total), peso = new Float32Array(total), inicios: number[] = [];
    for (let o = 0; ; o += VENTANA / 2) { inicios.push(o); if (o + VENTANA >= audio.length) break; }
    for (const [n, o] of inicios.entries()) {
        const ventana = new Float32Array(VENTANA); ventana.set(audio.subarray(o, o + VENTANA));
        const l = await segmentar(ventana), cuadros = l.length / CLASES, base = Math.round((o / HZ) * FPS), N = 10 * FPS;
        let anterior = 0;
        for (let k = 0; k < N && base + k < total; k++) {
            const f = Math.min(cuadros - 1, Math.floor(((k + 0.5) / N) * cuadros)), p = 1.05 - Math.abs(k / (N / 2) - 1);
            let clase = 0; for (let c = 1; c < CLASES; c++) if (l[f * CLASES + c] > l[f * CLASES + clase]) clase = c;
            peso[base + k] += p;
            if (clase) voz[base + k] += p;
            if (clase && anterior && clase !== anterior) cambio[base + k] += p;
            anterior = clase;
        }
        alAvanzar((n + 1) / inicios.length);
    }
    for (let k = 0; k < total; k++) { voz[k] /= peso[k] || 1; cambio[k] /= peso[k] || 1; }
    return { voz, cambio };
}

/** Los pedazos: se corta en los silencios, donde se oye otra voz y, si sigue largo, cada `largo` segundos. */
export function cortar(voz: Float32Array, cambio: Float32Array, largo = 2): Omit<Pedazo, "huella">[] {
    const r: Omit<Pedazo, "huella">[] = []; let inicio = -1;
    const cerrar = (fin: number) => {
        if (inicio < 0) return;
        const n = Math.max(1, Math.round((fin - inicio) / FPS / largo));
        for (let i = 0; i < n; i++) r.push({ de: Math.round(inicio + ((fin - inicio) * i) / n), a: Math.round(inicio + ((fin - inicio) * (i + 1)) / n), sigue: i > 0 });
        inicio = -1;
    };
    for (let k = 0; k < voz.length; k++) {
        if (voz[k] < 0.5) { cerrar(k); continue; }
        if (inicio >= 0 && k - inicio >= 10 && cambio[k] >= 0.3) cerrar(k);
        if (inicio < 0) inicio = k;
    }
    cerrar(voz.length);
    return r;
}

/** Lo lento (unos 70 ms por segundo de audio en un computador): los pedazos con voz y la huella de cada uno. */
export async function escuchar(audio: Float32Array, m: Modelos, alAvanzar: (x: number) => void = () => {}): Promise<Pedazo[]> {
    const { voz, cambio } = await actividad(audio, m.segmentar, (x) => alAvanzar(x * 0.3)), cortes = cortar(voz, cambio), r: Pedazo[] = [];
    for (const [i, p] of cortes.entries()) {
        // Bajo medio segundo una huella dice poco: el pedazo toma algo de lo que lo rodea.
        const falta = Math.max(0, FPS / 2 - (p.a - p.de)) / 2, desde = Math.max(0, Math.round(((p.de - falta) / FPS) * HZ)), hasta = Math.min(audio.length, Math.round(((p.a + falta) / FPS) * HZ) + LARGO - SALTO);
        const { datos, cuadros } = bandas(audio.subarray(desde, hasta));
        if (cuadros >= 20) r.push({ ...p, huella: unitario(await m.huella(datos, cuadros)) });
        alAvanzar(0.3 + (0.7 * (i + 1)) / cortes.length);
    }
    return r;
}

const segundos = (p: Pick<Pedazo, "de" | "a">) => (p.a - p.de) / FPS;
const centroDe = (l: Pedazo[]) => { const s = new Float32Array(l[0].huella.length); for (const p of l) for (let i = 0; i < s.length; i++) s[i] += p.huella[i] * segundos(p); return unitario(s); };

/** Desde este parecido medio (coseno) dos grupos de pedazos son la misma persona. */
const PARECIDO = 0.38;
/** Más personas que estas no se buscan solas: sobre eso las huellas ya no alcanzan para distinguir. */
export const MAX_PERSONAS = 8;

/** Junta los pedazos de a pares, los más parecidos primero, hasta que ya no se parezcan (o queden `cuantas`). */
function agrupar(base: Pedazo[], cuantas?: number): Pedazo[][] {
    const g = base.map((p) => [p]), M = base.map((p) => base.map((q) => punto(p.huella, q.huella)));
    const total = base.reduce((s, p) => s + segundos(p), 0), minimo = Math.min(3, total / 8);
    // Un grupo con muy poca voz suele ser un ruido, una risa o un cambio de tono: no cuenta como persona.
    const deVerdad = (q: Pedazo[]) => q.reduce((s, p) => s + segundos(p), 0) >= minimo;
    while (g.length > 1) {
        let m = -2, x = 0, y = 1;
        for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) if (M[i][j] > m) { m = M[i][j]; x = i; y = j; }
        if (cuantas ? g.length <= cuantas || (m < PARECIDO && g.filter(deVerdad).length <= cuantas) : m < PARECIDO && g.filter(deVerdad).length <= MAX_PERSONAS) break;
        const a = g[x].length, b = g[y].length;
        for (let k = 0; k < g.length; k++) M[x][k] = M[k][x] = (M[x][k] * a + M[y][k] * b) / (a + b);
        g[x] = [...g[x], ...g[y]]; g.splice(y, 1); M.splice(y, 1); for (const f of M) f.splice(y, 1);
    }
    const orden = [...g].sort((a, b) => b.length - a.length), firmes = orden.filter(deVerdad);
    if (cuantas) return (firmes.length >= cuantas ? firmes : orden).slice(0, cuantas);
    return firmes.length ? firmes : orden.slice(0, 1);
}

/** Cada pedazo con su voz más parecida, cuidando no saltar de persona a mitad de una frase por una huella dudosa (camino de menor costo). */
function camino(pedazos: Pedazo[], centros: Float32Array[]): number[] {
    const puntaje: number[][] = [], viene: number[][] = [];
    pedazos.forEach((p, i) => {
        const e = centros.map((c) => punto(c, p.huella) * Math.min(2, segundos(p)));
        if (!i) { puntaje.push(e); viene.push([]); return; }
        const antes = puntaje[i - 1], mejor = antes.indexOf(Math.max(...antes)), pausa = (p.de - pedazos[i - 1].a) / FPS, costo = p.sigue ? 0.45 : pausa > 0.1 ? 0.075 : 0.15;
        viene.push(centros.map((_, k) => (antes[k] >= antes[mejor] - costo ? k : mejor)));
        puntaje.push(centros.map((_, k) => e[k] + Math.max(antes[k], antes[mejor] - costo)));
    });
    const ultimo = puntaje[pedazos.length - 1], r = Array<number>(pedazos.length); r[pedazos.length - 1] = ultimo.indexOf(Math.max(...ultimo));
    for (let i = pedazos.length - 1; i > 0; i--) r[i - 1] = viene[i][r[i]];
    return r;
}

/** Lo rápido: de los pedazos a los tramos de cada persona, numeradas en el orden en que hablan. `cuantas` fija el número si se sabe. */
export function repartir(pedazos: Pedazo[], cuantas?: number): Tramo[] {
    if (!pedazos.length) return [];
    const largos = pedazos.filter((p) => segundos(p) >= 1);
    let centros = agrupar(largos.length >= Math.max(2, cuantas ?? 0) ? largos : pedazos, cuantas).map(centroDe), quien: number[] = [];
    for (let v = 0; v < 3; v++) {
        quien = camino(pedazos, centros);
        centros = centros.map((c, k) => { const l = pedazos.filter((p, i) => quien[i] === k && segundos(p) >= 0.5); return l.length ? centroDe(l) : c; });
    }
    const orden: number[] = [], r: Tramo[] = [];
    pedazos.forEach((p, i) => {
        if (!orden.includes(quien[i])) orden.push(quien[i]);
        const q = orden.indexOf(quien[i]), u = r.at(-1), inicio = p.de / FPS, fin = p.a / FPS;
        if (u && u.quien === q && inicio - u.fin < 0.4) u.fin = fin; else r.push({ inicio, fin, quien: q });
    });
    return r;
}

interface PalabraEnTiempo { texto: string; inicio: number; fin: number }
export interface Turno { quien: number; inicio: number; fin: number; desde: number; hasta: number }

/** Quién dijo cada palabra: el tramo que más la cubre o, si cayó en un hueco, el más cercano. */
export function deQuien(palabras: PalabraEnTiempo[], tramos: Tramo[]): number[] {
    const r = palabras.map((p) => {
        let mejor = 0, puntaje = -Infinity;
        for (const t of tramos) {
            const cubre = Math.min(p.fin, t.fin) - Math.max(p.inicio, t.inicio);
            if (cubre > puntaje) { puntaje = cubre; mejor = t.quien; }
        }
        return mejor;
    });
    // Los tiempos de Whisper bailan unas décimas: si el cambio de persona cae a una o dos palabras del final de una frase, se corre hasta ahí.
    const cierra = (i: number) => /[.!?…]["»”)]*$/.test(palabras[i].texto.trim());
    for (let i = 1; i < r.length; i++) {
        if (r[i] === r[i - 1] || cierra(i - 1)) continue;
        const antes = r[i - 1], ahora = r[i];
        const adelante = [i, i + 1].find((k) => r[k] === ahora && r[k + 1] === ahora && cierra(k) && palabras[k].fin - palabras[i].inicio < 1);
        const atras = [i - 2, i - 3].find((k) => r[k] === antes && cierra(k) && palabras[i - 1].fin - palabras[k + 1].inicio < 1);
        // Gana el que mueve menos palabras; si empatan, hacia atrás: el cambio de voz se detecta más bien tarde.
        if (atras !== undefined && (adelante === undefined || i - 1 - atras <= adelante - i + 1)) for (let k = atras + 1; k < i; k++) r[k] = ahora;
        else if (adelante !== undefined) for (let k = i; k <= adelante; k++) r[k] = antes;
    }
    return r;
}

/** Las palabras seguidas de una misma persona, como turnos: `desde` y `hasta` son posiciones en la lista de palabras (`hasta` no entra). */
export function turnosDe(palabras: PalabraEnTiempo[], quien: number[]): Turno[] {
    const r: Turno[] = [];
    palabras.forEach((p, i) => {
        const u = r.at(-1);
        if (u && u.quien === quien[i]) { u.hasta = i + 1; u.fin = p.fin; } else r.push({ quien: quien[i], inicio: p.inicio, fin: p.fin, desde: i, hasta: i + 1 });
    });
    return r;
}

/** Cuánto habló cada persona, en segundos, según los tramos. */
export function cuantoHablo(tramos: Tramo[]): number[] {
    const r: number[] = []; for (const t of tramos) r[t.quien] = (r[t.quien] ?? 0) + t.fin - t.inicio;
    return Array.from(r, (x) => x ?? 0);
}
