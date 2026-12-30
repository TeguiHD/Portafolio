import type { PDFDocumentProxy } from "pdfjs-dist";
import { ErrorPdf } from "@/lib/tools/pdf/liviano";

/** Lo que pdf.js necesita para dibujar cualquier PDF, servido desde el propio sitio (scripts/modelos-ia.mjs). */
const BASE = "/ia/documentos/pdfjs-6.5.438/";

export type Vista = PDFDocumentProxy;

let cargando: Promise<typeof import("pdfjs-dist")> | null = null;
/** pdf.js baja recién cuando se abre el primer archivo. La versión «legacy» funciona también en navegadores de hace unos años. */
function lector() {
    cargando ??= import("pdfjs-dist/legacy/build/pdf.mjs").then((m) => { m.GlobalWorkerOptions.workerSrc = `${BASE}pdf.worker.min.mjs`; return m as unknown as typeof import("pdfjs-dist"); });
    cargando.catch(() => { cargando = null; });
    return cargando;
}

/** Los números con que pdf.js nombra cada cosa que dibuja. */
export const OPERACIONES = async (): Promise<Record<string, number>> => (await lector()).OPS;

/** Abre el PDF para dibujarlo. Los bytes se copian: el Worker se queda con los suyos. */
export async function abrirVista(bytes: Uint8Array, clave?: string): Promise<Vista> {
    const { getDocument } = await lector();
    try {
        return await getDocument({
            data: bytes.slice(), password: clave, cMapUrl: `${BASE}cmaps/`, cMapPacked: true, standardFontDataUrl: `${BASE}standard_fonts/`, wasmUrl: `${BASE}wasm/`, iccUrl: `${BASE}iccs/`,
        }).promise;
    } catch (e) {
        const nombre = (e as { name?: string }).name;
        throw new ErrorPdf(nombre === "PasswordException" ? (clave ? "clave-mala" : "clave") : "danado");
    }
}

/** Un canvas demasiado grande sale en blanco en los teléfonos: hasta 16 millones de píxeles. */
const TOPE = 16_000_000;

/** Dibuja una página (desde 1) con ese ancho en píxeles, sobre blanco. `giro` se suma al que ya trae la página. */
export async function pintarPagina(vista: Vista, n: number, ancho: number, lienzo = document.createElement("canvas"), giro = 0): Promise<HTMLCanvasElement> {
    const pagina = await vista.getPage(n), rotation = (pagina.rotate + giro) % 360, base = pagina.getViewport({ scale: 1, rotation });
    let escala = ancho / base.width;
    if (base.width * base.height * escala * escala > TOPE) escala = Math.sqrt(TOPE / (base.width * base.height));
    const viewport = pagina.getViewport({ scale: escala, rotation });
    lienzo.width = Math.max(1, Math.round(viewport.width)); lienzo.height = Math.max(1, Math.round(viewport.height));
    await pagina.render({ canvas: lienzo, viewport, background: "#ffffff" }).promise;
    pagina.cleanup();
    return lienzo;
}

export const aBlob = (c: HTMLCanvasElement, tipo: string, calidad?: number) => new Promise<Blob>((si, no) => c.toBlob((b) => (b ? si(b) : no(new Error("sin imagen"))), tipo, calidad));
