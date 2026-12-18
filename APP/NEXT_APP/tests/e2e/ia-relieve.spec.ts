import { expect, test } from "@playwright/test";
import sharp from "sharp";

/**
 * /ia/relieve: una foto pasa a 3D con Depth Anything V2 en un Worker. Se prueba con la foto de ejemplo (un bus en el
 * desierto con un volcán y el cielo atrás): el mapa debe poner el suelo de abajo más cerca que el cielo de arriba.
 */
test.use({ serviceWorkers: "block" });

test.describe("/ia/relieve", () => {
    test("página del caso: créditos y permisos; no baja nada al abrirla", async ({ page, request }) => {
        const pedidos: string[] = [];
        page.on("request", (r) => { const p = new URL(r.url()).pathname; if (/^\/ia\/(relieve[/.]|voz\/)/.test(p)) pedidos.push(p); });
        const r = await page.goto("/ia/relieve");
        expect(r?.status()).toBe(200);
        await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://devnico.cl/ia/relieve");
        await expect(page.locator("#creditos")).toContainText("Depth Anything V2");
        await expect(page.getByRole("button", { name: "Elegir una foto" })).toBeVisible();
        await page.waitForTimeout(1500);
        expect(pedidos).toEqual([]);
        // Sin micrófono ni cámara; el Worker con la CSP de los de IA; el modelo (y su config.json) con caché de un año.
        const cab = r!.headers();
        expect(cab["permissions-policy"]).toContain("microphone=()");
        expect(cab["permissions-policy"]).toContain("camera=()");
        expect(cab["content-security-policy"]).not.toContain("'wasm-unsafe-eval'");
        const w = await request.get("/ia/relieve.worker.js");
        expect(w.headers()["content-security-policy"]).toContain("script-src 'self' 'wasm-unsafe-eval' blob:;");
        for (const ruta of ["config.json", "preprocessor_config.json", "onnx/model_quantized.onnx"].map((f) => `/ia/relieve/depth-anything-v2-small-4472b73/${f}`)) {
            const m = await request.get(ruta);
            expect(m.status(), ruta).toBe(200);
            expect(m.headers()["cache-control"], ruta).toBe("public, max-age=31536000, immutable");
        }
        expect((await request.get("/ia/relieve/config.json")).status()).not.toBe(200);
    });

    test("la foto de ejemplo pasa a 3D: el suelo queda más cerca que el cielo y el mapa se baja en PNG", async ({ page }) => {
        test.setTimeout(150_000);
        const fuera: string[] = [];
        page.on("request", (r) => { if (!r.url().startsWith(new URL(page.url() || "http://x").origin) && !/^(data|blob):/.test(r.url())) fuera.push(r.url()); });
        // Errores de la página, de la CSP y pedidos fallidos (la analítica no tiene base de datos en el servidor local).
        const errores: string[] = [];
        page.on("pageerror", (e) => errores.push(e.message));
        page.on("console", (m) => { if (m.type() === "error" && /Content Security Policy|CSP/i.test(m.text())) errores.push(m.text()); });
        page.on("response", (r) => { if (r.status() >= 400 && !r.url().endsWith("/api/analytics")) errores.push(`${r.status()} ${r.url()}`); });
        await page.goto("/ia/relieve");
        fuera.length = 0;
        await page.getByRole("button", { name: "Probar con una foto de ejemplo" }).click();
        const lienzo = page.locator("canvas.ia-relieve-lienzo");
        await expect(lienzo).toBeVisible({ timeout: 120_000 });
        await expect(lienzo).toHaveAttribute("width", "1280");
        await expect(lienzo).toHaveAttribute("height", "853");

        const descarga = page.waitForEvent("download");
        await page.getByRole("button", { name: "Bajar la profundidad (PNG)" }).click();
        const d = await descarga;
        expect(d.suggestedFilename()).toBe("atacama-profundidad.png");
        const { data, info } = await sharp((await d.path())!).greyscale().raw().toBuffer({ resolveWithObject: true });
        expect([info.width, info.height]).toEqual([1280, 853]);
        const media = (y0: number, y1: number) => {
            let s = 0, n = 0;
            for (let y = Math.round(y0 * info.height); y < Math.round(y1 * info.height); y++) for (let x = 0; x < info.width; x++) { s += data[y * info.width + x]; n++; }
            return s / n;
        };
        // 255 = cerca: el suelo del primer plano (abajo) frente al cielo (arriba).
        expect(media(0.88, 1)).toBeGreaterThan(media(0, 0.25) + 80);

        // El mapa de profundidad se ve con su propia paleta y vuelve a la foto.
        await page.getByRole("button", { name: "Profundidad", exact: true }).click();
        await expect(page.getByRole("button", { name: "Profundidad", exact: true })).toHaveAttribute("aria-pressed", "true");
        await expect(lienzo).toHaveAttribute("aria-label", /claro es cerca/);
        await page.getByRole("button", { name: "En 3D" }).click();

        // Cuatro segundos del vaivén, en video.
        const video = page.waitForEvent("download");
        await page.getByRole("button", { name: "Bajar un video de 4 s" }).click();
        await expect(page.getByRole("button", { name: "Grabando 4 s…" })).toBeDisabled();
        const v = await video;
        expect(v.suggestedFilename()).toMatch(/^atacama-relieve\.(webm|mp4)$/);
        const { stat } = await import("node:fs/promises");
        expect((await stat((await v.path())!)).size).toBeGreaterThan(20_000);
        await expect(page.getByRole("button", { name: "Bajar un video de 4 s" })).toBeEnabled();
        expect(fuera).toEqual([]);
        expect(errores).toEqual([]);
    });

    test("una imagen que no es imagen avisa sin romperse", async ({ page }) => {
        await page.goto("/ia/relieve");
        await page.locator('input[type="file"]').setInputFiles({ name: "nada.jpg", mimeType: "image/jpeg", buffer: Buffer.from("esto no es una foto") });
        await expect(page.locator(".ia-error")).toContainText("No se pudo abrir esa imagen");
        await expect(page.getByRole("button", { name: "Elegir una foto" })).toBeEnabled();
    });

    for (const ancho of [360, 1280]) {
        test(`no se desborda a ${ancho} px`, async ({ page }) => {
            await page.setViewportSize({ width: ancho, height: 800 });
            await page.goto("/ia/relieve");
            const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
            expect(sobra).toBeLessThanOrEqual(0);
        });
    }
});
