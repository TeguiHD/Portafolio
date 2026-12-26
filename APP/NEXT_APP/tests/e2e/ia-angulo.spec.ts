import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { abrir, elegir } from "./archivo-utils";

/** /ia/angulo: el modelo en un Worker, el video de ejemplo, la foto con sus puntos y la cámara. Las cuentas se prueban en ia-angulo-logica. */
test.use({ serviceWorkers: "block", launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] } });
const caso = (p: Page) => p.locator(".ia-angulo"), ejemplo = async (p: Page) => { await abrir(p, "/ia/angulo"); await p.getByRole("button", { name: "Probar con unas sentadillas" }).click(); await expect(caso(p)).toHaveAttribute("data-estado", "fin", { timeout: 100_000 }); };

test("la página: permisos, créditos y nada que bajar al abrirla", async ({ page, request }) => {
    const pedidos: string[] = []; page.on("request", (r) => { const p = new URL(r.url()).pathname; if (/^\/ia\/(angulo[.-](worker|ejemplo)|lapiz)/.test(p)) pedidos.push(p); });
    const cab = (await page.goto("/ia/angulo"))!.headers(); await expect(page.locator("#creditos")).toContainText("Taco Fleur"); await expect(page.locator(".cu-mesa")).toBeHidden(); await page.waitForTimeout(800); expect(pedidos).toEqual([]);
    expect(cab["permissions-policy"]).toContain("camera=(self)"); expect(cab["content-security-policy"]).not.toContain("'wasm-unsafe-eval'"); expect((await request.get("/ia/angulo.worker.js")).headers()["content-security-policy"]).toContain("default-src 'none'");
    const m = await request.head("/ia/lapiz/pose_landmarker_lite-float16-1.task"); expect(m.status()).toBe(200); expect(m.headers()["cache-control"]).toBe("public, max-age=31536000, immutable");
});

test("mide las sentadillas del ejemplo, deja recorrerlas, cambiar de articulación y comparar con lo guardado", async ({ page }) => {
    test.setTimeout(180_000); const mal: string[] = [], fuera: string[] = []; page.on("pageerror", (e) => mal.push(e.message)); page.on("console", (m) => { if (m.type() === "error" && !m.text().startsWith("INFO:")) mal.push(m.text()); });
    page.on("request", (r) => { const u = new URL(r.url()); if (/^https?:$/.test(u.protocol) && u.host !== new URL(test.info().project.use.baseURL!).host) fuera.push(r.url()); });
    await ejemplo(page); await expect(caso(page)).toHaveAttribute("data-repeticiones", "3"); const max = Number(await caso(page).getAttribute("data-maximo")); expect(max).toBeGreaterThan(125); expect(max).toBeLessThan(165);
    await expect(page.locator(".cu-vista > .ia-nota")).toHaveText(/^Deja la cámara quieta[^{}?]+$/); await expect(page.locator(".an-pico")).toHaveCount(3); await expect(page.locator(".cu-tabla tbody tr")).toHaveCount(3); await expect(page.locator(".an-cuanto")).toContainText("Lo más que se dobló");
    // Recorrer lo medido mueve el video y el número.
    const linea = page.getByRole("slider", { name: "Recorrer lo medido" }); await linea.fill("0.3"); await expect(page.locator(".an-cuanto b")).toHaveText(/^\d{1,2}°$/); expect(await page.locator(".an-escena video").evaluate((v: HTMLVideoElement) => v.currentTime)).toBeLessThan(0.5); await linea.press("ArrowRight"); await expect(linea).toHaveAttribute("aria-valuetext", /^Segundo 0,\d: \d+°$/);
    // Otra articulación, con lo ya visto: sin repetir el video.
    await page.getByRole("radio", { name: "Cadera" }).check(); await expect(caso(page)).toHaveAttribute("data-repeticiones", "3"); await expect(caso(page)).toHaveAttribute("data-estado", "fin"); await expect(page.locator(".an-curva")).toContainText("Cadera"); await page.getByRole("radio", { name: "Rodilla" }).check();
    const d = page.waitForEvent("download"); await page.getByRole("button", { name: "Bajar la curva en CSV" }).click(); const filas = readFileSync((await (await d).path())!, "utf8").trim().split("\n"); expect(filas[0]).toBe("segundo;grados"); expect(filas.length).toBeGreaterThan(40); expect(filas[5]).toMatch(/^\d+,\d\d;\d+,\d$/);
    await page.getByRole("button", { name: "Guardar en este equipo" }).click(); await expect(page.getByRole("button", { name: "Guardado en este equipo" })).toBeVisible();
    await ejemplo(page); await expect(page.locator(".cu-datos")).toContainText("La última vez que guardaste rodilla"); await expect(page.locator(".cu-datos")).toContainText("La diferencia es muy chica"); expect(mal).toEqual([]); expect(fuera).toEqual([]);
});

