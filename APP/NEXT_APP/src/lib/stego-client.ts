/**
 * Punto de entrada del navegador para la esteganografía. Usa el Web Worker
 * cuando existe OffscreenCanvas; si no, procesa en el hilo principal con el
 * mismo núcleo puro.
 */
import { procesarStego, type StegoRequest, type StegoResponse } from "./stego-proceso";

export type { StegoRequest, StegoResponse } from "./stego-proceso";

let worker: Worker | null = null;
let seq = 0;

function getWorker(): Worker {
    if (!worker) {
        worker = new Worker(new URL("../workers/stego.worker.ts", import.meta.url), { type: "module" });
    }
    return worker;
}

function viaWorker(req: StegoRequest): Promise<StegoResponse> {
    return new Promise((resolve, reject) => {
        const w = getWorker();
        const id = ++seq;
        const onMessage = (e: MessageEvent<{ id: number } & StegoResponse>) => {
            if (e.data.id !== id) return;
            cleanup();
            const { id: _ignored, ...rest } = e.data;
            void _ignored;
            resolve(rest as StegoResponse);
        };
        const onError = (e: ErrorEvent) => {
            cleanup();
            reject(new Error(e.message || "Fallo del worker"));
        };
        const cleanup = () => {
            w.removeEventListener("message", onMessage);
            w.removeEventListener("error", onError);
        };
        w.addEventListener("message", onMessage);
        w.addEventListener("error", onError);
        w.postMessage({ id, ...req });
    });
}

async function onMainThread(req: StegoRequest): Promise<StegoResponse> {
    const bitmap = await createImageBitmap(req.blob);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const c2d = canvas.getContext("2d", { willReadFrequently: true });
    if (!c2d) return { ok: false, error: "Canvas no disponible" };
    c2d.drawImage(bitmap, 0, 0);
    bitmap.close();
    const { data } = c2d.getImageData(0, 0, canvas.width, canvas.height);
    return procesarStego(req, { data, width: canvas.width, height: canvas.height }, (pixeles) => {
        c2d.putImageData(new ImageData(pixeles, canvas.width, canvas.height), 0, 0);
        return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    });
}

export function runStego(req: { op: "encode"; blob: Blob; message: string }): Promise<Extract<StegoResponse, { op: "encode" } | { ok: false }>>;
export function runStego(req: { op: "decode"; blob: Blob }): Promise<Extract<StegoResponse, { op: "decode" } | { ok: false }>>;
export async function runStego(req: StegoRequest): Promise<StegoResponse> {
    if (typeof Worker !== "undefined" && typeof OffscreenCanvas !== "undefined") {
        try {
            return await viaWorker(req);
        } catch (err) {
            console.warn("Worker de esteganografía no disponible; se procesa en el hilo principal", err);
            worker?.terminate();
            worker = null;
        }
    }
    return onMainThread(req);
}
