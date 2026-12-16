import { expect, test, type Page } from "@playwright/test";

/**
 * Páginas públicas de los juegos. El juego aparece como fachada (captura y «Jugar»): nada de juegos.devnico.cl se
 * descarga hasta pulsar. Las pruebas responden una página vacía en lugar del juego.
 */
test.use({ serviceWorkers: "block" });

const ORIGEN = "https://juegos.devnico.cl";
const SANDBOX = "allow-scripts allow-same-origin allow-pointer-lock allow-popups allow-popups-to-escape-sandbox allow-downloads";
const RUTAS = ["/juegos", "/juegos/openttd", "/juegos/freedoom"];

/** Anota cada petición a juegos.devnico.cl y la responde con una página vacía. */
async function vigilarJuegos(page: Page) {
    const pedidas: string[] = [];
    await page.route(`${ORIGEN}/**`, (r) => {
        pedidas.push(r.request().url());
        return r.fulfill({ contentType: "text/html", body: "<!doctype html><title>juego</title><p>juego</p>" });
    });
    return pedidas;
}

test.describe("páginas de juegos", () => {
    for (const ruta of RUTAS) {
        test(`${ruta} responde con canonical en devnico.cl y datos de VideoGame`, async ({ page }) => {
            const r = await page.goto(ruta);
            expect(r?.status()).toBe(200);
            await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `https://devnico.cl${ruta}`);
            const datos = (await page.locator('script[type="application/ld+json"]').allTextContents()).join("\n");
            expect(datos).toContain('"VideoGame"');
        });
    }

    test("/juegos lleva a la página de cada juego", async ({ page }) => {
        await page.goto("/juegos");
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Juegos/);
        for (const [nombre, ruta] of [["OpenTTD", "/juegos/openttd"], ["Freedoom", "/juegos/freedoom"]]) {
            await expect(page.locator(`main a[href="${ruta}"]`).filter({ hasText: nombre }).first()).toBeVisible();
        }
    });

    test("el juego no se descarga hasta pulsar «Jugar», y entonces carga aislado y con el foco", async ({ page }) => {
        const pedidas = await vigilarJuegos(page);
        await page.goto("/juegos/freedoom");
        await page.waitForLoadState("networkidle");
        await expect(page.locator("iframe")).toHaveCount(0);
        expect(pedidas).toEqual([]);

        await page.getByRole("button", { name: /^Jugar \(descarga 12 MB\)/ }).click();
        const marco = page.locator("iframe");
        await expect(marco).toHaveAttribute("src", `${ORIGEN}/freedoom/`);
        await expect(marco).toHaveAttribute("sandbox", SANDBOX);
        await expect(marco).toHaveAttribute("allow", "fullscreen; gamepad; autoplay");
        await expect(marco.contentFrame().locator("p")).toHaveText("juego");
        await expect(marco).toBeFocused();
        expect(pedidas).toEqual([`${ORIGEN}/freedoom/`]);
    });

    test("cada página dice cómo se juega en cada dispositivo y da los créditos", async ({ page }) => {
        await page.goto("/juegos/openttd");
        for (const titulo of ["Cómo se juega", "Requisitos", "Créditos y licencias"]) {
            await expect(page.getByRole("heading", { name: titulo })).toBeVisible();
        }
        await expect(page.getByText("Mover el mapa: arrastrar con el botón derecho")).toBeVisible();
        await expect(page.locator(`a[href="${ORIGEN}/fuentes/"]`)).toBeVisible();
        await expect(page.getByText(/no está afiliado/)).toBeVisible();
    });

    test("el sitemap y llms.txt traen las tres rutas", async ({ request }) => {
        const mapa = await (await request.get("/sitemap.xml")).text();
        const llms = await (await request.get("/llms.txt")).text();
        for (const ruta of RUTAS) {
            expect(mapa).toContain(`<loc>https://devnico.cl${ruta}</loc>`);
            expect(llms).toContain(`https://devnico.cl${ruta})`);
        }
    });

    test("llegando desde /juegos sin recargar, el juego conserva pantalla completa, mando y sonido", async ({ page }) => {
        await vigilarJuegos(page);
        await page.goto("/juegos", { waitUntil: "networkidle" });
        await page.evaluate(() => { (window as unknown as { sinRecargar: boolean }).sinRecargar = true; });
        await page.locator('a[href="/juegos/openttd"]').first().click();
        await page.waitForURL("**/juegos/openttd");
        expect(await page.evaluate(() => (window as unknown as { sinRecargar?: boolean }).sinRecargar)).toBe(true);
        await page.getByRole("button", { name: /^Jugar \(descarga 24 MB\)/ }).click();
        const permitidas = await page.locator(`iframe[src^="${ORIGEN}"]`).evaluate((f) =>
            (f as HTMLIFrameElement & { featurePolicy: { allowedFeatures(): string[] } }).featurePolicy.allowedFeatures());
        expect(permitidas).toEqual(expect.arrayContaining(["fullscreen", "gamepad", "autoplay"]));
    });

    test("desde la caja, el juego puede descargar una partida exportada", async ({ page }) => {
        await page.route(`${ORIGEN}/**`, (r) => r.fulfill({
            contentType: "text/html",
            body: '<!doctype html><a download="partida.sav" href="data:application/octet-stream;base64,T1RUWA==">Exportar</a>',
        }));
        await page.goto("/juegos/openttd", { waitUntil: "networkidle" });
        await page.getByRole("button", { name: /^Jugar \(descarga 24 MB\)/ }).click();
        const descarga = page.waitForEvent("download", { timeout: 5000 });
        await page.frameLocator(`iframe[src^="${ORIGEN}"]`).getByRole("link", { name: "Exportar" }).click();
        expect((await descarga).suggestedFilename()).toBe("partida.sav");
    });

    test("un juego que no existe da 404", async ({ request }) => {
        expect((await request.get("/juegos/doom")).status()).toBe(404);
    });

    test("en un teléfono de 390 × 844 no hay desplazamiento horizontal", async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        for (const ruta of RUTAS) {
            await page.goto(ruta);
            const sobra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
            expect(sobra, ruta).toBeLessThanOrEqual(0);
        }
    });
});

