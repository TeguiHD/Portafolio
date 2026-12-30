import { expect, test } from "@playwright/test";

test.use({ locale: "es-CL" });
const RUTA = "/herramientas/nombre-de-negocio";
test("un nombre: el dominio se consulta y lo demás queda a un toque", async ({ page }) => {
    const pedidos: string[] = []; await page.route("**/api/tools/contacto", (r) => { const d = (r.request().postDataJSON() as { dominio: string }).dominio; pedidos.push(d); return r.fulfill({ json: d.endsWith(".com") ? { existe: true, desde: "2009-05-04", recibe: true } : { existe: false, desde: null, recibe: false } }); });
    await page.goto(RUTA); await page.getByLabel("Cómo se llamaría").fill("Café Ñuñoa"); await page.keyboard.press("Enter");
    await expect(page.getByRole("link", { name: /cafenunoa\.com/ })).toContainText("Tomado hace 17 años"); const cl = page.getByRole("link", { name: /cafenunoa\.cl/ }); await expect(cl).toContainText("Parece libre"); expect(await cl.getAttribute("href")).toContain("nic.cl"); await expect(page.getByRole("link", { name: /caféñuñoa\.cl/ })).toBeVisible();
    expect(pedidos.sort(), "viaja solo el dominio").toEqual(["cafenunoa.cl", "cafenunoa.com"]);
    await page.getByLabel("Cómo iría escrito").selectOption("cafenunoachile"); expect(await page.getByRole("link", { name: /Instagram/ }).getAttribute("href")).toBe("https://www.instagram.com/cafenunoachile/");
});
test("sin nombre lo dice, y si la consulta falla no inventa", async ({ page }) => {
    await page.route("**/api/tools/contacto", (r) => r.fulfill({ status: 503, json: { error: "x" } })); await page.goto(RUTA); await page.getByRole("button", { name: "Revisar" }).click(); await expect(page.locator("#ng-aviso")).toContainText("dos letras");
    await page.getByLabel("Cómo se llamaría").fill("Pan de Azúcar"); await page.keyboard.press("Enter"); await expect(page.getByText("No se pudo saber")).toHaveCount(2);
});
test("cabe en un teléfono", async ({ page }) => { await page.setViewportSize({ width: 320, height: 700 }); await page.route("**/api/tools/contacto", (r) => r.fulfill({ status: 503, json: {} })); await page.goto(RUTA); await page.getByLabel("Cómo se llamaría").fill("Sociedad Comercial del Pacífico Sur Oriente Limitada"); await page.keyboard.press("Enter"); await expect(page.getByText("Marcas registradas")).toBeVisible(); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0); });
