import { CUADRO, HZ, MARGEN, PASO, Remuestreo, SONIDOS, VENTANA_VIVO } from "./oido";

/** Pide al modelo los puntajes de un trozo: qué cuadro es el primero que interesa y cuántos pasos devolver. */
export type Modelo = (audio: Float32Array, desde: number, pasos: number) => Promise<Float32Array>;

/** Cuánto audio reciente se recuerda, para poder guardar lo que sonó junto a un aviso. */
const MEMORIA = HZ * 20;

/**
 * Lo que entra por el micrófono (o por una prueba), llevado a 16 000 Hz y pasado al modelo de a poco. El audio llega desde el
 * hilo del sonido (public/ia/oido-captura.js), que sigue andando con la pestaña en segundo plano: nada depende de un reloj.
 */
export class Escucha {
    private anillo = new Float32Array(MEMORIA); private total = 0; private hecho = 0; private ocupado = false; private cerrada = false;
    private nodo: AudioWorkletNode | null = null; private stream: MediaStream | null = null; private readonly remuestreo: Remuestreo;
    constructor(readonly ctx: AudioContext, private modelo: Modelo, private alPaso: (p: Float32Array, segundo: number) => void) { this.remuestreo = new Remuestreo(ctx.sampleRate); }

    async conectar(fuente: AudioNode, stream: MediaStream | null = null): Promise<void> {
        this.stream = stream;
        await this.ctx.audioWorklet.addModule("/ia/oido-captura.js?v=a372298a");
        if (this.cerrada) return;
        this.nodo = new AudioWorkletNode(this.ctx, "oido-captura", { numberOfOutputs: 1 });
        this.nodo.port.onmessage = (e: MessageEvent<Float32Array>) => this.llega(e.data);
        // La salida va en silencio a los parlantes: sin un destino, hay navegadores que no procesan el nodo.
        const mudo = this.ctx.createGain(); mudo.gain.value = 0; fuente.connect(this.nodo).connect(mudo).connect(this.ctx.destination);
    }
    private llega(x: Float32Array) {
        if (this.cerrada) return;
        for (const v of this.remuestreo.pasar(x)) { this.anillo[this.total % MEMORIA] = v; this.total++; }
        void this.avanzar();
    }
    private tramo(de: number, a: number): Float32Array { const y = new Float32Array(a - de); for (let i = 0; i < y.length; i++) y[i] = de + i < 0 ? 0 : this.anillo[(de + i) % MEMORIA]; return y; }
    private async avanzar(): Promise<void> {
        // De a dos pasos (cerca de un segundo), y solo los que ya tienen algo de audio por delante.
        const listos = Math.floor((this.total - MARGEN) / PASO) - this.hecho;
        if (this.ocupado || listos < 2) return;
        this.ocupado = true;
        const fin = Math.floor(this.total / CUADRO) * CUADRO, ini = fin - VENTANA_VIVO, primero = Math.max(this.hecho, Math.ceil(ini / PASO)), pasos = this.hecho + listos - primero;
        try {
            const p = await this.modelo(this.tramo(ini, fin), (primero * PASO - ini) / CUADRO, pasos);
            if (this.cerrada) return;
            this.hecho = primero + pasos; const n = p.length / pasos;
            for (let k = 0; k < pasos; k++) this.alPaso(p.subarray(k * n, (k + 1) * n), ((primero + k) * PASO) / HZ);
        } catch { this.hecho = primero + pasos; } finally { this.ocupado = false; }
    }
    /** Lo último que se oyó. */
    ultimos(segundos: number): Float32Array { const n = Math.min(this.total, Math.round(segundos * HZ), MEMORIA); return this.tramo(this.total - n, this.total); }
    cerrar() { this.cerrada = true; if (this.nodo) this.nodo.port.onmessage = null; this.stream?.getTracks().forEach((t) => t.stop()); void this.ctx.close().catch(() => {}); }
}

/** Un audio completo, de a 20 pasos con un segundo de más por lado para que el modelo no oiga cortes. */
export async function revisar(audio: Float32Array, modelo: Modelo, alAvanzar: (hecho: number) => void, sigue: () => boolean): Promise<Float32Array | null> {
    const pasos = Math.max(1, Math.ceil(audio.length / PASO)), n = SONIDOS.length, sale = new Float32Array(pasos * n), LOTE = 20, BORDE = 25 * CUADRO;
    for (let k = 0; k < pasos; k += LOTE) {
        const cuantos = Math.min(LOTE, pasos - k), de = Math.max(0, k * PASO - BORDE), a = (k + cuantos) * PASO + BORDE, x = new Float32Array(a - de);
        x.set(audio.subarray(de, Math.min(audio.length, a)));
        const p = await modelo(x, (k * PASO - de) / CUADRO, cuantos);
        if (!sigue()) return null;
        sale.set(p, k * n); alAvanzar((k + cuantos) / pasos);
    }
    return sale;
}

/** Lee un audio, o el sonido de un video, en un canal y a 16 000 Hz. */
export async function leerAudio(archivo: Blob): Promise<Float32Array> {
    const ctx = new OfflineAudioContext(1, 1, HZ), b = await ctx.decodeAudioData(await archivo.arrayBuffer()), c = b.numberOfChannels;
    if (c === 1) return b.getChannelData(0);
    const y = new Float32Array(b.length); for (let k = 0; k < c; k++) { const x = b.getChannelData(k); for (let i = 0; i < y.length; i++) y[i] += x[i] / c; }
    return y;
}
