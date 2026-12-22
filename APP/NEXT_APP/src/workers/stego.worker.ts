/**
 * Web Worker de esteganografía: decodifica la imagen, aplica/lee los LSB y
 * vuelve a codificar el PNG con OffscreenCanvas. El hilo principal no toca
 * ni un píxel, así que la pestaña sigue respondiendo con imágenes de 20 MB.
 */
import { procesarStego, type StegoRequest, type StegoResponse } from "@/lib/stego-proceso";

const ctx = self as unknown as Worker;

async function readPixels(blob: Blob): Promise<{ data: Uint8ClampedArray; width: number; height: number; canvas: OffscreenCanvas; c2d: OffscreenCanvasRenderingContext2D }> {
    const bitmap = await createImageBitmap(blob);
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const c2d = canvas.getContext("2d", { willReadFrequently: true });
    if (!c2d) throw new Error("Canvas no disponible en el worker");
    c2d.drawImage(bitmap, 0, 0);
    bitmap.close();
    const { data } = c2d.getImageData(0, 0, canvas.width, canvas.height);
    return { data, width: canvas.width, height: canvas.height, canvas, c2d };
}

async function handle(req: StegoRequest): Promise<StegoResponse> {
    const { data, width, height, canvas, c2d } = await readPixels(req.blob);
    return procesarStego(req, { data, width, height }, (pixeles) => {
        c2d.putImageData(new ImageData(pixeles, width, height), 0, 0);
        return canvas.convertToBlob({ type: "image/png" });
    });
}

ctx.addEventListener("message", async (event: MessageEvent<{ id: number } & StegoRequest>) => {
    const { id, ...req } = event.data;
    try {
        ctx.postMessage({ id, ...(await handle(req as StegoRequest)) });
    } catch (err) {
        ctx.postMessage({ id, ok: false, error: err instanceof Error ? err.message : "Error al procesar la imagen" });
    }
});
