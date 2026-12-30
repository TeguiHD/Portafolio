import { expect, test, type Page } from "@playwright/test";
import { PDFDocument } from "@cantoo/pdf-lib";
import JSZip from "jszip";
import { readFile } from "node:fs/promises";
import sharp from "sharp";

/** Baja lo que descarga un botón y lo entrega en bytes. */
async function bajar(page: Page, boton: string | RegExp) {
    const espera = page.waitForEvent("download");
    await page.getByRole("button", { name: boton, exact: typeof boton === "string" }).click();
    const d = await espera;
    return { nombre: d.suggestedFilename(), bytes: await readFile((await d.path())!) };
}
async function pdf(anchos: number[], clave?: string) {
    const d = await PDFDocument.create();
    for (const w of anchos) d.addPage([w, 400]).drawText(String(w), { x: 20, y: 200 });
    if (clave) d.encrypt({ userPassword: clave, ownerPassword: "otra" });
    return Buffer.from(await d.save());
}
const anchos = async (b: Buffer) => (await PDFDocument.load(b)).getPages().map((p) => p.getWidth());
const archivo = (name: string, buffer: Buffer, mimeType = "application/pdf") => ({ name, mimeType, buffer });
const foto = (w: number, h: number, c: string) => sharp({ create: { width: w, height: h, channels: 3, background: c } }).jpeg().toBuffer();

test.beforeEach(({ page }) => { page.on("console", (m) => { if (m.type() === "error" && /Content Security Policy|violates/.test(m.text())) throw new Error(`CSP: ${m.text()}`); }); });

test("unir: junta dos PDF y una foto, en el orden que se deja con los botones", async ({ page }) => {
    await page.goto("/herramientas/unir-pdf");
    await page.locator('input[name="archivos"]').setInputFiles([archivo("a.pdf", await pdf([100, 110])), archivo("b.pdf", await pdf([200])), archivo("foto.jpg", await foto(300, 200, "#c33"), "image/jpeg")]);
    await expect(page.locator(".do-lista li")).toHaveCount(3);
    await expect(page.locator(".md-grande")).toHaveText("4 páginas");
    await page.getByRole("button", { name: "Bajar a.pdf" }).click();
    await expect(page.locator(".do-lista li b")).toHaveText(["b.pdf", "a.pdf", "foto.jpg"]);
    const r = await bajar(page, "Unir y descargar");
    expect(r.nombre).toBe("documento-unido.pdf"); expect((await anchos(r.bytes)).map(Math.round)).toEqual([200, 100, 110, 792]);
});

test("unir: arrastrando el asa se cambia el orden, y Escape lo cancela", async ({ page }) => {
    await page.goto("/herramientas/unir-pdf");
    await page.locator('input[name="archivos"]').setInputFiles([archivo("a.pdf", await pdf([100])), archivo("b.pdf", await pdf([200])), archivo("c.pdf", await pdf([300]))]);
    const filas = page.locator(".do-lista li"), nombres = page.locator(".do-lista li b"); await expect(filas).toHaveCount(3);
    const arrastrar = async (de: number, a: number, cancelar = false) => {
        await page.locator(".do-lista").evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" }));
        const o = (await filas.nth(de).locator(".do-asa").boundingBox())!, d = (await filas.nth(a).boundingBox())!;
        await page.mouse.move(o.x + o.width / 2, o.y + o.height / 2); await page.mouse.down(); await page.mouse.move(o.x + 10, d.y + d.height * 0.8, { steps: 8 });
        await expect(page.locator(".do-lista li[data-marca]")).toHaveCount(1);
        if (cancelar) await page.keyboard.press("Escape"); await page.mouse.up();
    };
    await arrastrar(0, 2, true); await expect(nombres).toHaveText(["a.pdf", "b.pdf", "c.pdf"]);
    await arrastrar(0, 2); await expect(nombres).toHaveText(["b.pdf", "c.pdf", "a.pdf"]);
});

test("un PDF con contraseña la pide, avisa si está mal y sigue", async ({ page }) => {
    await page.goto("/herramientas/organizar-pdf");
    await page.locator('input[name="archivos"]').setInputFiles(archivo("cerrado.pdf", await pdf([100, 110], "gato")));
    const clave = page.getByLabel(/cerrado\.pdf pide una contraseña/); await clave.fill("perro"); await page.getByRole("button", { name: "Abrir", exact: true }).click();
    await expect(page.getByText("Esa no es la contraseña.")).toBeVisible();
    await clave.fill("gato"); await page.getByRole("button", { name: "Abrir", exact: true }).click();
    await expect(page.locator(".do-hojas li")).toHaveCount(2);
});

