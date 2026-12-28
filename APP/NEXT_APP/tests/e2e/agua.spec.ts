import { expect, test, type Page } from "@playwright/test";
import { salas } from "./sala-de-prueba";

/** Guerra de agua en la página: contra bots, por enlace (con la sala real del Worker, en memoria), con mouse y con los dedos. */
const RUTA = "/juegos/guerra-de-agua";
const pasaje = (p: Page) => p.getByRole("group", { name: /^Pasaje/ });
const estado = (p: Page) => p.locator(".pt-estado");
const reloj = (p: Page) => p.locator(".pi-tanteo time");
const segundos = async (p: Page) => { const [m, s] = (await reloj(p).textContent())!.split(":").map(Number); return m! * 60 + s!; };
async function abrir(p: Page, busca = "") { await p.goto(RUTA + busca); await expect(p.getByRole("group", { name: "Cómo jugar" })).toBeVisible(); }

test("contra bots: empieza, corre el reloj, las teclas no mueven la página y se puede pausar", async ({ page }) => {
    const errores: string[] = []; page.on("pageerror", (e) => errores.push(e.message));
    await abrir(page);
    await page.getByRole("button", { name: "Empezar" }).click();
    await expect(estado(page)).toHaveText("En juego");
    await expect(pasaje(page)).toBeFocused();
    await expect(page.locator("html[data-crece]")).toHaveCount(0);
    const y = await page.evaluate(() => scrollY);
    for (const t of ["Space", "ArrowDown", "KeyE"]) { await page.keyboard.down(t); await page.waitForTimeout(120); await page.keyboard.up(t); }
    expect(await page.evaluate(() => scrollY)).toBe(y);
    await expect.poll(() => segundos(page), { timeout: 12_000 }).toBeLessThan(119);
    await page.keyboard.press("KeyP");
    await expect(estado(page)).toHaveText("En pausa");
    const parado = await reloj(page).textContent();
    await page.waitForTimeout(1300);
    await expect(reloj(page)).toHaveText(parado!);
    await page.getByRole("button", { name: "Seguir" }).click();
    await expect(estado(page)).toHaveText("En juego");
    await page.getByRole("checkbox", { name: "Sonido" }).focus();
    await expect(estado(page)).toHaveText("En pausa");
    expect(errores).toEqual([]);
});

test("una guerra completa: termina, lo dice, muestra quién mojó más y ofrece la revancha", async ({ page }) => {
    test.setTimeout(120_000);
    await page.clock.install();
    await abrir(page);
    await page.getByRole("radio", { name: "Difícil" }).check();
    await page.getByRole("button", { name: "Empezar" }).click();
    // De a un cuarto de segundo por cuadro: el juego se pone al día y la escena se dibuja una sola vez.
    for (let i = 0; i < 1000 && (i % 20 || !/^(Ganaron|Perdieron)$/.test((await estado(page).textContent())!)); i++) await page.clock.fastForward(250);
    await expect(estado(page)).toHaveText(/^(Ganaron|Perdieron)$/);
    const gano = (await estado(page).textContent()) === "Ganaron";
    await expect(page.locator(".pt-anuncio")).toHaveText(/^Terminó\. (Ganaste|Perdiste) \d+ a \d+\.$/);
    await expect(page.locator(".pi-cuenta div", { hasText: gano ? "Ganadas" : "Perdidas" }).locator("dd")).toHaveText("1");
    await expect(page.locator(".ga-tabla li")).toHaveCount(3);
    await expect(page.getByRole("button", { name: "Invitar a alguien" })).toBeVisible();
    await page.getByRole("button", { name: "La revancha" }).click();
    await expect(estado(page)).toHaveText("En juego");
    await expect(page.locator(".pi-tanteo b").first()).toHaveText("0");
});

test("el nivel y el sonido quedan guardados", async ({ page }) => {
    await abrir(page);
    await page.getByRole("radio", { name: "Medio" }).check();
    await page.getByRole("checkbox", { name: "Sonido" }).uncheck();
    await page.reload();
    await expect(page.getByRole("radio", { name: "Medio" })).toBeChecked();
    await expect(page.getByRole("checkbox", { name: "Sonido" })).not.toBeChecked();
});

