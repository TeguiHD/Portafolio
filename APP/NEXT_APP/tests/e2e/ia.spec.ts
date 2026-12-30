import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { CASOS_IA } from "../../src/lib/ia";
import { portadaIA } from "../../src/lib/portadas-ia";

/**
 * Páginas de los casos de IA (/ia, /ia/voz, /ia/lapiz; Relieve y Tararea tienen las suyas). Cada caso pide solo su permiso (micrófono o cámara) y solo en su
 * página; los modelos se bajan de este sitio recién cuando se pulsa un botón. Diseño:
 * docs/superpowers/specs/2026-12-17-casos-ia-design.md.
 */
test.use({ serviceWorkers: "block" });

const AUDIO = fileURLToPath(new URL("../fixtures/voz-esopo-161.ogg", import.meta.url));

/** Lo que la página pide al sitio bajo /ia/ (modelos, Worker) desde que se abre. */
function pedidosIA(page: Page) {
    const pedidos: string[] = [];
    page.on("request", (r) => {
        const p = new URL(r.url()).pathname;
        if (/^\/ia\/(voz|lapiz)[/.]/.test(p)) pedidos.push(p);
    });
    return pedidos;
}

async function sinDesborde(page: Page) {
    const { ancho, vista } = await page.evaluate(() => ({ ancho: document.documentElement.scrollWidth, vista: innerWidth }));
    expect(ancho).toBeLessThanOrEqual(vista);
}

test.describe("/ia", () => {
    test("responde con canonical, su colección y una tarjeta por caso", async ({ page }) => {
        const r = await page.goto("/ia");
        expect(r?.status()).toBe(200);
        await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://devnico.cl/ia");
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(/IA/);
        const datos = (await page.locator('script[type="application/ld+json"]').allTextContents()).join("\n");
        expect(datos).toContain('"CollectionPage"');
        for (const c of CASOS_IA) expect(datos).toContain(`https://devnico.cl/ia/${c.slug}`);
        await expect(page.locator(".jg-lista a.jg-tarjeta")).toHaveCount(CASOS_IA.length);
        for (const c of CASOS_IA) {
            const t = page.locator(`.jg-lista a[href="/ia/${c.slug}"]`);
            await expect(t).toContainText(c.nombre);
            const img = t.locator(`img[srcset*="${portadaIA(c.slug, 640)} 640w"]`);
            await expect(img).toHaveCount(1);
            expect((await page.request.get(portadaIA(c.slug, 640))).status()).toBe(200);
        }
    });

    test("solo las dos primeras capturas se piden al cargar; las demás, al acercarse", async ({ page }) => {
        await page.goto("/ia");
        const cargas = await page.locator(".jg-lista img").evaluateAll((imgs) => imgs.map((i) => i.getAttribute("loading")));
        expect(cargas.slice(0, 2)).toEqual([null, null]);
        expect(cargas.slice(2).every((c) => c === "lazy")).toBe(true);
        expect(cargas.length).toBeGreaterThan(2);
    });

    test("no lista los casos que se dejaron fuera", async ({ page }) => {
        await page.goto("/ia");
        await expect(page.locator("#lo-que-no")).toHaveCount(0);
        await expect(page.locator("main")).not.toContainText(/labios|miente/);
    });

    test("el sitemap y llms.txt nombran los casos", async ({ request }) => {
        const mapa = await (await request.get("/sitemap.xml")).text();
        const llms = await (await request.get("/llms.txt")).text();
        for (const ruta of ["/ia", ...CASOS_IA.map((c) => `/ia/${c.slug}`)]) {
            expect(mapa).toContain(`<loc>https://devnico.cl${ruta}</loc>`);
            expect(llms).toContain(`(https://devnico.cl${ruta})`);
        }
    });

    // El 24-12-2026 /ia/titere decidía al pintar si se podía grabar: el servidor decía que no, y React rehacía la página entera.
    test("el HTML del servidor calza con el del navegador en todos los casos", async ({ page }) => {
        const mal: string[] = []; page.on("pageerror", (e) => mal.push(`${new URL(page.url()).pathname}: ${e.message}`));
        for (const c of CASOS_IA) { await page.goto(`/ia/${c.slug}`); await page.waitForLoadState("load"); await page.waitForTimeout(500);
            // Los títulos bajan de a un nivel: quien navega por ellos no se pierde uno.
            const niveles = await page.locator("main :is(h1,h2,h3,h4)").evaluateAll((l) => l.map((h) => Number(h.tagName[1]))); expect(niveles.every((n, i) => !i || n - niveles[i - 1]! <= 1), `${c.slug}: ${niveles}`).toBe(true); }
        expect(mal).toEqual([]);
    });

    test("desde la portada se llega a los casos por el pie, pasando por Laboratorio", async ({ page }) => {
        await page.goto("/"); await page.getByRole("contentinfo").locator('a[href="/laboratorio"]').click();
        await expect(page.locator('main a[href="/ia"]').first()).toBeVisible();
    });
});