test("organizar: quita, gira, marca por número, separa en un ZIP y deshace", async ({ page }) => {
    await page.goto("/herramientas/organizar-pdf");
    await page.locator('input[name="archivos"]').setInputFiles(archivo("informe.pdf", await pdf([100, 110, 120, 130, 140])));
    await expect(page.locator(".do-mini[data-lista]").first()).toBeVisible();
    await page.getByRole("button", { name: "Quitar la página 2", exact: true }).click(); await page.getByRole("button", { name: "Girar la página 1", exact: true }).click();
    let r = await bajar(page, "Descargar"); expect(await anchos(r.bytes)).toEqual([100, 120, 130, 140]); expect((await PDFDocument.load(r.bytes)).getPage(0).getRotation().angle).toBe(90);
    await page.getByLabel(/Marcar por número/).fill("3-4"); await expect(page.locator(".md-grande")).toHaveText("2 páginas");
    r = await bajar(page, "Descargar"); expect(r.nombre).toBe("informe-extracto.pdf"); expect(await anchos(r.bytes)).toEqual([120, 130]);
    await page.getByRole("button", { name: "Separado" }).click(); await page.getByLabel("Un PDF cada tantas páginas").fill("3");
    r = await bajar(page, "Descargar"); expect(Object.keys((await JSZip.loadAsync(r.bytes)).files)).toEqual(["informe-1.pdf", "informe-2.pdf"]);
    await page.getByRole("button", { name: "Deshacer" }).click(); await page.getByRole("button", { name: "Deshacer" }).click(); await expect(page.locator(".do-hojas li")).toHaveCount(5);
});

test("comprimir: el ejemplo baja de peso y se compara con el original", async ({ page }) => {
    await page.goto("/herramientas/comprimir-pdf");
    await page.getByRole("button", { name: "Probar con un ejemplo" }).click();
    await expect(page.locator(".md-grande")).toHaveText(/^\d+\s% menos$/, { timeout: 20_000 });
    const medio = parseInt(await page.locator(".md-grande").innerText());
    await page.getByRole("button", { name: "Mucho" }).click(); await expect.poll(async () => parseInt(await page.locator(".md-grande").innerText())).toBeGreaterThan(medio);
    const r = await bajar(page, "Descargar"); expect(r.nombre).toBe("presupuesto-de-ejemplo-liviano.pdf"); expect((await PDFDocument.load(r.bytes)).getPageCount()).toBe(3);
});

test("firmar: dibujar, poner, mover con el teclado y descargar", async ({ page }) => {
    await page.goto("/herramientas/firmar-pdf");
    await page.locator('input[name="archivos"]').first().setInputFiles(archivo("contrato.pdf", await pdf([300, 310])));
    const c = (await page.locator(".do-tablero").boundingBox())!;
    await page.locator(".do-tablero").scrollIntoViewIfNeeded();
    const b = (await page.locator(".do-tablero").boundingBox()) ?? c;
    await page.mouse.move(b.x + 60, b.y + 90); await page.mouse.down(); for (let i = 1; i < 14; i++) await page.mouse.move(b.x + 60 + i * 14, b.y + 70 + (i % 3) * 22); await page.mouse.up();
    await page.getByRole("button", { name: "Poner en la página 1" }).click();
    const sello = page.locator(".do-sello"); await expect(sello).toHaveCount(1);
    const antes = await sello.evaluate((e) => parseFloat((e as HTMLElement).style.left)); await sello.focus(); await page.keyboard.press("ArrowLeft");
    expect(await sello.evaluate((e) => parseFloat((e as HTMLElement).style.left))).toBeCloseTo(antes - 1, 1);
    await page.getByRole("button", { name: "Agregar la fecha" }).click(); await expect(sello).toHaveCount(2);
    const r = await bajar(page, "Descargar firmado"); expect(r.nombre).toBe("contrato-firmado.pdf"); expect(await anchos(r.bytes)).toEqual([300, 310]);
    expect(r.bytes.length).toBeGreaterThan(3000); // las dos imágenes van adentro
});

