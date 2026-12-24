import { JUEGOS } from "../../src/lib/juegos";
import { portada } from "../../src/lib/portadas-juegos";
import { expect, test, type Page } from "@playwright/test";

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
    test("en la plaza, tocar el taca-taca lo mueve y deja a mano su juego", async ({ page }) => {
        test.slow();
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.goto("/juegos");
        const plaza = page.locator('[data-maqueta="plaza"]'), lienzo = plaza.locator("canvas"), pie = page.locator(".jg-plaza-pie");
        await expect(plaza).toHaveAttribute("data-viva", "", { timeout: 25_000 });
        await expect(pie).toHaveText("Toca el taca-taca, la pelota, el tablero o el volantín");
        const antes = await pie.evaluate((e) => e.getBoundingClientRect().height), b = (await lienzo.boundingBox())!;
        // La mesa está abajo y a la derecha del centro: se recorre esa parte hasta dar con ella.
        let dio = false;
        for (let y = 0.56; y < 0.76 && !dio; y += 0.03) for (let x = 0.54; x < 0.78 && !dio; x += 0.03) {
            await page.mouse.move(b.x + b.width * x, b.y + b.height * y); await page.waitForTimeout(60);
            dio = (await lienzo.getAttribute("data-pieza")) === "tacataca";
        }
        expect(dio).toBe(true);
        await page.mouse.down(); await page.mouse.up();
        const enlace = pie.getByRole("link", { name: "Jugar Taca-taca" });
        await expect(enlace).toBeVisible();
        expect(await pie.evaluate((e) => e.getBoundingClientRect().height)).toBe(antes);
        await enlace.click();
        await expect(page).toHaveURL(/\/juegos\/taca-taca#jugar$/);
    });

    test("responde con canonical en devnico.cl y su colección", async ({ page }) => {
        const r = await page.goto("/juegos");
        expect(r?.status()).toBe(200);
        await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://devnico.cl/juegos");
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Juegos/);
        const datos = (await page.locator('script[type="application/ld+json"]').allTextContents()).join("\n");
        expect(datos).toContain('"CollectionPage"');
        expect(datos).not.toMatch(/openttd|freedoom|juegos\.devnico\.cl/i);
    });

    test("una tarjeta por juego, con su imagen, nombre, una línea y contra quién se juega; y su ItemList", async ({ page }) => {
        await page.goto("/juegos");
        const tarjetas = page.locator(".jg-lista a.jg-tarjeta");
        await expect(tarjetas).toHaveCount(JUEGOS.length);
        for (const j of JUEGOS) {
            const t = page.locator(`.jg-lista a[href="/juegos/${j.slug}#jugar"]`);
            await expect(t.locator(`img[srcset*="${portada(j.slug, 640)} 640w"][srcset*="${portada(j.slug, 960)} 960w"]`)).toHaveCount(1);
            await expect(t).toContainText(j.nombre);
            await expect(t).toContainText(j.resumen);
            await expect(t).toContainText(j.detalle);
        }
        const datos = JSON.parse((await page.locator('script[type="application/ld+json"]').allTextContents()).find((x) => x.includes("ItemList"))!);
        const lista = (Array.isArray(datos) ? datos : [datos]).find((x: { "@type": string }) => x["@type"] === "CollectionPage").mainEntity;
        expect(lista.itemListElement.map((x: { item: { name: string } }) => x.item.name)).toEqual(JUEGOS.map((j) => j.nombre));
    });

    test("la plaza se pide primero y ninguna captura compite con ella", async ({ page, request }) => {
        await page.goto("/juegos"); const imgs = page.locator(".jg-tarjeta img"); await expect(imgs).toHaveCount(JUEGOS.length);
        for (const img of await imgs.all()) await expect(img).toHaveAttribute("loading", "lazy");
        const adelantos = (await (await request.get("/juegos")).text()).match(/<link rel="preload" as="image"[^>]*>/g) ?? [];
        expect(adelantos.length).toBeGreaterThan(0); for (const l of adelantos) expect(l).toContain("/barrio/plaza-");
    });

    test("el título dice con quién se juega: el bot, un amigo o nadie", async ({ request }) => {
        const titulo = async (slug: string) => (await (await request.get(`/juegos/${slug}`)).text()).match(/<title>([^<]*)<\/title>/)?.[1] ?? "";
        expect(await titulo("reversi")).toBe("Reversi contra el bot o con un amigo, en el navegador | devnico.cl");
        for (const [slug, nombre] of [["sudoku", "Sudoku"], ["buscaminas", "Buscaminas"]]) {
            expect(await titulo(slug)).toBe(`Jugar ${nombre} en el navegador | devnico.cl`);
        }
    });

    test("llms.txt nombra todos, los hechos aquí y el juego libre", async ({ request }) => {
        const t = await (await request.get("/llms.txt")).text();
        for (const j of JUEGOS) expect(t).toContain(`/juegos/${j.slug})`);
        expect(t).toContain("Gato, Cuatro en línea, Ajedrez, Buscaminas, Sudoku, Damas y Reversi, hechos aquí");
        expect(t).toMatch(/Hypersomnia, un juego libre/);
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

// ── Hypersomnia: incrustado desde su sitio, detrás de una fachada ─────────────────────────────────────────────────
const SANDBOX = "allow-scripts allow-same-origin allow-pointer-lock allow-popups allow-popups-to-escape-sandbox";

/** Anota cada petición a play.hypersomnia.io y la responde con una página vacía: las pruebas no bajan el juego. */
async function vigilarHypersomnia(page: Page) {
    const pedidas: string[] = [];
    await page.route(`${HYPERSOMNIA}/**`, (r) => {
        pedidas.push(r.request().url());
        return r.fulfill({ contentType: "text/html", body: "<!doctype html><title>juego</title><p>juego</p>" });
    });
    return pedidas;
}

test.describe("Hypersomnia en un computador", () => {
    test.use({ viewport: { width: 1920, height: 1080 } });

    test("no baja nada hasta «Jugar»; al pulsar ocupa el ancho de la ventana y queda entero a la vista", async ({ page }) => {
        const pedidas = await vigilarHypersomnia(page);
        await page.goto("/juegos/hypersomnia", { waitUntil: "networkidle" });
        await expect(page.locator("iframe")).toHaveCount(0);
        expect(pedidas).toEqual([]);

        await page.getByRole("button", { name: /^Jugar \(descarga 32 MB\)/ }).click();
        const marco = page.locator(`iframe[src^="${HYPERSOMNIA}"]`);
        await expect(marco).toHaveAttribute("sandbox", SANDBOX);
        await expect(marco).toHaveAttribute("allow", "fullscreen; gamepad; autoplay");
        await expect(marco.contentFrame().locator("p")).toHaveText("juego");
        await expect(marco).toBeFocused();
        await expect.poll(async () => {
            const b = await marco.boundingBox();
            return b !== null && b.width >= 1872 && b.y >= 0 && b.y + b.height <= 1080;
        }, { timeout: 5000 }).toBe(true);
        // Las luces desenfocadas del sitio van por delante del contenido: al jugar no pueden quedar sobre el juego.
        // Si el juego no carga, la salida queda a la vista sin bajar.
        await page.getByRole("button", { name: "Volver a la página" }).click();
        const pestana = page.getByRole("link", { name: "Abrirlo en una pestaña aparte" });
        await expect(pestana).toBeInViewport({ ratio: 1 });
        await expect(pestana).toHaveAttribute("target", "_blank");
        expect(pedidas).toEqual([`${HYPERSOMNIA}/`]);
    });

    test("dice cómo se juega, que su interfaz está en inglés, y da los créditos", async ({ page }) => {
        await page.goto("/juegos/hypersomnia");
        for (const titulo of ["Cómo se juega", "Créditos y licencias"]) await expect(page.getByRole("heading", { name: titulo })).toBeVisible();
        await expect(page.getByText(/W A S D/)).toBeVisible();
        await expect(page.getByText(/en inglés/).first()).toBeVisible();
        await expect(page.locator('a[href="https://github.com/TeamHypersomnia/Hypersomnia"]')).toBeVisible();
        await expect(page.getByText(/AGPL-3\.0/)).toBeVisible();
        await expect(page.getByText(/devnico\.cl no está afiliado/)).toBeVisible();
    });

    test("sus datos estructurados lo dan como juego de Hypersomnia, y está en el sitemap y en llms.txt", async ({ page, request }) => {
        const r = await page.goto("/juegos/hypersomnia");
        expect(r?.status()).toBe(200);
        await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://devnico.cl/juegos/hypersomnia");
        const datos = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((t) => JSON.parse(t));
        const juego = datos.flat().find((d) => d["@type"] === "VideoGame");
        expect(juego?.author?.name).toBe("Hypersomnia");
        expect((await (await request.get("/sitemap.xml")).text())).toContain("<loc>https://devnico.cl/juegos/hypersomnia</loc>");
        expect((await (await request.get("/llms.txt")).text())).toContain("https://devnico.cl/juegos/hypersomnia)");
    });

    test("llegando desde /juegos sin recargar, conserva pantalla completa, mando y sonido", async ({ page }) => {
        await vigilarHypersomnia(page);
        await page.goto("/juegos", { waitUntil: "networkidle" });
        await page.evaluate(() => { (window as unknown as { sinRecargar: boolean }).sinRecargar = true; });
        await page.locator('main a[href="/juegos/hypersomnia#jugar"]').first().click();
        await page.waitForURL("**/juegos/hypersomnia#jugar");
        expect(await page.evaluate(() => (window as unknown as { sinRecargar?: boolean }).sinRecargar)).toBe(true);
        await page.getByRole("button", { name: /^Jugar/ }).click();
        const permitidas = await page.locator(`iframe[src^="${HYPERSOMNIA}"]`).evaluate((f) =>
            (f as HTMLIFrameElement & { featurePolicy: { allowedFeatures(): string[] } }).featurePolicy.allowedFeatures());
        expect(permitidas).toEqual(expect.arrayContaining(["fullscreen", "gamepad", "autoplay"]));
    });
});

test.describe("Hypersomnia en un teléfono", () => {
    test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

    test("dice que se juega con teclado y mouse y ofrece abrirlo en una pestaña", async ({ page }) => {
        const pedidas = await vigilarHypersomnia(page);
        await page.goto("/juegos/hypersomnia", { waitUntil: "networkidle" });
        await expect(page.getByRole("button", { name: /^Jugar/ })).toHaveCount(0);
        await expect(page.getByText(/se juega con teclado y mouse/)).toBeVisible();
        const abrir = page.getByRole("link", { name: /^Abrirlo (igual )?en una pestaña/ }).first();
        await expect(abrir).toHaveAttribute("href", `${HYPERSOMNIA}/`);
        await expect(abrir).toHaveAttribute("target", "_blank");
        expect(pedidas).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });
});

test.describe("Hypersomnia antes de que cargue el JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    test("«Jugar» ya funciona: abre el juego en otra pestaña", async ({ page }) => {
        const pedidas = await vigilarHypersomnia(page);
        await page.goto("/juegos/hypersomnia");
        const jugar = page.getByRole("link", { name: /^Jugar \(descarga 32 MB\)/ });
        await expect(jugar).toHaveAttribute("href", `${HYPERSOMNIA}/`);
        await expect(jugar).toHaveAttribute("target", "_blank");
        expect(pedidas).toEqual([]);
    });
});

