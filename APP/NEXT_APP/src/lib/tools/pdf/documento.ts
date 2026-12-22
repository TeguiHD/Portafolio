/**
 * Lo que las herramientas de PDF hacen con el archivo, sin navegador: abrir, armar uno nuevo con páginas elegidas, pasar
 * imágenes a PDF y estampar una firma. Todo trabaja sobre bytes; las pruebas lo corren en Node.
 */
import { PDFDocument, degrees } from "@cantoo/pdf-lib";

/** Por qué no se pudo abrir. «clave»: pide contraseña; «clave-mala»: la que se dio no es; «danado»: no es un PDF o viene cortado. */
export type FallaPdf = "clave" | "clave-mala" | "danado";
export class ErrorPdf extends Error {
    constructor(public readonly falla: FallaPdf) { super(falla); this.name = "ErrorPdf"; }
}

/** Abre un PDF. Uno con restricciones pero sin contraseña de apertura (muy común en bancos y servicios) se abre igual. */
export async function abrirPdf(bytes: Uint8Array, clave?: string): Promise<PDFDocument> {
    let doc: PDFDocument;
    try { doc = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false }); } catch { throw new ErrorPdf("danado"); }
    if (doc.isEncrypted) {
        try { doc = await PDFDocument.load(bytes, { password: clave ?? "", updateMetadata: false }); } catch { throw new ErrorPdf(clave ? "clave-mala" : "clave"); }
    }
    let paginas = 0;
    try { paginas = doc.getPageCount(); } catch { throw new ErrorPdf("danado"); }
    if (!paginas) throw new ErrorPdf("danado");
    return doc;
}

/** Una página del resultado: de qué documento sale, cuál es (desde 0) y cuánto se gira de más (0, 90, 180 o 270). */
export interface PaginaElegida { doc: number; pagina: number; giro?: number }

/** Arma un PDF nuevo con las páginas en ese orden. Una página repetida se copia de nuevo. */
export async function armarPdf(docs: readonly PDFDocument[], paginas: readonly PaginaElegida[]): Promise<Uint8Array> {
    if (!paginas.length) throw new RangeError("sin páginas");
    const nuevo = await PDFDocument.create();
    // Cada documento se copia de una vez: así las letras y las imágenes que comparten sus páginas van una sola vez.
    const copias = new Map<number, Awaited<ReturnType<PDFDocument["copyPages"]>>>();
    for (const d of new Set(paginas.map((p) => p.doc))) copias.set(d, await nuevo.copyPages(docs[d]!, paginas.filter((p) => p.doc === d).map((p) => p.pagina)));
    const turno = new Map<number, number>();
    for (const p of paginas) {
        const n = turno.get(p.doc) ?? 0, pagina = copias.get(p.doc)![n]!;
        turno.set(p.doc, n + 1);
        if (p.giro) pagina.setRotation(degrees((((pagina.getRotation().angle + p.giro) % 360) + 360) % 360));
        nuevo.addPage(pagina);
    }
    return nuevo.save({ useObjectStreams: true });
}

/** Las hojas que se ofrecen, en puntos (72 por pulgada). El oficio chileno mide 216 × 330 mm: no es el «legal» de Estados Unidos. */
const mm = (v: number) => (v * 72) / 25.4;
export const HOJAS = { carta: [mm(215.9), mm(279.4)], oficio: [mm(216), mm(330)], a4: [mm(210), mm(297)] } as const;
export type Hoja = keyof typeof HOJAS | "foto";

export interface ImagenPdf { bytes: Uint8Array; tipo: "jpg" | "png" }

/** Una imagen por página, centrada y sin deformarse. «foto»: la hoja toma la forma de la imagen. La hoja se acuesta si la imagen es apaisada. */
export async function imagenesAPdf(imagenes: readonly ImagenPdf[], { hoja, margen }: { hoja: Hoja; margen: number }): Promise<Uint8Array> {
    if (!imagenes.length) throw new RangeError("sin imágenes");
    const doc = await PDFDocument.create();
    for (const i of imagenes) {
        const img = i.tipo === "jpg" ? await doc.embedJpg(i.bytes) : await doc.embedPng(i.bytes);
        const orilla = mm(margen);
        let [w, h] = hoja === "foto" ? [mm(210), (mm(210) * img.height) / img.width] : HOJAS[hoja];
        if (hoja !== "foto" && img.width > img.height) [w, h] = [h, w];
        if (hoja === "foto") h += 2 * orilla * (1 - img.height / img.width);
        const escala = Math.min((w - 2 * orilla) / img.width, (h - 2 * orilla) / img.height), a = img.width * escala, b = img.height * escala;
        doc.addPage([w, h]).drawImage(img, { x: (w - a) / 2, y: (h - b) / 2, width: a, height: b });
    }
    return doc.save({ useObjectStreams: true });
}

