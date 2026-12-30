import { expect, test } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
import { comoDireccion, contarPalabras, enEspanol, nombreEstilo, pesoEstilo, queEs } from "../../src/lib/tools/word/avisos";
import { BASE_WORD, PIEZAS_WORD } from "../../src/lib/tools/word/motor";

const b = (t: string) => Uint8Array.from(t, (c) => c.charCodeAt(0));
test("un archivo se reconoce por lo que trae, no por su nombre", () => {
    expect(queEs(b("PK\u0003\u0004\u0014\u0000\u0006\u0000[Content_Types].xml"))).toBe("docx");
    expect(queEs(b("PK\u0003\u0004…mimetypeapplication/vnd.oasis.opendocument.text"))).toBe("odt");
    expect(queEs(b("\u00d0\u00cf\u0011\u00e0\u00a1\u00b1"))).toBe("viejo"); expect(queEs(b("\n%PDF-1.4"))).toBe("pdf"); expect(queEs(b("{\\rtf1"))).toBe("rtf"); expect(queEs(b(""))).toBe("otro");
});
test("un enlace acepta direcciones, correos y teléfonos, y nada que corra código", () => {
    for (const [de, a] of [["devnico.cl", "https://devnico.cl"], [" https://devnico.cl/juegos ", "https://devnico.cl/juegos"], ["ana@ejemplo.cl", "mailto:ana@ejemplo.cl"], ["+56 2 2345 6789", "tel:+56223456789"], ["localhost.cl:8080/x", "https://localhost.cl:8080/x"], ["mailto:ana@ejemplo.cl", "mailto:ana@ejemplo.cl"]] as const) expect(comoDireccion(de), de).toBe(a);
    for (const malo of ["", "   ", "hola", "javascript:alert(1)", "JaVaScRiPt:alert(1)", "data:text/html,x", "vbscript:x", "file:///etc/passwd", "java\nscript:alert(1)", "https://"]) expect(comoDireccion(malo), malo).toBeNull();
});
test("cuenta palabras como lo haría una persona", () => {
    expect(contarPalabras("")).toBe(0); expect(contarPalabras("Nos juntamos el sábado a las 11:00.")).toBe(8); expect(contarPalabras("1.250 pesos, ¿ya?")).toBe(3); expect(contarPalabras("auto-gestión  y\nmás —")).toBe(3);
});
test("lo que dice el motor en inglés nunca llega tal cual a la pantalla", () => {
    for (const m of ["The archive is corrupt.", "This document is read-only.", "Unknown failure 42", "", "The image must be a PNG or JPEG."]) { const t = enEspanol(m); expect(t).not.toBe(m); expect(t).toMatch(/^[A-ZÁÉÍÓÚ].*\.$/); expect(t).not.toMatch(/\b(the|is|document is)\b/i); }
});
test("a quien trae algo que no se puede abrir se le dice qué hacer", () => {
    expect(enEspanol("This preview supports up to 200 pages. Reduce the document length or adjust its formatting.")).toContain("200 páginas"); expect(enEspanol("This editor currently opens DOCX files up to 50 MB.")).toContain("Pesa demasiado");
    expect(enEspanol("This document is protected with a password. Open it in Word, remove the password, save it, and open it here again.")).toContain("contraseña"); expect(enEspanol("This is a spreadsheet, not a Word document. Open it in a spreadsheet app.")).toBe("Ese archivo no es un Word."); expect(enEspanol("Could not read this DOCX archive: invalid zip data")).toContain("dañado");
});
test("los estilos de Word se muestran con su nombre en español y en un orden útil", () => {
    expect(["Normal", "heading 1", "Heading 3", "toc 2", "Quote", "Cargo del firmante"].map(nombreEstilo)).toEqual(["Texto normal", "Título 1", "Título 3", "Índice 2", "Cita", "Cargo del firmante"]);
    expect(["Cargo", "heading 2", "Normal", "Title", "heading 1"].sort((x, y) => pesoEstilo(x) - pesoEstilo(y))).toEqual(["Normal", "Title", "heading 1", "heading 2", "Cargo"]);
});
test("se bajan antes todas las piezas que el motor importa", () => {
    const carpeta = `public${BASE_WORD}`; test.skip(!existsSync(`${carpeta}motor.js`), "falta el motor: node scripts/modelos-ia.mjs");
    const vistas = new Set(["motor.js"]), siguen = ["motor.js"];
    while (siguen.length) for (const [, a, b] of readFileSync(carpeta + siguen.pop()!, "utf8").matchAll(/(?:from|import)\s*"\.\/([^"]+\.js)"|import\("\.\/([^"]+\.js)"\)/g)) { const f = a ?? b; if (!vistas.has(f)) { vistas.add(f); siguen.push(f); } }
    // El lector de tipos de letra (opentype) se pide solo con algunos documentos, y sin él se abren igual.
    const aparte = [...vistas].filter((f) => !PIEZAS_WORD.includes(f)); expect(aparte).toHaveLength(1); expect(readFileSync(carpeta + aparte[0], "utf8")).toContain("OpenType"); expect(PIEZAS_WORD.filter((f) => !vistas.has(f))).toEqual([]);
});
