import { expect, test, type Page } from "@playwright/test";

/* De un reloj (200 px) a una pantalla 4K y una ultraancha. Diseño:
   docs/superpowers/specs/2026-12-19-portada-arreglos-multidispositivo-design.md */

const TAMANOS = [
    { nombre: "reloj", width: 200, height: 240 },
    { nombre: "reloj grande", width: 272, height: 340 },
    { nombre: "celular chico", width: 320, height: 568 },
    { nombre: "tablet", width: 768, height: 1024 },
    { nombre: "televisor 1080", width: 1920, height: 1080 },
    { nombre: "4K", width: 3840, height: 2160 },
    { nombre: "ultraancha", width: 5120, height: 1440 },
] as const;

const desborda = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const t of TAMANOS) {
    test.describe(`Multidispositivo: ${t.nombre} (${t.width}×${t.height})`, () => {
        test.use({ viewport: { width: t.width, height: t.height } });
        for (const ruta of ["/", "/blog", "/herramientas", "/juegos"]) {
            test(`sin desborde horizontal en ${ruta}`, async ({ page }) => {
                await page.goto(ruta);
                await page.waitForLoadState("load");
                expect(await desborda(page)).toBeLessThanOrEqual(1);
            });
        }
    });
}

test.describe("Multidispositivo: reloj", () => {
    test.use({ viewport: { width: 200, height: 240 } });

    test("la marca y el título del héroe entran enteros", async ({ page }) => {
        await page.goto("/");
        const cortes = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("#inicio h1 .linea-r, .nb-marca")]
            .filter((e) => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
            .map((e) => e.className || e.tagName));
        expect(cortes).toEqual([]);
        // «devnico.cl» completo: el «.cl» de la marca está dentro de la pantalla.
        const marca = page.locator(".nb-marca");
        const caja = (await marca.boundingBox())!;
        expect(caja.x + caja.width).toBeLessThanOrEqual(200);
    });

    test("el pie va en una columna", async ({ page }) => {
        await page.goto("/");
        const xs = await page.locator(".sl-ir a").evaluateAll((as) => [...new Set(as.map((a) => Math.round(a.getBoundingClientRect().left)))]);
        expect(xs.length).toBe(1);
    });
});

test.describe("Multidispositivo: pantallas grandes", () => {
    const altoTitulo = async (page: Page) => (await page.locator("#inicio h1").boundingBox())!.height;

    test("en 4K el título del héroe mide al menos 1,8 veces lo que en 1920", async ({ browser }) => {
        const chica = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
        await chica.goto("/"); const h1920 = await altoTitulo(chica); await chica.close();
        const grande = await browser.newPage({ viewport: { width: 3840, height: 2160 } });
        await grande.goto("/"); const h4k = await altoTitulo(grande); await grande.close();
        expect(h4k / h1920).toBeGreaterThanOrEqual(1.8);
    });

    test("en una ultraancha el contenido crece por el alto, no por el ancho", async ({ browser }) => {
        const p = await browser.newPage({ viewport: { width: 5120, height: 1440 } });
        await p.goto("/");
        const h = await altoTitulo(p); await p.close();
        const base = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
        await base.goto("/"); const h1920 = await altoTitulo(base); await base.close();
        expect(h / h1920).toBeGreaterThanOrEqual(1.15);
        expect(h / h1920).toBeLessThanOrEqual(1.45);
    });

    test("en 4K el lienzo de partículas pinta a lo más 4,3 megapíxeles", async ({ browser }) => {
        const p = await browser.newPage({ viewport: { width: 3840, height: 2160 } });
        await p.goto("/");
        await expect(p.locator("canvas#materia")).toHaveAttribute("data-forma-activa", /.+/, { timeout: 15_000 });
        const px = await p.locator("canvas#materia").evaluate((c: HTMLCanvasElement) => c.width * c.height);
        await p.close();
        expect(px).toBeLessThanOrEqual(4.3e6);
    });

    test("en 4K la materia dibuja sobre su ancla del héroe", async ({ browser }) => {
        const p = await browser.newPage({ viewport: { width: 3840, height: 2160 } });
        // Con la esquina 3D la materia se vela en el héroe; esto mide la materia sola, la que queda donde no hay maqueta.
        // Que la maqueta siga al zoom de 4K lo prueba portada-esquina.spec.ts.
        await p.addInitScript(() => { delete (HTMLCanvasElement.prototype as { transferControlToOffscreen?: unknown }).transferControlToOffscreen; });
        await p.goto("/");
        await expect(p.locator("canvas#materia")).toHaveAttribute("data-forma-activa", "figuras", { timeout: 15_000 });
        await p.waitForTimeout(2500);
        // Las partículas pintadas dentro de la caja del ancla, y qué parte de ella ocupan: la figura llena su lugar, no
        // queda a la mitad (con zoom 2, medir el ancla sin zoom la dibujaba a la mitad).
        const { tinta, ocupa } = await p.evaluate(() => {
            const a = document.getElementById("ancla-marca")!.getBoundingClientRect(), c = document.getElementById("materia") as HTMLCanvasElement;
            const k = c.width / c.getBoundingClientRect().width, g = c.getContext("2d")!;
            const W = Math.max(1, Math.round(a.width * k)), H = Math.max(1, Math.round(a.height * k));
            const d = g.getImageData(Math.round(a.left * k), Math.round(a.top * k), W, H).data;
            let n = 0, x0 = W, x1 = 0, y0 = H, y1 = 0;
            for (let i = 3; i < d.length; i += 4) if (d[i] > 120) { n++; const q = (i - 3) / 4, x = q % W, y = (q / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
            return { tinta: n, ocupa: n ? Math.max((x1 - x0) / W, (y1 - y0) / H) : 0 };
        });
        await p.close();
        expect(tinta).toBeGreaterThan(500);
        expect(ocupa).toBeGreaterThan(0.7);
    });
});

test.describe("Multidispositivo: televisor con control remoto", () => {
    test.use({ viewport: { width: 1920, height: 1080 } });

    test("el foco se ve en cada control del héroe al recorrerlo con Tab", async ({ page }) => {
        await page.goto("/");
        const sinFoco: string[] = [];
        for (let i = 0; i < 16; i++) {
            await page.keyboard.press("Tab");
            const r = await page.evaluate(() => {
                const e = document.activeElement as HTMLElement | null;
                if (!e || e === document.body || !e.closest("#inicio, header")) return null;
                const cs = getComputedStyle(e);
                const visible = (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 2) || cs.boxShadow !== "none" || e.matches(".marcas button.activa");
                return visible ? "" : (e.getAttribute("aria-label") || e.textContent || e.tagName).trim().slice(0, 40);
            });
            if (r) sinFoco.push(r);
        }
        expect(sinFoco).toEqual([]);
    });
});
