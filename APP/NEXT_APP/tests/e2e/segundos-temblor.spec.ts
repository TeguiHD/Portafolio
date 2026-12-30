import { expect, test } from "@playwright/test";

test.use({ locale: "es-CL" });
const RUTA = "/herramientas/segundos-temblor";
test("cambiar el terremoto o la comuna cambia los segundos, y lejos lo dice", async ({ page }) => {
    await page.goto(RUTA); const dice = page.locator(".sg-dice"); await expect(dice).toContainText("En Valparaíso pasaron unos"); const antes = await dice.innerText();
    await page.getByLabel("Tu comuna").selectOption({ label: "Concepción" }); await expect(dice).toContainText("En Concepción pasaron unos"); expect(await dice.innerText()).not.toBe(antes);
    await page.getByLabel("Un terremoto que ya ocurrió").selectOption({ label: "Iquique, 2014, magnitud 8,2" }); await expect(dice).toContainText("Concepción queda a más de 1.000"); await expect(page.getByRole("button", { name: "Verlo en tiempo real" })).toBeDisabled();
});
test("en tiempo real, el aviso cambia cuando llega el primer golpe", async ({ page }) => {
    await page.goto(RUTA); await page.getByLabel("Un terremoto que ya ocurrió").selectOption({ label: "Algarrobo, 1985, magnitud 8,0" }); await expect(page.locator(".sg-mapa canvas")).toBeVisible();
    const pasa = /a los (\d+)\u00a0segundos de partir el terremoto, y lo fuerte, a los (\d+)/.exec(await page.getByText("El primer golpe llegó a los").innerText())!, p = Number(pasa[1]), s = Number(pasa[2]); expect(p).toBeLessThan(s); expect(s).toBeLessThan(20);
    await page.getByRole("button", { name: "Verlo en tiempo real" }).click(); await expect(page.getByText("Todavía no se siente")).toBeVisible(); await expect(page.getByText("Primer golpe: protégete")).toBeVisible({ timeout: (p + 3) * 1000 }); await expect(page.getByText("Llegó lo fuerte")).toBeVisible({ timeout: (s - p + 3) * 1000 });
    await page.getByRole("button", { name: "Parar" }).click(); await expect(page.getByText("Las líneas marcan dónde iba lo fuerte")).toBeVisible();
});
test("cabe en un teléfono, y el texto no empuja el mapa al cambiar", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 }); await page.goto(RUTA); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    const y = () => page.locator(".sg-mapa").evaluate((e) => Math.round(e.getBoundingClientRect().top + scrollY)); await expect(page.locator(".sg-mapa canvas")).toBeVisible(); const a = await y(); await page.getByLabel("Tu comuna").selectOption({ label: "Arica" }); await expect(page.locator(".sg-dice")).toContainText("Arica"); expect(Math.abs((await y()) - a)).toBeLessThanOrEqual(1);
});
test("en el teléfono la respuesta va antes que los consejos, y el mapa no achica la barra del sitio", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 }); await page.goto(RUTA); const y = (s: string) => page.locator(s).first().evaluate((e) => e.getBoundingClientRect().top + scrollY); expect(await y(".sg-mapa")).toBeLessThan(await y(".sg-consejos")); expect(await y(".sg-dice")).toBeLessThan(844);
    await page.setViewportSize({ width: 1280, height: 800 }); await expect(page.locator(".sg-mapa canvas")).toBeVisible(); await expect.poll(() => page.locator(".nb-caja").evaluate((e) => e.getBoundingClientRect().width)).toBeGreaterThan(1200);
});
