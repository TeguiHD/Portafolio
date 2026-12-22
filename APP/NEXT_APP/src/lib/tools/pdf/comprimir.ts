/**
 * Baja el peso de un PDF sin convertirlo en fotos: solo vuelve a codificar sus imágenes, así que el texto se sigue
 * pudiendo buscar, copiar y leer con un lector de pantalla. La mayoría de los compresores en línea aplana la página.
 */
import { PDFArray, PDFDict, PDFName, PDFNumber, PDFRawStream, PDFRef, type PDFDocument, decodePDFRawStream } from "@cantoo/pdf-lib";

export interface ImagenDentro { formato: "jpg" | "rgb" | "gris"; bytes: Uint8Array; ancho: number; alto: number }
/** Recibe una imagen y la devuelve en JPEG, achicada si pasa de `maxLado`. En el sitio lo hace un canvas; en las pruebas, sharp. */
export type Recodificar = (img: ImagenDentro, maxLado: number, calidad: number) => Promise<{ jpg: Uint8Array; ancho: number; alto: number } | null>;
export interface Compresion { bytes: Uint8Array; imagenes: number; achicadas: number }

const N = (s: string) => PDFName.of(s);

/** Cuántos canales tiene el espacio de color; null si es uno que no conviene tocar (CMYK, paleta, Lab, tintas planas). */
function canales(dict: PDFDict): 1 | 3 | null {
    let cs = dict.lookup(N("ColorSpace"));
    if (cs instanceof PDFArray) {
        const tipo = cs.lookup(0);
        if (tipo === N("CalRGB")) return 3;
        if (tipo === N("CalGray")) return 1;
        if (tipo !== N("ICCBased")) return null;
        const perfil = cs.lookup(1), n = perfil instanceof PDFRawStream ? perfil.dict.lookup(N("N")) : undefined;
        cs = n;
        return cs instanceof PDFNumber ? (cs.asNumber() === 3 ? 3 : cs.asNumber() === 1 ? 1 : null) : null;
    }
    return cs === N("DeviceRGB") ? 3 : cs === N("DeviceGray") ? 1 : null;
}

/** Deshace el predictor de PNG (15): cada fila se guardó como diferencia con sus vecinas. */
export function sinPredictor(datos: Uint8Array, porFila: number, bpp: number): Uint8Array | null {
    const filas = Math.floor(datos.length / (porFila + 1)), sale = new Uint8Array(filas * porFila);
    for (let f = 0; f < filas; f++) {
        const tipo = datos[f * (porFila + 1)]!, de = f * (porFila + 1) + 1, a = f * porFila;
        if (tipo > 4) return null;
        for (let i = 0; i < porFila; i++) {
            const izq = i >= bpp ? sale[a + i - bpp]! : 0, sobre = f ? sale[a + i - porFila]! : 0, diag = f && i >= bpp ? sale[a + i - porFila - bpp]! : 0;
            let suma = 0;
            if (tipo === 1) suma = izq; else if (tipo === 2) suma = sobre; else if (tipo === 3) suma = (izq + sobre) >> 1;
            else if (tipo === 4) { const p = izq + sobre - diag, pa = Math.abs(p - izq), pb = Math.abs(p - sobre), pc = Math.abs(p - diag); suma = pa <= pb && pa <= pc ? izq : pb <= pc ? sobre : diag; }
            sale[a + i] = (datos[de + i]! + suma) & 255;
        }
    }
    return sale;
}

/** El descompresor de pdf-lib no acepta parámetros: se le pasa la misma corriente sin ellos y el predictor se deshace aquí. */
function inflar(s: PDFRawStream): Uint8Array {
    const d = s.dict.clone(); d.delete(N("DecodeParms"));
    return decodePDFRawStream(PDFRawStream.of(d, s.getContents())).decode();
}

function leerImagen(s: PDFRawStream): ImagenDentro | null {
    const d = s.dict, num = (k: string) => { const v = d.lookup(N(k)); return v instanceof PDFNumber ? v.asNumber() : 0; };
    if (d.lookup(N("Subtype")) !== N("Image") || d.has(N("ImageMask")) || d.has(N("Decode")) || d.lookup(N("Mask")) instanceof PDFArray) return null;
    const ancho = num("Width"), alto = num("Height"), c = canales(d);
    if (!c || ancho < 64 || alto < 64 || num("BitsPerComponent") !== 8) return null;
    let filtro = d.lookup(N("Filter")), parms = d.lookup(N("DecodeParms"));
    if (filtro instanceof PDFArray) { if (filtro.size() !== 1) return null; filtro = filtro.lookup(0); if (parms instanceof PDFArray) parms = parms.lookup(0); }
    if (filtro === N("DCTDecode")) return { formato: "jpg", bytes: s.getContents(), ancho, alto };
    if (filtro !== N("FlateDecode")) return null;
    let datos: Uint8Array | null;
    try { datos = inflar(s); } catch { return null; }
    const pred = parms instanceof PDFDict ? parms.lookup(N("Predictor")) : undefined, p = pred instanceof PDFNumber ? pred.asNumber() : 1;
    if (p >= 10) datos = sinPredictor(datos, ancho * c, c); else if (p !== 1) return null;
    return datos && datos.length >= ancho * alto * c ? { formato: c === 3 ? "rgb" : "gris", bytes: datos.subarray(0, ancho * alto * c), ancho, alto } : null;
}

/** Recorre las imágenes del documento y deja, de cada una, la versión que pese menos. Si no se ganó nada, devuelve el original. */
export async function comprimirPdf(doc: PDFDocument, original: Uint8Array, { maxLado, calidad }: { maxLado: number; calidad: number }, recodificar: Recodificar, alAvanzar?: (hechas: number, total: number) => void): Promise<Compresion> {
    const ctx = doc.context, todas: [PDFRef, PDFRawStream][] = [], mascaras = new Set<string>();
    for (const [ref, obj] of ctx.enumerateIndirectObjects()) {
        if (!(obj instanceof PDFRawStream) || obj.dict.lookup(N("Subtype")) !== N("Image")) continue;
        todas.push([ref, obj]);
        for (const k of ["SMask", "Mask"]) { const m = obj.dict.get(N(k)); if (m instanceof PDFRef) mascaras.add(m.toString()); }
    }
    let achicadas = 0, hechas = 0;
    for (const [ref, s] of todas) {
        const img = mascaras.has(ref.toString()) ? null : leerImagen(s), nueva = img ? await recodificar(img, maxLado, calidad).catch(() => null) : null;
        if (nueva && nueva.jpg.length < s.getContents().length * 0.95) {
            const dict: Record<string, unknown> = { Type: "XObject", Subtype: "Image", Width: nueva.ancho, Height: nueva.alto, ColorSpace: "DeviceRGB", BitsPerComponent: 8, Filter: "DCTDecode" };
            const limpia = ctx.stream(nueva.jpg, dict as Parameters<typeof ctx.stream>[1]);
            for (const k of ["SMask", "Mask", "OC", "Name"]) { const v = s.dict.get(N(k)); if (v) limpia.dict.set(N(k), v); }
            ctx.assign(ref, limpia); achicadas++;
        }
        alAvanzar?.(++hechas, todas.length);
    }
    const bytes = await doc.save({ useObjectStreams: true });
    return bytes.length < original.length ? { bytes, imagenes: todas.length, achicadas } : { bytes: original, imagenes: todas.length, achicadas: 0 };
}
