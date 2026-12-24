import { medidaVista } from "./relieve/profundidad";

/** Más grande que esto no se abre: una foto de 12 000 × 12 000 ocuparía más de 500 MB al decodificarla. */
const MAX_PIXELES = 50e6;
const MAX_BYTES = 60e6;
export class FotoGrande extends Error {}

/**
 * Una foto (archivo o la de ejemplo) en un lienzo, al tamaño de la vista (o con `maximo` puntos por su lado largo). Primero se leen sus medidas (una <img> las
 * sabe sin pintarla) para rechazar las enormes antes de decodificarlas; dibujarla respeta la orientación de la cámara.
 */
export async function fotoDe(fuente: Blob, maximo?: number): Promise<HTMLCanvasElement> {
    if (fuente.size > MAX_BYTES) throw new FotoGrande();
    const url = URL.createObjectURL(fuente);
    try {
        const img = new Image();
        await new Promise<void>((ok, mal) => { img.onload = () => ok(); img.onerror = () => mal(new Error("imagen")); img.src = url; });
        if (!img.naturalWidth || !img.naturalHeight) throw new Error("imagen");
        if (img.naturalWidth * img.naturalHeight > MAX_PIXELES) throw new FotoGrande();
        const { ancho, alto } = medidaVista(img.naturalWidth, img.naturalHeight, maximo);
        const c = Object.assign(document.createElement("canvas"), { width: ancho, height: alto });
        const ctx = c.getContext("2d");
        if (!ctx) throw new Error("lienzo");
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, ancho, alto);
        return c;
    } finally {
        URL.revokeObjectURL(url);
    }
}

export function bajar(blob: Blob, nombre: string) {
    const url = URL.createObjectURL(blob);
    Object.assign(document.createElement("a"), { href: url, download: nombre }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
