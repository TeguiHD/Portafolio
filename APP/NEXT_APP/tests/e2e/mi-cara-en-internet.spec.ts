import { expect, test } from "@playwright/test";

test.use({ locale: "es-CL" });
test("la búsqueda pide confirmar que la cara es propia; salir, no", async ({ page }) => {
    await page.context().route(/profacefinder|facecheck|pimeyes/, (r) => r.fulfill({ contentType: "text/html", body: "ok" })); await page.goto("/herramientas/mi-cara-en-internet");
    const buscar = page.getByRole("link", { name: "Buscar mi cara en PimEyes" }), abiertas: string[] = []; page.context().on("page", (p) => { abiertas.push(p.url()); });
    await expect(buscar).toHaveAttribute("aria-disabled", "true"); await buscar.click({ force: true }); await expect(page.getByRole("alert").filter({ hasText: "Marca la casilla para abrir la búsqueda." })).toBeVisible(); expect(abiertas).toEqual([]);
    const [salir] = await Promise.all([page.context().waitForEvent("page"), page.getByRole("link", { name: "Pedir que me saquen de PimEyes" }).click()]); expect(salir.url()).toBe("https://pimeyes.com/en/opt-out-request-form"); await salir.close();
    await page.getByRole("checkbox").check(); await expect(page.getByText("Marca la casilla")).toHaveCount(0); const [ir] = await Promise.all([page.context().waitForEvent("page"), buscar.click()]); expect(ir.url()).toBe("https://pimeyes.com/en");
});
test("no hay dónde subir una foto, y cabe en un teléfono", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 }); await page.goto("/herramientas/mi-cara-en-internet"); await expect(page.locator("main input[type=file]")).toHaveCount(0); await expect(page.getByRole("link", { name: /^Pedir que me saquen de/ })).toHaveCount(3);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
