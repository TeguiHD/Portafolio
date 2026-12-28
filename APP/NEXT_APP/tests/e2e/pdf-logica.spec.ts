import { expect, test } from "@playwright/test";
import { PDFDocument, StandardFonts, degrees } from "@cantoo/pdf-lib";
import sharp from "sharp";
import { comprimirPdf, sinPredictor, type Recodificar } from "@/lib/tools/pdf/comprimir";
import { abrirPdf, armarPdf, estamparPdf, imagenesAPdf, lugarDelSello } from "@/lib/tools/pdf/documento";
import { ErrorPdf, leerRango } from "@/lib/tools/pdf/liviano";

/** Un PDF con tantas páginas como anchos: el ancho dice cuál es cada una después de moverla. */
async function pdfDe(anchos: number[], giro = 0) {
    const d = await PDFDocument.create(), letra = await d.embedFont(StandardFonts.Helvetica);
    for (const w of anchos) { const p = d.addPage([w, 400]); p.drawText(`hoja ${w}`, { x: 20, y: 200, font: letra }); if (giro) p.setRotation(degrees(giro)); }
    return d.save();
}
const anchosDe = async (b: Uint8Array) => (await PDFDocument.load(b)).getPages().map((p) => p.getWidth());
const ruido = (w: number, h: number) => { const b = Buffer.alloc(w * h * 3); let s = 7; for (let i = 0; i < b.length; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; b[i] = 128 + ((s >> 16) % 60) + ((i / 3 / w) | 0) % 40; } return b; };
const conSharp: Recodificar = async (img, max, calidad) => {
    const e = img.formato === "jpg" ? sharp(img.bytes) : sharp(img.bytes, { raw: { width: img.ancho, height: img.alto, channels: img.formato === "rgb" ? 3 : 1 } });
    const r = await e.resize({ width: max, height: max, fit: "inside", withoutEnlargement: true }).toColourspace("srgb").jpeg({ quality: Math.round(calidad * 100) }).toBuffer({ resolveWithObject: true });
    return { jpg: r.data, ancho: r.info.width, alto: r.info.height };
};

test("une dos PDF en el orden pedido, repite páginas y suma el giro al que ya traían", async () => {
    const a = await abrirPdf(await pdfDe([100, 110, 120])), b = await abrirPdf(await pdfDe([200, 210], 90));
    const bytes = await armarPdf([a, b], [{ doc: 1, pagina: 1, giro: 270 }, { doc: 0, pagina: 2 }, { doc: 0, pagina: 0, giro: 90 }, { doc: 0, pagina: 2 }]);
    expect(await anchosDe(bytes)).toEqual([210, 120, 100, 120]);
    expect((await PDFDocument.load(bytes)).getPages().map((p) => p.getRotation().angle)).toEqual([0, 0, 90, 0]);
});

test("con contraseña: la pide, avisa si no es y abre con la correcta; las restricciones sin clave no estorban", async () => {
    const d = await PDFDocument.load(await pdfDe([100]));
    d.encrypt({ userPassword: "gato", ownerPassword: "dueña" });
    const cerrado = await d.save();
    await expect(abrirPdf(cerrado)).rejects.toMatchObject({ falla: "clave" });
    await expect(abrirPdf(cerrado, "perro")).rejects.toMatchObject({ falla: "clave-mala" });
    const abierto = await abrirPdf(cerrado, "gato");
    const libre = await armarPdf([abierto], [{ doc: 0, pagina: 0 }]);
    expect((await PDFDocument.load(libre)).isEncrypted).toBe(false);
    const e = await PDFDocument.load(await pdfDe([130]));
    e.encrypt({ userPassword: "", ownerPassword: "banco", permissions: { modifying: false, copying: false } });
    expect((await abrirPdf(await e.save())).getPageCount()).toBe(1);
});

test("lo que no es un PDF, o viene cortado, da un error propio", async () => {
    for (const malo of [new Uint8Array(0), new TextEncoder().encode("hola"), (await pdfDe([100])).slice(0, 60)]) {
        const e = await abrirPdf(malo).then(() => null, (x) => x);
        expect(e).toBeInstanceOf(ErrorPdf); expect(e.falla).toBe("danado");
    }
});

test("imágenes a PDF: carta, oficio chileno y a la medida de la foto, sin deformar", async () => {
    const jpg = await sharp({ create: { width: 300, height: 200, channels: 3, background: "#a33" } }).jpeg().toBuffer(), png = await sharp({ create: { width: 200, height: 300, channels: 4, background: "#0a0" } }).png().toBuffer();
    const oficio = (await PDFDocument.load(await imagenesAPdf([{ bytes: jpg, tipo: "jpg" }, { bytes: png, tipo: "png" }], { hoja: "oficio", margen: 10 }))).getPages();
    expect(oficio.map((p) => [Math.round(p.getWidth()), Math.round(p.getHeight())])).toEqual([[935, 612], [612, 935]]); // la apaisada acuesta la hoja
    const foto = (await PDFDocument.load(await imagenesAPdf([{ bytes: jpg, tipo: "jpg" }], { hoja: "foto", margen: 0 }))).getPage(0);
    expect(foto.getWidth() / foto.getHeight()).toBeCloseTo(1.5, 3);
});

