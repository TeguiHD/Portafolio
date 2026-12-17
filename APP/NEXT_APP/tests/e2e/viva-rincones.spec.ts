import { expect, test } from "@playwright/test";
import { PORTADA } from "./viva-utils";

import { JUEGOS } from "../../src/lib/juegos";

/** Las capturas de los juegos (public/juegos/<slug>[-ancho].avif). */
const CAPTURA = /\/juegos\/[a-z-]+(-\d+)?\.avif$/;

test.describe("Materia viva: rincones del sitio", () => {
    test("un enlace por juego, con su captura, que se pide recién al acercarse", async ({ page }) => {
        const pedidas: string[] = [];
        page.on("request", (r) => { if (CAPTURA.test(new URL(r.url()).pathname)) pedidas.push(r.url()); });
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(PORTADA, { waitUntil: "load" });

        const r = page.locator("#rincones");
        await expect(r.getByRole("heading", { level: 2 })).toHaveText("Rincones del sitio");
        await expect(r.locator('a[href^="/juegos/"]')).toHaveCount(JUEGOS.length);
        await expect(r.getByText(/OpenTTD|Freedoom/)).toHaveCount(0);

        for (const { slug } of JUEGOS) {
            const img = r.locator(`img[srcset*="/juegos/${slug}-640.avif 640w"]`);
            await expect(img).toHaveCount(1);
            await expect(img).toHaveAttribute("loading", "lazy");
            // Bajo el pliegue: prioridad normal al acercarse, nunca alta ni baja.
            expect(await img.getAttribute("fetchpriority")).toBeNull();
            await expect(img).toHaveAttribute("width", /^\d+$/);
            await expect(img).toHaveAttribute("height", /^\d+$/);
            // El nombre del juego ya nombra el enlace: la captura es decorativa.
            await expect(img).toHaveAttribute("alt", "");
        }
        // La portada carga sin bajar ninguna: están al final de la página.
        expect(pedidas).toEqual([]);
    });

    test("lleva a la lista de juegos, al modo escritorio y a cómo se hizo", async ({ page }) => {
        await page.goto(PORTADA);
        const r = page.locator("#rincones");
        await expect(r.getByRole("link", { name: "Ver los juegos" })).toHaveAttribute("href", "/juegos");
        await expect(r.getByRole("link", { name: /^Cómo se hizo/ })).toHaveAttribute("href", "/como-se-hizo");
        // El escritorio se abre con una carga completa, como desde el pie: trae su propia página entera.
        const escritorio = r.getByRole("link", { name: /^Modo escritorio/ });
        await expect(escritorio).toHaveAttribute("href", "/escritorio");
        const carga = page.waitForRequest((q) => q.isNavigationRequest() && new URL(q.url()).pathname === "/escritorio");
        await escritorio.click();
        await carga;
    });

    test("en el celular se lee entero, sin desborde, y los juegos quedan a mano", async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto(PORTADA, { waitUntil: "domcontentloaded" });
        const r = page.locator("#rincones");
        await r.scrollIntoViewIfNeeded();
        for (const { nombre } of JUEGOS) {
            const enlace = r.getByRole("list", { name: "Juegos" }).getByRole("link", { name: new RegExp(nombre) });
            await enlace.scrollIntoViewIfNeeded();
            await expect(enlace).toBeVisible();
            const caja = (await enlace.boundingBox())!;
            expect(caja.x).toBeGreaterThanOrEqual(0);
            expect(caja.x + caja.width).toBeLessThanOrEqual(390);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });

    test.describe("sin JavaScript", () => {
        test.use({ javaScriptEnabled: false });
        test("los rincones se ven y enlazan igual", async ({ page }) => {
            await page.goto(PORTADA, { waitUntil: "domcontentloaded" });
            const r = page.locator("#rincones");
            await expect(r.locator('a[href="/juegos"]')).toBeVisible();
            await expect(r.locator('a[href="/escritorio"]')).toBeVisible();
            // Sin scripts nada se queda esperando a que lo revelen.
            expect(await r.locator("[data-sube]").count()).toBeGreaterThan(0);
            expect(await r.locator("[data-sube]").evaluateAll((es) => es.map((e) => getComputedStyle(e).opacity))).not.toContain("0");
        });
    });
});
