import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

/**
 * «Oído» usado de verdad: con un micrófono de mentira que hace sonar el timbre y la alarma de ejemplo, y con un audio elegido
 * del equipo. El modelo corre en el navegador de la prueba.
 */
test.use({ serviceWorkers: "block", actionTimeout: 15_000 });
test.setTimeout(150_000);

/** El micrófono toca la grabación una y otra vez. Cuenta cuántas veces lo abrieron y cuántas pistas siguen vivas. */
const conMicrofono = (page: Page, archivo: string) => page.addInitScript((url) => {
    const w = window as unknown as { pistas: MediaStreamTrack[] }; w.pistas = [];
    navigator.mediaDevices.getUserMedia = async () => {
        const ctx = new AudioContext(), dest = ctx.createMediaStreamDestination(), f = ctx.createBufferSource(); await ctx.resume();
        f.buffer = await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer()); f.loop = true; f.connect(dest); f.start(); w.pistas.push(...dest.stream.getTracks()); return dest.stream;
    };
}, archivo);
const vivas = (page: Page) => page.evaluate(() => (window as unknown as { pistas: MediaStreamTrack[] }).pistas.filter((t) => t.readyState === "live").length);
const modo = (page: Page, n: string) => page.getByRole("radio", { name: n, exact: true });

test("con el micrófono avisa, se pausa, sigue y al terminar lo suelta; lo anotado queda", async ({ page }) => {
    await conMicrofono(page, "/ia/oido-timbre.mp3"); await page.goto("/ia/oido");
    await page.getByRole("combobox", { name: /^Por cuánto tiempo/ }).selectOption("30"); await page.getByRole("button", { name: "Escuchar con el micrófono" }).click();
    await expect(page.locator(".oi-aviso")).toContainText(/Escuchando hasta las \d\d:\d\d|Timbre/, { timeout: 90_000 });
    await expect(page.locator(".oi-aviso[data-hay] .oi-que")).toHaveText("Timbre", { timeout: 30_000 }); await expect(page).toHaveTitle(/^Timbre: /);
    await page.getByRole("button", { name: "Pausar 10 minutos" }).click(); await page.getByRole("button", { name: "Listo, ya lo vi" }).click();
    await expect(page.locator(".oi-calma")).toHaveText(/^En pausa hasta las \d\d:\d\d\.$/); expect(await vivas(page)).toBe(0); await expect(page).not.toHaveTitle(/^Timbre: /);
    await page.getByRole("button", { name: "Seguir escuchando" }).click(); await expect(page.getByRole("button", { name: "Pausar 10 minutos" })).toBeVisible({ timeout: 20_000 }); expect(await vivas(page)).toBe(1);
    await page.getByRole("button", { name: "Dejar de escuchar" }).click(); await expect(page.getByRole("button", { name: "Escuchar con el micrófono" })).toBeEnabled(); expect(await vivas(page)).toBe(0);
    await page.reload(); await expect(page.locator(".oi-registro .oi-historia li").first()).toContainText("Timbre"); await expect(page.getByRole("combobox", { name: /^Por cuánto tiempo/ })).toHaveValue("30");
    const baja = page.waitForEvent("download"); await page.getByRole("button", { name: "Bajar como planilla" }).click(); expect(readFileSync((await (await baja).path())!, "utf8")).toMatch(/Fecha;Hora;Sonido;Segundos\r\n.*;Timbre;/);
    await page.getByRole("button", { name: "Borrar", exact: true }).click(); await page.getByRole("button", { name: "Sí, borrar todo" }).click(); await expect(page.locator(".oi-registro")).toContainText("Todavía nada.");
});

test("lo que solo se anota no interrumpe", async ({ page }) => {
    await conMicrofono(page, "/ia/oido-timbre.mp3"); await page.goto("/ia/oido");
    await page.getByText("Elegir sonido por sonido").click(); await page.getByRole("radiogroup", { name: "Timbre", exact: true }).getByRole("radio", { name: "Anota" }).check();
    await expect(modo(page, "A mi medida")).toBeChecked(); await page.getByRole("button", { name: "Escuchar con el micrófono" }).click();
    await expect(page.locator(".oi-registro .oi-historia li").first()).toContainText("Timbre", { timeout: 90_000 }); await expect(page.locator(".oi-aviso[data-hay]")).toHaveCount(0);
});

test("fuera del horario espera con el micrófono apagado", async ({ page }) => {
    await conMicrofono(page, "/ia/oido-timbre.mp3"); await page.goto("/ia/oido"); await page.getByRole("combobox", { name: /^Por cuánto tiempo/ }).selectOption("horario");
    const h = (m: number) => { const d = new Date(Date.now() + m * 60_000); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; }, desde = h(120);
    await page.getByLabel("Desde las").fill(desde); await page.getByLabel("Hasta las").fill(h(180)); await page.getByRole("button", { name: "Escuchar con el micrófono" }).click();
    await expect(page.locator(".oi-calma")).toContainText(`a las ${desde}`, { timeout: 90_000 }); expect(await vivas(page)).toBe(0);
    await page.getByRole("button", { name: "Dejar de escuchar" }).click(); await expect(page.locator(".oi-calma")).not.toContainText(desde);
});

test("los modos cambian lo que avisa y se recuerdan", async ({ page }) => {
    await page.goto("/ia/oido"); await expect(modo(page, "Casa")).toBeChecked(); await expect(page.locator(".oi-resumen")).toContainText("timbre");
    await modo(page, "Calle").check(); await expect(page.locator(".oi-resumen dd").first()).toHaveText("nada"); await expect(page.locator(".oi-resumen dd").last()).toContainText("avión");
    await page.reload(); await expect(modo(page, "Calle")).toBeChecked();
});

test("revisa un audio del equipo, y cambiar el modo no lo vuelve a escuchar", async ({ page }) => {
    await page.goto("/ia/oido"); await modo(page, "Revisar un audio grabado").check(); await page.locator('.oi-soltar input[type="file"]').setInputFiles("public/ia/oido-timbre.mp3");
    const r = page.locator(".oi-hallado"); await expect(r).toBeVisible({ timeout: 90_000 }); await expect(r.locator(".oi-historia li").first()).toContainText("Timbre");
    const baja = page.waitForEvent("download"); await r.getByRole("button", { name: "Bajar como planilla" }).click(); const d = await baja; expect(d.suggestedFilename()).toBe("oido-timbre-sonidos.csv"); expect(readFileSync((await d.path())!, "utf8")).toContain("Timbre");
    await modo(page, "Calle").check(); await expect(r).toContainText("Nada de lo elegido"); await modo(page, "Casa").check(); await expect(r.locator(".oi-historia li").first()).toContainText("Timbre");
});

test("un archivo que no es audio se avisa", async ({ page }) => {
    await page.goto("/ia/oido"); await modo(page, "Revisar un audio grabado").check(); await page.locator('.oi-soltar input[type="file"]').setInputFiles({ name: "nota.mp3", mimeType: "audio/mpeg", buffer: Buffer.from("no soy un audio") });
    await expect(page.locator(".ia-error")).toContainText("No se pudo leer ese archivo", { timeout: 20_000 });
});

for (const ancho of [360, 1366]) test(`no se desborda a ${ancho} píxeles, con la lista de sonidos abierta`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 800 }); await page.goto("/ia/oido"); await page.getByText("Elegir sonido por sonido").click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await modo(page, "Revisar un audio grabado").check(); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
