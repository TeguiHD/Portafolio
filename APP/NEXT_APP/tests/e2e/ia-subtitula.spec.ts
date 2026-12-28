import { expect, test, type Page } from "@playwright/test";

/** «Subtitula» usada de verdad: el modelo corre en el navegador con la fábula de ejemplo; el micrófono es el de mentira de Chrome (unos pitidos). */
test.use({ serviceWorkers: "block", launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"] } });

const hoja = (page: Page) => page.locator(".st-hoja"), vacia = (page: Page) => expect(page.locator(".st-vacia")).toHaveText("Aquí aparece lo que se diga.");
/** El Worker cambiado por uno que contesta lo que la prueba pida: así se ven los casos raros sin esperar a que pasen. */
const falso = (page: Page, cuerpo: string) => page.route("**/ia/subtitula.worker.js*", (r) => r.fulfill({ contentType: "text/javascript", body: cuerpo }));

test("al abrir la página el foco no salta al botón", async ({ page }) => {
    await page.goto("/ia/subtitula"); await expect(page.getByRole("button", { name: "Escuchar", exact: true })).toBeEnabled(); await page.waitForTimeout(500);
    expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
});

test("escribe la fábula a medida que suena, y lo escrito se copia, se baja y se borra", async ({ page }) => {
    test.setTimeout(150_000);
    const fuera: string[] = [], propio = new URL(process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000").origin;
    page.on("request", (r) => { if (/^https?:/.test(r.url()) && new URL(r.url()).origin !== propio) fuera.push(r.url()); });
    await page.goto("/ia/subtitula");
    await vacia(page);
    await page.getByRole("button", { name: "Probar con una fábula" }).click();
    await expect(page.getByRole("button", { name: "Detener" })).toBeVisible({ timeout: 90_000 });
    // Aparece mientras suena, no al final.
    await expect.poll(async () => (await hoja(page).innerText()).split(/\s+/).length, { timeout: 30_000 }).toBeGreaterThan(8);
    await expect(page.getByRole("button", { name: "Detener" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Copiar", exact: true })).toBeVisible({ timeout: 60_000 });
    const texto = await hoja(page).innerText();
    expect(texto.split(/\s+/).length).toBeGreaterThan(35);
    expect(texto).toMatch(/^\p{Lu}/u); expect(texto).toMatch(/[.,]/);
    for (const n of ["Traducir el texto", "Preguntarle al texto", "Guardar en este equipo"]) await expect(page.getByRole("button", { name: n })).toBeVisible();
    const baja = page.waitForEvent("download"); await page.getByRole("button", { name: "Bajar", exact: true }).click();
    expect((await baja).suggestedFilename()).toMatch(/^subtitulos-\d{4}-\d\d-\d\d\.txt$/);
    await page.getByRole("button", { name: "Borrar" }).click();
    await vacia(page);
    await page.getByRole("button", { name: "Deshacer" }).click();
    expect(await hoja(page).innerText()).toBe(texto);
    expect(fuera).toEqual([]);
});

test("escucha el micrófono, se detiene y no inventa palabras con unos pitidos", async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto("/ia/subtitula");
    await page.getByRole("button", { name: "Escuchar", exact: true }).click();
    await expect(page.getByRole("button", { name: "Detener" })).toBeVisible({ timeout: 90_000 });
    await expect(page.getByRole("timer")).toHaveText(/0:0[2-9]/, { timeout: 10_000 });
    await page.getByRole("button", { name: "Detener" }).click();
    await expect(page.getByRole("button", { name: "Escuchar", exact: true })).toBeVisible();
    await vacia(page);
});

test("si el equipo no alcanza lo dice antes de empezar, y deja probar igual", async ({ page }) => {
    await falso(page, 'onmessage = ({ data }) => { if (data.tipo === "nuevo") postMessage({ tipo: "listo", paso: 900 }); };');
    await page.goto("/ia/subtitula");
    await page.getByRole("button", { name: "Escuchar", exact: true }).click();
    const aviso = page.locator(".st-lento");
    await expect(aviso).toContainText("Transcripción instantánea");
    await expect(page.getByRole("button", { name: "Detener" })).toHaveCount(0);
    await aviso.getByRole("button", { name: "Probar igual" }).click();
    // Quien va con el teclado queda en «Detener», no al comienzo de la página.
    await expect(page.getByRole("button", { name: "Detener" })).toBeFocused();
    await expect(aviso).toHaveCount(0);
});

test("cada pausa abre un párrafo, el atraso se avisa y subir a releer no lo mueve", async ({ page }) => {
    await falso(page, `onmessage = ({ data }) => {
        if (data.tipo === "nuevo") { postMessage({ tipo: "listo", paso: 90 }); self.n = 0; }
        if (data.tipo === "audio" && self.n < 40) { postMessage({ tipo: "texto", parrafo: self.n, texto: "Párrafo número " + self.n + " de la prueba.", firme: 5, atraso: self.n > 30 ? 7.4 : 0, cerrado: true }); self.n++; }
        if (data.tipo === "terminar") postMessage({ tipo: "texto", parrafo: self.n, texto: "", firme: 0, atraso: 0, cerrado: true, fin: true });
    };`);
    await page.setViewportSize({ width: 390, height: 780 }); await page.goto("/ia/subtitula");
    await page.getByRole("button", { name: "Escuchar", exact: true }).click();
    await expect(hoja(page).locator("p")).toHaveCount(40);
    await expect(page.locator(".st-aviso")).toContainText("7 segundos atrás");
    const lejos = () => hoja(page).evaluate((h) => h.scrollHeight - h.scrollTop - h.clientHeight);
    await expect.poll(lejos).toBeLessThan(3);
    await hoja(page).evaluate((h) => { h.scrollTop = 0; });
    await page.getByRole("button", { name: "Ir a lo último" }).click();
    await expect.poll(lejos).toBeLessThan(3);
    await expect(page.getByRole("button", { name: "Ir a lo último" })).toHaveCount(0);
    // Al girar el teléfono lo último sigue a la vista.
    await page.setViewportSize({ width: 780, height: 390 }); await expect.poll(lejos).toBeLessThan(3);
    await page.setViewportSize({ width: 390, height: 780 }); await expect.poll(lejos).toBeLessThan(3);
    await page.getByRole("button", { name: "Detener" }).click();
    await expect(hoja(page).locator("p")).toHaveCount(40);
    // Seguir escuchando suma abajo; no pisa lo de antes.
    await page.getByRole("button", { name: "Seguir", exact: true }).click();
    await expect(hoja(page).locator("p")).toHaveCount(80);
    await expect(hoja(page).locator("p").first()).toHaveText("Párrafo número 0 de la prueba.");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("el tamaño de la letra se recuerda y los límites de uso están antes de empezar", async ({ page, request }) => {
    await page.goto("/ia/subtitula");
    const px = () => hoja(page).evaluate((h) => Number.parseFloat(getComputedStyle(h).fontSize)), antes = await px();
    await page.getByRole("button", { name: "Letra más grande" }).click();
    await expect.poll(px).toBeGreaterThan(antes);
    const mayor = await px(); await page.reload();
    await expect.poll(px).toBe(mayor);
    const nota = page.locator(".st-caso .ia-nota");
    await expect(nota).toContainText("no se puede usar para oír a escondidas");
    await nota.getByRole("link", { name: "límites del modelo" }).click();
    await expect(page.locator("#subtitula")).toContainText("Asr4All");
    const licencia = await request.get((await page.locator("#subtitula a[hreflang=en]").getAttribute("href"))!);
    expect(licencia.status()).toBe(200); expect(await licencia.text()).toContain("## Limitations");
});

test("sin permiso para el micrófono lo dice y se puede volver a intentar", async ({ page }) => {
    await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("no", "NotAllowedError")); });
    await page.goto("/ia/subtitula");
    await page.getByRole("button", { name: "Escuchar", exact: true }).click();
    await expect(page.locator(".st-caso .ia-error")).toHaveText("El navegador no dio permiso para usar el micrófono.");
    await expect(page.getByRole("button", { name: "Escuchar", exact: true })).toBeEnabled();
});
