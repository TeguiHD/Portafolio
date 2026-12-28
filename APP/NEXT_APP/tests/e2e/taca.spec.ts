import { expect, test, type Page } from "@playwright/test";
import { salas } from "./sala-de-prueba";

/** Taca-taca en la página: contra el bot, de a dos, por enlace (con la sala real del Worker, en memoria) y en el teléfono. */
const RUTA = "/juegos/taca-taca";
const mesa = (p: Page) => p.getByRole("group", { name: /^Mesa/ });
const estado = (p: Page) => p.locator(".pt-estado");
async function abrir(p: Page, busca = "") { await p.goto(RUTA + busca); await expect(p.getByRole("group", { name: "Cómo jugar" })).toBeVisible(); }
/** El centro de la mesa, sin las esquinas (ahí asoman los adornos de la temporada): dos fotos distintas quieren decir que algo se movió. */
const foto = async (p: Page) => { const c = (await mesa(p).boundingBox())!; return (await p.screenshot({ clip: { x: c.x + c.width * 0.15, y: c.y + c.height * 0.15, width: c.width * 0.7, height: c.height * 0.7 } })).toString("base64"); };

test("contra el bot: empieza, las teclas no mueven la página, se pausa y sigue", async ({ page }) => {
    const fallas: string[] = []; page.on("pageerror", (e) => fallas.push(e.message));
    await abrir(page);
    await page.getByRole("button", { name: "Empezar" }).click();
    await expect(estado(page)).toHaveText("En juego");
    await expect(mesa(page)).toBeFocused();
    await page.waitForTimeout(400);
    const y = await page.evaluate(() => scrollY);
    for (const t of ["Space", "ArrowDown", "ArrowUp", "KeyW"]) { await page.keyboard.down(t); await page.waitForTimeout(120); await page.keyboard.up(t); }
    expect(await page.evaluate(() => scrollY)).toBe(y);
    await page.keyboard.press("KeyP");
    await expect(estado(page)).toHaveText("En pausa");
    // En pausa no se dibuja nada nuevo.
    await page.waitForTimeout(300); const quieta = await foto(page); await page.waitForTimeout(500); expect(await foto(page)).toBe(quieta);
    await page.getByRole("button", { name: "Seguir" }).click();
    await expect(estado(page)).toHaveText("En juego");
    await page.waitForTimeout(900); expect(await foto(page)).not.toBe(quieta);
    // Al salir de la mesa con el teclado, se pausa sola.
    await page.getByRole("checkbox", { name: "Sonido" }).focus();
    await expect(estado(page)).toHaveText("En pausa");
    expect(fallas).toEqual([]);
});

test("un toque dado antes de que la página responda no se pierde", async ({ page }) => {
    // Los programas de la página se demoran: el botón ya se ve, y nada lo escucha todavía.
    let soltar = () => {}; const demora = new Promise<void>((r) => { soltar = r; });
    await page.route("**/_next/static/**/*.js*", async (r) => { await demora; await r.continue(); });
    await page.goto(RUTA, { waitUntil: "commit" });
    await page.getByRole("button", { name: "Empezar" }).click();
    await expect(estado(page)).not.toHaveText("En juego");
    soltar();
    await expect(estado(page)).toHaveText("En juego", { timeout: 15_000 });
});

test("el mouse lleva las barras: arriba y abajo se ven en lugares distintos", async ({ page }) => {
    await abrir(page);
    await page.getByRole("radio", { name: "De a dos", exact: true }).check();
    await page.getByRole("radio", { name: "Contra el bot" }).check();
    await page.getByRole("button", { name: "Empezar" }).click();
    const c = (await mesa(page).boundingBox())!, en = async (y: number) => { await page.mouse.move(c.x + c.width / 2, c.y + c.height * y); await page.waitForTimeout(260); return foto(page); };
    // Durante el saque la bola está quieta: lo único que se mueve son las barras.
    const arriba = await en(0.2), abajo = await en(0.8);
    expect(arriba).not.toBe(abajo);
});