test("el sello queda derecho y donde se puso, con la página en cualquiera de sus cuatro giros", async () => {
    const caja = { x: 0, y: 0, width: 600, height: 800 }, s = { x: 0.1, y: 0.2, ancho: 0.3, alto: 0.1 };
    expect(lugarDelSello(caja, 0, s)).toMatchObject({ x: 60, y: 560, ancho: 180, alto: 80, giro: 0 });
    // Girada 90°, la página se ve de 800 × 600: el ancho del sello se mide sobre los 800.
    const g90 = lugarDelSello(caja, 90, s); expect(g90.ancho).toBe(240); expect([g90.x, g90.y].map(Math.round)).toEqual([180, 80]);
    const g180 = lugarDelSello(caja, 180, s); expect([g180.x, g180.y].map(Math.round)).toEqual([540, 240]);
    const g270 = lugarDelSello(caja, 270, s); expect([g270.x, g270.y].map(Math.round)).toEqual([420, 720]);
    const png = await sharp({ create: { width: 60, height: 20, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0.5 } } }).png().toBuffer();
    const sale = await estamparPdf(await abrirPdf(await pdfDe([300, 300], 90)), [{ pagina: 1, png, ...s }, { pagina: 0, png, ...s }]);
    expect(await anchosDe(sale)).toEqual([300, 300]);
});

test("comprimir achica las imágenes y conserva el texto; si no hay qué ganar, entrega el original", async () => {
    const d = await PDFDocument.create(), letra = await d.embedFont(StandardFonts.Helvetica), p = d.addPage([600, 800]);
    p.drawText("Contrato de arriendo", { x: 50, y: 700, font: letra });
    p.drawImage(await d.embedJpg(await sharp(ruido(1600, 1200), { raw: { width: 1600, height: 1200, channels: 3 } }).jpeg({ quality: 96 }).toBuffer()), { x: 0, y: 0, width: 600, height: 450 });
    p.drawImage(await d.embedPng(await sharp(ruido(900, 700), { raw: { width: 900, height: 700, channels: 3 } }).png().toBuffer()), { x: 0, y: 450, width: 200, height: 150 });
    const original = await d.save(), avances: number[] = [];
    const r = await comprimirPdf(await abrirPdf(original), original, { maxLado: 800, calidad: 0.6 }, conSharp, (h) => avances.push(h));
    expect(r.achicadas).toBe(2); expect(avances).toEqual([1, 2]);
    expect(r.bytes.length).toBeLessThan(original.length / 4);
    // El texto sigue siendo texto: pdf.js lo lee.
    const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const t = await (await (await getDocument({ data: r.bytes.slice(), useSystemFonts: false }).promise).getPage(1)).getTextContent();
    expect(t.items.map((i) => ("str" in i ? i.str : "")).join("")).toContain("Contrato de arriendo");
    const solo = await pdfDe([100]), igual = await comprimirPdf(await abrirPdf(solo), solo, { maxLado: 800, calidad: 0.6 }, conSharp);
    expect(igual.imagenes).toBe(0); expect(igual.bytes.length).toBeLessThanOrEqual(solo.length);
});

test("el predictor de PNG se deshace en sus cinco variantes", () => {
    // Dos filas de 2 píxeles RGB por tipo; la segunda usa la primera como vecina.
    const fila1 = [10, 20, 30, 40, 50, 60], fila2 = [11, 22, 33, 44, 55, 66];
    const paeth = (a: number, b: number, c: number) => { const p = a + b - c, x = Math.abs(p - a), y = Math.abs(p - b), z = Math.abs(p - c); return x <= y && x <= z ? a : y <= z ? b : c; };
    for (let tipo = 0; tipo <= 4; tipo++) {
        const cod = fila2.map((v, i) => { const a = i >= 3 ? fila2[i - 3]! : 0, b = fila1[i]!, c = i >= 3 ? fila1[i - 3]! : 0; return (v - [0, a, b, (a + b) >> 1, paeth(a, b, c)][tipo]!) & 255; });
        expect([...sinPredictor(Uint8Array.from([0, ...fila1, tipo, ...cod]), 6, 3)!]).toEqual([...fila1, ...fila2]);
    }
    expect(sinPredictor(Uint8Array.from([9, 1, 1, 1]), 3, 3)).toBeNull();
});

test("los rangos se leen como en una impresora", () => {
    expect(leerRango("1-3, 7", 8)).toEqual([0, 1, 2, 6]);
    expect(leerRango("6-", 8)).toEqual([5, 6, 7]);
    expect(leerRango("-2", 8)).toEqual([0, 1]);
    expect(leerRango("3-1", 8)).toEqual([2, 1, 0]);
    for (const malo of ["", "0", "9", "2-9", "a", "1--2", "-"]) expect(leerRango(malo, 8), malo).toBeNull();
});
