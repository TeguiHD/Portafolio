import { expect, test, type Page } from "@playwright/test";
import { PDFDocument, StandardFonts } from "@cantoo/pdf-lib";

/** Comparar tu CV con un aviso, en la página. Cómo se lee el texto se prueba en cv-texto-logica.spec.ts. Todo es inventado. */
const RUTA = "/herramientas/comparar-cv";
const cv = (p: Page) => p.getByRole("textbox", { name: "Tu CV" }), aviso = (p: Page) => p.getByRole("textbox", { name: "El aviso de trabajo" }), fallo = (p: Page) => p.locator(".cvo-fallo");
const LINEAS = ["Rosa Quilodran", "Encargada de bodega", "", "Experiencia laboral", "Encargada de bodega | Ferreteria El Roble", "Marzo 2020 - Actualidad", "Ordene el inventario de 3.000 productos en Excel.", "", "Estudios", "Tecnico en Logistica, 2019", "", "Idiomas", "Ingles basico"];
async function pdf(lineas: string[]) {
    const d = await PDFDocument.create(), hoja = d.addPage([595, 842]), letra = await d.embedFont(StandardFonts.Helvetica);
    lineas.forEach((l, i) => { if (l) hoja.drawText(l, { x: 60, y: 780 - i * 20, size: 12, font: letra }); });
    return Buffer.from(await d.save());
}

test("parte con un ejemplo, y con lo propio dice qué cubre, de dónde lo saca y qué falta, sin enviar nada", async ({ page }) => {
    const errores: string[] = [], enviado: string[] = []; page.on("pageerror", (e) => errores.push(e.message)); page.on("request", (r) => { if (r.postData()) enviado.push(r.postData()!); });
    await page.goto(RUTA); await expect(fallo(page)).toContainText("Esto es un ejemplo inventado."); await expect(page.locator(".cvo-lista li").first()).toBeVisible();
    await page.getByRole("button", { name: "Empezar con lo mío" }).click(); await expect(cv(page)).toHaveValue(""); await expect(page.locator(".md-resultado")).toContainText("Pega tu CV y el aviso");
    await cv(page).fill(LINEAS.join("\n")); await expect(page.locator(".cvo-leido summary")).toContainText("Se leyó 1 trabajo");
    await aviso(page).fill("Encargado de bodega\nRequisitos excluyentes\n- 3 años de experiencia en bodega\n- Manejo de Excel\n- SAP\n- Edad entre 25 y 40 años\nDeseable\n- Inglés avanzado");
    const fila = (t: string) => page.locator(".cvo-lista li", { hasText: t });
    await expect(fila("Manejo de Excel")).toHaveAttribute("data-cumple", "si"); await expect(fila("Manejo de Excel")).toContainText("Experiencia en Ferreteria El Roble"); await expect(fila("SAP")).toHaveAttribute("data-cumple", "no"); await expect(fila("Inglés avanzado")).toHaveAttribute("data-cumple", "no");
    await expect(page.locator(".cvo-grupo", { hasText: "Ojo con este aviso" })).toContainText("Exige algo que la ley no permite pedir");
    // Se corrige el CV en la misma caja y el resultado cambia al momento.
    await cv(page).fill([...LINEAS, "", "Habilidades", "SAP, Excel"].join("\n")); await expect(fila("SAP")).toHaveAttribute("data-cumple", "si"); await expect(fila("SAP")).toContainText("Solo está en la lista");
    await page.waitForTimeout(800); expect(enviado.filter((t) => /Quilodran|Roble|bodega/i.test(t))).toEqual([]); expect(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).not.toMatch(/Quilodran|Roble/); expect(errores).toEqual([]);
});

test("abre un PDF con texto, y si es una imagen dice por qué no sirve", async ({ page }) => {
    await page.goto(RUTA); const elegir = page.getByLabel("Elegir el archivo de tu CV");
    await elegir.setInputFiles({ name: "cv.pdf", mimeType: "application/pdf", buffer: await pdf(LINEAS) }); await expect(cv(page)).toHaveValue(/Ferreteria El Roble/, { timeout: 20_000 }); await expect(page.locator(".cvo-leido summary")).toContainText("1 trabajo");
    await elegir.setInputFiles({ name: "escaneado.pdf", mimeType: "application/pdf", buffer: await pdf([]) }); await expect(page.locator(".md-entrada .cl-estado")).toContainText("Ese PDF es una imagen", { timeout: 20_000 }); await expect(cv(page)).toHaveValue(/Ferreteria El Roble/);
});

test("cabe en un teléfono angosto", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 }); await page.goto(RUTA); await expect(fallo(page)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});

// El HTML llega con el mes en que se hizo: visto en otro mes, los años de experiencia cambian y React volvía a dibujar la página entera.
test("abierta en otro mes, la página no se vuelve a dibujar", async ({ page }) => {
    const errores: string[] = []; page.on("pageerror", (e) => errores.push(e.message));
    await page.clock.setFixedTime(new Date(Date.now() + 400 * 86_400_000));
    await page.goto("/herramientas/comparar-cv"); await expect(page.locator(".mesa-dos, .tool-main").first()).toBeVisible(); await page.waitForTimeout(1500);
    expect(errores).toEqual([]);
});
