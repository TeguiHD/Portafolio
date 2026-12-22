import { expect, test, type Page } from "@playwright/test";
import { PORTADA } from "./viva-utils";

/* Arreglos de la revisión de diseño de GPT 6.3 Astra (19-12-2026). Diseño:
   docs/superpowers/specs/2026-12-19-portada-arreglos-multidispositivo-design.md */

const alPie = (page: Page) => page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));

test.describe("Portada: arreglos de la revisión de diseño", () => {

    test("el blog de la portada no muestra cotizaciones", async ({ page }) => {
        await page.goto(PORTADA);
        await page.locator("#blog").scrollIntoViewIfNeeded();
        await expect(page.locator("#blog")).not.toContainText(/Bitcoin|Dólar|\bUF\b/);
    });

    test("el pie permite pausar el movimiento y lo recuerda", async ({ page }) => {
        await page.goto(PORTADA);
        await alPie(page);
        const pausar = page.locator(".sl-movimiento button");
        await expect(pausar).toHaveText("Pausar");
        await pausar.click();
        await expect(page.locator("html")).toHaveAttribute("data-pausa", "1");
        await expect(pausar).toHaveText("Reanudar");
        // Las que se mueven: infinitas, corriendo, ya arrancadas y pasado su retraso. Las recién creadas (pending) y las que
        // esperan su retraso no se mueven; al empezar, el script inicial las pausa en ese mismo cuadro.
        const corriendo = () => page.evaluate(() => document.getAnimations().filter((a) => {
            const t = a.effect?.getTiming();
            return t?.iterations === Infinity && a.playState === "running" && !a.pending && Number(a.currentTime ?? 0) >= Number(t.delay ?? 0);
        }).length);
        // Las que nacen con el cambio (un cuadro después) se pausan al empezar.
        await expect.poll(corriendo, { timeout: 3000 }).toBe(0);
        await page.reload();
        await expect(page.locator("html")).toHaveAttribute("data-pausa", "1");
        // Ni antes de que la página se hidrate: el script inicial las pausa al empezar (un cuadro después de crearse).
        await page.waitForTimeout(250);
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        expect(await corriendo()).toBe(0);
        await expect(page.locator("h1")).toBeVisible();
        await expect.poll(async () => page.locator("h1").evaluate((e) => Number(getComputedStyle(e.querySelector("strong span") ?? e).opacity))).toBe(1);
        await page.waitForTimeout(1500);
        expect(await corriendo()).toBe(0);
        await alPie(page);
        await page.locator(".sl-movimiento button").click();
        await expect(page.locator("html")).not.toHaveAttribute("data-pausa", "1");
    });

    test("Fiestas Patrias tiene una ramada en el horizonte del pie", async ({ page }) => {
        await page.goto(`${PORTADA}?temporada=fiestas-patrias`);
        await alPie(page);
        await expect(page.locator(".horizonte .ramada")).toBeVisible({ timeout: 10_000 });
    });

    /* Revisión final de la rama (19-12): fallas reproducidas en el servidor local. */

    test("la pausa detiene el trineo que ya vuela y no deja salir otro", async ({ page }) => {
        await page.goto(`${PORTADA}?temporada=navidad`);
        const trineos = page.locator(".trineo");
        await expect.poll(async () => { await page.evaluate(() => dispatchEvent(new Event("adornos:rafaga"))); return trineos.count(); }, { timeout: 10_000 }).toBeGreaterThan(0);
        await alPie(page);
        await page.locator(".sl-movimiento button").click();
        await expect(trineos).toHaveCount(0);
        await page.evaluate(() => dispatchEvent(new Event("adornos:rafaga")));
        await page.waitForTimeout(400);
        await expect(trineos).toHaveCount(0);
        await page.locator(".sl-movimiento button").click();
        await expect(page.locator("html")).not.toHaveAttribute("data-pausa", "1");
    });

    test("la pausa también saca el volantín que cruza en Fiestas Patrias", async ({ page }) => {
        await page.goto(`${PORTADA}?temporada=fiestas-patrias`);
        await expect(page.locator(".volantin")).toHaveCount(1, { timeout: 10_000 });
        await alPie(page);
        await page.locator(".sl-movimiento button").click();
        await expect(page.locator(".volantin")).toHaveCount(0);
        await page.reload();
        await page.waitForTimeout(1500);
        await expect(page.locator(".volantin")).toHaveCount(0);
        await alPie(page);
        await page.locator(".sl-movimiento button").click();
        await expect(page.locator(".volantin")).toHaveCount(1);
    });

    test("al reanudar vuelve a moverse lo pausado, y lo que el CSS detiene sigue detenido", async ({ page }) => {
        await page.goto(`${PORTADA}?temporada=navidad`);
        await alPie(page);
        await expect(page.locator(".horizonte[data-visible]")).toHaveCount(1, { timeout: 10_000 });
        const boton = page.locator(".sl-movimiento button");
        await boton.click(); await expect(boton).toHaveText("Reanudar");
        await boton.click(); await expect(boton).toHaveText("Pausar");
        const corriendo = (sel: string) => page.evaluate((q) => [...document.querySelectorAll(q)].flatMap((e) => e.getAnimations({ subtree: true }))
            .filter((a) => a.effect?.getTiming().iterations === Infinity && a.playState === "running").length, sel);
        await expect.poll(() => corriendo(".guirnalda")).toBeGreaterThan(0);
        // Fuera de pantalla, el horizonte vuelve a quedar en pausa por su CSS (animation-play-state: paused).
        await page.evaluate(() => scrollTo(0, 0));
        await expect(page.locator(".horizonte[data-visible]")).toHaveCount(0, { timeout: 10_000 });
        await page.waitForTimeout(300);
        expect(await corriendo(".horizonte")).toBe(0);
    });

    test("con la pausa, la barra del héroe no anuncia un cambio que no llega", async ({ page }) => {
        await page.addInitScript(() => localStorage.setItem("movimiento-pausado", "1"));
        await page.goto(PORTADA);
        await expect(page.locator(".elige button[aria-selected=true]")).toBeVisible();
        await page.waitForTimeout(500);
        expect(await page.evaluate(() => document.getAnimations().filter((a) => (a as CSSAnimation).animationName === "llena").length)).toBe(0);
    });

    test("con la pausa, los indicadores de carga siguen girando", async ({ page }) => {
        await page.goto(PORTADA);
        const giro = () => page.evaluate(async () => {
            if (!document.getElementById("prueba-gira")) {
                const s = document.createElement("style"); s.id = "prueba-gira"; s.textContent = "@keyframes prueba-gira { to { rotate: 1turn } }"; document.head.append(s);
            }
            const d = document.createElement("div"); d.className = "animate-spin"; d.style.animation = "prueba-gira 1s linear infinite"; document.body.append(d);
            await new Promise((ok) => setTimeout(ok, 300));
            return [...document.querySelectorAll(".animate-spin")].map((e) => e.getAnimations()[0]?.playState);
        });
        expect(await giro()).toEqual(["running"]);
        // Al pausar, el que ya giraba sigue; uno nuevo, también.
        await alPie(page);
        await page.locator(".sl-movimiento button").click();
        await expect(page.locator("html")).toHaveAttribute("data-pausa", "1");
        expect(await giro()).toEqual(["running", "running"]);
        await page.locator(".sl-movimiento button").click();
    });
});
