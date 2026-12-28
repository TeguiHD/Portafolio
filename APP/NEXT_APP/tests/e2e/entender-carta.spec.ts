import { test, expect, type Page } from "@playwright/test";

const RUTA = "/herramientas/entender-carta";
const abrir = (page: Page) => page.goto(RUTA);
const resultado = (page: Page) => page.locator(".md-resultado");

test("el ejemplo da la fecha, la frase de donde sale y lo demás", async ({ page }) => {
    await abrir(page); await expect(resultado(page)).toContainText("Aquí aparece hasta cuándo tienes");
    await page.getByRole("button", { name: "Ver un ejemplo" }).click();
    await expect(resultado(page).locator(".md-cifra")).toContainText("Tienes hasta el"); await expect(resultado(page).locator(".md-cifra mark")).toHaveText("diez días");
    for (const t of ["Otros plazos", "Cuánto", "Qué pasa si no", "Plazos de quien la manda", "Palabras difíciles"]) await expect(resultado(page).getByRole("heading", { name: t })).toBeVisible();
    await expect(resultado(page)).toContainText("$184.300");
});
test("sin saber qué día llegó no inventa la fecha: la pide", async ({ page }) => {
    await abrir(page); await page.getByLabel(/pega el texto/).fill("Usted dispone de un plazo de diez días hábiles, contados desde la notificación, para presentar sus descargos.");
    await expect(resultado(page).locator(".md-cifra")).toContainText("Falta saber qué día te avisaron"); await expect(resultado(page).locator(".ca-fecha")).toHaveText(/10 días hábiles desde que te llegó/i);
    await page.getByLabel(/Quién la manda/).selectOption("estado"); await page.getByLabel(/Qué día te llegó/).fill("2026-12-16");
    await expect(resultado(page).locator(".ca-fecha")).toHaveText(/jueves 31 de diciembre de 2026/i); await expect(resultado(page)).toContainText("Navidad (25-12)");
    await page.getByRole("button", { name: "Carta certificada" }).click(); await page.getByLabel(/Qué día llegó a tu oficina de correos/).fill("2026-12-16");
    await expect(resultado(page).locator(".ca-fecha")).toHaveText(/miércoles 6 de enero de 2027/i); await expect(resultado(page)).toContainText("Se da por avisada el 21-12-2026"); await expect(resultado(page).getByRole("link", { name: "Ley 19.880, artículo 46" })).toHaveAttribute("href", /leychile/);
});
test("si el único plazo es de la institución, no lo muestra como tuyo", async ({ page }) => {
    await abrir(page); await page.getByLabel(/pega el texto/).fill("Recibimos su reclamo. El Servicio resolverá en un plazo de 30 días hábiles.");
    await expect(resultado(page)).toContainText("No encontré un plazo para ti en este texto"); await expect(resultado(page).getByRole("heading", { name: "Plazos de quien la manda" })).toBeVisible(); await expect(resultado(page).locator(".ca-fecha")).toHaveCount(0);
});
test("si no hay plazo lo dice, sin prometer que no exista", async ({ page }) => {
    await abrir(page); await page.getByLabel(/pega el texto/).fill("Estimada vecina: la invitamos a conocer los nuevos horarios de la biblioteca municipal.");
    await expect(resultado(page)).toContainText("No encontré un plazo en este texto. Puede haberlo igual");
});
test("lee un PDF que trae su texto y se puede borrar todo", async ({ page }) => {
    const { PDFDocument, StandardFonts } = await import("@cantoo/pdf-lib"), d = await PDFDocument.create(), f = await d.embedFont(StandardFonts.Helvetica), h = d.addPage([595, 842]);
    ["Santiago, 21 de diciembre de 2026", "Le solicitamos pagar la suma de $250.000 a mas tardar el 8 de enero de 2027.", "De lo contrario, iniciaremos la cobranza judicial."].forEach((t, i) => h.drawText(t, { x: 50, y: 760 - i * 24, size: 12, font: f }));
    await abrir(page); await page.locator('input[name="archivos"]').setInputFiles({ name: "aviso.pdf", mimeType: "application/pdf", buffer: Buffer.from(await d.save()) });
    await expect(resultado(page).locator(".ca-fecha").first()).toHaveText(/viernes 8 de enero de 2027/i, { timeout: 20_000 });
    await expect(resultado(page)).toContainText("$250.000");
    await page.getByRole("button", { name: "Borrar" }).click(); await expect(page.getByLabel(/pega el texto/)).toHaveValue("");
});
test("nada de la carta sale del equipo", async ({ page }) => {
    const salen: string[] = []; page.on("request", (r) => { if (r.postData()?.includes("184.300") || r.url().includes("184")) salen.push(r.url()); });
    await abrir(page); await page.getByRole("button", { name: "Ver un ejemplo" }).click(); await expect(resultado(page).locator(".md-cifra")).toBeVisible(); await page.waitForTimeout(800); expect(salen).toEqual([]);
});
for (const ancho of [320, 390, 768, 1366]) test(`cabe a ${ancho} px`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 800 }); await abrir(page); await page.getByRole("button", { name: "Ver un ejemplo" }).click(); await expect(resultado(page).locator(".md-cifra")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    if (ancho < 900) expect((await page.getByLabel(/pega el texto/).boundingBox())!.height, "el texto no empuja la respuesta fuera de la pantalla").toBeLessThan(300);
});
