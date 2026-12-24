import { readFileSync } from "node:fs";
import { stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";

/**
 * /ia/titere: la cara mueve un personaje 3D (MediaPipe Face Landmarker, en la página). La cámara es un lienzo con una cara de
 * «La lección de anatomía» de Rembrandt (dominio público): se gira y se cambia por otra que mira a un lado.
 */
test.use({ serviceWorkers: "block" });
const PINTURA = `data:image/jpeg;base64,${readFileSync(fileURLToPath(new URL("../fixtures/leccion-tulp.jpg", import.meta.url))).toString("base64")}`;
interface Pose { x: number; y: number; a: number; w: number }
/** De frente a la cámara, el doctor Tulp (que mira hacia la izquierda del cuadro) y un pedazo de pared. */
const FRENTE: Pose = { x: 280, y: 128, a: 0, w: 210 }, TULP: Pose = { x: 640, y: 268, a: 0, w: 210 }, PARED: Pose = { x: 900, y: 100, a: 0, w: 210 };

async function conCamara(page: Page, como: "si" | "no" = "si") {
    await page.addInitScript(({ src, como, pose }) => {
        const w = window as unknown as { __pose: Pose; __pistas: MediaStreamTrack[] }; w.__pose = pose; w.__pistas = [];
        navigator.mediaDevices.getUserMedia = async () => {
            if (como === "no") throw new DOMException("no", "NotAllowedError");
            const c = document.createElement("canvas"), g = c.getContext("2d")!, i = new Image(); c.width = 640; c.height = 480; i.src = src; await i.decode();
            setInterval(() => { const q = w.__pose, k = 640 / q.w; g.fillStyle = "#222"; g.fillRect(0, 0, 640, 480); g.save(); g.translate(320, 240); g.rotate(q.a); g.scale(k, k); g.drawImage(i, -q.x, -q.y); g.restore(); }, 40);
            const s = c.captureStream(25); w.__pistas.push(...s.getTracks()); return s;
        };
    }, { src: PINTURA, como, pose: FRENTE });
}
const posar = (page: Page, p: Pose) => page.evaluate((q) => { (window as unknown as { __pose: Pose }).__pose = q; }, p);
const escenario = (page: Page) => page.locator(".ia-titere-escenario"), estado = (page: Page) => page.locator(".ia-titere .ia-estado");
/** Los giros de la cabeza del títere: abajo, hacia la derecha de la pantalla y ladeo. */
const cabeza = async (page: Page) => ((await escenario(page).getAttribute("data-cabeza")) ?? "9 9 9").split(" ").map(Number);
async function abrir(page: Page) { const r = await page.goto("/ia/titere"); await expect(escenario(page)).toHaveAttribute("data-vivo", "", { timeout: 20_000 }); return r!; }

test.describe("/ia/titere", () => {
    test("página del caso: el títere vive sin permisos y sin bajar el modelo", async ({ page, request }) => {
        const pedidos: string[] = []; page.on("request", (r) => { const p = new URL(r.url()).pathname; if (/^\/ia\/lapiz\//.test(p)) pedidos.push(p); });
        const cab = (await abrir(page)).headers();
        await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://devnico.cl/ia/titere"); await expect(page.locator("#creditos")).toContainText("MediaPipe Face Landmarker");
        await page.waitForTimeout(1200); expect(pedidos).toEqual([]);
        expect(cab["permissions-policy"]).toContain("camera=(self)"); expect(cab["permissions-policy"]).toContain("microphone=(self)"); expect(cab["content-security-policy"]).toContain("'wasm-unsafe-eval'");
        const m = await request.get("/ia/lapiz/face_landmarker-float16-1.task"); expect(m.status()).toBe(200); expect(m.headers()["cache-control"]).toBe("public, max-age=31536000, immutable");
    });

    test("es un espejo de la cara: ladea y gira hacia el mismo lado, y avisa si no la ve", async ({ page }) => {
        test.setTimeout(120_000); const errores: string[] = []; page.on("pageerror", (e) => errores.push(e.message)); page.on("console", (m) => { if (m.type() === "error" && /Content Security Policy/i.test(m.text())) errores.push(m.text()); });
        const fuera: string[] = []; page.on("request", (r) => { if (/^https?:/.test(r.url()) && new URL(r.url()).host !== new URL(page.url()).host) fuera.push(r.url()); });
        await conCamara(page); await abrir(page); fuera.length = 0; await page.getByRole("button", { name: "Usar mi cara" }).click();
        await expect(estado(page)).toContainText("Abre la boca", { timeout: 60_000 }); await expect.poll(async () => Math.max(...(await cabeza(page)).map(Math.abs)), { timeout: 20_000 }).toBeLessThan(0.08);
        // La imagen girada a la derecha se ve, en un espejo, girada a la izquierda.
        await posar(page, { ...FRENTE, a: 0.35 }); await expect.poll(async () => (await cabeza(page))[2], { timeout: 15_000 }).toBeGreaterThan(0.22);
        await posar(page, { ...FRENTE, a: -0.35 }); await expect.poll(async () => (await cabeza(page))[2], { timeout: 15_000 }).toBeLessThan(-0.22);
        await posar(page, TULP); await expect.poll(async () => (await cabeza(page))[1], { timeout: 15_000 }).toBeGreaterThan(0.3);
        // Con «Centrar», esa postura pasa a ser el frente.
        await page.getByRole("button", { name: "Centrar la cabeza" }).click(); await expect.poll(async () => Math.abs((await cabeza(page))[1]), { timeout: 15_000 }).toBeLessThan(0.08);
        await posar(page, PARED); await expect(estado(page)).toContainText("No se ve tu cara", { timeout: 15_000 });
        await page.getByRole("button", { name: "Apagar la cámara" }).click(); expect(await page.evaluate(() => (window as unknown as { __pistas: MediaStreamTrack[] }).__pistas.every((t) => t.readyState === "ended"))).toBe(true);
        await expect(page.locator(".ia-titere-malla")).toHaveCount(0); expect(errores).toEqual([]); expect(fuera).toEqual([]);
    });

    test("sin permiso lo explica y el títere sigue vivo", async ({ page }) => {
        await conCamara(page, "no"); await abrir(page); await page.getByRole("button", { name: "Usar mi cara" }).click();
        await expect(estado(page)).toContainText("El navegador no dio permiso para usar la cámara"); await expect(page.getByRole("button", { name: "Ver una muestra" })).toBeEnabled();
        await page.getByRole("button", { name: "Ver una muestra" }).click(); await expect(estado(page)).toHaveText(""); await expect(page.getByRole("button", { name: "Detener la muestra" })).toBeVisible();
    });

    test("graba un video con el títere, lo entrega y lo borra", async ({ page }) => {
        await abrir(page); await page.getByRole("button", { name: "Ver una muestra" }).click(); await page.getByRole("button", { name: "Grabar un video" }).click();
        await expect(page.locator(".ia-titere-rec")).toContainText(/0:(0[2-9]|[12]\d) de 0:30/, { timeout: 10_000 }); await page.getByRole("button", { name: "Terminar de grabar" }).click();
        const toma = page.locator(".ia-titere-toma"); await expect(toma).toBeVisible({ timeout: 10_000 }); await expect.poll(() => toma.locator("video").evaluate((v: HTMLVideoElement) => [v.videoWidth, v.videoHeight])).toEqual([720, 720]);
        const d = page.waitForEvent("download"); await toma.getByRole("link", { name: "Bajar el video" }).click(); const f = await d; expect(f.suggestedFilename()).toMatch(/^titere-zorro\.(mp4|webm)$/); expect((await stat((await f.path())!)).size).toBeGreaterThan(15_000);
        await toma.getByRole("button", { name: "Borrarlo" }).click(); await expect(toma).toHaveCount(0);
    });

    test("cambiar de títere con el teclado cambia lo que se ve, y con menos movimiento queda quieto", async ({ page }) => {
        await page.emulateMedia({ reducedMotion: "reduce" }); await abrir(page); const foto = async () => (await escenario(page).screenshot()).toString("base64"), quieta = async () => { const a = await foto(); await page.waitForTimeout(350); return (await foto()) === a; };
        await expect.poll(quieta, { timeout: 15_000 }).toBe(true); const zorro = await foto();
        await page.getByRole("radio", { name: "Zorro culpeo" }).focus(); await page.keyboard.press("ArrowRight"); await expect(page.getByRole("radio", { name: "Llama" })).toBeChecked(); await expect(escenario(page)).toHaveAttribute("data-titere", "llama");
        await expect.poll(quieta, { timeout: 15_000 }).toBe(true); expect(await foto()).not.toBe(zorro);
    });

    test("en un teléfono todo cabe y se toca con el dedo", async ({ page }) => {
        await page.setViewportSize({ width: 360, height: 760 }); await abrir(page); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
        for (const b of await page.locator(".ia-titere .boton").all()) { const c = (await b.boundingBox())!; expect(c.height).toBeGreaterThanOrEqual(40); expect(await b.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1); }
    });
});
