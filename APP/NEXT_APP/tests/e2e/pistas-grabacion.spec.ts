import { expect, test, type Page } from "@playwright/test";
import { avion, comoWav, ruido } from "./avion-de-prueba";

test.use({ locale: "es-CL" });
const RUTA = "/herramientas/pistas-grabacion", HZ = 8000;
const suelta = (page: Page, name: string, mimeType: string, buffer: Buffer) => page.locator(".do-zona input[type=file]").setInputFiles({ name, mimeType, buffer });

test("mide el avión de una grabación, lo dibuja y deja oír el paso", async ({ page }) => {
    test.setTimeout(90_000); const pedidos: string[] = []; page.on("request", (r) => { if (r.method() !== "GET" && !/\/api\/(tools|metricas|pulse|vista|analytics)/.test(r.url())) pedidos.push(r.url()); });
    await page.goto(RUTA); await suelta(page, "avion.wav", "audio/wav", comoWav(avion({ V: 65, R: 300, f0: 90, dura: 44, tc: 20, hz: HZ }), HZ));
    const dice = page.getByRole("status").filter({ hasText: "Un avión pasa a los" }); await expect(dice).toBeVisible({ timeout: 60_000 });
    const t = (await dice.innerText()).replace(/\u00a0/g, " "), [, seg, vel, dist] = /a los 0:(\d\d)\. Iba a unos (\d+) km\/h y, en su punto más cercano, a unos (\d+) metros/.exec(t) ?? [];
    expect(Math.abs(Number(seg) - 20), t).toBeLessThanOrEqual(2); expect(Math.abs(Number(vel) / 234 - 1), t).toBeLessThan(.1); expect(Math.abs(Number(dist) / 300 - 1), t).toBeLessThan(.2);
    // El dibujo tiene algo pintado y la línea va encima.
    expect(await page.locator(".pg-lienzo canvas").evaluate((c: HTMLCanvasElement) => { const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]! > 120) n++; return n / (d.length / 4); })).toBeGreaterThan(.01);
    expect((await page.locator(".pg-lienzo path").first().getAttribute("d"))!.length).toBeGreaterThan(200);
    await page.getByRole("button", { name: "Oír el paso" }).click(); await expect.poll(() => page.locator("audio").evaluate((a: HTMLAudioElement) => a.currentTime)).toBeGreaterThan(11);
    expect(pedidos).toEqual([]);
});
test("si no hay un avión lo dice, y no inventa una velocidad", async ({ page }) => {
    test.setTimeout(60_000); await page.goto(RUTA); await suelta(page, "viento.wav", "audio/wav", comoWav(ruido(20 * HZ, 3), HZ));
    await expect(page.getByText("No encontré un paso que se pueda medir.")).toBeVisible({ timeout: 45_000 }); await expect(page.locator(".pg-lienzo")).toHaveCount(0); await expect(page.locator(".md-seccion").getByText("No guarda dónde se grabó.")).toBeVisible();
});
test("lo que no sirve dice por qué", async ({ page }) => {
    await page.goto(RUTA); await suelta(page, "corta.wav", "audio/wav", comoWav(ruido(5 * HZ, 3), HZ)); await expect(page.getByText("Dura menos de 12 segundos.")).toBeVisible();
    await suelta(page, "larga.wav", "audio/wav", comoWav(new Float32Array(200 * HZ), HZ)); await expect(page.getByText("Dura más de 3 minutos.")).toBeVisible();
    await suelta(page, "callada.wav", "audio/wav", comoWav(new Float32Array(20 * HZ), HZ)); await expect(page.getByText("No tiene sonido.")).toBeVisible();
    await suelta(page, "nota.txt", "text/plain", Buffer.from("hola")); await expect(page.getByRole("alert").filter({ hasText: "Sirven un audio o un video." })).toBeVisible();
});
test("quitar la grabación vuelve al principio y corta la medición", async ({ page }) => {
    await page.goto(RUTA); await suelta(page, "avion.wav", "audio/wav", comoWav(avion({ V: 65, R: 300, f0: 90, dura: 44, tc: 20, hz: HZ }), HZ));
    await expect(page.getByRole("progressbar", { name: "Avance de la medición" })).toBeVisible(); await page.getByRole("button", { name: "Quitar" }).click();
    await expect(page.getByText("Si pasa un avión: a qué velocidad iba")).toBeVisible(); await page.waitForTimeout(1500); await expect(page.locator(".pg-lienzo")).toHaveCount(0);
});
test("no hace correr la página hacia el lado en un teléfono", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 }); await page.goto(RUTA); await expect(page.getByRole("heading", { level: 1, name: "Pistas de una grabación" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
test("el ejemplo es un avión de verdad y la medida queda cerca de lo que él informó", async ({ page }) => {
    test.setTimeout(90_000); await page.goto("/herramientas/pistas-grabacion"); await page.getByRole("button", { name: "Probar con un ejemplo" }).click();
    await expect(page.locator(".pg-paso")).toContainText("a unos 240", { timeout: 60_000 }); await expect(page.locator(".pg-paso")).toContainText("1.400"); await expect(page.getByText("iba a 237")).toBeVisible();
});