test("imágenes a PDF: oficio chileno, y la apaisada acuesta la hoja", async ({ page }) => {
    await page.goto("/herramientas/imagenes-a-pdf");
    await page.locator('input[name="archivos"]').setInputFiles([archivo("1.jpg", await foto(400, 300, "#38c"), "image/jpeg"), archivo("2.jpg", await foto(300, 400, "#c83"), "image/jpeg")]);
    await expect(page.locator(".do-hojas li")).toHaveCount(2); await page.getByRole("button", { name: "Oficio" }).click();
    const r = await bajar(page, "Descargar PDF"); expect((await anchos(r.bytes)).map(Math.round)).toEqual([935, 612]);
});

test("PDF a imágenes: las páginas pedidas, en el formato y la resolución elegidos", async ({ page }) => {
    await page.goto("/herramientas/pdf-a-imagenes");
    await page.locator('input[name="archivos"]').setInputFiles(archivo("plano.pdf", await pdf([288, 360, 432])));
    await page.getByLabel(/Páginas/).fill("1, 3"); await page.getByRole("button", { name: "PNG" }).click(); await page.getByRole("button", { name: "Pantalla" }).click();
    const z = await JSZip.loadAsync((await bajar(page, "Descargar")).bytes); expect(Object.keys(z.files)).toEqual(["plano-1.png", "plano-3.png"]);
    expect((await sharp(await z.file("plano-3.png")!.async("nodebuffer")).metadata()).width).toBe(576); // 432 puntos a 96 ppp
});

test("imagen a texto: lee el ejemplo con eñes y tildes, sin pedir nada a otros sitios", async ({ page, baseURL }) => {
    const afuera: string[] = []; page.on("request", (r) => { if (!/^(blob|data):/.test(r.url()) && !r.url().startsWith(baseURL!)) afuera.push(r.url()); });
    await page.goto("/herramientas/imagen-a-texto"); await page.getByRole("button", { name: "Probar con un ejemplo" }).click();
    const t = page.getByLabel(/Texto leído/); await expect(t).toHaveValue(/Marraqueta/, { timeout: 45_000 });
    await expect(t).toHaveValue(/Panadería La Esquina/); await expect(t).toHaveValue(/Mañana/);
    expect(afuera.filter((u) => !u.includes("cloudflareinsights"))).toEqual([]);
});

test("imagen a texto: un PDF que ya trae texto se copia exacto, sin bajar el lector", async ({ page }) => {
    let lector = 0; page.on("request", (r) => { if (r.url().includes("tesseract")) lector++; });
    const d = await PDFDocument.create(); d.addPage([500, 300]).drawText("El dividendo vence el quinto día hábil del mes", { x: 20, y: 200, size: 16 });
    await page.goto("/herramientas/imagen-a-texto"); await page.locator('input[name="archivos"]').setInputFiles(archivo("aviso.pdf", Buffer.from(await d.save())));
    await expect(page.getByLabel(/Texto leído/)).toHaveValue("El dividendo vence el quinto día hábil del mes", { timeout: 20_000 }); expect(lector).toBe(0);
});

test("imagen a texto: lo que se leyó sigue en el editor de Word", async ({ page }) => {
    const d = await PDFDocument.create(); d.addPage([500, 300]).drawText("Acta de la reunión del martes", { x: 20, y: 200, size: 16 });
    await page.goto("/herramientas/imagen-a-texto"); await page.locator('input[name="archivos"]').setInputFiles(archivo("acta.pdf", Buffer.from(await d.save()))); await expect(page.getByLabel(/Texto leído/)).toHaveValue(/Acta/, { timeout: 20_000 });
    await page.getByRole("button", { name: "Seguir en Word" }).click(); await expect(page.getByRole("textbox", { name: "Texto del documento" })).toHaveValue("Acta de la reunión del martes", { timeout: 20_000 });
    expect(new URL(page.url()).pathname + new URL(page.url()).hash).toBe("/herramientas/editar-word"); await expect(page.getByLabel("Nombre del documento")).toHaveValue("acta"); await expect(page.locator(".wd-estado")).toHaveText("Sin guardar");
});