/** Un sello sobre una página, en fracciones de la página tal como se ve (0 a 1, desde arriba a la izquierda). */
export interface Sello { pagina: number; png: Uint8Array; x: number; y: number; ancho: number; alto: number }

/** Dónde queda la esquina inferior izquierda del sello y cuánto se gira, aunque la página venga girada (los escaneos suelen). */
export function lugarDelSello(caja: { x: number; y: number; width: number; height: number }, giro: number, s: Omit<Sello, "png" | "pagina">) {
    const g = ((giro % 360) + 360) % 360, [W, H] = g % 180 ? [caja.height, caja.width] : [caja.width, caja.height];
    const X = s.x * W, Y = (1 - s.y - s.alto) * H, ancho = s.ancho * W, alto = s.alto * H;
    const [x, y] = g === 90 ? [caja.width - Y, X] : g === 180 ? [caja.width - X, caja.height - Y] : g === 270 ? [Y, caja.height - X] : [X, Y];
    return { x: caja.x + x, y: caja.y + y, ancho, alto, giro: g };
}

export async function estamparPdf(doc: PDFDocument, sellos: readonly Sello[]): Promise<Uint8Array> {
    const puestos = new Map<Uint8Array, Awaited<ReturnType<PDFDocument["embedPng"]>>>();
    for (const s of sellos) {
        const img = puestos.get(s.png) ?? await doc.embedPng(s.png), pagina = doc.getPage(s.pagina);
        puestos.set(s.png, img);
        const l = lugarDelSello(pagina.getCropBox(), pagina.getRotation().angle, s);
        pagina.drawImage(img, { x: l.x, y: l.y, width: l.ancho, height: l.alto, rotate: degrees(l.giro) });
    }
    return doc.save({ useObjectStreams: true });
}

/** «1-3, 7, 10-» → páginas desde 0, en ese orden. Null si algo no se entiende o se sale del documento. */
export function leerRango(texto: string, total: number): number[] | null {
    const salida: number[] = [];
    for (const parte of texto.split(/[,;\s]+/).filter(Boolean)) {
        const m = /^(\d+)?(-)?(\d+)?$/.exec(parte);
        if (!m || (!m[1] && !m[3])) return null;
        const a = m[1] ? +m[1] : 1, b = m[2] ? (m[3] ? +m[3] : total) : a;
        if (a < 1 || b < 1 || a > total || b > total) return null;
        for (let i = a; a <= b ? i <= b : i >= b; i += a <= b ? 1 : -1) salida.push(i - 1);
    }
    return salida.length ? salida : null;
}

/** Todas las páginas en hoja carta, centradas y sin deformarse. La hoja se acuesta si la página es apaisada. */
export async function hojasParejas(bytes: Uint8Array): Promise<Uint8Array> {
    const doc = await PDFDocument.load(bytes);
    for (const p of doc.getPages()) {
        const c = p.getCropBox(), girada = p.getRotation().angle % 180 !== 0, [w, h] = girada ? [c.height, c.width] : [c.width, c.height];
        const [W, H] = w > h ? [HOJAS.carta[1], HOJAS.carta[0]] : HOJAS.carta, escala = Math.min(W / w, H / h), [a, b] = girada ? [H, W] : [W, H];
        p.scaleContent(escala, escala); p.scaleAnnotations(escala, escala);
        // La hoja nueva se centra alrededor de lo que ya había: mover la caja evita tocar otra vez el contenido.
        const x = c.x * escala - (a - c.width * escala) / 2, y = c.y * escala - (b - c.height * escala) / 2;
        p.setMediaBox(x, y, a, b); p.setCropBox(x, y, a, b); p.setTrimBox(x, y, a, b); p.setBleedBox(x, y, a, b); p.setArtBox(x, y, a, b);
    }
    return doc.save({ useObjectStreams: true });
}
