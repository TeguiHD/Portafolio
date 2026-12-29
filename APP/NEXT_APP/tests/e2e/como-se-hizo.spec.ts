import { expect, test } from "@playwright/test";
import { DEFAULT_TOOL_REGISTRY } from "../../src/lib/tool-registry";
import { ESTUDIOS_HERRAMIENTAS } from "../../src/lib/como-se-hizo-herramientas";
import { CON_IA, METODO } from "../../src/lib/como-se-hizo";
import { problemas } from "./como-se-hizo-textos";

/**
 * «Cómo se hizo» (docs/superpowers/specs/2026-11-24-como-se-hizo-design.md): cada herramienta muestra su estudio y
 * /como-se-hizo reúne el método. Las de «datos» no necesitan servidor; las de «en el sitio», sí (las fichas de productos
 * importan la edición del índice, un JSON que el cargador de las pruebas no lee: se revisan en la página).
 */

test.describe("en el sitio", () => {
    test("una herramienta muestra «Cómo se hizo» en el HTML del servidor, antes de la guía", async ({ request }) => {
        const html = await (await request.get("/herramientas/sueldo-liquido")).text();
        const estudio = html.indexOf('id="como-se-hizo"'), guia = html.indexOf("Guía de uso y preguntas frecuentes");
        expect(estudio).toBeGreaterThan(0);
        expect(guia).toBeGreaterThan(estudio);
        for (const fila of ["Para qué", "Qué se revisó", "Cómo funciona", "Cómo se comprueba"]) expect(html).toContain(`<dt>${fila}</dt>`);
    });

    test("se ve debajo de la herramienta, con sus filas y el enlace al método", async ({ page }) => {
        await page.goto("/herramientas/qr");
        const s = page.locator("#como-se-hizo");
        await expect(s.getByRole("heading", { level: 2, name: "Cómo se hizo" })).toBeVisible();
        await expect(s.locator("dl > div")).toHaveCount(ESTUDIOS_HERRAMIENTAS.qr!.fuentes.length ? 5 : 4);
        await s.getByRole("link", { name: "Cómo se hace todo el sitio" }).click();
        await expect(page).toHaveURL(/\/como-se-hizo$/);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cómo se hizo");
    });

    test("/como-se-hizo: el método en cuatro pasos, una ficha por producto y el estudio de cada herramienta", async ({ page }) => {
        await page.goto("/como-se-hizo");
        await expect(page.locator(".cs-metodo > li")).toHaveCount(METODO.length);
        // Índice, herramientas, servicios y el sitio: cerradas al llegar, y se leen enteras al abrirlas.
        await expect(page.locator(".cs-ficha")).toHaveCount(4); await expect(page.locator(".cs-ficha:visible")).toHaveCount(0);
        for (const fila of await page.locator(".cs-partes .fl h3 button").all()) await fila.click();
        await expect(page.locator(".cs-ficha:visible")).toHaveCount(4);
        expect(problemas("/como-se-hizo", await page.locator("main").innerText())).toEqual([]);
        // Las públicas del catálogo (el panel puede ocultar alguna): cada enlace va al estudio de una herramienta que existe.
        const hrefs = await page.locator(".cs-herramientas a").evaluateAll((as) => as.map((a) => a.getAttribute("href") ?? ""));
        expect(hrefs.length).toBeGreaterThan(25);
        const slugs = new Set(DEFAULT_TOOL_REGISTRY.map((t) => t.slug));
        for (const href of hrefs) {
            expect(href).toMatch(/^\/herramientas\/[a-z0-9-]+#como-se-hizo$/);
            expect(slugs.has(href.split("/")[2]!.split("#")[0]!), href).toBe(true);
        }
    });

    test("dice que se hizo con IA y para qué, y se llega desde la portada, Decisiones y la página en inglés", async ({ page, request }) => {
        await page.goto("/como-se-hizo#ia");
        await expect(page.locator("#ia h2")).toBeInViewport();
        await expect(page.locator("#ia")).toContainText("Claude");
        expect(await page.locator("#ia dt").allTextContents()).toEqual(CON_IA.filas.map((f) => f.nombre));
        for (const ruta of ["/", "/decisiones", "/en"]) {
            const html = await (await request.get(ruta)).text();
            expect(html, ruta).toContain('href="/como-se-hizo#ia"');
        }
        expect(await (await request.get("/llms.txt")).text()).toContain("Claude");
    });

    test("se llega desde el pie, el sitemap, llms.txt y Sobre mí", async ({ page, request }) => {
        await page.goto("/sobre-mi");
        await expect(page.locator("footer").getByRole("link", { name: "Cómo se hizo" })).toHaveAttribute("href", "/como-se-hizo");
        await expect(page.locator("main").getByRole("link", { name: "cómo se hizo cada parte" })).toHaveAttribute("href", "/como-se-hizo");
        expect(await (await request.get("/sitemap.xml")).text()).toContain("https://devnico.cl/como-se-hizo</loc>");
        expect(await (await request.get("/llms.txt")).text()).toContain("https://devnico.cl/como-se-hizo");
    });
});
