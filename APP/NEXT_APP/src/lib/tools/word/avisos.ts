/** Qué es de verdad el archivo elegido, por sus primeros bytes, y lo que se le dice a quien trae otra cosa. */
export function queEs(b: Uint8Array): "docx" | "viejo" | "pdf" | "rtf" | "odt" | "otro" {
    const t = new TextDecoder("latin1").decode(b.subarray(0, 120));
    if (t.startsWith("PK\u0003\u0004")) return t.includes("mimetypeapplication/vnd.oasis") ? "odt" : "docx";
    if (t.startsWith("\u00d0\u00cf\u0011\u00e0")) return "viejo";
    return t.includes("%PDF-") ? "pdf" : t.startsWith("{\\rtf") ? "rtf" : "otro";
}
export const NO_ES: Record<Exclude<ReturnType<typeof queEs>, "docx">, string> = {
    viejo: "Es un .doc antiguo o un Word con contraseña. Ábrelo en Word y guárdalo como .docx, sin contraseña.",
    pdf: "Eso es un PDF. Para sacarle el texto usa «Imagen a texto».",
    rtf: "Es un archivo RTF. Ábrelo en Word y guárdalo como .docx.",
    odt: "Es un documento de LibreOffice. Ábrelo ahí y guárdalo como .docx.",
    otro: "Ese archivo no es un Word.",
};

/** El motor habla en inglés: lo que puede ver una persona, dicho en español. Lo que no está aquí se resume. */
const DICHOS: [RegExp, string][] = [
    [/up to \d+ pages|page limit/i, "Pasa de 200 páginas, el máximo que se puede trabajar aquí."],
    [/opens DOCX files up to|expand|more than this editor opens/i, "Pesa demasiado para abrirlo aquí."],
    [/password|encrypt|protected with/i, "Tiene contraseña. Quítasela en Word y vuelve a abrirlo."],
    [/not a supported DOCX|spreadsheet|presentation|workbook|slide|OpenDocument|Unsupported DOCX document location/i, "Ese archivo no es un Word."],
    [/Could not read this DOCX|compression/i, "El archivo está dañado y no se pudo abrir."],
    [/Only standard \.docx/i, "Ese tipo de Word no se puede abrir aquí: guárdalo como .docx, sin macros."],
    [/no document body|not well-formed|Invalid (zip|package)|corrupt|could not be read/i, "El archivo está dañado y no se pudo abrir."],
    [/read-only/i, "Este documento está solo para leer."],
    [/insertion position changed/i, "Moviste el cursor mientras cargaba la imagen. Prueba otra vez."],
    [/(image|picture).*(PNG|JPEG|MB|megapixel|pixels|decoded|incomplete)/i, "Esa imagen no se pudo poner. Prueba con un JPG o un PNG."],
    [/replacement could not fit|shorter text/i, "Ese reemplazo no cabe en el documento."],
    [/link text|web address|address|hyperlink/i, "Escribe una dirección web, un correo o un teléfono."],
    [/tracked|Track Changes/i, "Con el control de cambios encendido, eso no se puede hacer."],
    [/protected|content control/i, "Esa parte del documento está protegida."],
    [/table|cell|column|row/i, "Eso no se puede hacer en esta tabla."],
    [/header|footer|note/i, "Eso no se puede hacer en el encabezado ni en el pie."],
    [/font could not load/i, "No se pudo cargar la letra. Revisa tu conexión y vuelve a abrirlo."],
];
export const enEspanol = (m: string): string => DICHOS.find(([r]) => r.test(m))?.[1] ?? "Eso no se pudo hacer en esta parte del documento.";

/** Los estilos que trae Word, con el nombre que muestra en español. Los que inventó alguien quedan como los nombró. */
const ESTILOS: Record<string, string> = { normal: "Texto normal", title: "Título del documento", subtitle: "Subtítulo", quote: "Cita", "intense quote": "Cita destacada", "list paragraph": "Párrafo de lista", "no spacing": "Sin espacio", caption: "Pie de imagen", header: "Encabezado", footer: "Pie de página" };
export function nombreEstilo(n: string): string {
    const t = n.toLowerCase(), h = /^heading (\d)$/.exec(t) ?? /^toc (\d)$/.exec(t);
    return ESTILOS[t] ?? (h ? (t.startsWith("toc") ? `Índice ${h[1]}` : `Título ${h[1]}`) : n);
}
/** El orden en que se ofrecen: primero lo que más se usa. */
export function pesoEstilo(n: string): number {
    const t = n.toLowerCase(), orden = ["normal", "title", "subtitle", "heading 1", "heading 2", "heading 3", "heading 4", "quote", "list paragraph", "no spacing"], i = orden.indexOf(t);
    return i >= 0 ? i : /^heading/.test(t) ? 10 : 20;
}

export const contarPalabras = (t: string): number => t.match(/[\p{L}\p{N}]+(?:[.,'’\-/][\p{L}\p{N}]+)*/gu)?.length ?? 0;

/** «devnico.cl» → https, «ana@…» → mailto, «+56 9 …» → tel. Nada que corra código. */
export function comoDireccion(t: string): string | null {
    const s = t.trim(); if (!s) return null;
    if (/^(https?|mailto|tel):/i.test(s)) return URL.canParse(s) ? s : null;
    if (/^[a-z][a-z0-9+.-]*:/i.test(s) && !/^[\w.-]+\.[a-z]{2,}:\d+/i.test(s)) return null;
    if (/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(s)) return `mailto:${s}`;
    if (/^\+?[\d\s()-]{7,}$/.test(s)) return `tel:${s.replace(/[^\d+]/g, "")}`;
    return /^[^\s/]+\.[^\s/.]{2,}(?:[/?#:]\S*)?$/.test(s) && URL.canParse(`https://${s}`) ? `https://${s}` : null;
}
