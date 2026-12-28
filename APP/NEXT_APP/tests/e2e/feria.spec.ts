import { expect, test, type Page } from "@playwright/test";

/** La Feria en la página: el cajón se juega con el teclado, el cursor o el dedo, y la partida queda guardada. La física se prueba en feria-logica.spec.ts. */
const cajon = (page: Page) => page.getByRole("group", { name: /^Cajón de fruta/ });
const abrir = async (page: Page) => { await page.goto("/juegos/la-feria"); await page.getByRole("button", { name: "Empezar", exact: true }).click(); await expect(cajon(page)).toHaveAttribute("data-momento", "jugando"); };
const guardado = (page: Page) => page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.includes("la-feria")) return JSON.parse(localStorage.getItem(k)!); return null; });

test("con el teclado se apunta y se suelta; sola no pasa nada", async ({ page }) => {
    await abrir(page);
    await expect(cajon(page)).toBeFocused();
    // Al empezar, la página se acomoda sola: se espera a que termine.
    let antes = -1; await expect.poll(async () => { const y = await page.evaluate(() => scrollY), quieto = y === antes; antes = y; return quieto; }, { intervals: [250] }).toBe(true);
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("Space");
    await expect.poll(async () => (await guardado(page))?.partida?.tiradas ?? 0).toBeGreaterThan(0);
    expect(await page.evaluate(() => scrollY), "Espacio no baja la página").toBe(antes);
});

test("soltar varias junta frutas y suma puntos", async ({ page }) => {
    test.slow();
    await abrir(page);
    // El juego crece al empezar: medido a medio camino, los clics caían fuera del cajón.
    await expect(page.locator("html")).not.toHaveAttribute("data-crece");
    const b = (await page.locator(".fr-cajon").boundingBox())!;
    for (let i = 0; i < 14; i++) { await page.mouse.click(b.x + b.width / 2, b.y + b.height * 0.3); await page.waitForTimeout(620); }
    await expect.poll(async () => Number((await page.locator(".fr-puntos b").innerText()).replace(/\D/g, "")), { timeout: 10_000 }).toBeGreaterThan(0);
});

test("una partida a medias sigue donde quedó", async ({ page }) => {
    await abrir(page);
    for (let i = 0; i < 4; i++) { await page.keyboard.press("Space"); await page.waitForTimeout(700); }
    await expect.poll(async () => (await guardado(page))?.partida?.frutas?.length ?? 0).toBeGreaterThan(0);
    await page.reload();
    await page.getByRole("button", { name: "Seguir donde quedaste" }).click();
    await expect.poll(async () => (await guardado(page))?.partida?.frutas?.length ?? 0).toBeGreaterThan(0);
});

test("en el celular el cajón cabe en la pantalla, con el dedo se juega y nada se sale", async ({ browser }) => {
    for (const [ancho, alto] of [[390, 844], [320, 568]] as const) {
        const ctx = await browser.newContext({ viewport: { width: ancho, height: alto }, hasTouch: true, isMobile: true });
        const page = await ctx.newPage();
        await page.goto("/juegos/la-feria");
        await page.getByRole("button", { name: "Empezar", exact: true }).tap();
        await expect(page.locator("html")).not.toHaveAttribute("data-crece");
        const b = (await cajon(page).boundingBox())!;
        expect(b.height, `${ancho}`).toBeLessThanOrEqual(alto);
        expect(await page.evaluate(() => document.documentElement.scrollWidth), `${ancho}`).toBeLessThanOrEqual(ancho);
        const c = (await page.locator(".fr-cajon").boundingBox())!;
        await page.touchscreen.tap(c.x + c.width / 2, c.y + c.height * 0.3);
        await expect.poll(async () => (await guardado(page))?.partida?.tiradas ?? 0).toBeGreaterThan(0);
        await ctx.close();
    }
});

test("cada casero se lee entero: quién, qué pide, cuánto paga y cuándo se va", async ({ page }) => {
    await abrir(page);
    const caseros = page.getByRole("group", { name: "Caseros esperando" }).getByRole("button");
    await expect(caseros).toHaveCount(2);
    for (const c of await caseros.all()) await expect(c).toHaveAccessibleName(/ quiere .+\. Paga \d+\. Se va en \d+ frutas?\./);
});
