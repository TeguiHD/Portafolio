import { ladoBloque, mezclar, type Zona } from "@/lib/tools/censura";

/**
 * Dibuja las zonas sobre la foto. `k` es la escala de lo que se pinta (1: la foto completa; menos: la vista previa) y
 * `foto` ya está en esa escala. Pixelar y difuminar parten igual: pocos bloques promediados y movidos al azar.
 */
export function pintarZonas(g: CanvasRenderingContext2D, foto: CanvasImageSource, zonas: Zona[], k: number, medidas: { ancho: number; alto: number }, azarDe: (z: Zona) => () => number): void {
    for (const z of zonas) {
        const x = Math.floor(z.x * k), y = Math.floor(z.y * k), w = Math.max(1, Math.ceil((z.x + z.w) * k) - x), h = Math.max(1, Math.ceil((z.y + z.h) * k) - y);
        g.save(); g.beginPath();
        if (z.forma === "ovalo") g.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); else g.rect(x, y, w, h);
        if (z.modo === "negro") { g.fillStyle = "#000"; g.fill(); g.restore(); continue; }
        const lado = ladoBloque(z, medidas.ancho, medidas.alto), columnas = Math.max(1, Math.round(z.w / lado)), filas = Math.max(1, Math.round(z.h / lado));
        const chico = document.createElement("canvas"); chico.width = columnas; chico.height = filas;
        const c = chico.getContext("2d", { willReadFrequently: true }); if (!c) throw new Error("sin lienzo");
        c.imageSmoothingQuality = "high"; c.drawImage(foto, x, y, w, h, 0, 0, columnas, filas);
        const datos = c.getImageData(0, 0, columnas, filas); mezclar(datos.data, azarDe(z)); c.putImageData(datos, 0, 0);
        g.clip(); g.imageSmoothingEnabled = z.modo === "difuminar"; g.imageSmoothingQuality = "high"; g.drawImage(chico, x, y, w, h); g.restore();
    }
}
