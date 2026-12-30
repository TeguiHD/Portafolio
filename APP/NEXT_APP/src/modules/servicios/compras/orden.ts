import { articulo, pesos, PUESTOS, total, type Pedido } from "./motor";

/** La orden de compra de un pedido aprobado, en PDF y armada en el navegador. Dice en la hoja que es de muestra. */
export async function ordenEnPdf(p: Pedido, fecha: string): Promise<Blob> {
    const { PDFDocument, StandardFonts, rgb } = await import("@cantoo/pdf-lib");
    const doc = await PDFDocument.create(), normal = await doc.embedFont(StandardFonts.Helvetica), gruesa = await doc.embedFont(StandardFonts.HelveticaBold), tinta = rgb(0.08, 0.14, 0.23), gris = rgb(0.4, 0.45, 0.52);
    doc.setTitle(`Orden de compra ${p.folio} (muestra)`);
    const hoja = doc.addPage([612, 792]), a = articulo(p.articulo)!, suma = total(p), neto = Math.round(suma / 1.19);
    const pon = (t: string, x: number, y: number, size = 11, font = normal, color = tinta) => hoja.drawText(t, { x, y, size, font, color });
    const alFinal = (t: string, y: number, font = normal) => pon(t, 556 - font.widthOfTextAtSize(t, 11), y, 11, font);
    const linea = (y: number) => hoja.drawLine({ start: { x: 56, y }, end: { x: 556, y }, thickness: 0.7, color: gris });
    pon(`Orden de compra ${p.folio}`, 56, 716, 24, gruesa); pon(fecha, 56, 694, 11, normal, gris);
    pon("Para qué", 56, 650, 10, normal, gris); pon(caben(p.para), 56, 634, 12);
    pon("Artículo", 56, 590, 10, normal, gris); pon("Cantidad", 330, 590, 10, normal, gris); pon("Precio", 430, 590, 10, normal, gris); linea(582);
    pon(a.nombre, 56, 562); pon(String(p.cuantos), 330, 562); pon(pesos(a.precio), 430, 562); alFinal(pesos(suma), 562); linea(548);
    ([["Neto", pesos(neto)], ["IVA (19 %)", pesos(suma - neto)], ["Total", pesos(suma)]] as const).forEach(([n, v], i) => { const f = i === 2 ? gruesa : normal; pon(n, 430, 526 - i * 18, 11, f); alFinal(v, 526 - i * 18, f); });
    pon(`Pidió: ${PUESTOS.taller.persona}, ${PUESTOS.taller.nombre}`, 56, 440); pon(`Aprobó: ${PUESTOS.jefatura.persona}, ${PUESTOS.jefatura.nombre}`, 56, 422);
    pon("Documento de muestra, con datos inventados.", 56, 56, 10, normal, gris);
    return new Blob([await doc.save() as BlobPart], { type: "application/pdf" });
}
/** La letra estándar del PDF no dibuja emojis ni otros alfabetos: se reemplazan para que la orden igual salga. */
const caben = (t: string) => { const s = t.normalize("NFC").replace(/[^\u0020-\u007e\u00a1-\u00ff]/gu, "?"); return s.length > 80 ? `${s.slice(0, 79)}-` : s; };
