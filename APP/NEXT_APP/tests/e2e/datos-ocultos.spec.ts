import { expect, test, type Page } from "@playwright/test";
import { PDFDocument, StandardFonts, rgb } from "@cantoo/pdf-lib";
import JSZip from "jszip";
import { readFile } from "node:fs/promises";

const RUTA = "/herramientas/metadatos", entrada = (p: Page) => p.locator(".do-zona input[type=file]"), lado = (p: Page) => p.locator(".md-resultado");
async function docx() {
    const z = new JSZip(); z.file("[Content_Types].xml", '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>');
    z.file("docProps/core.xml", "<cp:coreProperties><dc:creator>Ana Ejemplo</dc:creator></cp:coreProperties>"); z.file("docProps/app.xml", "<Properties><Company>Empresa Ejemplo</Company></Properties>");
    z.file("word/document.xml", '<w:document><w:body><w:p><w:r><w:t>Presupuesto</w:t></w:r></w:p></w:body></w:document>'); z.file("word/comments.xml", '<w:comments><w:comment w:author="Ana Ejemplo"><w:p/></w:comment></w:comments>'); return Buffer.from(await z.generateAsync({ type: "uint8array" }));
}
async function pdf() { const d = await PDFDocument.create({ updateMetadata: false }), p = d.addPage([400, 300]), font = await d.embedFont(StandardFonts.Helvetica); d.setAuthor("Luis Ejemplo"); p.drawText("RUT 11.111.111-1 de Ana", { x: 30, y: 200, size: 12, font }); p.drawRectangle({ x: 54, y: 196, width: 80, height: 16, color: rgb(0, 0, 0) }); return Buffer.from(await d.save()); }

test("un Word y un PDF: dice quién, qué sigue en la copia y qué texto quedó mal tachado; del Word sale la copia limpia y del PDF, no", async ({ page }) => {
    const fuera: string[] = []; page.on("request", (r) => { if (r.method() !== "GET" && !/\/api\/(analytics|tools)\b/.test(r.url())) fuera.push(r.url()); });
    await page.goto(RUTA); await entrada(page).setInputFiles([{ name: "presupuesto.docx", mimeType: "", buffer: await docx() }, { name: "contrato.pdf", mimeType: "application/pdf", buffer: await pdf() }]);
    await page.getByRole("button", { name: /presupuesto\.docx/ }).click();
    await expect(lado(page)).toContainText("Un nombre: Ana Ejemplo."); await expect(lado(page)).toContainText("La empresa: Empresa Ejemplo."); await expect(lado(page)).toContainText("Tiene 1 comentario: quien lo abra puede leerlos.");
    await page.getByRole("button", { name: /contrato\.pdf/ }).click();
    await expect(lado(page)).toContainText("Hay texto tapado que se puede copiar igual, en la página 1: «11.111.111-1»."); await expect(lado(page)).toContainText("Un nombre: Luis Ejemplo.");
    // El PDF no pasó su examen: se muestra lo que trae y se dice por qué no hay copia.
    await expect(lado(page)).toContainText("De este tipo de archivo no entrego copia limpia"); await expect(page.getByRole("button", { name: "Descargar copia limpia" })).toHaveCount(0);
    const boton = page.getByRole("button", { name: "Descargar limpio presupuesto.docx" }), evento = page.waitForEvent("download"); await boton.click(); const d = await evento; expect(d.suggestedFilename()).toBe("presupuesto_limpio.docx");
    const w = await JSZip.loadAsync(await readFile((await d.path())!)), todo = (await Promise.all(Object.values(w.files).map((f) => f.async("string")))).join(""); expect(todo).toContain("Presupuesto"); expect(todo).not.toMatch(/Ana Ejemplo|Empresa Ejemplo/);
    await expect(lado(page)).toContainText("Volvimos a leer la copia y ya no trae estos datos. Los avisos siguen en ella: son parte del contenido. No se entregó contrato.pdf: de ese tipo no hay copia limpia."); await expect(boton, "el foco no se pierde mientras trabaja").toBeFocused(); expect(fuera).toEqual([]);
});
test("lo que no se puede revisar se explica y no ofrece copia; en un teléfono angosto nada se sale", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 }); await page.goto(RUTA);
    for (const [name, buffer, dice] of [["viejo.doc", Buffer.concat([Buffer.from([0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1]), Buffer.alloc(600)]), "Guárdalo como .docx"], ["notas.txt", Buffer.from("hola"), "Este tipo de archivo no se sabe revisar"], ["cortado.pdf", Buffer.from("%PDF-1.7\nnada"), "cortado o dañado"]] as const) {
        await entrada(page).setInputFiles({ name, mimeType: "", buffer }); await expect(lado(page)).toContainText(dice); await expect(page.getByRole("button", { name: "Descargar copia limpia" })).toBeDisabled();
    }
    await entrada(page).setInputFiles({ name: "un-nombre-de-archivo-largo-sin-espacios-que-no-cabe-en-el-telefono.docx", mimeType: "", buffer: await docx() }); await expect(lado(page)).toContainText("Ana Ejemplo");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
