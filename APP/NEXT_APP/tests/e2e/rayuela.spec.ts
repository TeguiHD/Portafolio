import { expect, test, type Page } from "@playwright/test";
import { salas } from "./sala-de-prueba";

/** La rayuela en la página: se toma el tejo, se suelta y se turna. La física, las reglas y el bot se prueban en rayuela-logica.spec.ts. */
const cancha = (page: Page) => page.getByRole("group", { name: /^Cancha de rayuela/ });
const tiros = async (page: Page) => Number(await cancha(page).getAttribute("data-tiros"));
const estado = (page: Page) => page.locator(".pt-estado");
const quieta = (page: Page) => expect(page.locator("html")).not.toHaveAttribute("data-crece");
async function abrir(page: Page, modo?: string) {
    await page.goto("/juegos/rayuela");
    if (modo) await page.getByRole("radio", { name: modo, exact: true }).check({ force: true });
    await page.getByRole("button", { name: "Empezar", exact: true }).click();
    await expect(cancha(page)).toHaveAttribute("data-momento", "jugando"); await quieta(page);
}
/** Un tiro con el teclado: se sostiene lo justo para que el pulso se afirme. */
async function tirar(page: Page) { await cancha(page).focus(); await page.keyboard.down("Space"); await page.waitForTimeout(500); await page.keyboard.up("Space"); }

test("contra el bot: se lanza con el teclado, el bot responde y se cuenta el tiro", async ({ page }) => {
    test.setTimeout(120_000);
    const errores: string[] = []; page.on("pageerror", (e) => errores.push(e.message));
    await abrir(page); await expect(cancha(page)).toBeFocused(); await expect(estado(page)).toHaveText("Te toca lanzar");
    // Un toque corto devuelve el tejo a la mano. Apretar y soltar salen juntos: `press` espera la respuesta y con el 3D sin
    // tarjeta de video eso ya es sostener.
    await Promise.all([page.keyboard.down("Space"), page.keyboard.up("Space")]); await page.waitForTimeout(400); expect(await tiros(page)).toBe(0); await expect(cancha(page)).toHaveAttribute("data-fase", "apunta");
    await tirar(page); await expect(cancha(page)).toHaveAttribute("data-fase", "vuela");
    await expect.poll(() => tiros(page), { timeout: 30_000 }).toBe(1);
    await expect(page.locator(".pt-nota[aria-live]")).not.toBeEmpty();
    await expect.poll(() => tiros(page), { timeout: 60_000 }).toBeGreaterThan(1);
    expect(errores).toEqual([]);
});

test("con el mouse: se toma, se lleva la marca y al soltar sale; un clic solo no gasta el tejo", async ({ page }) => {
    test.setTimeout(90_000);
    await abrir(page, "De a dos"); await expect(estado(page)).toHaveText("Lanza el jugador 1");
    const b = (await cancha(page).boundingBox())!, cx = b.x + b.width / 2, cy = b.y + b.height * 0.6;
    await page.mouse.move(cx, cy); await Promise.all([page.mouse.down(), page.mouse.up()]); await page.waitForTimeout(400);
    expect(await tiros(page)).toBe(0); await expect(cancha(page)).toHaveAttribute("data-fase", "apunta");
    await page.mouse.down(); await page.mouse.move(cx + 40, cy - 30, { steps: 8 }); await page.waitForTimeout(350); await page.mouse.up();
    await expect.poll(() => tiros(page), { timeout: 30_000 }).toBe(1);
    await expect(estado(page)).toHaveText("Lanza el jugador 2", { timeout: 15_000 });
});

test("la altura se elige con 1, 2 y 3, y Escape suelta el tejo sin lanzarlo", async ({ page }) => {
    await abrir(page, "De a dos");
    for (const [tecla, nombre] of [["1", "Rasante"], ["3", "Globo"], ["2", "Normal"]] as const) { await page.keyboard.press(tecla); await expect(page.getByRole("radio", { name: nombre })).toBeChecked(); }
    await page.keyboard.down("Space"); await page.waitForTimeout(300); await page.keyboard.press("Escape"); await page.keyboard.up("Space"); await page.waitForTimeout(400);
    expect(await tiros(page)).toBe(0); await expect(cancha(page)).toHaveAttribute("data-llena", "");
});

test("el partido a medias se sigue después de recargar", async ({ page }) => {
    test.setTimeout(90_000);
    await abrir(page, "De a dos"); await tirar(page); await expect.poll(() => tiros(page), { timeout: 30_000 }).toBe(1);
    await page.reload(); await page.getByRole("button", { name: "Seguir donde quedaste" }).click();
    await expect(cancha(page)).toHaveAttribute("data-momento", "jugando"); expect(await tiros(page)).toBe(1); await expect(estado(page)).toHaveText("Lanza el jugador 2");
});

test("con menos movimiento también se juega", async ({ browser }) => {
    test.setTimeout(90_000);
    const ctx = await browser.newContext({ reducedMotion: "reduce" }), page = await ctx.newPage();
    await abrir(page, "De a dos"); await tirar(page); await expect.poll(() => tiros(page), { timeout: 30_000 }).toBe(1);
    await ctx.close();
});

