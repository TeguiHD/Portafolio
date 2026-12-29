import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

/** La versión del service worker, de su propio archivo: la página tiene que registrar esa misma. */
const VERSION = readFileSync(join(process.cwd(), "public/sw.js"), "utf8").match(/"portfolio-static-(v\d+)"/)![1];

/** Tanda 3 (19-11-2026): operación de la plataforma. */
test.describe("Plataforma", () => {
    test("salud: /api/health prueba la base y no se cachea", async ({ request }) => {
        const r = await request.get("/api/health");
        expect(r.status()).toBe(200);
        expect(r.headers()["cache-control"]).toContain("no-store");
        const cuerpo = await r.json();
        expect(cuerpo).toMatchObject({ ok: true, base: true });
        expect(typeof cuerpo.redis).toBe("boolean");
    });

    test("cabeceras: filtro XSS viejo apagado y la CSP no abre APIs que el navegador no usa", async ({ request }) => {
        const r = await request.get("/");
        const h = r.headers();
        // Detrás de Cloudflare, su transformación «Add security headers» pisa esta cabecera; el origen manda 0.
        if (!h["cf-ray"]) expect(h["x-xss-protection"]).toBe("0");
        expect(h["content-security-policy"]).not.toContain("openrouter");
        expect(h["content-security-policy"]).not.toContain("frankfurter");
        expect(h["cache-control"]).toContain("private");
    });

    test("la CSP pública no abre servidores de letras, de estilos ni de formularios ajenos; el panel y las cotizaciones, sí", async ({ request }) => {
        // Solo los documentos de las cotizaciones y los de LaTeX traen letras de Google e íconos de cdnjs, y heredan la política de la página que los muestra.
        const AJENOS = ["fonts.googleapis.com", "fonts.gstatic.com", "cdnjs.cloudflare.com", "overleaf.com"];
        const csp = async (ruta: string) => (await request.get(ruta, { maxRedirects: 0 })).headers()["content-security-policy"] ?? "";
        for (const ruta of ["/", "/herramientas/json", "/juegos/pool", "/mapa", "/acceso", "/insertar/uf-utm", "/no-existe", "/administrar", "/api/health"]) {
            const v = await csp(ruta); expect(v, ruta).toContain("style-src 'self'"); for (const a of AJENOS) expect(v, `${ruta}: ${a}`).not.toContain(a);
        }
        for (const ruta of ["/admin/cotizaciones", "/cotizacion"]) { const v = await csp(ruta); for (const a of AJENOS) expect(v, `${ruta}: ${a}`).toContain(a); }
    });

    test("al portal de clientes se entra con una carga completa: si no, regiría la política de la página anterior y sus documentos saldrían sin letras", async ({ page }) => {
        await page.goto("/fallas");
        const enlace = page.locator('footer a[href="/cotizacion"]'); await enlace.scrollIntoViewIfNeeded(); await enlace.click();
        await expect(page).toHaveURL(/\/cotizacion$/);
        expect(await page.evaluate(() => new URL(performance.getEntriesByType("navigation")[0]!.name).pathname)).toBe("/cotizacion");
    });

    test("service worker: versión con poda de cachés", async ({ request }) => {
        const r = await request.get("/sw.js");
        expect(r.status()).toBe(200);
        const js = await r.text();
        expect(js).toContain(`portfolio-static-${VERSION}`);
        expect(js).toContain("podar(STATIC_CACHE, MAX_STATIC)");
    });

    test("service worker: se registra la versión actual, sin caché larga, y al activarse solo borra cachés suyas", async ({ page, request }) => {
        expect((await request.get(`/sw.js?${VERSION}`)).headers()["cache-control"]).toMatch(/no-cache|max-age=0/);
        // Antes de que se registre: una caché vieja del sitio y una ajena (la que usa transformers.js para los modelos).
        await page.addInitScript(() => {
            if (sessionStorage.getItem("cachés")) return;
            sessionStorage.setItem("cachés", "1");
            void caches.open("transformers-cache").then((c) => c.put("/modelo-falso", new Response("x")));
            void caches.open("portfolio-static-v8").then((c) => c.put("/viejo", new Response("x")));
        });
        await page.goto("/");
        const url = await page.evaluate(async () => (await navigator.serviceWorker.ready).active?.scriptURL ?? "");
        expect(new URL(url).search).toBe(`?${VERSION}`);
        await page.waitForTimeout(1000);
        const nombres = await page.evaluate(() => caches.keys());
        expect(nombres).toContain("transformers-cache");
        expect(nombres).not.toContain("portfolio-static-v8");
    });

    test("service worker: no guarda los modelos de IA ni los Workers que los cargan", async ({ page }) => {
        // Los modelos (decenas de MB, rutas con versión e inmutables) quedan solo en la caché HTTP del navegador; los Workers
        // de IA no llevan versión en el nombre y una copia guardada para siempre no se actualizaría.
        await page.goto("/");
        await page.evaluate(() => navigator.serviceWorker.ready);
        await page.reload();
        await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
        const guardadas = await page.evaluate(async () => {
            for (const ruta of ["/ia/relieve/depth-anything-v2-small-4472b73/config.json", "/ia/relieve.worker.js", "/ia/relieve-ejemplo.jpg"]) await (await fetch(ruta)).arrayBuffer();
            await new Promise((r) => setTimeout(r, 800));
            const urls: string[] = [];
            for (const nombre of await caches.keys()) for (const req of await (await caches.open(nombre)).keys()) urls.push(new URL(req.url).pathname);
            return urls;
        });
        // La foto sí (control: el service worker está guardando), el modelo y el Worker no.
        expect(guardadas).toContain("/ia/relieve-ejemplo.jpg");
        expect(guardadas.filter((u) => u.startsWith("/ia/relieve/") || u.endsWith(".worker.js"))).toEqual([]);
    });
});
