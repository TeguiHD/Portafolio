import type { Worker } from "tesseract.js";
import type { Palabra } from "./censura";

/** El lector de texto en imágenes (Tesseract, en español), servido desde este sitio: la primera vez baja unos 6 MB, que después quedan guardados en el navegador. */
const BASE = "/ia/documentos/tesseract-7.0.0";
export const armarLector = (alAvanzar: (parte: number) => void): Promise<Worker> => import("tesseract.js").then(({ createWorker }) => createWorker("spa", 1, {
    workerPath: `${BASE}/worker.min.js`, corePath: BASE, langPath: BASE, workerBlobURL: false, gzip: true,
    logger: (m) => { if (m.status === "recognizing text") alAvanzar(m.progress); },
}));

/** Las palabras de cada línea con su caja, en los píxeles de lo que se leyó divididos por `escala`. */
export async function leerPalabras(lector: Worker, imagen: HTMLCanvasElement, escala = 1): Promise<Palabra[][]> {
    const { data } = await lector.recognize(imagen, {}, { text: false, blocks: true });
    return (data.blocks ?? []).flatMap((b) => b.paragraphs).flatMap((p) => p.lines).map((l) => l.words.filter((w) => w.text.trim()).map(({ text, bbox: c }) => ({
        texto: text, x: c.x0 / escala, y: c.y0 / escala, w: (c.x1 - c.x0) / escala, h: (c.y1 - c.y0) / escala,
    }))).filter((l) => l.length);
}