test("sin WebGL 2 lo dice y no queda un botón que no hace nada", async ({ page }) => {
    await page.addInitScript(() => { const o = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, t: string, ...r: unknown[]) { return t === "webgl2" ? null : (o as (...a: unknown[]) => unknown).call(this, t, ...r); } as typeof o; });
    await page.goto("/juegos/rayuela");
    await expect(page.getByRole("button", { name: "Reintentar" })).toBeVisible(); await expect(page.getByRole("button", { name: "Empezar", exact: true })).toHaveCount(0);
});

for (const [nombre, ancho, alto] of [["parado", 390, 844], ["acostado", 844, 390], ["chico", 320, 568]] as const) {
    test(`teléfono ${nombre}: la cancha llena la pantalla, se lanza con el dedo y se puede salir`, async ({ browser }) => {
        test.setTimeout(90_000);
        const ctx = await browser.newContext({ viewport: { width: ancho, height: alto }, hasTouch: true, isMobile: true }), page = await ctx.newPage();
        await page.goto("/juegos/rayuela"); expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(ancho);
        await page.getByRole("radio", { name: "De a dos", exact: true }).check({ force: true }); await page.getByRole("button", { name: "Empezar", exact: true }).tap();
        const c = cancha(page); await expect(c).toHaveAttribute("data-llena", ""); await quieta(page);
        const b = (await c.boundingBox())!; expect([Math.round(b.width), Math.round(b.height)]).toEqual([ancho, alto]);
        for (const s of [...(await page.locator(".ra-alturas label").all()), page.getByRole("button", { name: "Salir de pantalla completa" })]) {
            const q = (await s.boundingBox())!; expect(q.x).toBeGreaterThanOrEqual(0); expect(q.x + q.width).toBeLessThanOrEqual(ancho); expect(q.y + q.height).toBeLessThanOrEqual(alto); expect(Math.min(q.width, q.height)).toBeGreaterThanOrEqual(43);
        }
        const cdp = await ctx.newCDPSession(page), toque = (type: "touchStart" | "touchMove" | "touchEnd", x?: number, y?: number) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: x === undefined ? [] : [{ x, y: y! }] });
        await toque("touchStart", ancho / 2, alto * 0.6); for (let i = 1; i <= 6; i++) await toque("touchMove", ancho / 2 + i * 4, alto * 0.6 - i * 3); await page.waitForTimeout(350); await toque("touchEnd");
        await expect.poll(() => tiros(page), { timeout: 30_000 }).toBe(1);
        await page.getByRole("button", { name: "Salir de pantalla completa" }).tap(); await expect(c).not.toHaveAttribute("data-llena", "");
        await ctx.close();
    });
}

test("por enlace: los dos ven el mismo tiro, la misma cancha y se turnan", async ({ browser }) => {
    test.setTimeout(150_000);
    // Ventanas chicas: sin tarjeta de video, dos canchas 3D a tamaño completo no alcanzan a dibujarse a tiempo.
    const viewport = { width: 480, height: 400 }, sentar = salas("rayuela"), a = await browser.newContext({ viewport }), b = await browser.newContext({ viewport }); await sentar(a); await sentar(b);
    const uno = await a.newPage(), dos = await b.newPage();
    await uno.goto("/juegos/rayuela"); await uno.getByRole("radio", { name: "Por enlace" }).check({ force: true }); await uno.getByRole("button", { name: "Crear una sala" }).click();
    const codigo = (await uno.locator(".pt-codigo output").innerText()).replace(/\s/g, "");
    await dos.goto(`/juegos/rayuela?sala=${codigo}`); await dos.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect(estado(uno)).toHaveText("Ya pueden empezar", { timeout: 15_000 });
    await uno.getByRole("button", { name: "Empezar", exact: true }).click();
    await expect(cancha(dos)).toHaveAttribute("data-momento", "jugando", { timeout: 15_000 }); await quieta(uno); await quieta(dos);
    await expect(estado(dos)).toHaveText("Lanza tu rival");
    // Una mano completa: cuatro tejos, cada quien los suyos.
    const tiraron = new Set<string>(), puntos = (p: Page) => p.locator(".ra-tanteo b").allInnerTexts();
    for (let n = 0; n < 4; n++) {
        const turno = await cancha(uno).getAttribute("data-turno"), quien = turno === "0" ? uno : dos;
        await expect(estado(quien)).toHaveText("Te toca lanzar", { timeout: 30_000 }); await tirar(quien); tiraron.add(turno!);
        for (const p of [uno, dos]) await expect.poll(() => tiros(p), { timeout: 45_000 }).toBe(n + 1);
        await expect(cancha(dos)).toHaveAttribute("data-turno", (await cancha(uno).getAttribute("data-turno"))!);
        await expect.poll(async () => (await puntos(dos)).join()).toBe((await puntos(uno)).join());
    }
    expect(tiraron.size).toBe(2);
    await a.close(); await b.close();
});
