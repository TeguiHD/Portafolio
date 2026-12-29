/**
 * Las calles de fuera de Chile. El planeta entero pesa 140 GB y no cabe en el servidor: este navegador se las pide a OpenFreeMap, y solo si quien
 * mira lo pidió, porque ese servicio recibe su dirección IP y la zona del mapa. Condiciones: https://openfreemap.org/tos/ (uso libre, también
 * comercial, sin garantía de que siga). Se cae sin ruido: el mapa propio se agranda y se vuelve a preguntar en un rato.
 */
import type { Parte } from "../clases";
import { NIVEL_CASAS, NIVEL_MAXIMO, ORIGEN_CALLES } from "../niveles";
import type { Encargo, Hecho } from "./afuera.worker";

/** Entran tres números y nada más: con esto no se puede pedir otra cosa. */
export const direccion = (z: number, x: number, y: number): string => `${ORIGEN_CALLES}/planet/latest/${z}/${x}/${y}.pbf`;

export type Trae = (parte: Parte, z: number, x: number, y: number, senal: AbortSignal) => Promise<Uint8Array>;

/** Una tesela trae a la vez las calles y las casas: se baja una vez para las dos. */
interface Bajada { p: Promise<Uint8Array[]>; corte: AbortController; esperan: number; lista: boolean }
const GUARDADAS = 48, PLAZO = 12_000, MAX_BYTES = 3_000_000;

/** El navegador la descomprime mientras llega: se cuenta lo abierto y se corta al pasar el tope, no después de tenerlo todo en memoria. */
async function lee(r: Response): Promise<ArrayBuffer> {
    const trozos: Uint8Array[] = []; let n = 0;
    if (r.body) for (const lector = r.body.getReader(); ;) {
        const { done, value } = await lector.read(); if (done) break;
        n += value.length; if (n > MAX_BYTES) { void lector.cancel().catch(() => {}); throw new Error("tesela demasiado grande"); }
        trozos.push(value);
    }
    const b = new Uint8Array(n); let o = 0; for (const t of trozos) { b.set(t, o); o += t.length; }
    return b.buffer;
}

export class Afuera {
    private readonly bajadas = new Map<string, Bajada>();
    private readonly encargos = new Map<number, (p: Hecho["partes"]) => void>();
    private hilo: Worker | null = null; private numero = 0;

    /** La parte pedida, ya adelgazada. Vacía si ahí no hay nada; falla si no llegó o si nadie la espera ya. */
    readonly trae: Trae = async (parte, z, x, y, senal) => {
        const casas = parte === "casas", cual = casas ? 1 + (x & 1) + 2 * (y & 1) : 0;
        if (casas) { if (z !== NIVEL_CASAS) throw new Error("nivel sin casas"); z--; x >>= 1; y >>= 1; }
        const k = `${z}/${x}/${y}`; let b = this.bajadas.get(k);
        if (!b) {
            const corte = new AbortController(), nueva: Bajada = { corte, esperan: 0, lista: false, p: this.baja(z, x, y, corte.signal) };
            nueva.p.then(() => { nueva.lista = true; this.poda(); }, () => { if (this.bajadas.get(k) === nueva) this.bajadas.delete(k); });
            this.bajadas.set(k, (b = nueva));
        } else { this.bajadas.delete(k); this.bajadas.set(k, b); }
        const una = b; una.esperan++;
        // Se corta la descarga solo cuando ya no la espera nadie: las casas pueden seguir esperando la que las calles dejaron.
        const suelta = () => { if (--una.esperan === 0 && !una.lista) { una.corte.abort(); if (this.bajadas.get(k) === una) this.bajadas.delete(k); } };
        return new Promise<Uint8Array>((da, falla) => {
            const corta = () => { suelta(); falla(new DOMException("cortada", "AbortError")); };
            if (senal.aborted) return corta();
            senal.addEventListener("abort", corta, { once: true });
            una.p.then((l) => { senal.removeEventListener("abort", corta); una.esperan--; da(l[cual] ?? new Uint8Array(0)); }, (e) => { senal.removeEventListener("abort", corta); falla(e); });
        });
    };

    private async baja(z: number, x: number, y: number, senal: AbortSignal): Promise<Uint8Array[]> {
        if (![z, x, y].every(Number.isSafeInteger) || z < 0 || z > NIVEL_MAXIMO || x < 0 || y < 0 || x >= 2 ** z || y >= 2 ** z) throw new Error("fuera de la cuadrícula");
        const reloj = new AbortController(), t = setTimeout(() => reloj.abort(), PLAZO), corta = () => reloj.abort();
        senal.addEventListener("abort", corta, { once: true });
        try {
            const r = await fetch(direccion(z, x, y), { signal: reloj.signal, credentials: "omit", referrerPolicy: "no-referrer" });
            if (r.status === 204) return [];
            if (!r.ok) throw new Error(`OpenFreeMap respondió ${r.status}`);
            const b = await lee(r);
            // Un desierto o el mar abierto llegan sin contenido.
            if (!b.byteLength) return [];
            const partes = await this.encarga(z, b);
            if (!partes) throw new Error("tesela ilegible");
            return partes;
        } finally { clearTimeout(t); senal.removeEventListener("abort", corta); }
    }
    private encarga(z: number, b: ArrayBuffer): Promise<Hecho["partes"]> {
        if (!this.hilo) {
            this.hilo = new Worker(new URL("./afuera.worker.ts", import.meta.url), { type: "module" });
            this.hilo.onmessage = ({ data }: MessageEvent<Hecho>) => { this.encargos.get(data.id)?.(data.partes); this.encargos.delete(data.id); };
            // Si el hilo se cae, nadie se queda esperando y el próximo encargo parte con otro.
            this.hilo.onerror = () => { this.hilo?.terminate(); this.hilo = null; for (const f of this.encargos.values()) f(null); this.encargos.clear(); };
        }
        const id = ++this.numero;
        return new Promise((da) => { this.encargos.set(id, da); this.hilo!.postMessage({ id, z, b } satisfies Encargo, [b]); });
    }
    private poda(): void { for (const [k, b] of this.bajadas) { if (this.bajadas.size <= GUARDADAS) break; if (b.lista) this.bajadas.delete(k); } }
    cierra(): void { this.hilo?.terminate(); this.hilo = null; for (const b of this.bajadas.values()) b.corte.abort(); this.bajadas.clear(); for (const f of this.encargos.values()) f(null); this.encargos.clear(); }
}