test("un partido completo: termina a los cinco, lo dice, lo cuenta en el marcador y ofrece la revancha", async ({ page }) => {
    // Siempre el mismo partido (el de esta semilla dura menos de cuatro minutos), con el reloj adelantado y sin dibujar: aquí se prueba el resultado.
    await page.addInitScript(() => {
        crypto.getRandomValues = <T extends ArrayBufferView | null>(a: T) => { if (a) new Uint8Array(a.buffer, a.byteOffset, a.byteLength).fill(0).set([4]); return a; };
        const nada = () => {}; Object.assign(WebGL2RenderingContext.prototype, { drawArrays: nada, drawElements: nada, drawArraysInstanced: nada, drawElementsInstanced: nada });
    });
    await page.clock.install();
    await abrir(page);
    await page.getByRole("radio", { name: "Difícil" }).check();
    await page.getByRole("button", { name: "Empezar" }).click();
    // Sin tocar nada, el bot difícil gana.
    // Cada salto alcanza para un cuadro, y cada cuadro avanza a lo más un cuarto de segundo de juego.
    for (let i = 0; i < 1600 && (i % 20 || (await estado(page).textContent()) !== "Perdiste"); i++) await page.clock.fastForward(250);
    await expect(estado(page)).toHaveText("Perdiste");
    await expect(page.locator(".pt-anuncio")).toHaveText(/^Terminó\. Perdiste 5 a \d\.$/);
    await expect(page.locator(".pi-cuenta div", { hasText: "Perdidos" }).locator("dd")).toHaveText("1");
    await page.getByRole("button", { name: "La revancha" }).click();
    await expect(estado(page)).toHaveText("En juego");
    await page.clock.runFor(200);
    await expect(page.locator(".pi-tanteo b").last()).toHaveText("0");
    // Perdida la revancha también, se invita a una persona: queda lista la sala y el foco en su botón.
    for (let i = 0; i < 1600 && (i % 20 || (await estado(page).textContent()) !== "Perdiste"); i++) await page.clock.fastForward(250);
    await page.getByRole("button", { name: "Invitar a alguien" }).click(); await page.clock.runFor(200);
    await expect(page.getByRole("radio", { name: "Por enlace" })).toBeChecked();
    await expect(page.getByRole("button", { name: "Crear la sala aquí" })).toBeFocused();
    await expect(page.getByRole("button", { name: "Invitar a alguien" })).toHaveCount(0);
});

test("el nivel y el sonido quedan guardados", async ({ page }) => {
    await abrir(page);
    await page.getByRole("radio", { name: "Medio" }).check();
    await page.getByRole("checkbox", { name: "Sonido" }).uncheck();
    await page.reload();
    await expect(page.getByRole("radio", { name: "Medio" })).toBeChecked();
    await expect(page.getByRole("checkbox", { name: "Sonido" })).not.toBeChecked();
});

test("por enlace: dos personas entran a la misma sala y juegan el mismo partido", async ({ browser }) => {
    test.slow();
    const sentar = salas("taca-taca"), a = await browser.newContext(), b = await browser.newContext();
    await sentar(a); await sentar(b);
    const uno = await a.newPage(), dos = await b.newPage();
    await abrir(uno);
    await uno.getByRole("radio", { name: "Por enlace" }).check();
    await uno.getByRole("button", { name: "Crear una sala" }).click();
    await expect(estado(uno)).toHaveText("Comparte el enlace y espera a que llegue");
    await expect(uno).toHaveURL(/\?sala=[2-9A-HJKMNP-Z]{6}$/);
    await abrir(dos, new URL(uno.url()).search);
    await dos.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect(estado(dos)).toHaveText("Adentro. Falta que empiece quien creó la sala");
    await expect(estado(uno)).toHaveText("Ya pueden empezar");
    await uno.getByRole("button", { name: "Empezar" }).click();
    await expect(estado(dos)).toHaveText("En juego");
    // Los tanteos calzan, cada uno mirado desde su lado.
    const tanteo = (p: Page) => p.locator(".pi-tanteo b").allTextContents();
    await expect.poll(async () => (await tanteo(uno)).join() === (await tanteo(dos)).reverse().join()).toBe(true);
    await a.close();
    await expect(estado(dos)).toHaveText("Quien creó la sala perdió la conexión", { timeout: 20_000 });
    await b.close();
});

test("sin WebGL 2 lo dice, y el resto de la página sigue", async ({ page }) => {
    await page.addInitScript(() => { const o = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, t: string, ...r: unknown[]) { return t === "webgl2" ? null : (o as (...a: unknown[]) => unknown).call(this, t, ...r); } as typeof o; });
    await abrir(page);
    await expect(estado(page)).toHaveText("Este navegador no puede dibujar la mesa en 3D");
    await expect(page.getByRole("button", { name: "Empezar" })).toHaveCount(0);
});

for (const [nombre, viewport] of [["parado", { width: 360, height: 740 }], ["acostado", { width: 740, height: 360 }]] as const) {
    test(`teléfono ${nombre}: la mesa llena la pantalla, se juega con los dedos y se puede salir`, async ({ browser }) => {
        const ctx = await browser.newContext({ viewport, hasTouch: true, isMobile: true }), page = await ctx.newPage();
        await abrir(page);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
        await page.getByRole("button", { name: "Empezar" }).tap();
        await expect(estado(page)).toHaveText("En juego");
        await expect(page.locator("html")).not.toHaveAttribute("data-crece");
        const caja = (await mesa(page).boundingBox())!;
        expect([Math.round(caja.width), Math.round(caja.height)]).toEqual([viewport.width, viewport.height]);
        for (const b of ["Pegar", "Pausa"]) {
            const c = (await page.getByRole("button", { name: b, exact: true }).boundingBox())!;
            expect(Math.min(c.width, c.height), b).toBeGreaterThanOrEqual(44);
            expect(c.x >= 0 && c.y >= 0 && c.x + c.width <= viewport.width && c.y + c.height <= viewport.height, b).toBe(true);
        }
        await page.getByRole("button", { name: "Pausa", exact: true }).tap();
        await expect(page.getByRole("button", { name: "Seguir" })).toBeVisible();
        await page.getByRole("button", { name: "Salir", exact: true }).tap();
        await expect.poll(async () => (await mesa(page).boundingBox())!.width).toBeLessThan(viewport.width);
        await ctx.close();
    });
}
