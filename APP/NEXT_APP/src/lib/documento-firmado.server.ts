import "server-only";
import { formularioFirma, leerRespuestas } from "@/lib/formulario-firma";
import { sanitizeQuotationHtml } from "@/lib/quotation-sanitizer";
import { huellaDocumento, insertarFirma, limpiarPngFirma } from "@/lib/quotation-signature";

/** Los datos de la firma que se dibujan dentro del documento. */
export const CAMPOS_FIRMA = { signerName: true, signerRut: true, signatureImage: true, signedAt: true, signedDocumentHash: true, respuestas: true } as const;

interface Aprobacion { signerName: string | null; signerRut: string | null; signatureImage: string | null; signedAt: Date | null; respuestas: unknown }

/**
 * El documento limpio con la firma puesta, o null si la firma no trae imagen o fecha. Se inserta después de limpiar (y se vuelve
 * a limpiar) para que también quede en las propuestas antiguas guardadas como LaTeX, que el limpiador convierte.
 */
export async function conFirma(html: string, a: Aprobacion): Promise<string | null> {
    const imagen = a.signatureImage ? limpiarPngFirma(a.signatureImage) : null;
    if (!imagen || !a.signedAt) return null;
    const documento = sanitizeQuotationHtml(html);
    return sanitizeQuotationHtml(await insertarFirma(documento, {
        nombre: a.signerName || "", rut: a.signerRut || "", imagen, fecha: a.signedAt, huella: huellaDocumento(html),
        respuestas: { formulario: formularioFirma(documento), valores: leerRespuestas(a.respuestas) },
    }));
}
