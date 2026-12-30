import { expect, test, type Page } from "@playwright/test";

/** Volantines en la página: un botón con teclado, mouse o dedo; a solas, de a dos y en el teléfono. */
const RUTA = "/juegos/volantines";
const cielo = (p: Page) => p.getByRole("group", { name: /^Cielo/ });
const estado = (p: Page) => p.locator(".pt-estado");
/** El mismo viento y los mismos rivales en cada corrida. */
const mismaSuerte = (p: Page) => p.addInitScript(() => { crypto.getRandomValues = ((a: Uint32Array) => { a.fill(7); return a; }) as typeof crypto.getRandomValues; });
async function abrir(p: Page) { await p.goto(RUTA); await expect(p.getByRole("group", { name: "Cómo jugar" })).toBeVisible(); }

test("a solas: empieza, el botón no mueve la página, se pausa y sigue; al salir del cielo se pausa sola", async ({ page }) => {
    const errores: string[] = []; page.on("pageerror", (e) => errores.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errores.push(m.text()); });
    await abrir(page);
    await page.getByRole("button", { name: "Empezar" }).click();
    await expect(cielo(page)).toBeFocused();
    await expect(estado(page)).toHaveText(/Encumbrando|Ola 1/);
    await page.waitForTimeout(500);
    const y = await page.evaluate(() => scrollY);
    for (let i = 0; i < 3; i++) { await page.keyboard.down("Space"); await page.waitForTimeout(150); await page.keyboard.up("Space"); }
    expect(await page.evaluate(() => scrollY)).toBe(y);
    await expect(estado(page)).toHaveText("Ola 1", { timeout: 6000 });
    await page.keyboard.press("KeyP");
    await expect(estado(page)).toHaveText("En pausa");
    await page.getByRole("button", { name: "Seguir" }).click();
    await expect(estado(page)).toHaveText("Ola 1");
    await page.getByRole("checkbox", { name: "Sonido" }).focus();
    await expect(estado(page)).toHaveText("En pausa");
    expect(errores).toEqual([]);
});

test("sin tocar nada se acaba el hilo; la mejor marca vuelve al recargar y no baja", async ({ page }) => {
    test.setTimeout(90_000);
    await mismaSuerte(page); await page.clock.install();
    await page.addInitScript(() => { if (!localStorage.getItem("juegos:volantines:partida")) localStorage.setItem("juegos:volantines:partida", JSON.stringify({ v: 1, record: 1250, ola: 6, sonido: false })); });
    await abrir(page);
    const marca = page.getByLabel("Tu mejor marca");
    await expect(marca).toContainText("1.250");
    await expect(page.getByRole("checkbox", { name: "Sonido" })).not.toBeChecked();
    await page.getByRole("button", { name: "Empezar" }).click();
    for (let i = 0; i < 60 && (await estado(page).textContent()) !== "Se acabó el hilo"; i++) await page.clock.runFor(4000);
    await expect(estado(page)).toHaveText("Se acabó el hilo");
    await expect(page.locator(".vo-final")).toContainText("puntos, hasta la ola");
    await expect(marca).toContainText("1.250");
    await page.getByRole("button", { name: "Otra vez" }).click();
    await expect(estado(page)).toHaveText(/Encumbrando|Ola 1/);
});

test("de a dos: cada quien con su tecla, hasta cinco cortes", async ({ page }) => {
    test.setTimeout(120_000);
    await mismaSuerte(page); await page.clock.install({ time: 0 }); await abrir(page);
    await page.getByRole("radio", { name: "De a dos" }).check();
    await expect(page.getByText("naranjo, con L")).toBeVisible();
    // Con el reloj quieto solo pasa el tiempo que se le da: si corriera solo, un equipo ocupado jugaría otra partida y una de cada veinte no termina a tiempo.
    await page.clock.pauseAt(120_000);
    await page.getByRole("button", { name: "Empezar" }).click();
    for (let i = 0; i < 260 && !/^Gana (turquesa|naranjo)$/.test((await estado(page).textContent())!); i++) {
        await page.keyboard.down("KeyA"); if (i % 3 === 0) await page.keyboard.down("KeyL");
        await page.clock.runFor(700); await page.keyboard.up("KeyA"); await page.clock.runFor(330); await page.keyboard.up("KeyL"); await page.clock.runFor(200);
    }
    await expect(estado(page)).toHaveText(/^Gana (turquesa|naranjo)$/);
    await expect(page.locator(".vo-final")).toContainText(/5 a [0-4]/);
    // Al salir de la pantalla completa y volver a jugar a solas, parte de cero.
    await page.getByRole("button", { name: "Salir de pantalla completa" }).click();
    await expect(page.locator("html")).not.toHaveAttribute("data-crece");
    await page.getByRole("radio", { name: "A solas" }).check();
    await expect(page.getByRole("button", { name: "Empezar" })).toBeVisible();
});

test.describe("en el teléfono", () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    test("ocupa la pantalla, se juega con un dedo y se puede salir", async ({ page }) => {
        await abrir(page);
        await page.getByRole("button", { name: "Empezar" }).tap();
        await expect(page.locator("html")).not.toHaveAttribute("data-crece");
        const caja = await cielo(page).boundingBox();
        expect([Math.round(caja!.width), Math.round(caja!.height)]).toEqual([390, 844]);
        await expect(estado(page)).toHaveText("Ola 1", { timeout: 6000 });
        await cielo(page).dispatchEvent("pointerdown", { pointerId: 5, pointerType: "touch", clientX: 200, clientY: 500, button: 0, bubbles: true });
        await page.getByRole("button", { name: "Pausa", exact: true }).tap();
        await expect(estado(page)).toHaveText("En pausa");
        await page.getByRole("button", { name: "Salir de pantalla completa" }).tap();
        await expect.poll(async () => (await cielo(page).boundingBox())!.height).toBeLessThan(400);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    });
});