test("por enlace: tres personas entran a la misma sala, y los puestos libres los juegan bots", async ({ browser }) => {
    test.setTimeout(90_000);
    const sentar = salas("guerra-de-agua"), ctx = await Promise.all([1, 2, 3].map(() => browser.newContext())), [uno, dos, tres] = await Promise.all(ctx.map(async (c) => { await sentar(c); return c.newPage(); })) as [Page, Page, Page];
    await abrir(uno);
    await uno.getByRole("radio", { name: "Por enlace" }).check();
    await uno.getByRole("button", { name: "Crear una sala" }).click();
    await expect(estado(uno)).toHaveText("Comparte el enlace y espera a que lleguen");
    const busca = new URL(uno.url()).search;
    for (const p of [dos, tres]) { await abrir(p, busca); await p.getByRole("button", { name: "Entrar", exact: true }).click(); await expect(estado(p)).toHaveText("Adentro. Falta que empiece quien creó la sala"); }
    await expect(uno.getByText("Son 3. Los puestos libres los juegan bots.")).toBeVisible();
    await uno.getByRole("button", { name: "Empezar" }).click();
    for (const p of [dos, tres]) { await expect(estado(p)).toHaveText("En juego"); await expect.poll(() => segundos(p), { timeout: 15_000 }).toBeLessThan(118); }
    expect(Math.abs((await segundos(uno)) - (await segundos(dos)))).toBeLessThanOrEqual(1);
    // Quien llega segundo juega en el otro equipo: su marcador es el espejo.
    const [a, b] = await uno.locator(".pi-tanteo b").allTextContents(), espejo = async () => (await dos.locator(".pi-tanteo b").allTextContents()).map(Number);
    await expect.poll(async () => { const [c, d] = await espejo(); return c! >= Number(b) && d! >= Number(a); }).toBe(true);
    // Si alguien se va, sigue un bot en su lugar; si se va quien lleva el partido, los demás se enteran.
    await ctx[2]!.close(); const antes = await segundos(dos);
    await expect.poll(() => segundos(dos), { timeout: 15_000 }).toBeLessThan(antes);
    await ctx[0]!.close();
    await expect(estado(dos)).toHaveText("Quien creó la sala perdió la conexión", { timeout: 20_000 });
    await ctx[1]!.close();
});

for (const [nombre, viewport] of [["parado", { width: 360, height: 740 }], ["acostado", { width: 740, height: 360 }]] as const) {
    test(`teléfono ${nombre}: el pasaje llena la pantalla, cada dedo hace lo suyo y se puede salir`, async ({ browser }) => {
        const ctx = await browser.newContext({ viewport, hasTouch: true, isMobile: true }), page = await ctx.newPage();
        await abrir(page);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
        await page.getByRole("button", { name: "Empezar" }).tap();
        await expect(estado(page)).toHaveText("En juego");
        await expect(page.locator("html[data-crece]")).toHaveCount(0);
        const caja = (await pasaje(page).boundingBox())!;
        expect([Math.round(caja.width), Math.round(caja.height)]).toEqual([viewport.width, viewport.height]);
        for (const b of ["Tirar un globo", "Pausa"]) {
            const c = (await page.getByRole("button", { name: b, exact: true }).boundingBox())!;
            expect(Math.min(c.width, c.height), b).toBeGreaterThanOrEqual(44);
            expect(c.x >= 0 && c.y >= 0 && c.x + c.width <= viewport.width && c.y + c.height <= viewport.height, b).toBe(true);
        }
        // Un dedo en cada mitad: aparecen las dos palancas, y al levantar se van.
        const cdp = await ctx.newCDPSession(page), I = { x: viewport.width * 0.25, y: viewport.height * 0.6, id: 1 }, D = { x: viewport.width * 0.65, y: viewport.height * 0.5, id: 2 };
        await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [I, D] });
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ ...I, x: I.x + 40 }, { ...D, y: D.y - 40 }] });
        await expect(page.locator('.ga-palanca[data-ve="si"]')).toHaveCount(2);
        await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        await expect(page.locator('.ga-palanca[data-ve="si"]')).toHaveCount(0);
        await page.getByRole("button", { name: "Pausa", exact: true }).tap();
        await expect(page.getByRole("button", { name: "Seguir" })).toBeVisible();
        await page.getByRole("button", { name: "Salir", exact: true }).tap();
        await expect.poll(async () => (await pasaje(page).boundingBox())!.width).toBeLessThan(viewport.width);
        await ctx.close();
    });
}

test("con movimiento reducido también se juega", async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: "reduce" }), page = await ctx.newPage();
    await abrir(page); await page.getByRole("button", { name: "Empezar" }).click();
    await expect.poll(() => segundos(page), { timeout: 15_000 }).toBeLessThan(119);
    await ctx.close();
});
