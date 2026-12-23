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
        expect(destinos).toEqual(["/servicios", "/#proyectos", "/sobre-mi", "/como-se-hizo", "/contacto", "/cotizacion", "/herramientas", "/juegos", "/ia", "/3d", "/escritorio", "/blog", "/indice-web-chilena", "/investigacion"]);
        await expect(page.locator(".sl-fin a")).toHaveText(["Nicoholas Lopetegui", "Privacidad", "Términos"]);
    });

    test("el anillo lleva de vuelta arriba", async ({ page }) => {
        await page.goto(RUTA);
        await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
        await page.locator(".sl-subir").click();
        await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    });

    // Con adornos, el pueblito se dibujaba encima de la micro (captura del dueño, 23-12-2026).
    test("la micro pasa por delante de la escena de la temporada", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        await page.goto("/servicios?temporada=navidad");
        await expect(page.locator(".suelo .horizonte")).toBeAttached({ timeout: 15_000 });
        const [calle, escena] = await page.evaluate(() => [".sl-calle", ".suelo .horizonte"].map((q) => Number(getComputedStyle(document.querySelector(q)!).zIndex)));
        expect(calle).toBeGreaterThan(escena);
    });
});
