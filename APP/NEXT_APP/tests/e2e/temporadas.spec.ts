import { expect, test, type Page } from "@playwright/test";

/**
 * Temporadas: la marca de temporada antes de pintar, los adornos de cada fecha y el botón para apagarlos.
 * Diseño: docs/superpowers/specs/2026-12-18-temporadas-juegos-ia-design.md. El reloj del navegador se fija con
 * page.clock: la temporada se decide en el navegador (las páginas son estáticas).
 */

const NAVIDAD = new Date("2026-12-20T12:00:00-03:00");
const FUERA = new Date("2026-11-20T12:00:00-03:00");

const temporadaDe = (page: Page) => page.evaluate(() => document.documentElement.dataset.temporada ?? null);

test.describe("marca de temporada", () => {
    test("en Navidad el sitio la marca antes de pintar, y fuera de fecha no", async ({ page }) => {
        await page.clock.setFixedTime(NAVIDAD);
        await page.goto("/");
        expect(await temporadaDe(page)).toBe("navidad");
        await page.clock.setFixedTime(FUERA);
        await page.goto("/");
        expect(await temporadaDe(page)).toBeNull();
    });

    test("manda la fecha de Chile, no la del reloj del visitante", async ({ browser }) => {
        const ctx = await browser.newContext({ timezoneId: "Europe/Madrid" });
        const page = await ctx.newPage();
        await page.clock.setFixedTime(new Date("2026-12-27T02:30:00Z")); // 26 dic 23:30 en Chile; 27 dic en Madrid
        await page.goto("/");
        expect(await temporadaDe(page)).toBe("navidad");
        await ctx.close();
    });

    test("la vista previa ?temporada= dura lo que la pestaña, y «ninguna» la quita", async ({ page }) => {
        await page.clock.setFixedTime(FUERA);
        await page.goto("/?temporada=halloween");
        expect(await temporadaDe(page)).toBe("halloween");
        await page.goto("/blog");
        expect(await temporadaDe(page)).toBe("halloween");
        await page.goto("/?temporada=ninguna");
        expect(await temporadaDe(page)).toBeNull();
        await page.goto("/?temporada=cualquiera");
        expect(await temporadaDe(page)).toBeNull();
    });

    test("si el visitante los apagó esta temporada, no hay marca", async ({ page }) => {
        await page.addInitScript(() => localStorage.setItem("adornos-apagados", "navidad-2026"));
        await page.clock.setFixedTime(NAVIDAD);
        await page.goto("/");
        expect(await temporadaDe(page)).toBeNull();
    });

    test("sin almacenamiento disponible la temporada igual se marca", async ({ page }) => {
        await page.addInitScript(() => {
            const lanzar = () => { throw new DOMException("bloqueado", "SecurityError"); };
            Object.defineProperty(window, "localStorage", { get: lanzar });
            Object.defineProperty(window, "sessionStorage", { get: lanzar });
        });
        await page.clock.setFixedTime(NAVIDAD);
        await page.goto("/");
        expect(await temporadaDe(page)).toBe("navidad");
    });

    test("el punto de la marca toma la forma de la temporada", async ({ page }) => {
        await page.clock.setFixedTime(NAVIDAD);
        await page.goto("/");
        const fondo = await page.locator(".nb-marca i").evaluate((e) => getComputedStyle(e, "::after").backgroundImage);
        expect(fondo).toContain("data:image/svg+xml");
        expect(fondo).toContain("e11d48"); // la esfera roja
    });
});