test.describe("permisos y cabeceras", () => {
    test("el micrófono es de Voz, Tararea, Títere, Trino, Oído y Limpia, y la cámara, de Lápiz, Títere, Sin manos y el arte ASCII", async ({ request }) => {
        const politica = async (ruta: string) => (await request.get(ruta)).headers()["permissions-policy"] ?? "";
        const voz = await politica("/ia/voz");
        const lapiz = await politica("/ia/lapiz");
        expect(voz).toContain("microphone=(self)");
        expect(voz).toContain("camera=()");
        expect(lapiz).toContain("camera=(self)");
        expect(lapiz).toContain("microphone=()");
        expect(await politica("/ia/tararea")).toContain("microphone=(self)");
        for (const ruta of ["/ia/trino", "/ia/oido", "/ia/limpia"]) { const p = await politica(ruta); expect(p, ruta).toContain("microphone=(self)"); expect(p, ruta).toContain("camera=()"); }
        const sinManos = await politica("/ia/sin-manos");
        expect(sinManos).toContain("camera=(self)");
        expect(sinManos).toContain("microphone=()");
        for (const ruta of ["/ia/colorea", "/ia/encuentra"]) { const p = await politica(ruta); expect(p, ruta).toContain("camera=()"); expect(p, ruta).toContain("microphone=()"); }
        for (const ruta of ["/", "/ia"]) {
            const p = await politica(ruta);
            expect(p, ruta).toContain("camera=()");
            expect(p, ruta).toContain("microphone=()");
        }
    });

    test("WebAssembly: el Worker de la voz con su propia CSP; la página del lápiz lo permite y el resto del sitio no", async ({ request }) => {
        const csp = async (ruta: string) => (await request.get(ruta)).headers()["content-security-policy"] ?? "";
        const worker = await csp("/ia/voz.worker.js");
        expect(worker).toContain("default-src 'none'");
        // blob:: transformers.js importa así la fábrica de ONNX Runtime que acaba de leer de este sitio.
        expect(worker).toContain("script-src 'self' 'wasm-unsafe-eval' blob:;");
        expect(worker).toContain("connect-src 'self'");
        expect(await csp("/ia/lapiz")).toContain("'wasm-unsafe-eval'");
        for (const ruta of ["/", "/ia", "/ia/voz"]) expect(await csp(ruta), ruta).not.toContain("'wasm-unsafe-eval'");
    });

    test("los modelos, en rutas con versión, se guardan un año", async ({ request }) => {
        // config.json del modelo: un archivo real, no la trampa para quien busca configuraciones expuestas.
        for (const ruta of ["/ia/voz/transformers-4.3.2/transformers.min.js", "/ia/voz/whisper-base_timestamped-608c49e/config.json", "/ia/lapiz/mediapipe-0.10.35/vision_wasm_internal.wasm"]) {
            const r = await request.get(ruta);
            expect(r.status(), ruta).toBe(200);
            expect(r.headers()["cache-control"], ruta).toBe("public, max-age=31536000, immutable");
        }
        expect((await request.get("/ia/voz.worker.js")).headers()["cache-control"]).not.toContain("immutable");
        // La trampa sigue armada en el resto del sitio.
        expect((await request.get("/config.json")).status()).toBe(404);
        expect((await request.get("/ia/config.json")).headers()["content-type"]).toContain("application/json");
    });
});

test.describe("/ia/voz", () => {
    test("página del caso: canonical, migas y créditos; no baja el modelo al abrirla", async ({ page }) => {
        const pedidos = pedidosIA(page);
        const r = await page.goto("/ia/voz");
        expect(r?.status()).toBe(200);
        await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://devnico.cl/ia/voz");
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Voz/);
        const datos = (await page.locator('script[type="application/ld+json"]').allTextContents()).join("\n");
        expect(datos).toContain('"WebApplication"');
        expect(datos).toContain('"BreadcrumbList"');
        await expect(page.locator("#creditos")).toContainText("Whisper");
        await expect(page.getByRole("button", { name: "Grabar con el micrófono" })).toBeVisible();
        await page.waitForTimeout(1500);
        expect(pedidos).toEqual([]);
    });

    test("transcribe un audio en el navegador, con las palabras en el tiempo y las mediciones", async ({ page }) => {
        test.setTimeout(180_000);
        const fuera: string[] = [];
        page.on("request", (r) => { if (!r.url().startsWith(new URL(page.url() || "http://x").origin) && !r.url().startsWith("data:") && !r.url().startsWith("blob:")) fuera.push(r.url()); });
        const errores: string[] = [];
        page.on("console", (m) => { if (m.type() === "error") errores.push(m.text()); });
        await page.goto("/ia/voz");
        fuera.length = 0;
        await page.locator('input[type="file"]').setInputFiles(AUDIO);
        await expect(page.locator(".ia-texto")).toBeVisible({ timeout: 150_000 });
        await expect(page.locator(".ia-texto")).toContainText(/nogal/i);
        expect(await page.locator(".ia-palabra").count()).toBeGreaterThan(8);
        await expect(page.locator(".ia-metricas")).toContainText("Ritmo");
        await expect(page.locator(".ia-medio audio")).toHaveCount(1);
        const descarga = page.waitForEvent("download");
        await page.getByRole("button", { name: "Bajar subtítulos (.srt)" }).click();
        expect((await descarga).suggestedFilename()).toMatch(/\.srt$/);
        expect(fuera).toEqual([]);
        expect(errores.filter((e) => /Content Security Policy|CSP/i.test(e))).toEqual([]);
    });
});

