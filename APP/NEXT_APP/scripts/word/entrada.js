/**
 * Lo único del motor de «Documents» que usa Editar Word. Lo arma scripts/word/armar.mjs; «motor/» es la carpeta src/ de esa aplicación.
 * Lo que solo hace falta a veces (exportar a PDF) se carga al pedirlo.
 */
import { DocxPackage } from "motor/engine/docx.js";
import { WRITING_STYLES } from "motor/engine/docx.js";
import { documentFontAvailable } from "motor/engine/font-availability.js";
import { strToU8, zipSync } from "fflate";

export { CanvasEditor } from "motor/engine/canvas-editor.js";
export { openCanvasDocument } from "motor/engine/open-document.js";
export { registerRevisionAuthors } from "motor/engine/revisions.js";
export { HIGHLIGHTS } from "motor/engine/backgrounds.js";
export { prepareCanvasFont } from "motor/engine/font-availability.js";

/** Leer un documento sin dibujarlo: para comprobar lo que se va a entregar. */
export const leer = (blob) => DocxPackage.open(blob, { bestEffort: true });

/**
 * Un documento nuevo: hoja carta, márgenes de 2,5 cm, Arial 11 y español de Chile. Se escribe aparte y no con el motor, que le pone formato
 * propio a cada párrafo (y ahí una lista no se corre ni un título deja espacio) y lo marca como de Word 2007 («Modo de compatibilidad»).
 */
export function blanco() {
    const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"', tipo = "application/vnd.openxmlformats-officedocument.wordprocessingml", de = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    const relaciones = (...r) => `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${r.map(([que, a], i) => `<Relationship Id="rId${i + 1}" Type="${de}/${que}" Target="${a}"/>`).join("")}</Relationships>`;
    const estilos = WRITING_STYLES.replaceAll("Noto Sans", "Arial").replace('<w:sz w:val="24"/>', '<w:sz w:val="22"/><w:lang w:val="es-CL"/>');
    if (!estilos.includes("es-CL")) throw new Error("Los estilos del motor cambiaron");
    const partes = {
        "[Content_Types].xml": `${X}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${tipo}.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${tipo}.styles+xml"/><Override PartName="/word/settings.xml" ContentType="${tipo}.settings+xml"/></Types>`,
        "_rels/.rels": relaciones(["officeDocument", "word/document.xml"]),
        "word/_rels/document.xml.rels": relaciones(["styles", "styles.xml"], ["settings", "settings.xml"]),
        "word/document.xml": `${X}<w:document ${W}><w:body><w:p/><w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1417" w:right="1417" w:bottom="1417" w:left="1417" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`,
        "word/settings.xml": `${X}<w:settings ${W}><w:defaultTabStop w:val="708"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat><w:themeFontLang w:val="es-CL"/></w:settings>`,
        "word/styles.xml": X + estilos,
    };
    return new Blob([zipSync(Object.fromEntries(Object.entries(partes).map(([n, t]) => [n, strToU8(t)])))], { type: `${tipo}.document` });
}

export const exportarPdf = async (editor, titulo) => (await import("motor/lib/pdf-export.js")).exportPdf(editor, { title: titulo });

/** Las letras que nombra el documento, con cuánto texto llevan y si están (en el equipo o en fonts/). */
export function letras(paquete) {
    const cuenta = new Map();
    for (const p of paquete.paragraphs) for (const r of p.runs) {
        const nombre = (r.fontFamily || r.fontAscii || "").trim();
        if (nombre && r.text.trim()) cuenta.set(nombre, (cuenta.get(nombre) ?? 0) + r.text.length);
    }
    return [...cuenta].map(([nombre, largo]) => ({ nombre, largo, esta: documentFontAvailable(nombre, paquete.styles?.fontAlternatives) !== false })).sort((a, b) => b.largo - a.largo);
}
