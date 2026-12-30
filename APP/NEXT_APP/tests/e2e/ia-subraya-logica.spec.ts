import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { JSDOM } from "jsdom";
import JSZip from "jszip";
import { candidatos, DIMENSION, indice, nota, palabras, parecidos } from "../../src/modules/ia/subraya/buscar";
import { abrirDocumento, MOTIVO, NoSirve } from "../../src/modules/ia/subraya/documentos";
import { frases, limpio, parrafos, pasajes } from "../../src/modules/ia/subraya/pasajes";
// @ts-expect-error: es el módulo que carga el Worker, sin tipos.
import { tokenizador } from "../../public/ia/subraya-fichas.mjs";

/** «Subraya»: cómo se parte un documento, cómo se junta lo encontrado y el tokenizador, sin el modelo. */
const corta = (t: string) => frases(t).map((f) => t.slice(f.de, f.a));

test.describe("partir un documento", () => {
    test("une los renglones cortados a lo ancho y deja los párrafos, sin cambiar el largo", () => {
        const t = "El trabajador tendrá derecho a un feriado\nanual de quince días hábiles.\nEl feriado será continuo.\n\n1.- Mutuo acuerdo de las partes.\n2.- Renuncia del trabajador.\r\nOtro párrafo que sigue\r\ncortado aquí.";
        const p = parrafos(t);
        expect(p).toHaveLength(t.length);
        expect(p).toContain("feriado anual de quince");
        expect(p).toContain("hábiles.\nEl feriado");
        expect(p).toContain("partes.\n2.- Renuncia");
        expect(p).toContain("sigue  cortado");
    });
    test("lo que se muestra no trae palabras partidas ni espacios de más", () => {
        expect(limpio("la traba-\njadora  y el\ntraba\u00adjador")).toBe("la trabajadora y el trabajador");
        expect(limpio("físico-químico y teórico - práctico")).toBe("físico-químico y teórico - práctico");
    });
    test("una abreviatura o un número de artículo no termina la frase", () => {
        expect(corta("Art. 67. Los trabajadores tendrán derecho a quince días. El feriado será continuo.")).toEqual(["Art. 67. Los trabajadores tendrán derecho a quince días.", "El feriado será continuo."]);
        expect(corta("Lo firma la Sra. Rojas ante el notario. Después se entrega la copia.")).toEqual(["Lo firma la Sra. Rojas ante el notario.", "Después se entrega la copia."]);
        expect(corta("Título corto\n\nPrimera frase del texto que viene debajo.")).toEqual(["Título corto", "Primera frase del texto que viene debajo."]);
    });
    test("una frase de media página se parte en sus puntos y comas", () => {
        const t = `Son causales: ${Array.from({ length: 6 }, (_, i) => `la causal número ${i} que se explica con bastante detalle para que ocupe su propio renglón y algo más todavía`).join("; ")}.`, f = corta(t);
        expect(f.length).toBeGreaterThan(2);
        expect(f.join(" ")).toBe(t);
    });
    test("los pasajes cubren el texto, no cruzan de página ni juntan dos artículos", () => {
        const art = (n: number) => `Artículo ${n}. ${"El empleador deberá avisar con treinta días de anticipación a la fecha del término. ".repeat(4).trim()}`;
        const paginas = [`${art(1)}\n${art(2)}`, art(3), "", "7"], p = pasajes(paginas), t = p.map((x) => paginas[x.pagina]!.slice(x.de, x.a));
        expect(t.map((x) => /^Artículo (\d)/.exec(x)?.[1])).toEqual(["1", "2", "3"]);
        expect(p.map((x) => x.pagina)).toEqual([0, 0, 1]);
        for (const x of t) expect(x.length).toBeLessThanOrEqual(1100);
    });
    test("un listado sin puntos también se corta", () => {
        const p = pasajes([`${"dato ".repeat(900)}`]);
        expect(p.length).toBeGreaterThan(3);
        for (const x of p) expect(x.a - x.de).toBeLessThanOrEqual(1100);
    });
    test("un texto de 400 hojas se parte en menos de tres segundos", () => {
        const hoja = "El contrato de trabajo terminará cuando el empleador invoque una de estas causales, dando aviso por escrito al trabajador. ".repeat(25), ini = performance.now();
        expect(pasajes(Array.from({ length: 400 }, () => hoja)).length).toBeGreaterThan(1500);
        expect(performance.now() - ini).toBeLessThan(3000);
    });
});