test("en una foto se ven los tres puntos y se corrigen con el teclado y arrastrando", async ({ page }) => {
    test.setTimeout(90_000); await abrir(page, "/ia/angulo");
    // Un cuadro del video de ejemplo, como foto.
    const png = await page.evaluate(async () => { const v = Object.assign(document.createElement("video"), { muted: true, src: "/ia/angulo-ejemplo.mp4" }); await new Promise((r) => { v.onloadeddata = r; }); v.currentTime = 1.8; await new Promise((r) => { v.onseeked = r; }); const c = Object.assign(document.createElement("canvas"), { width: v.videoWidth, height: v.videoHeight }); c.getContext("2d")!.drawImage(v, 0, 0); return c.toDataURL("image/png").split(",")[1]!; });
    await elegir(page, { name: "yo.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") }); await expect(caso(page)).toHaveAttribute("data-estado", "foto", { timeout: 60_000 }); const numero = page.locator(".an-cuanto b"), va = async () => parseInt((await numero.textContent())!); expect(await va()).toBeGreaterThan(90);
    const tobillo = page.getByRole("button", { name: "Tobillo" }), antes = await va(); await tobillo.focus(); for (let i = 0; i < 6; i++) await tobillo.press("Shift+ArrowLeft"); expect(await va()).not.toBe(antes); const k = await tobillo.boundingBox(), otro = await va(); await page.mouse.move(k!.x + 22, k!.y + 22); await page.mouse.down(); await page.mouse.move(k!.x + 90, k!.y - 30, { steps: 5 }); await page.mouse.up(); expect(await va()).not.toBe(otro);
    // Sin nadie en la foto, los puntos se ponen a mano.
    const vacia = await page.evaluate(() => { const c = Object.assign(document.createElement("canvas"), { width: 300, height: 300 }), g = c.getContext("2d")!; g.fillStyle = "#88a"; g.fillRect(0, 0, 300, 300); return c.toDataURL("image/png").split(",")[1]!; });
    await elegir(page, { name: "nada.png", mimeType: "image/png", buffer: Buffer.from(vacia, "base64") }); await expect(page.locator(".an-aviso")).toContainText("Pon tú los tres puntos"); await expect(page.locator(".an-punto")).toHaveCount(3);
});

test("la cámara espera cinco segundos, avisa si no ve a nadie y se suelta al terminar", async ({ page }) => {
    test.setTimeout(90_000); await abrir(page, "/ia/angulo"); await page.getByRole("button", { name: "Usar la cámara" }).click(); await expect(page.locator(".an-espera")).toBeVisible({ timeout: 60_000 }); await expect(page.locator(".an-espera")).toContainText("Ponte de lado"); await expect(caso(page)).toHaveAttribute("data-estado", "midiendo", { timeout: 15_000 }); await expect(page.locator(".an-aviso")).toContainText("No veo a nadie", { timeout: 15_000 });
    await page.getByRole("button", { name: "Terminar" }).click(); await expect(caso(page)).toHaveAttribute("data-estado", "fin"); await page.getByRole("button", { name: "Probar con unas sentadillas" }).click(); await expect.poll(() => page.locator(".an-escena video").evaluate((v: HTMLVideoElement) => v.srcObject === null)).toBe(true);
});

for (const ancho of [320, 390, 1280]) test(`a ${ancho} px nada se sale del ancho`, async ({ page }) => {
    test.setTimeout(140_000); await page.setViewportSize({ width: ancho, height: 800 }); await ejemplo(page); expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});