test.describe("/ia/lapiz", () => {
    test("página del caso: no baja el modelo de la mano ni pide la cámara al abrirla", async ({ page }) => {
        const pedidos = pedidosIA(page);
        const r = await page.goto("/ia/lapiz");
        expect(r?.status()).toBe(200);
        await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://devnico.cl/ia/lapiz");
        await expect(page.getByRole("button", { name: /Encender la cámara/ })).toBeVisible();
        await page.waitForTimeout(1500);
        expect(pedidos).toEqual([]);
    });

    test("escribir en la pantalla: manda el dibujo como PNG y muestra lo que leyó", async ({ page }) => {
        let cuerpo: Buffer | null = null;
        let tipo = "";
        await page.route("**/api/ia/leer", async (ruta) => {
            cuerpo = ruta.request().postDataBuffer();
            tipo = ruta.request().headers()["content-type"] ?? "";
            await ruta.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ texto: "Casa" }) });
        });
        await page.goto("/ia/lapiz");
        await page.getByRole("button", { name: "Escribir en la pantalla" }).click();
        const leer = page.getByRole("button", { name: "Leer lo escrito" });
        await expect(leer).toBeDisabled();
        const lienzo = page.locator("canvas.ia-lienzo");
        const caja = (await lienzo.boundingBox())!;
        await page.mouse.move(caja.x + caja.width * 0.2, caja.y + caja.height * 0.3);
        await page.mouse.down();
        for (let i = 1; i <= 12; i++) await page.mouse.move(caja.x + caja.width * (0.2 + i * 0.04), caja.y + caja.height * (0.3 + (i % 2) * 0.3));
        await page.mouse.up();
        await expect(leer).toBeEnabled();
        await leer.click();
        await expect(page.locator(".ia-lectura")).toContainText("«Casa»");
        expect(tipo).toBe("image/png");
        expect(cuerpo).not.toBeNull();
        expect([...cuerpo!.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
        await page.getByRole("button", { name: "Borrar" }).click();
        await expect(leer).toBeDisabled();
        // Las luces de adelante del sitio no pasan sobre el lienzo.
    });

    test("si se acabaron las lecturas, lo dice", async ({ page }) => {
        await page.route("**/api/ia/leer", (ruta) => ruta.fulfill({ status: 429, contentType: "application/json", body: JSON.stringify({ error: "Muchas lecturas seguidas. Espera un minuto." }) }));
        await page.goto("/ia/lapiz");
        await page.getByRole("button", { name: "Escribir en la pantalla" }).click();
        const caja = (await page.locator("canvas.ia-lienzo").boundingBox())!;
        await page.mouse.move(caja.x + 40, caja.y + 40);
        await page.mouse.down();
        await page.mouse.move(caja.x + 200, caja.y + 120, { steps: 6 });
        await page.mouse.up();
        await page.getByRole("button", { name: "Leer lo escrito" }).click();
        await expect(page.locator(".ia-lectura")).toContainText("Espera un minuto");
    });
});

test.describe("diseño", () => {
    for (const ancho of [360, 1280]) {
        test(`nada se desborda a ${ancho} px`, async ({ page }) => {
            await page.setViewportSize({ width: ancho, height: 800 });
            for (const ruta of ["/ia", ...CASOS_IA.map((c) => `/ia/${c.slug}`)]) {
                await page.goto(ruta);
                await sinDesborde(page);
            }
            await page.goto("/ia/lapiz");
            await page.getByRole("button", { name: "Escribir en la pantalla" }).click();
            await sinDesborde(page);
            const caja = (await page.locator("canvas.ia-lienzo").boundingBox())!;
            expect(caja.width).toBeLessThanOrEqual(ancho);
            // En un celular el lienzo es más alto (4:3) para escribir con el dedo; en un computador, 16:9.
            expect(caja.height / caja.width).toBeCloseTo(ancho < 600 ? 3 / 4 : 9 / 16, 1);
        });
    }
});
