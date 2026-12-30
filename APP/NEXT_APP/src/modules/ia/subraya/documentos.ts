import type JSZip from "jszip";
import type { PDFPageProxy } from "pdfjs-dist";
import { ErrorPdf } from "@/lib/tools/pdf/liviano";
import { abrirVista, type Vista } from "@/components/tools/documentos/vista";
import { parrafos } from "./pasajes";

/** Un documento ya abierto: su texto por página (los que no tienen páginas, en una sola) y, si es un PDF, el archivo para mostrarlo. */
export interface Documento { nombre: string; paginas: string[]; pdf?: Blob; /** Qué parte de las letras de un PDF mide menos de 2,5 mm, de 0 a 1. */ diminuta?: number }
const CHICA = 2.5 / 25.4 * 72;
/** Por qué uno quedó fuera, dicho para quien lo eligió. */
export class NoSirve extends Error { constructor(readonly causa: "clave" | "escaneo" | "danado" | "tipo" | "vacio" | "grande") { super(causa); } }

export const ACEPTA = ".pdf,.docx,.txt,.md,.srt,.vtt,.csv,application/pdf,text/plain";
const MAX_BYTES = 80 * 1024 * 1024;
/** Lo que puede ocupar el texto de un Word ya abierto. El peso del archivo no lo dice: uno de 300 KB puede traer 100 MB. */
const MAX_TEXTO = 30 * 1024 * 1024;

/** Un pedazo de texto de la página y dónde está: `de` y `a` son su tramo en el texto; lo demás viene de pdf.js. */
export interface Trozo { de: number; a: number; matriz: number[]; ancho: number; alto: number }
/** El texto de una página, en el orden en que viene, con sus saltos puestos según la distancia entre renglones. */
export async function leerPagina(p: PDFPageProxy): Promise<{ texto: string; trozos: Trozo[] }> {
    const { items } = await p.getTextContent(), trozos: Trozo[] = []; let texto = "", antes: { x: number; y: number; alto: number } | null = null;
    for (const it of items) {
        if (!("str" in it)) continue;
        const m = it.transform as number[], alto = it.height || Math.hypot(m[2]!, m[3]!) || 10, x = m[4]!, y = m[5]!;
        if (it.str.trim()) {
            if (antes && !/\s$/.test(texto)) {
                const baja = Math.abs(antes.y - y);
                if (baja > alto * 1.75) texto += "\n\n"; else if (baja > alto * 0.5) texto += "\n"; else if (x - antes.x > alto * 0.18) texto += " ";
            }
            trozos.push({ de: texto.length, a: texto.length + it.str.length, matriz: m, ancho: it.width, alto });
            texto += it.str; antes = { x: x + it.width, y, alto };
        } else if (it.str && texto && !/\s$/.test(texto)) texto += " ";
    }
    return { texto: parrafos(texto), trozos };
}

async function dePdf(archivo: Blob, nombre: string, sigue: () => boolean): Promise<Documento> {
    let vista: Vista;
    try { vista = await abrirVista(new Uint8Array(await archivo.arrayBuffer())); } catch (e) { throw new NoSirve(e instanceof ErrorPdf && e.falla !== "danado" ? "clave" : "danado"); }
    try {
        const paginas: string[] = []; let letras = 0, chicas = 0;
        for (let n = 1; n <= vista.numPages && sigue(); n++) { const p = await vista.getPage(n), { texto, trozos } = await leerPagina(p); paginas.push(texto); for (const t of trozos) { const l = t.a - t.de; letras += l; if (t.alto < CHICA) chicas += l; } p.cleanup(); }
        // Un escaneo es una foto de la hoja: no trae letras, o trae apenas el número de página.
        if (paginas.join("").replace(/\s/g, "").length < 20 * paginas.length) throw new NoSirve("escaneo");
        return { nombre, paginas, pdf: archivo, diminuta: letras ? chicas / letras : 0 };
    } finally { void vista.loadingTask.destroy(); }
}

