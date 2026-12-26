import { expect, test, type Page } from "@playwright/test";

/**
 * Los seis casos de IA del 24 de diciembre, usados de verdad con su ejemplo: Trino, Colorea, Sin manos, Oído, Limpia y
 * Encuentra. Cada uno corre su modelo en el navegador; ninguno lo baja al abrir la página ni pide nada fuera del sitio.
 */
test.use({ serviceWorkers: "block" });

const CASOS = [
    { slug: "trino", modelo: "/ia/tararea/birdnet-v3-chile-1/", worker: "/ia/trino.worker.js", credito: "BirdNET" },
    { slug: "colorea", modelo: "/ia/relieve/colorea-sig17-1/", worker: "/ia/colorea.worker.js", credito: "Real-Time User-Guided Image Colorization" },
    { slug: "sin-manos", modelo: "/ia/lapiz/face_landmarker", worker: null, credito: "MediaPipe" },
    { slug: "oido", modelo: "/ia/tararea/oido-mn10-1/", worker: "/ia/oido.worker.js", credito: "PretrainedSED" },
    { slug: "limpia", modelo: "/ia/voz/dpdfnet-dd6818d/", worker: "/ia/limpia.worker.js", credito: "DPDFNet" },
    { slug: "encuentra", modelo: "/ia/voz/siglip2-b32-256-7efccb8/", worker: "/ia/encuentra.worker.js", credito: "SigLIP 2" },
];

function vigilar(page: Page) {
    const fuera: string[] = [], errores: string[] = [];
    // Propio es el sitio que se prueba (la navegación sale cuando la página todavía es about:blank) o una dirección local.
    const propio = new URL(process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000").origin;
    page.on("request", (r) => { const u = new URL(r.url()); if (!/^(data|blob):/.test(r.url()) && u.origin !== propio && !u.hostname.endsWith("localhost") && u.hostname !== "127.0.0.1") fuera.push(r.url()); });
    page.on("console", (m) => { if (m.type() === "error") errores.push(m.text()); });
    return { fuera, errores };
}

test.describe("casos de IA nuevos", () => {
    for (const c of CASOS) test(`/ia/${c.slug}: créditos, no baja el modelo al abrir y el Worker trae su CSP`, async ({ page, request }) => {
        const pedidos: string[] = [];
        page.on("request", (r) => { const p = new URL(r.url()).pathname; if (p.startsWith(c.modelo)) pedidos.push(p); });
        const r = await page.goto(`/ia/${c.slug}`);
        expect(r?.status()).toBe(200);
        await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `https://devnico.cl/ia/${c.slug}`);
        await expect(page.locator("#creditos")).toContainText(c.credito);
        await page.waitForTimeout(1200);
        expect(pedidos).toEqual([]);
        if (c.worker) expect((await request.get(c.worker)).headers()["content-security-policy"]).toContain("'wasm-unsafe-eval'");
    });

    test("Trino reconoce al chuncho del ejemplo", async ({ page }) => {
        test.setTimeout(180_000);
        const v = vigilar(page);
        await page.goto("/ia/trino");
        await page.getByRole("button", { name: "un chuncho" }).click();
        await expect(page.locator(".tr-veredicto")).toContainText("Chuncho", { timeout: 150_000 });
        await expect(page.locator(".tr-espectro canvas")).toBeVisible();
        // Tocar la franja hace sonar el tramo; cambiar la región vuelve a leer sin bajar ni escuchar de nuevo, y el audio sigue sirviendo.
        await page.getByLabel("Dónde se grabó").selectOption({ label: "Los Lagos" });
        await expect(page.locator(".tr-veredicto")).toContainText("Chuncho");
        await page.getByRole("button", { name: /^Oír chuncho desde/ }).first().click();
        await expect.poll(() => page.locator(".tr-resultado audio").evaluate((a: HTMLAudioElement) => a.currentTime > 0 && !a.error)).toBe(true);
        const baja = page.waitForEvent("download"); await page.getByRole("button", { name: "Bajar como planilla" }).click(); expect((await baja).suggestedFilename()).toMatch(/-aves\.csv$/);
        expect(await page.locator(".tr-resultado audio").evaluate(async (a: HTMLAudioElement) => (await (await fetch(a.src)).blob()).size)).toBeGreaterThan(50_000);
        expect(v.fuera).toEqual([]);
    });

    test("Colorea pinta la foto de ejemplo y deja bajarla", async ({ page }) => {
        test.setTimeout(180_000);
        const v = vigilar(page);
        await page.goto("/ia/colorea");
        await page.getByRole("button", { name: "la Biblioteca Nacional" }).click();
        // Mientras baja el modelo no hay data-pintando ni trazos: lo que marca el final es el botón de bajar.
        await expect(page.getByRole("button", { name: "Bajar la foto" })).toBeEnabled({ timeout: 150_000 });
        await expect(page.locator(".co-foto[data-pintando]")).toHaveCount(0);
        await expect(page.getByText("Sin trazos: los colores son los que propone la red.")).toBeVisible();
        expect(v.fuera).toEqual([]);
    });

    test("Sin manos escribe con el tablero aunque no haya cámara", async ({ page }) => {
        await page.goto("/ia/sin-manos");
        await page.getByRole("radio", { name: "Letras" }).check();
        for (const l of "hola") await page.locator(`.sm-tecla[data-tecla="l-${l}"]`).click();
        await expect(page.getByRole("status", { name: "Lo escrito" }).or(page.locator(".sm-texto"))).toContainText("hola");
        await page.locator('.sm-tecla[data-tecla="borrar"]').click();
        await expect(page.locator(".sm-texto")).toContainText("hol");
    });

    test("Oído avisa del timbre de ejemplo", async ({ page }) => {
        test.setTimeout(120_000);
        const v = vigilar(page);
        await page.goto("/ia/oido");
        await page.getByRole("button", { name: "Probar con un timbre" }).click();
        await expect(page.locator(".oi-aviso[data-hay]")).toContainText("Timbre", { timeout: 90_000 });
        expect(v.fuera).toEqual([]);
    });

    test("Limpia deja el ejemplo sin ruido y lo ofrece en WAV", async ({ page }) => {
        test.setTimeout(300_000);
        const v = vigilar(page);
        await page.goto("/ia/limpia");
        await page.getByRole("button", { name: /^Probar con una lectura/ }).click();
        await expect(page.locator(".li-par")).toBeVisible({ timeout: 240_000 });
        await expect(page.getByRole("link", { name: "Bajar el audio limpio" })).toHaveAttribute("download", /-limpio\.wav$/);
        expect(v.fuera).toEqual([]);
    });

    test("Encuentra halla el perro entre las fotos de ejemplo", async ({ page }) => {
        test.setTimeout(300_000);
        const v = vigilar(page);
        await page.goto("/ia/encuentra");
        await page.getByRole("button", { name: /fotos de ejemplo$/ }).click();
        await page.getByRole("searchbox").fill("un perro");
        await page.getByRole("button", { name: "Buscar", exact: true }).click({ timeout: 240_000 });
        await expect(page.locator(".en-grilla li").first()).toContainText("bulldog", { timeout: 60_000 });
        // La grilla ocupa el ancho del caso, no una columna angosta junto al título.
        const ancho = await page.locator(".en-grilla").evaluate((e) => e.getBoundingClientRect().width / e.closest(".ia-caso")!.getBoundingClientRect().width);
        expect(ancho).toBeGreaterThan(0.8);
        expect(v.fuera).toEqual([]);
        expect(v.errores.filter((e) => /Content Security Policy|CSP/i.test(e))).toEqual([]);
    });
});
