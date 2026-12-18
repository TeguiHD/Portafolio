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

        // El vaivén automático se puede detener (WCAG 2.2.2) y volver a encender. Se mira la mitad de abajo del lienzo:
        // arriba puede quedar la barra fija del sitio, con sus adornos de temporada encendidos.
        const cuadro = async () => {
            const png = await lienzo.screenshot();
            const { width, height } = await sharp(png).metadata();
            return (await sharp(png).extract({ left: 0, top: Math.round(height! / 2), width: width!, height: height! - Math.round(height! / 2) }).raw().toBuffer()).toString("base64");
        };
        await page.mouse.move(0, 0);
        const a1 = await cuadro();
        await page.waitForTimeout(500);
        expect(await cuadro()).not.toBe(a1);
        await page.getByRole("button", { name: "Detener el movimiento" }).click();
        // Vuelve al centro y se queda quieto.
        await expect.poll(async () => { const q = await cuadro(); await page.waitForTimeout(400); return (await cuadro()) === q; }, { timeout: 10_000 }).toBe(true);
        const q1 = await cuadro();
        await page.getByRole("button", { name: "Mover solo" }).click();
        await page.waitForTimeout(500);
        expect(await cuadro()).not.toBe(q1);

        // Cuatro segundos del vaivén, en video.
        const video = page.waitForEvent("download");
        await page.getByRole("button", { name: "Bajar un video de 4 s" }).click();
        await expect(page.getByRole("button", { name: "Grabando 4 s…" })).toBeDisabled();
        const v = await video;
        expect(v.suggestedFilename()).toMatch(/^atacama-relieve\.(webm|mp4)$/);
        const { stat } = await import("node:fs/promises");
        const archivo = (await v.path())!;
        expect((await stat(archivo)).size).toBeGreaterThan(20_000);
        // El video se mueve de verdad: dura unos 4 s y un cuadro del principio no es igual a uno del final.
        const { execFileSync } = await import("node:child_process");
        const tiempos = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v", "-show_entries", "frame=pts_time", "-of", "csv=p=0", archivo], { encoding: "utf8" })
            .split("\n").map(Number).filter((t) => Number.isFinite(t) && t > 0);
        expect(Math.max(...tiempos)).toBeGreaterThan(3);
        expect(Math.max(...tiempos)).toBeLessThan(5.5);
        const cuadroEn = (t: number) => execFileSync("ffmpeg", ["-v", "error", "-ss", String(t), "-i", archivo, "-frames:v", "1", "-vf", "scale=160:107", "-pix_fmt", "gray", "-f", "rawvideo", "-"]);
        const [c1, c2] = [cuadroEn(0.4), cuadroEn(3)];
        expect(c1.length).toBe(160 * 107);
        let dif = 0;
        for (let i = 0; i < c1.length; i++) dif += Math.abs(c1[i] - c2[i]);
        expect(dif / c1.length).toBeGreaterThan(1);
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

    test("la vista elegida se distingue en los dos temas", async ({ page }) => {
        test.setTimeout(120_000);
        for (const tema of ["oscuro", "claro"]) {
            await page.addInitScript((t) => localStorage.setItem("tema", t), tema);
            await page.goto("/ia/relieve");
            await page.getByRole("button", { name: "Probar con una foto de ejemplo" }).click();
            const en3d = page.getByRole("button", { name: "En 3D" });
            await expect(en3d).toHaveAttribute("aria-pressed", "true", { timeout: 90_000 });
            const fondo = (n: string) => page.getByRole("button", { name: n, exact: true }).evaluate((b) => getComputedStyle(b).backgroundColor);
            expect(await fondo("En 3D"), tema).not.toBe(await fondo("Profundidad"));
        }
    });

    test("salir de la página mientras abre la foto no carga el modelo", async ({ page }) => {
        const modelo: string[] = [];
        page.on("request", (r) => { if (/\/ia\/(relieve\.worker\.js|relieve\/|voz\/)/.test(r.url())) modelo.push(r.url()); });
        // La foto de ejemplo tarda un segundo en llegar: da tiempo a salir.
        await page.route("**/ia/relieve-ejemplo.jpg", async (ruta) => { await new Promise((r) => setTimeout(r, 1000)); await ruta.continue(); });
        await page.goto("/ia/relieve");
        await page.getByRole("button", { name: "Probar con una foto de ejemplo" }).click();
        await page.getByRole("link", { name: "Todos los casos" }).click();
        await expect(page).toHaveURL(/\/ia$/);
        await page.waitForTimeout(2500);
        expect(modelo).toEqual([]);
    });

    test("una foto de más de 50 megapíxeles se rechaza sin abrirla entera", async ({ page }) => {
        await page.goto("/ia/relieve");
        const enorme = await sharp({ create: { width: 9000, height: 6000, channels: 3, background: "#3a6" } }).png({ compressionLevel: 9 }).toBuffer();
        await page.locator('input[type="file"]').setInputFiles({ name: "enorme.png", mimeType: "image/png", buffer: enorme });
        await expect(page.locator(".ia-error")).toContainText("demasiado grande", { timeout: 20_000 });
    });

    test("sin WebGL 2 se ve el mapa de profundidad", async ({ page }) => {
        test.setTimeout(150_000);
        await page.addInitScript(() => {
            const original = HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, tipo: string, ...resto: unknown[]) {
                return tipo === "webgl2" ? null : (original as (...a: unknown[]) => unknown).call(this, tipo, ...resto);
            } as typeof original;
        });
        await page.goto("/ia/relieve");
        await page.getByRole("button", { name: "Probar con una foto de ejemplo" }).click();
        const lienzo = page.locator("canvas.ia-relieve-lienzo");
        await expect(lienzo).toBeVisible({ timeout: 120_000 });
        await expect(lienzo).toHaveAttribute("aria-label", /claro es cerca/);
        // El lienzo tiene el mapa: arriba (cielo, lejos) más oscuro que abajo (suelo, cerca).
        const { data, info } = await sharp(await lienzo.screenshot()).greyscale().raw().toBuffer({ resolveWithObject: true });
        const fila = (f: number) => { const y = Math.round(f * (info.height - 1)); let s = 0; for (let x = 0; x < info.width; x++) s += data[y * info.width + x]; return s / info.width; };
        expect(fila(0.97)).toBeGreaterThan(fila(0.05) + 80);
        await expect(page.getByRole("button", { name: "Bajar la profundidad (PNG)" })).toBeEnabled();
    });

    test("mientras graba el video no se puede cambiar de vista ni de foto", async ({ page }) => {
        test.setTimeout(150_000);
        await page.goto("/ia/relieve");
        await page.getByRole("button", { name: "Probar con una foto de ejemplo" }).click();
        await expect(page.locator("canvas.ia-relieve-lienzo")).toBeVisible({ timeout: 120_000 });
        await page.getByRole("button", { name: "Profundidad", exact: true }).click();
        await page.getByRole("button", { name: "Bajar un video de 4 s" }).click();
        // Graba siempre la vista en 3D.
        await expect(page.getByRole("button", { name: "En 3D" })).toHaveAttribute("aria-pressed", "true");
        await expect(page.getByRole("button", { name: "Profundidad", exact: true })).toBeDisabled();
        await expect(page.getByRole("button", { name: "Elegir otra foto" })).toBeDisabled();
        await expect(page.getByRole("button", { name: "Probar con una foto de ejemplo" })).toBeDisabled();
        await expect(page.getByRole("button", { name: "Bajar un video de 4 s" })).toBeEnabled({ timeout: 8000 });
    });

    test("con la intensidad en cero, el video igual trae el vaivén", async ({ page }) => {
        test.setTimeout(150_000);
        await page.goto("/ia/relieve");
        await page.getByRole("button", { name: "Probar con una foto de ejemplo" }).click();
        await expect(page.locator("canvas.ia-relieve-lienzo")).toBeVisible({ timeout: 120_000 });
        await page.getByRole("slider", { name: "Intensidad" }).fill("0");
        const video = page.waitForEvent("download");
        await page.getByRole("button", { name: "Bajar un video de 4 s" }).click();
        const archivo = (await (await video).path())!;
        const { execFileSync } = await import("node:child_process");
        const cuadroEn = (s: number) => execFileSync("ffmpeg", ["-v", "error", "-ss", String(s), "-i", archivo, "-frames:v", "1", "-vf", "scale=160:107", "-pix_fmt", "gray", "-f", "rawvideo", "-"]);
        const [c1, c2] = [cuadroEn(0.4), cuadroEn(3)];
        let dif = 0;
        for (let i = 0; i < c1.length; i++) dif += Math.abs(c1[i] - c2[i]);
        expect(dif / c1.length).toBeGreaterThan(1);
        // Y la intensidad elegida sigue en cero.
        await expect(page.getByRole("slider", { name: "Intensidad" })).toHaveValue("0");
    });

    test("preparar la profundidad no bloquea la página más de 150 ms", async ({ page }) => {
        test.setTimeout(150_000);
        await page.goto("/ia/relieve");
        // Primero el modelo, para que la medición sea solo la de la segunda foto.
        await page.getByRole("button", { name: "Probar con una foto de ejemplo" }).click();
        await expect(page.locator("canvas.ia-relieve-lienzo")).toBeVisible({ timeout: 120_000 });
        await page.evaluate(() => {
            const w = window as unknown as { __largas: number[] };
            w.__largas = [];
            new PerformanceObserver((l) => { for (const e of l.getEntries()) w.__largas.push(e.duration); }).observe({ type: "longtask" });
        });
        await page.getByRole("button", { name: "Probar con una foto de ejemplo" }).click();
        await expect(page.locator("canvas.ia-relieve-lienzo")).toBeVisible({ timeout: 60_000 });
        await page.waitForTimeout(500);
        const largas = await page.evaluate(() => (window as unknown as { __largas: number[] }).__largas);
        expect(Math.max(0, ...largas)).toBeLessThan(150);
    });

    test("en la vista de profundidad o sin intensidad no dibuja cuadros que no cambian nada", async ({ page }) => {
        test.setTimeout(150_000);
        await page.addInitScript(() => {
            const w = window as unknown as { __dibujos: number };
            w.__dibujos = 0;
            const p = WebGL2RenderingContext.prototype, original = p.drawArrays;
            p.drawArrays = function (this: WebGL2RenderingContext, ...a: Parameters<WebGL2RenderingContext["drawArrays"]>) {
                if ((this.canvas as HTMLCanvasElement).classList?.contains("ia-relieve-lienzo")) w.__dibujos++;
                return original.apply(this, a);
            };
        });
        await page.goto("/ia/relieve");
        await page.getByRole("button", { name: "Probar con una foto de ejemplo" }).click();
        await expect(page.locator("canvas.ia-relieve-lienzo")).toBeVisible({ timeout: 120_000 });
        const dibujos = () => page.evaluate(() => (window as unknown as { __dibujos: number }).__dibujos);
        const quieto = async () => { await page.waitForTimeout(400); const a = await dibujos(); await page.waitForTimeout(1500); return (await dibujos()) - a; };
        const anda = async () => { const a = await dibujos(); await page.waitForTimeout(800); return (await dibujos()) - a; };
        expect(await anda()).toBeGreaterThan(5);
        await page.getByRole("button", { name: "Profundidad", exact: true }).click();
        expect(await quieto()).toBe(0);
        await page.getByRole("button", { name: "En 3D" }).click();
        expect(await anda()).toBeGreaterThan(5);
        await page.getByRole("slider", { name: "Intensidad" }).fill("0");
        expect(await quieto()).toBe(0);
        await page.getByRole("slider", { name: "Intensidad" }).fill("60");
        expect(await anda()).toBeGreaterThan(5);
    });

    test("a 360 px nada se desborda con la foto procesada, en sus dos vistas y en pausa", async ({ page }) => {
        test.setTimeout(150_000);
        await page.setViewportSize({ width: 360, height: 800 });
        await page.goto("/ia/relieve");
        await page.getByRole("button", { name: "Probar con una foto de ejemplo" }).click();
        await expect(page.locator("canvas.ia-relieve-lienzo")).toBeVisible({ timeout: 120_000 });
        const sobra = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(await sobra()).toBeLessThanOrEqual(0);
        await page.getByRole("button", { name: "Profundidad", exact: true }).click();
        expect(await sobra()).toBeLessThanOrEqual(0);
        await page.getByRole("button", { name: "En 3D" }).click();
        await page.getByRole("button", { name: "Detener el movimiento" }).click();
        expect(await sobra()).toBeLessThanOrEqual(0);
        for (const sel of [".ia-relieve-controles", "canvas.ia-relieve-lienzo"]) {
            const caja = (await page.locator(sel).first().boundingBox())!;
            expect(caja.x, sel).toBeGreaterThanOrEqual(0);
            expect(caja.x + caja.width, sel).toBeLessThanOrEqual(360);
        }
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