/** JSZip también lee una parte por pedazos, pero sus tipos solo lo declaran para el ZIP entero. */
type ParteZip = JSZip.JSZipObject & { internalStream(tipo: "uint8array"): JSZip.JSZipStreamHelper<Uint8Array<ArrayBuffer>> };
/** El texto de una parte, contando lo que ocupa a medida que se abre: al pasar del máximo se corta ahí. */
const leerParte = (parte: ParteZip) => new Promise<string>((si, no) => {
    const pedazos: Uint8Array<ArrayBuffer>[] = [], s = parte.internalStream("uint8array"); let van = 0;
    s.on("data", (d) => { van += d.length; if (van <= MAX_TEXTO) pedazos.push(d); else { s.pause(); no(new NoSirve("grande")); } }).on("error", no).on("end", () => si(new Blob(pedazos).text())).resume();
});

/** Word (.docx) es un ZIP con el texto en XML: un párrafo por <w:p>. */
async function deWord(archivo: Blob, nombre: string): Promise<Documento> {
    let xml = "";
    try { const parte = (await (await import("jszip")).default.loadAsync(archivo)).file("word/document.xml"); if (parte) xml = await leerParte(parte as ParteZip); }
    catch (e) { throw e instanceof NoSirve ? e : new NoSirve("danado"); }
    if (!xml) throw new NoSirve("danado");
    const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main", d = new DOMParser().parseFromString(xml, "application/xml");
    const texto = [...d.getElementsByTagNameNS(W, "p")].map((p) => [...p.getElementsByTagNameNS(W, "*")].map((e) => (e.localName === "t" ? e.textContent ?? "" : e.localName === "tab" ? " " : e.localName === "br" ? "\n" : "")).join("")).join("\n");
    return { nombre, paginas: [texto] };
}

const deTexto = (t: string, nombre: string): Documento => {
    // De unos subtítulos se leen las frases, no los tiempos.
    const limpio = /\.(srt|vtt)$/i.test(nombre) ? t.replace(/^\uFEFF?WEBVTT.*$/m, "").replace(/^(?:\d+\s*\n)?[\d:.,]+ --> .*$/gm, "") : t;
    return { nombre, paginas: [parrafos(limpio.replace(/^\uFEFF/, ""))] };
};

export async function abrirDocumento(archivo: Blob, nombre: string, sigue: () => boolean = () => true): Promise<Documento> {
    if (archivo.size > MAX_BYTES) throw new NoSirve("grande");
    const cabeza = new Uint8Array(await archivo.slice(0, 1024).arrayBuffer()), dice = String.fromCharCode(...cabeza);
    let d: Documento;
    if (dice.includes("%PDF-")) d = await dePdf(archivo, nombre, sigue);
    else if (dice.startsWith("PK") && /\.docx$/i.test(nombre)) d = await deWord(archivo, nombre);
    else {
        const bytes = await archivo.arrayBuffer(); let t: string;
        // Un .txt antiguo de Windows no viene en UTF-8.
        try { t = new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { t = new TextDecoder("windows-1252").decode(bytes); }
        // eslint-disable-next-line no-control-regex -- los caracteres de control son la señal de que no es texto
        if (/[\0-\x08]/.test(t.slice(0, 4000))) throw new NoSirve("tipo");
        d = deTexto(t, nombre);
    }
    if (!d.paginas.some((p) => /\p{L}{2}/u.test(p))) throw new NoSirve("vacio");
    return d;
}

export const MOTIVO: Record<NoSirve["causa"], string> = {
    clave: "pide contraseña para abrirse", escaneo: "es un escaneo: sus hojas son fotos, sin letras que leer", danado: "no se pudo abrir", tipo: "no es un PDF, un Word ni un texto", vacio: "no tiene texto", grande: "es demasiado grande para leerlo aquí",
};