test.describe("En un teléfono de pantalla densa", () => {
    test.use({ viewport: { width: 412, height: 823 }, deviceScaleFactor: 1.75 });

    test("la captura baja en el tamaño justo, no en el de computador", async ({ page }) => {
        for (const ruta of ["/juegos", "/juegos/openttd", "/juegos/freedoom"]) {
            await page.goto(ruta);
            const elegidas = await page.locator('img[src^="/juegos/"]').evaluateAll((imgs) => imgs.map((i) => (i as HTMLImageElement).currentSrc));
            expect(elegidas.length, ruta).toBeGreaterThan(0);
            for (const src of elegidas) expect(src, ruta).toMatch(/-960\.avif$/);
        }
    });

    test("los enlaces dentro del texto van subrayados", async ({ page }) => {
        await page.goto("/juegos/openttd");
        for (const nombre of ["Abrirlo en una pestaña aparte", "juegos.devnico.cl/fuentes"]) {
            const linea = await page.getByRole("link", { name: nombre }).evaluate((a) => getComputedStyle(a).textDecorationLine);
            expect(linea, nombre).toBe("underline");
        }
    });
});

for (const [orientacion, viewport] of [["vertical", { width: 390, height: 844 }], ["horizontal", { width: 844, height: 390 }]] as const) {
    test.describe(`En un teléfono en ${orientacion}`, () => {
        test.use({ viewport, isMobile: true, hasTouch: true });

        test("«Jugar» abre el juego en su propia página, a pantalla entera", async ({ page }) => {
            const pedidas = await vigilarJuegos(page);
            await page.goto("/juegos/freedoom", { waitUntil: "networkidle" });
            await expect(page.locator(".jg-jugar button")).toHaveCount(0);
            const jugar = page.getByRole("link", { name: /^Jugar \(descarga 12 MB\)/ });
            await expect(jugar).toHaveAttribute("href", `${ORIGEN}/freedoom/`);
            expect(pedidas).toEqual([]);
            await jugar.tap();
            await page.waitForURL(`${ORIGEN}/freedoom/`);
        });
    });
}

test.describe("Antes de que cargue el JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    test("«Jugar» ya funciona: abre el juego en su propia página", async ({ page }) => {
        const pedidas = await vigilarJuegos(page);
        await page.goto("/juegos/openttd");
        const jugar = page.getByRole("link", { name: /^Jugar \(descarga 24 MB\)/ });
        await expect(jugar).toHaveAttribute("href", `${ORIGEN}/openttd/`);
        expect(pedidas).toEqual([]);
    });
});
