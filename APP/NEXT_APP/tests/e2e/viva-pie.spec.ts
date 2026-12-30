import { expect, test } from "@playwright/test";

const RUTA = "/";

test.describe("Materia viva: pie", () => {
    test("muestra la hora de Santiago y si es de día o de noche", async ({ page }) => {
        await page.clock.install({ time: new Date("2026-11-17T15:30:00Z") }); // 12:30 en Santiago (UTC−3)
        await page.goto(RUTA);
        await expect(page.locator("#hora")).toHaveText("12:30");
        await expect(page.locator("#sl-momento")).toHaveText("De día en Santiago de Chile");
        await page.clock.setFixedTime(new Date("2026-11-18T03:10:00Z")); // 00:10 en Santiago
        await page.clock.runFor(25_000);
        await expect(page.locator("#hora")).toHaveText("00:10");
        await expect(page.locator("#sl-momento")).toHaveText("De noche en Santiago de Chile");
    });

    test("de día mientras haya sol en Santiago, no hasta las 18:00", async ({ page }) => {
        await page.clock.install({ time: new Date("2026-12-19T22:30:00Z") }); // 19:30 de diciembre: el sol se pone ~20:50
        await page.goto(RUTA);
        await expect(page.locator("#hora")).toHaveText("19:30");
        await expect(page.locator("#sl-momento")).toHaveText("De día en Santiago de Chile");
    });

    test("enlaza a las páginas reales del sitio", async ({ page }) => {
        await page.goto(RUTA);
        const destinos = await page.locator("footer.suelo nav a").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
        expect(destinos).toEqual(["/servicios", "/#proyectos", "/sobre-mi", "/como-se-hizo", "/contacto", "/cotizacion", "/herramientas", "/mapa", "/planeta", "/eclipse", "/emergencia", "/manual", "/juegos", "/ia", "/3d", "/escritorio", "/blog", "/indice-web-chilena", "/investigacion"]);
        await expect(page.locator(".sl-fin a")).toHaveText(["Nicoholas Lopetegui", "Privacidad", "Términos", "English"]);
    });

    test("el anillo lleva de vuelta arriba", async ({ page }) => {
        await page.goto(RUTA);
        await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
        await page.locator(".sl-subir").click();
        await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    });

    test("la escena de la temporada se para en el suelo de la cordillera, delante de ella", async ({ page }) => {
        for (const width of [1280, 390]) {
            await page.setViewportSize({ width, height: 800 });
            await page.goto("/servicios?temporada=navidad");
            await expect(page.locator(".suelo .horizonte")).toBeAttached({ timeout: 15_000 });
            const [cerros, escena] = await page.evaluate(() => [".sl-cerros", ".suelo .horizonte"].map((q) => document.querySelector(q)!.getBoundingClientRect().bottom));
            expect(Math.abs(cerros - escena), `a ${width} px`).toBeLessThanOrEqual(3);
            expect(await page.evaluate(() => !!(document.querySelector(".sl-cerros")!.compareDocumentPosition(document.querySelector(".suelo .horizonte")!) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
        }
    });

    test("el sol va alto a mediodía y bajo al atardecer; de noche hay luna; al bajar no cruza nada", async ({ page }) => {
        const donde = () => page.locator("#sl-astro").evaluate((e) => { const c = e.parentElement!.getBoundingClientRect(), a = e.getBoundingClientRect(); return { x: (a.x + a.width / 2 - c.x) / c.width, alto: c.bottom - a.bottom, luna: e.hasAttribute("data-luna") }; });
        const a = async (t: string) => { await page.clock.install({ time: new Date(t) }); await page.goto("/servicios"); return donde(); };
        const medio = await a("2026-12-21T16:42:00Z");
        await page.clock.setFixedTime(new Date("2026-12-21T23:30:00Z")); await page.clock.runFor(25_000);
        // El reloj ya cambió, pero la página puede tardar un cuadro en dibujarlo.
        await expect.poll(async () => (await donde()).x).toBeGreaterThan(0.88);
        const tarde = await donde();
        await page.clock.setFixedTime(new Date("2026-12-22T04:40:00Z")); await page.clock.runFor(25_000);
        await expect.poll(async () => (await donde()).luna).toBe(true);
        expect(medio.x).toBeGreaterThan(0.44); expect(medio.x).toBeLessThan(0.56);
        expect(tarde.alto).toBeLessThan(medio.alto); expect([medio.luna, tarde.luna]).toEqual([false, false]);
        expect(await page.evaluate(() => document.querySelector("footer.suelo")!.getAnimations({ subtree: true }).filter((x) => !(x.effect as KeyframeEffect).target?.closest(".sl-subir, .horizonte")).length)).toBe(0);
    });
});