test.describe("al empezar a jugar, la página deja el tablero entero a la vista", () => {
    test.use({ viewport: { width: 390, height: 700 }, contextOptions: { reducedMotion: "reduce" }, serviceWorkers: "block" });
    const tableroALaVista = (page: Page) => page.locator(".pt-tablero").evaluate((el) => {
        const r = el.getBoundingClientRect();
        return r.top >= 0 && r.bottom <= innerHeight;
    });

    test("Gato: «Partida nueva» con el tablero fuera de la vista lo trae entero", async ({ page }) => {
        await page.route("**/api/analytics**", (r) => r.fulfill({ status: 204 }));
        await page.goto("/juegos/gato");
        const nueva = page.getByRole("button", { name: "Partida nueva" });
        await nueva.evaluate((el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
        expect(await tableroALaVista(page)).toBe(false);
        await nueva.click();
        await expect.poll(() => tableroALaVista(page)).toBe(true);
    });

    test("Ajedrez: «Empezar» con el tablero cortado arriba lo trae entero", async ({ page }) => {
        await page.route("**/api/analytics**", (r) => r.fulfill({ status: 204 }));
        await page.goto("/juegos/ajedrez");
        await page.locator(".pt-tablero").evaluate((el) => scrollBy({ top: el.getBoundingClientRect().top + 60, behavior: "instant" }));
        expect(await tableroALaVista(page)).toBe(false);
        await page.getByRole("button", { name: /^Empezar/ }).click();
        await expect.poll(() => tableroALaVista(page)).toBe(true);
    });
});
