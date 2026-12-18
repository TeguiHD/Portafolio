import { expect, test } from "@playwright/test";
import { PORTADA } from "./viva-utils";

import { DESTACADOS_PORTADA, JUEGOS } from "../../src/lib/juegos";

/** Las capturas de los juegos (public/juegos/<slug>[-ancho].avif). */
const CAPTURA = /\/juegos\/[a-z-]+(-\d+)?\.avif$/;

test.describe("Materia viva: rincones del sitio", () => {
    test("un enlace por juego; los cuatro destacados con su captura, que se pide recién al acercarse", async ({ page }) => {
        const pedidas: string[] = [];
        page.on("request", (r) => { if (CAPTURA.test(new URL(r.url()).pathname)) pedidas.push(r.url()); });
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(PORTADA, { waitUntil: "load" });

        const r = page.locator("#rincones");
        await expect(r.getByRole("heading", { level: 2 })).toHaveText("Rincones del sitio");
        await expect(r.locator('a[href^="/juegos/"]')).toHaveCount(JUEGOS.length);
        await expect(r.getByText(/OpenTTD|Freedoom/)).toHaveCount(0);
        // Con ocho juegos la portada no crece: cuatro tarjetas con captura y el resto como enlaces de texto.
        expect(DESTACADOS_PORTADA).toHaveLength(4);
        await expect(r.locator("img")).toHaveCount(DESTACADOS_PORTADA.length);

        for (const slug of DESTACADOS_PORTADA) {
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
            const enlace = r.getByRole("link", { name: new RegExp(`^${nombre}`) });
            await enlace.scrollIntoViewIfNeeded();
            await expect(enlace).toBeVisible();
            const caja = (await enlace.boundingBox())!;
            expect(caja.x).toBeGreaterThanOrEqual(0);
            expect(caja.x + caja.width).toBeLessThanOrEqual(390);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });

    test("dice qué juegos se hicieron aquí y cuál es un juego libre en línea", async ({ page }) => {
        await page.goto(PORTADA);
        const texto = page.locator("#rincones .rin-texto");
        await expect(texto).toContainText(/hechos aquí[^.]*contra un bot o a solas/);
        await expect(texto).toContainText(/Hypersomnia[^.]*juego libre[^.]*en línea/);
        // Los demás, nombrados con su enlace bajo las tarjetas.
        const otros = JUEGOS.filter((j) => !DESTACADOS_PORTADA.includes(j.slug));
        await expect(page.locator("#rincones .rin-mas a")).toHaveText(otros.map((j) => j.nombre));
    });

    test("al cargar no baja código de los juegos, ni el motor de ajedrez, ni nada de Hypersomnia", async ({ page }) => {
        const scripts: Promise<string>[] = [];
        const ajenas: string[] = [];
        page.on("response", (r) => {
            const u = new URL(r.url());
            if (u.pathname.startsWith("/motores/") || u.hostname.endsWith("hypersomnia.io")) ajenas.push(r.url());
            if (r.request().resourceType() === "script" && u.origin === new URL(page.url() || "http://x").origin) scripts.push(r.text().catch(() => ""));
        });
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(PORTADA, { waitUntil: "networkidle" });
        expect(ajenas).toEqual([]);
        // Textos que solo existen en los componentes de los juegos (src/modules/juegos/*).
        const codigo = (await Promise.all(scripts)).join("\n");
        for (const marca of ["Tablero del gato", "Tablero de cuatro en línea", "Tablero de ajedrez", "Coronar el peón", "Tablero de damas", "Tablero de Reversi"]) expect(codigo, marca).not.toContain(marca);
    });

    for (const [ancho, alto, tema] of [[1366, 768, "oscuro"], [1920, 1080, "claro"], [390, 844, "claro"], [390, 844, "oscuro"]] as const) {
        test(`a ${ancho} px en tema ${tema}, ninguna partícula encendida bajo el texto`, async ({ page }) => {
            await page.setViewportSize({ width: ancho, height: alto });
            await page.goto(PORTADA);
            if (tema === "claro") await page.evaluate(() => document.documentElement.setAttribute("data-tema", "claro"));
            await expect(page.locator("canvas#materia")).toHaveAttribute("data-forma-activa", /./, { timeout: 15_000 });
            await page.evaluate(() => {
                document.documentElement.style.scrollBehavior = "auto";
                const t = document.querySelector("#rincones .rin-texto")!.getBoundingClientRect();
                scrollTo(0, t.top + scrollY - 120);
            });
            await page.waitForTimeout(2500);
            // Alfa > 110 de 255: más que el polvo del fondo, también donde cruza una luz (0,26 + 0,075 ≈ 0,32, medido ≤ 85), y
            // menos que las partículas de cualquier forma armada (anillo 0,5; figuras, texto, imagen y firma ≥ 0,95).
            const encendidos = await page.evaluate(() => {
                const c = document.querySelector<HTMLCanvasElement>("canvas#materia")!;
                const lc = c.getBoundingClientRect(), k = c.width / lc.width;
                const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
                const cajas = [...document.querySelectorAll("#rincones :is(h2, p, li, b)")].map((e) => e.getBoundingClientRect()).filter((b) => b.bottom > 0 && b.top < innerHeight && b.width > 0);
                let n = 0;
                for (const b of cajas) {
                    for (let y = Math.max(0, Math.floor((b.top - lc.top) * k)); y < Math.min(c.height, (b.bottom - lc.top) * k); y++)
                        for (let x = Math.max(0, Math.floor((b.left - lc.left) * k)); x < Math.min(c.width, (b.right - lc.left) * k); x++)
                            if (d[(y * c.width + x) * 4 + 3] > 110) n++;
                }
                return { n, cajas: cajas.length };
            });
            expect(encendidos.cajas).toBeGreaterThan(2);
            expect(encendidos.n).toBe(0);
        });
    }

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
