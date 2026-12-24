import { rellenarConTextura } from "./relleno";

/** El relleno del fondo en su propio hilo: toma cerca de un segundo y la página no se detiene. */
addEventListener("message", (e: MessageEvent<{ n: number; px: Uint8ClampedArray; hueco: Uint8Array; w: number; h: number }>) => {
    const { n, px, hueco, w, h } = e.data, lleno = rellenarConTextura(px, hueco, w, h);
    (postMessage as (m: unknown, t: Transferable[]) => void)({ n, lleno }, [lleno.buffer]);
});
