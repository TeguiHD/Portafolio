/**
 * Hoja carta de etiquetas con código de barras, en vectores: las barras salen con su medida exacta en cualquier impresora.
 * Se carga solo al pedir el PDF.
 */
import { PDFDocument, rgb, StandardFonts, type PDFFont } from "@cantoo/pdf-lib";
import { tramos, type Barras } from "../codigo-barras";
import { HOJAS } from "./documento";

export interface EtiquetaLista { barras: Barras; nombre: string; precio: string }
export const GRILLAS = { 2: 6, 3: 9, 4: 12 } as const;
export type Columnas = keyof typeof GRILLAS;
const MM = 72 / 25.4, MARGEN = 9 * MM, AIRE = 3 * MM, MODULO_MAX = 0.33 * MM;
/** Bajo este ancho de módulo una impresora corriente junta las barras. */
export const MODULO_MIN = 0.19 * MM;

/** Ancho de módulo con que un código cabe en su etiqueta. */
export function moduloPara(b: Barras, columnas: Columnas): number {
    return Math.min(MODULO_MAX, ((HOJAS.carta[0] - 2 * MARGEN) / columnas - 2 * AIRE) / (b.modulos.length + b.quieta[0] + b.quieta[1]));
}

/** Lo que la letra Helvetica del PDF sabe escribir (con tildes y ñ, sin emojis), recortado a lo que cabe. */
function ajustar(texto: string, letra: PDFFont, tam: number, ancho: number): string {
    let t = texto.normalize("NFC").replace(/[^\x20-\x7e\xa1-\xff]/g, ""); if (letra.widthOfTextAtSize(t, tam) <= ancho) return t;
    while (t && letra.widthOfTextAtSize(`${t}...`, tam) > ancho) t = t.slice(0, -1);
    return `${t.trimEnd()}...`;
}

export async function hojaDeEtiquetas(etiquetas: readonly EtiquetaLista[], columnas: Columnas): Promise<Uint8Array> {
    const doc = await PDFDocument.create(), normal = await doc.embedFont(StandardFonts.Helvetica), negrita = await doc.embedFont(StandardFonts.HelveticaBold);
    doc.setTitle("Etiquetas con código de barras"); doc.setCreator("devnico.cl");
    const [W, H] = HOJAS.carta, filas = GRILLAS[columnas], w = (W - 2 * MARGEN) / columnas, h = (H - 2 * MARGEN) / filas, negro = rgb(0, 0, 0), porHoja = columnas * filas;
    for (let i = 0; i < etiquetas.length; i += porHoja) {
        const pagina = doc.addPage([W, H]);
        etiquetas.slice(i, i + porHoja).forEach((e, k) => {
            const x = MARGEN + (k % columnas) * w, y = H - MARGEN - (Math.floor(k / columnas) + 1) * h, util = w - 2 * AIRE, centro = x + w / 2;
            const escribir = (t: string, letra: PDFFont, tam: number, abajo: number) => { const s = ajustar(t, letra, tam, util); if (s) pagina.drawText(s, { x: centro - letra.widthOfTextAtSize(s, tam) / 2, y: abajo, size: tam, font: letra, color: negro }); };
            let techo = y + h - AIRE; if (e.nombre) { escribir(e.nombre, normal, 8, techo - 7); techo -= 11; }
            let piso = y + AIRE; if (e.precio) { escribir(e.precio, negrita, 11, piso); piso += 13; }
            escribir(e.barras.valor, normal, 7, piso); piso += 9;
            const m = moduloPara(e.barras, columnas), x0 = centro - (e.barras.modulos.length * m) / 2;
            for (const [desde, ancho] of tramos(e.barras.modulos)) pagina.drawRectangle({ x: x0 + desde * m, y: piso, width: ancho * m, height: techo - piso, color: negro });
        });
    }
    return doc.save();
}
