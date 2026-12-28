import { expect, test } from "@playwright/test";
import { HAY_ADMIN, sesionDelPanel } from "./panel-entrada";

/** «Visitas» y «Servidor» del panel, y el panel como app. */
const PANTALLAS = [["/admin/analytics", "Visitas"], ["/admin/analytics/personas", "Personas"], ["/admin/analytics/contenido", "Contenido"], ["/admin/analytics/publicaciones", "Publicaciones"], ["/admin/analytics/recorrido", "Recorrido"], ["/admin/analytics/calor", "Mapa de calor"]] as const;

test.describe("La app del panel, vista desde afuera", () => {
    test("el manifiesto es de otra app y sus íconos existen", async ({ request }) => {
        const r = await request.get("/panel.webmanifest"), m = await r.json();
        expect(r.headers()["content-type"]).toContain("application/manifest+json");
        expect(m).toMatchObject({ id: "/admin", start_url: "/admin", display: "standalone", short_name: "Panel" });
        // La entrada tiene que caber en la app: si no, al vencer la sesión se abriría con la barra del navegador encima.
        for (const ruta of ["/admin/servidor", "/acceso"]) expect(ruta.startsWith(m.scope), ruta).toBe(true);
        for (const ruta of ["/", "/juegos", "/blog"]) expect(ruta.startsWith(m.scope), ruta).toBe(false);
        const sitio = await (await request.get("/manifest.json")).json();
        expect(sitio.id).not.toBe(m.id);
        for (const i of [...m.icons, ...m.shortcuts.flatMap((a: { icons: { src: string; sizes: string }[] }) => a.icons)] as { src: string; sizes: string }[]) {
            const b = await (await request.get(i.src)).body();
            expect(`${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`, i.src).toBe(i.sizes);
        }
    });
    test("la entrada se instala como el panel y la portada como el sitio", async ({ page }) => {
        await page.goto("/acceso"); await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/panel.webmanifest");
        await page.goto("/"); await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/manifest.json");
    });
    test("sin conexión, el panel lo dice en su propia página y no guarda ninguna copia", async ({ page, context }) => {
        await page.goto("/acceso");
        await page.evaluate(async () => { await navigator.serviceWorker.ready; });
        await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null), { timeout: 15_000 }).toBe(true);
        await context.setOffline(true);
        await page.goto("/admin/servidor");
        await expect(page.getByRole("heading", { name: "Sin conexión" })).toBeVisible();
        await expect(page.getByText("tus datos no se guardan en este equipo")).toBeVisible();
        const guardadas = await page.evaluate(async () => (await Promise.all((await caches.keys()).map(async (k) => (await (await caches.open(k)).keys()).map((r) => new URL(r.url).pathname)))).flat());
        expect(guardadas.filter((r) => /^\/(admin|acceso|api)(\/|$)/.test(r))).toEqual([]);
    });
    test("las cifras y la máquina no se entregan sin sesión", async ({ request }) => {
        for (const ruta of ["/api/analytics", "/api/analytics/ahora", "/api/analytics/maquina"]) expect([401, 403], ruta).toContain((await request.get(ruta)).status());
    });
});

