import { expect, test } from "@playwright/test";

/**
 * Páginas públicas de los juegos. OpenTTD y Freedoom se retiraron (16-12-2026): sus páginas llevan a /juegos y ninguna
 * política del sitio nombra ya a juegos.devnico.cl. Lo único que se enmarca desde otro origen es Hypersomnia.
 */
test.use({ serviceWorkers: "block" });

const HYPERSOMNIA = "https://play.hypersomnia.io";

test.describe("juegos retirados", () => {
    for (const viejo of ["/juegos/openttd", "/juegos/freedoom"]) {
        test(`${viejo} lleva a /juegos de forma permanente`, async ({ request }) => {
            const r = await request.get(viejo, { maxRedirects: 0 });
            expect(r.status()).toBe(308);
            expect(new URL(r.headers()["location"], "https://devnico.cl").pathname).toBe("/juegos");
        });
    }

    test("ninguna página enmarca ni delega a juegos.devnico.cl; todas delegan a Hypersomnia", async ({ request }) => {
        for (const ruta of ["/", "/juegos", "/blog"]) {
            const h = (await request.get(ruta)).headers();
            expect(h["content-security-policy"], ruta).not.toContain("juegos.devnico.cl");
            expect(h["permissions-policy"], ruta).not.toContain("juegos.devnico.cl");
            expect(h["content-security-policy"], ruta).toContain(`frame-src 'self' ${HYPERSOMNIA}`);
            for (const f of ["fullscreen", "gamepad", "autoplay"]) expect(h["permissions-policy"], ruta).toContain(`${f}=(self "${HYPERSOMNIA}")`);
            expect(h["permissions-policy"].match(/https?:\/\/[^"\s)]+/g)?.every((o) => o === HYPERSOMNIA), ruta).toBe(true);
        }
    });

    test("el sitemap y llms.txt ya no los nombran", async ({ request }) => {
        const mapa = await (await request.get("/sitemap.xml")).text();
        const llms = await (await request.get("/llms.txt")).text();
        expect(mapa).toContain("<loc>https://devnico.cl/juegos</loc>");
        for (const texto of [mapa, llms]) {
            expect(texto).not.toMatch(/openttd|freedoom/i);
            expect(texto).not.toContain("juegos.devnico.cl");
        }
    });
});

test.describe("/juegos", () => {
    test("responde con canonical en devnico.cl y su colección", async ({ page }) => {
        const r = await page.goto("/juegos");
        expect(r?.status()).toBe(200);
        await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://devnico.cl/juegos");
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Juegos/);
        const datos = (await page.locator('script[type="application/ld+json"]').allTextContents()).join("\n");
        expect(datos).toContain('"CollectionPage"');
        expect(datos).not.toMatch(/openttd|freedoom|juegos\.devnico\.cl/i);
    });

    test("un juego que no existe da 404", async ({ request }) => {
        expect((await request.get("/juegos/doom")).status()).toBe(404);
    });

    test("en un teléfono de 390 × 844 no hay desplazamiento horizontal", async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto("/juegos");
        const sobra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(sobra).toBeLessThanOrEqual(0);
    });
});