test("comparar textos: marca lo que cambió y reconoce que son iguales", async ({ page }) => {
    await page.goto("/herramientas/comparar-textos");
    await expect(page.locator(".do-dif ins").first()).toContainText("520"); await expect(page.locator(".do-dif del").first()).toContainText("480");
    await page.getByLabel("Antes").fill("Hola\nmundo"); await page.getByLabel("Después").fill("hola\nmundo"); await expect(page.getByRole("heading", { name: "1 línea nueva y 1 quitada" })).toBeVisible();
    await page.getByText("Ignorar mayúsculas").click(); await expect(page.getByRole("heading", { name: "Son iguales" })).toBeVisible();
});

test("crédito hipotecario: el dividendo en pesos usa la UF del día y pagar de más acorta el plazo", async ({ page }) => {
    await page.goto("/herramientas/credito-hipotecario");
    await expect(page.locator(".md-rotulo")).toHaveText("13,40 UF al mes, con seguros");
    await expect(page.locator(".md-grande")).toHaveText(/^\$\d{3}\.\d{3}$/);
    await page.getByLabel(/Cada mes/).fill("2"); await expect(page.getByText(/Pagando de más terminas .* antes y ahorras/)).toBeVisible();
    await page.getByText("Comparar con otra oferta").click(); await expect(page.getByText(/La otra oferta es \$[\d.]+ más barata al mes/)).toBeVisible();
    await page.getByLabel("Pie").fill("100"); await expect(page.getByText("Con ese pie no hace falta un crédito.")).toBeVisible();
});

test("grabar pantalla: graba, pausa, termina y entrega un video; el permiso va solo en esa página", async ({ browser, baseURL }) => {
    const otra = await (await browser.newContext()).request.get(`${baseURL}/herramientas/qr`); expect(otra.headers()["permissions-policy"]).toContain("display-capture=()");
    const ctx = await browser.newContext(), page = await ctx.newPage();
    await page.addInitScript(() => {
        // Una pantalla de mentira: un lienzo que cambia, como lo entregaría getDisplayMedia.
        navigator.mediaDevices.getDisplayMedia = async () => { const c = Object.assign(document.createElement("canvas"), { width: 320, height: 180 }), g = c.getContext("2d")!; let n = 0; setInterval(() => { g.fillStyle = `hsl(${(n += 9)} 70% 50%)`; g.fillRect(0, 0, 320, 180); }, 40); return c.captureStream(25); };
        navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("no", "NotAllowedError"));
    });
    const r = await page.goto("/herramientas/grabar-pantalla"); expect(r!.headers()["permissions-policy"]).toContain("display-capture=(self)");
    await page.getByRole("button", { name: "Grabar", exact: true }).click(); await expect(page.getByText("Se graba sin tu voz")).toBeVisible();
    await expect(page.getByRole("timer")).toHaveText("0:02", { timeout: 8000 }); const mesa = page.getByRole("region", { name: "Grabar la pantalla" }).or(page.getByLabel("Grabar la pantalla")).first(); await mesa.getByRole("button", { name: "Pausar" }).click(); await expect(page.getByText("En pausa")).toBeVisible();
    await page.getByRole("button", { name: "Seguir" }).click(); await page.waitForTimeout(600); await page.getByRole("button", { name: "Terminar" }).click();
    const d = await bajar(page, /Descargar (MP4|WEBM)/); expect(d.nombre).toMatch(/^grabacion-\d{4}-\d\d-\d\d\.(mp4|webm)$/); expect(d.bytes.length).toBeGreaterThan(2000);
    await ctx.close();
});

/** El ejemplo de «Imagen a texto» trae el lector completo, y el de «Editar Word» abre el editor encima de la guía: esos se prueban aparte. */
const SIN_EJEMPLO = ["imagen-a-texto", "editar-word"];
for (const slug of ["editar-word", "unir-pdf", "organizar-pdf", "comprimir-pdf", "firmar-pdf", "imagenes-a-pdf", "pdf-a-imagenes", "imagen-a-texto", "grabar-pantalla", "comparar-textos", "credito-hipotecario"])
    test(`${slug}: nada se sale a 320 px y la página trae su guía`, async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 720 }); await page.goto(`/herramientas/${slug}`);
        const ejemplo = page.getByRole("button", { name: "Probar con un ejemplo" }); if (await ejemplo.count() && !SIN_EJEMPLO.includes(slug)) { await ejemplo.click(); await page.waitForTimeout(1200); }
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
        await expect(page.locator("h1")).toHaveCount(1); await page.locator("#guia h2 button").click(); await expect(page.getByRole("heading", { name: "Preguntas frecuentes", exact: true })).toBeVisible();
    });
