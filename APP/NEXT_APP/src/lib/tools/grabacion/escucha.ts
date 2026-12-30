/** Saca el sonido de un audio o un video y lo deja en un canal a 4.000 Hz, que es lo que mira el detector. Nada sale del navegador. */
import type { Espectro, Paso } from "./doppler";

/** El examen se hizo con grabaciones de hasta tres minutos: más allá no se sabe cómo le va. */
export const TOPE_S = 185, MIN_S = 12, TOPE_MB = 200;
export type Falla = "corta" | "larga" | "pesada" | "muda" | "no se abre";
export class NoSirve extends Error { constructor(public readonly falla: Falla) { super(falla); this.name = "NoSirve"; } }

/** Filtro de media banda (sinc con ventana de Blackman): deja pasar hasta unos 1.650 Hz y no deja que lo agudo se cuele como grave. */
const FILTRO = (() => { const n = 95, m = (n - 1) / 2, h = Array.from({ length: n }, (_, i) => { const k = i - m, w = 0.42 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1)) + 0.08 * Math.cos((4 * Math.PI * i) / (n - 1)); return (k ? Math.sin((Math.PI * k) * 0.47) / (Math.PI * k) : 0.47) * w; }), s = h.reduce((a, b) => a + b, 0); return Float32Array.from(h, (v) => v / s); })();
/** De 8.000 a 4.000 Hz. */
export function aLaMitad(x: Float32Array): Float32Array {
    const y = new Float32Array(x.length >> 1), m = (FILTRO.length - 1) / 2;
    for (let i = 0; i < y.length; i++) { let s = 0; for (let k = 0; k < FILTRO.length; k++) { const j = 2 * i + k - m; if (j >= 0 && j < x.length) s += FILTRO[k]! * x[j]!; } y[i] = s; }
    return y;
}

/** Cuánto dura, sin abrirlo entero: uno de una hora no cabría en memoria. `null` si el navegador no lo sabe. */
function dura(archivo: Blob): Promise<number | null> {
    return new Promise((si) => {
        const m = document.createElement("video"), url = URL.createObjectURL(archivo), fin = (d: number | null) => { clearTimeout(plazo); m.removeAttribute("src"); m.load(); URL.revokeObjectURL(url); si(d); }, plazo = setTimeout(() => fin(null), 8000);
        m.preload = "metadata"; m.onloadedmetadata = () => { if (Number.isFinite(m.duration)) fin(m.duration); else fin(null); }; m.onerror = () => fin(null); m.src = url;
    });
}
export async function leeSonido(archivo: Blob): Promise<Float32Array> {
    if (archivo.size > TOPE_MB * 1024 * 1024) throw new NoSirve("pesada");
    const d = await dura(archivo); if (d !== null && d > TOPE_S) throw new NoSirve("larga");
    // Sin duración a la vista solo se abre si por su peso no puede ser enorme.
    if (d === null && archivo.size > 40 * 1024 * 1024) throw new NoSirve("no se abre");
    let b: AudioBuffer; try { b = await new OfflineAudioContext(1, 1, 8000).decodeAudioData(await archivo.arrayBuffer()); } catch { throw new NoSirve("no se abre"); }
    if (b.duration < MIN_S) throw new NoSirve("corta"); if (b.duration > TOPE_S) throw new NoSirve("larga");
    const y = new Float32Array(b.length); let tope = 0;
    for (let k = 0; k < b.numberOfChannels; k++) { const x = b.getChannelData(k); for (let i = 0; i < y.length; i++) y[i]! += x[i]! / b.numberOfChannels; }
    for (const v of y) tope = Math.max(tope, Math.abs(v)); if (tope < 1e-4) throw new NoSirve("muda");
    return aLaMitad(y);
}

export interface Medido { paso: Paso; dibujo: Espectro }
type Sale = { parte: number } | { listo: Medido | null };
/** Busca el paso en otro hilo. `null`: no hay ninguno que se pueda medir. */
export function mide(x: Float32Array, alAvanzar: (parte: number) => void, senal: AbortSignal): Promise<Medido | null> {
    return new Promise((si, no) => {
        const w = new Worker(new URL("../../../workers/grabacion.worker.ts", import.meta.url), { type: "module" }), fin = () => { w.terminate(); senal.removeEventListener("abort", corta); }, corta = () => { fin(); no(new DOMException("", "AbortError")); };
        if (senal.aborted) { corta(); return; } senal.addEventListener("abort", corta);
        w.onmessage = (e: MessageEvent<Sale>) => { if ("parte" in e.data) alAvanzar(e.data.parte); else { fin(); si(e.data.listo); } };
        w.onerror = () => { fin(); no(new Error("worker")); };
        w.postMessage(x, [x.buffer]);
    });
}