test.describe("Visitas y Servidor", () => {
    test.skip(!HAY_ADMIN, "Falta el admin de prueba");
    test("cada pantalla abre, cabe en un teléfono y no reclama nada en la consola", async ({ browser }) => {
        test.setTimeout(150_000);
        const ctx = await browser.newContext({ storageState: await sesionDelPanel(browser), viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), page = await ctx.newPage(), quejas: string[] = [];
        page.on("console", (m) => { if (m.type() === "error") quejas.push(m.text()); }); page.on("pageerror", (e) => quejas.push(String(e)));
        for (const [ruta] of [...PANTALLAS, ["/admin/servidor", "Servidor"] as const]) {
            await page.goto(ruta); await expect(page.locator("main h1, main h2").first(), ruta).toBeVisible();
            expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), ruta).toBeLessThanOrEqual(0);
        }
        expect(quejas).toEqual([]);
        await ctx.close();
    });
    test("una visita con sus toques llega hasta el panel, y un robot no", async ({ browser, playwright, baseURL }) => {
        const marca = `/prueba-${Date.now().toString(36)}`, vista = crypto.randomUUID(), visita = crypto.randomUUID(), robot = `${marca}-robot`;
        const pub = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { Origin: baseURL!, "User-Agent": "Mozilla/5.0 (X11; Linux x86_64; rv:150.0) Gecko/20100101 Firefox/150.0" } });
        const manda = (data: object) => pub.post("/api/analytics", { data });
        expect((await manda({ type: "pageview", path: marca, vista, visita, vuelve: false, ancho: 1440 })).ok()).toBe(true);
        await manda({ type: "pageview", path: robot, robot: true });
        await manda({ type: "cierre", vista, segundos: 42, hondura: 80, tramos: {}, sucesos: [{ t: "toque", o: "main>a:nth-of-type(1)" }] });
        // Repetir el aviso no suma dos veces el tiempo.
        await manda({ type: "cierre", vista, segundos: 30, hondura: 50, tramos: {}, sucesos: [] });
        const ctx = await browser.newContext({ storageState: await sesionDelPanel(browser) }), page = await ctx.newPage();
        await page.goto("/admin/analytics/contenido");
        await expect(page.getByText(new RegExp(marca.slice(1).replace("-", "[- ]"), "i")).first()).toBeVisible();
        await expect(page.getByText(/robot$/i)).toHaveCount(0);
        const ahora = await (await ctx.request.get("/api/analytics/ahora")).json();
        expect(JSON.stringify(ahora)).toContain(marca.slice(1).split("-")[1]!);
        await ctx.close(); await pub.dispose();
    });
    test("un enlace preparado se copia y después dice cuánta gente trajo y qué hizo", async ({ browser, playwright, baseURL }) => {
        const nombre = `prueba-${Date.now().toString(36)}`, UA = "Mozilla/5.0 (X11; Linux x86_64; rv:150.0) Gecko/20100101 Firefox/150.0";
        const pub = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { Origin: baseURL!, "User-Agent": UA } }), manda = async (data: object) => expect((await pub.post("/api/analytics", { data })).ok()).toBe(true);
        const ctx = await browser.newContext({ storageState: await sesionDelPanel(browser), permissions: ["clipboard-read", "clipboard-write"] }), page = await ctx.newPage();
        await page.goto("/admin/analytics/publicaciones");
        await page.getByLabel("Página", { exact: true }).fill("/juegos"); await page.getByLabel("Dónde lo vas a pegar").selectOption({ label: "WhatsApp" }); await page.getByLabel("Nombre para reconocerlo").fill(nombre);
        await page.getByRole("button", { name: "Copiar enlace" }).click(); await expect(page.getByRole("button", { name: "Copiado" })).toBeVisible();
        const enlace = new URL(await page.evaluate(() => navigator.clipboard.readText()));
        expect(enlace.pathname + enlace.search).toBe(`/juegos?utm_source=whatsapp&utm_campaign=${nombre}`);
        // Una página que no es del sitio no arma enlace.
        await page.getByLabel("Página", { exact: true }).fill("https://otro.cl/x"); await expect(page.getByRole("button", { name: /Copia/ })).toBeDisabled(); await expect(page.getByText("Tiene que ser una página pública de este sitio")).toBeVisible();
        // Dos personas entran por el enlace: una juega y mira el contacto; la otra solo abre la página.
        const visitas = [crypto.randomUUID(), crypto.randomUUID()], vistas = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];
        await manda({ type: "pageview", path: enlace.pathname + enlace.search, vista: vistas[0], visita: visitas[0], vuelve: false, ancho: 390 });
        await manda({ type: "cierre", vista: vistas[0], segundos: 50, hondura: 60, tramos: {}, sucesos: [{ t: "juego", o: "pool" }] });
        await manda({ type: "pageview", path: "/contacto", vista: vistas[1], visita: visitas[0], vuelve: false, ancho: 390 });
        await manda({ type: "pageview", path: enlace.pathname + enlace.search, vista: vistas[2], visita: visitas[1], vuelve: false, ancho: 390 });
        await page.reload();
        const celdas = page.getByRole("row").filter({ hasText: nombre }).getByRole("cell");
        await expect(page.getByRole("row").filter({ hasText: nombre }).getByRole("rowheader")).toContainText("WhatsApp");
        await expect(celdas.nth(0)).toHaveText("2"); await expect(celdas.nth(1)).toHaveText("1"); await expect(celdas.nth(2)).toHaveText("1");
        await ctx.close(); await pub.dispose();
    });
    test("quien abre el panel deja de contarse, y puede volver a contarse", async ({ browser }) => {
        const ctx = await browser.newContext({ storageState: await sesionDelPanel(browser) }), page = await ctx.newPage();
        await page.goto("/admin/analytics");
        const casilla = page.getByRole("checkbox", { name: "No contar lo que hago yo en este navegador" });
        await expect(casilla).toBeEnabled(); await expect(casilla).toBeChecked();
        await casilla.uncheck(); await page.reload(); await expect(casilla).toBeEnabled(); await expect(casilla).not.toBeChecked();
        await ctx.close();
    });
    test("Servidor dice cómo está la máquina con palabras y muestra su historia", async ({ browser }) => {
        const ctx = await browser.newContext({ storageState: await sesionDelPanel(browser) }), page = await ctx.newPage();
        await page.goto("/admin/servidor");
        await expect(page.getByText(/^La máquina (está holgada|va exigida|está saturada)$/)).toBeVisible();
        const m = await (await ctx.request.get("/api/analytics/maquina")).json();
        expect(["holgada", "exigida", "saturada"]).toContain(m.veredicto.nivel);
        await page.getByRole("link", { name: "7 días" }).click(); await expect(page).toHaveURL(/dias=7/);
        await expect(page.getByRole("link", { name: "7 días" })).toHaveAttribute("aria-current", "true");
        await ctx.close();
    });
});
