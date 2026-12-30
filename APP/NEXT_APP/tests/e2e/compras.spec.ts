import { expect, test, type Page } from "@playwright/test";

/** El sistema de compras que se prueba en /servicios/sistemas-internos. Las reglas están en compras-logica.spec. */
const abre = async (page: Page) => { await page.goto("/servicios/sistemas-internos"); const sc = page.locator(".sc"); await expect(sc).toBeVisible(); return sc; };
const como = (page: Page, nombre: string) => page.getByRole("tab", { name: new RegExp(`^${nombre}`) });

test("un pedido va de Taller a Jefatura y a Bodega, y la orden baja en PDF", async ({ page }) => {
    const sc = await abre(page); await sc.getByLabel("Qué necesitas").selectOption({ label: "Extensión de 20 m" });
    await sc.getByLabel("Cuántos").fill("3"); await sc.getByLabel("Para qué").fill("Turno de noche"); await sc.getByRole("button", { name: "Pedir" }).click();
    await expect(sc.getByRole("status")).toHaveText("Pedido 119 enviado."); await expect(como(page, "Jefatura")).toHaveAccessibleName(/por hacer: 2/);
    await sc.getByRole("button", { name: "Seguir como Jefatura" }).click(); await expect(como(page, "Jefatura")).toBeFocused(); await expect(como(page, "Jefatura")).toHaveAttribute("aria-selected", "true");
    await sc.getByRole("button", { name: "Aprobar el pedido 119" }).click(); await expect(sc.locator(".sc-tope b")).toHaveText("$371.550");
    await sc.getByRole("button", { name: "Seguir como Bodega" }).click();
    const [baja] = await Promise.all([page.waitForEvent("download"), sc.getByRole("button", { name: "Orden de compra 119 (PDF)" }).click()]);
    expect(baja.suggestedFilename()).toBe("orden-de-compra-119.pdf");
    const fila = sc.locator(".sc-filas > li:visible", { hasText: "Turno de noche" }); await fila.getByLabel("Llegaron").fill("2"); await fila.getByRole("button", { name: "Recibir" }).click();
    await expect(sc.getByRole("status")).toHaveText("Queda 1 por llegar del pedido 119."); await expect(sc.locator(".sc-stock li", { hasText: "Extensión" }).locator("b")).toHaveText("7");
    await expect(sc.locator(".sc-registro li").first()).toContainText("Paz recibió 2 del pedido 119");
    await sc.getByRole("button", { name: "Empezar de nuevo" }).click(); await expect(sc.locator(".sc-registro li")).toHaveCount(4); await expect(como(page, "Taller")).toHaveAttribute("aria-selected", "true");
});

test("cada puesto ve lo suyo: Taller no ve montos ni botones para aprobar", async ({ page }) => {
    const sc = await abre(page); await expect(sc.getByText(/\$\d/)).toHaveCount(await sc.locator("[hidden]").getByText(/\$\d/).count());
    await expect(sc.getByRole("button", { name: /^Aprobar/ })).toHaveCount(0); await expect(sc.getByRole("button", { name: /^Recibir/ })).toHaveCount(0);
});

test("lo que falta se dice junto al campo y el foco vuelve ahí; rechazar pide un motivo", async ({ page }) => {
    const sc = await abre(page); await sc.getByRole("button", { name: "Pedir" }).click();
    await expect(sc.getByLabel("Para qué")).toBeFocused(); await expect(sc.getByLabel("Para qué")).toHaveAccessibleDescription("Falta decir para qué es.");
    await sc.getByLabel("Cuántos").fill("900"); await sc.getByRole("button", { name: "Pedir" }).click(); await expect(sc.getByLabel("Cuántos")).toBeFocused(); await expect(sc.getByRole("alert")).toHaveText("La cantidad va de 1 a 200.");
    await como(page, "Taller").focus(); await page.keyboard.press("ArrowRight"); await expect(como(page, "Jefatura")).toBeFocused();
    await sc.getByRole("button", { name: "Rechazar el pedido 118" }).click(); await expect(sc.getByLabel("Motivo del rechazo")).toBeFocused();
    await sc.getByRole("button", { name: "Rechazar", exact: true }).click(); await expect(sc.getByRole("alert")).toContainText("Falta el motivo");
    await sc.getByLabel("Motivo del rechazo").fill("El próximo mes"); await page.keyboard.press("Enter"); await expect(sc.getByRole("status")).toHaveText("Pedido 118 rechazado."); await expect(sc.getByText("Nada por aprobar.")).toBeVisible();
    await sc.getByRole("button", { name: "Seguir como Taller" }).click(); await expect(sc.getByText("Rechazado: El próximo mes")).toBeVisible();
});

for (const [ancho, alto] of [[320, 568], [390, 844], [820, 1180], [1440, 900]]) test(`en los tres puestos nada se sale a ${ancho} px`, async ({ page }) => {
    await page.setViewportSize({ width: ancho!, height: alto! }); const sc = await abre(page);
    for (const p of ["Taller", "Jefatura", "Bodega"]) {
        await como(page, p).click();
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), p).toBeLessThanOrEqual(0);
        const chicos = await sc.locator("button:visible, input:visible, select:visible").evaluateAll((l) => l.filter((e) => e.getBoundingClientRect().height < 43.5).map((e) => e.textContent)); expect(chicos, `${p}: se tocan bien`).toEqual([]);
    }
});
