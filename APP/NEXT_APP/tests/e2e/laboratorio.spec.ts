import { expect, test } from "@playwright/test";

/** /laboratorio reúne lo que la barra ya no enumera: si falta un rincón, se vuelve difícil de encontrar. */
const RINCONES = ["/indice-web-chilena", "/mapa", "/planeta", "/eclipse", "/emergencia", "/ia", "/investigacion", "/3d", "/escritorio", "/como-se-hizo"];

test("está cada rincón, la fila entera lleva y su imagen carga", async ({ page, request }) => {
    for (const ancho of [390, 1280]) {
        await page.setViewportSize({ width: ancho, height: 900 }); await page.goto("/laboratorio");
        const filas = page.locator(".lb-filas a"); expect(await filas.evaluateAll((l) => l.map((a) => a.getAttribute("href")))).toEqual(RINCONES);
        for (const f of await filas.all()) {
            await f.scrollIntoViewIfNeeded(); const foto = f.locator("img:visible"); await expect(foto).toHaveCount(1);
            await expect.poll(() => foto.evaluate((e: HTMLImageElement) => e.naturalWidth)).toBeGreaterThan(300);
            expect(Math.abs((await f.boundingBox())!.width - (await page.locator(".lb-filas").boundingBox())!.width)).toBeLessThan(1);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
    for (const r of RINCONES) expect((await request.get(r)).status(), r).toBe(200);
});
test("sin JavaScript también se lee y se navega", async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false }), page = await ctx.newPage(); await page.goto("/laboratorio");
    await expect(page.getByRole("heading", { level: 1, name: "Laboratorio" })).toBeVisible(); await page.locator(".lb-filas").getByRole("link", { name: /^Taller 3D/ }).click(); await expect(page).toHaveURL(/\/3d$/); await ctx.close();
});