test.describe("buscar", () => {
    test("las palabras calzan sin tildes ni terminaciones, y los números quedan enteros", () => {
        expect(palabras("Los trabajadores")).toEqual(palabras("trabajador"));
        expect(palabras("despedido")).toEqual(palabras("despedida"));
        expect(palabras("¿Qué dice el artículo 161?")).toContain("161");
        expect(palabras("¿qué es lo que se me da?").length).toBeLessThanOrEqual(1);
    });
    test("BM25 pone primero el pasaje que tiene lo raro", () => {
        const p = indice(["El contrato termina por renuncia.", "El artículo 161 habla de las necesidades de la empresa.", "El contrato y el feriado."]).puntos("artículo 161");
        expect(p.indexOf(Math.max(...p))).toBe(1);
        expect(p[0]).toBe(0);
    });
    test("relee los diez que más se parecen y hasta cinco que tienen las palabras, sin repetir", () => {
        const sentido = Array.from({ length: 40 }, (_, i) => 0.9 - i / 100), palabras_ = sentido.map((_, i) => (i === 3 ? 9 : i >= 32 ? i / 10 : 0));
        expect(candidatos(sentido, palabras_)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 39, 38, 37, 36]);
        expect(candidatos([0.8, 0.9], [0, 0])).toEqual([1, 0]);
    });
    test("la nota junta lo releído y el parecido", () => {
        expect(nota(5, 0.85)).toBeGreaterThan(nota(4.5, 0.86));
        expect(nota(1, 0.9)).toBeGreaterThan(nota(1, 0.8));
    });
    test("el parecido es el producto punto de cada huella", () => {
        const a = new Float32Array(DIMENSION), h = new Float32Array(2 * DIMENSION); a[0] = 1; h[0] = 0.5; h[DIMENSION] = 1;
        expect(parecidos(a, h)).toEqual([0.5, 1]);
    });
});

test.describe("el tokenizador", () => {
    test("elige la división de mayor puntaje y no se corta con un signo que no conoce", () => {
        const t = tokenizador({ piezas: ["<s>", "<pad>", "</s>", "<unk>", "▁", "a", "b", "▁ab", "▁a"], puntajes: [0, 0, 0, 0, -3, -2, -2, -2.5, -2.4] });
        expect(t("ab")).toEqual([0, 7, 2]);
        expect(t("  a  b ")).toEqual([0, 8, 4, 6, 2]);
        expect(t("a漢b")).toEqual([0, 8, 3, 6, 2]);
    });
    test("con las piezas del modelo, el español de Chile se escribe entero", () => {
        const ruta = "public/ia/voz/subraya-es-en-1/piezas.json"; test.skip(!existsSync(ruta), "el modelo no está instalado");
        const d = JSON.parse(readFileSync(ruta, "utf8")) as { piezas: string[]; puntajes: number[] }, t = tokenizador(d), texto = "query: ¿Cuántos días de vacaciones me tocan? El gásfiter cobró $40.000 (IVA incluido) en Ñuñoa, art. 67 N° 3.";
        const ids = t(texto) as number[], piezas = ids.slice(1, -1).map((i) => d.piezas[i]!);
        expect(d.piezas).toHaveLength(d.puntajes.length);
        expect(ids).not.toContain(3);
        expect(piezas.join("").replaceAll("▁", " ").trim()).toBe(texto.normalize("NFKC"));
        expect(t("palabra ".repeat(2000)).length).toBeLessThanOrEqual(512);
    });
});

test("el texto se limpia igual que siempre, y un PDF con miles de saltos tras un guion no lo detiene", () => {
    expect(limpio("respon-\nsabilidad  civil")).toBe("responsabilidad civil"); expect(limpio("respon\u00ad sabilidad")).toBe("responsabilidad"); expect(limpio("lunes - viernes")).toBe("lunes - viernes"); expect(limpio("bien- mal")).toBe("bien- mal");
    const t = performance.now(); limpio(`a-${"\n".repeat(24_000)}`); expect(performance.now() - t).toBeLessThan(300);
});

test.describe("un Word", () => {
    const NOMBRE = "word/document.xml", hoja = (cuerpo: string) => Buffer.from(`<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${cuerpo}</w:body></w:document>`);
    const docx = async (cuerpo: Buffer, nombre = NOMBRE) => { const z = new JSZip(); z.file(nombre, cuerpo); return z.generateAsync({ type: "arraybuffer", compression: "DEFLATE", compressionOptions: { level: 9 } }); };
    const causa = (b: ArrayBuffer) => abrirDocumento(new Blob([b]), "contrato.docx").then(() => "se abrió", (e: unknown) => (e instanceof NoSirve ? e.causa : String(e)));
    test.beforeAll(() => { Object.assign(globalThis, { DOMParser: new JSDOM().window.DOMParser }); });
    test("se lee entero, con sus tildes y sus emojis", async () => {
        const frase = "Ñandú: «el año» — ½ 😀 ", muchas = frase.repeat(9000);
        const d = await abrirDocumento(new Blob([await docx(hoja(`<w:p><w:r><w:t>Hola</w:t><w:tab/><w:t>mundo</w:t></w:r></w:p><w:p><w:r><w:t>${muchas}</w:t></w:r></w:p>`))]), "contrato.docx");
        expect(d.paginas).toHaveLength(1); expect(d.paginas[0] === `Hola mundo\n${muchas}`).toBe(true);
    });
    test("uno que pesa poco y al abrirse ocupa decenas de megas se rechaza por grande", async () => {
        const b = await docx(Buffer.alloc(40 * 1024 * 1024, "<w:p><w:r><w:t>hola a todos</w:t></w:r></w:p>")); expect(b.byteLength).toBeLessThan(300 * 1024);
        expect(await causa(b)).toBe("grande"); expect(MOTIVO.grande).not.toMatch(/\d/); // un archivo de 300 KB no «pesa más de 80 MB»
    });
    test("uno cortado o que no trae texto de Word sigue siendo «no se pudo abrir»", async () => {
        const b = await docx(hoja("<w:p/>")); expect(await causa(b.slice(0, b.byteLength - 40))).toBe("danado"); expect(await causa(await docx(Buffer.from("x"), "otro.xml"))).toBe("danado");
    });
});
