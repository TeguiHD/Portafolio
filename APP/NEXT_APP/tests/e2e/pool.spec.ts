import { expect, test, type Page } from "@playwright/test";
import { salas } from "./sala-de-prueba";

/** El pool en la página: se apunta, se pega y se turna. La física, las reglas y el bot se prueban en pool-logica.spec.ts. */
const tablero = (page: Page) => page.getByRole("group", { name: /^Mesa de pool/ });
const tiros = async (page: Page) => Number(await tablero(page).getAttribute("data-tiros"));
async function abrir(page: Page, modo?: string) {
    await page.goto("/juegos/pool");
    if (modo) await page.getByRole("radio", { name: modo, exact: true }).check();
    await page.getByRole("button", { name: "Empezar", exact: true }).click();
    await expect(tablero(page)).toHaveAttribute("data-momento", "jugando");
}

test("contra el bot: se saca con el teclado, la mesa se mueve y el bot responde", async ({ page }) => {
    test.setTimeout(240_000);
    const errores: string[] = []; page.on("pageerror", (e) => errores.push(e.message));
    await abrir(page);
    await expect(tablero(page)).toBeFocused(); await expect(page.locator(".pt-estado")).toHaveText("Te toca: el saque");
    await page.evaluate(() => { const e = document.querySelector(".pt-estado")!, pasos = [e.textContent!]; Object.assign(window, { pasos }); new MutationObserver(() => pasos.push(e.textContent!)).observe(e, { childList: true, characterData: true, subtree: true }); });
    for (let i = 0; i < 9; i++) await page.keyboard.press("ArrowUp");
    await expect(page.getByRole("slider", { name: "Fuerza" })).toHaveAttribute("aria-valuenow", "90");
    await page.keyboard.press("Space");
    await expect.poll(() => tiros(page), { timeout: 60_000 }).toBeGreaterThan(0);
    // Se tira suave hasta que le toque al bot, y el bot juega solo. Basta con que tire una vez: si está fino puede encadenar varios.
    const estado = page.locator(".pt-estado"), delBot = () => page.evaluate(() => (window as unknown as { pasos: string[] }).pasos.join(" → ").includes("Tira el bot → La mesa está en movimiento"));
    // Con estos tiros a ciegas puede caer la 8 antes de tiempo: se pierde sin que el bot alcance a tirar, y se pide la revancha.
    for (let i = 0; i < 10; i++) {
        await expect.poll(async () => (await delBot()) || /^(Te toca|Ganaste|Perdiste)/.test(await estado.innerText()), { timeout: 60_000 }).toBe(true);
        if (await delBot()) break;
        if (!/^Te toca/.test(await estado.innerText())) {
            await page.getByRole("button", { name: "La revancha" }).click();
            await expect(tablero(page)).toHaveAttribute("data-momento", "jugando"); continue;
        }
        const n = await tiros(page); await page.keyboard.press("ArrowLeft"); await page.keyboard.press("Space"); await expect.poll(() => tiros(page), { timeout: 60_000 }).toBeGreaterThan(n);
    }
    expect(await delBot()).toBe(true); await expect.poll(() => tiros(page), { timeout: 60_000 }).toBeGreaterThan(0);
    expect(errores).toEqual([]);
});

test("con el mouse: se apunta, se arrastra hacia atrás y al soltar pega; un clic solo no gasta el tiro", async ({ page }) => {
    test.setTimeout(90_000);
    await abrir(page, "De a dos");
    const b = (await tablero(page).boundingBox())!, cx = b.x + b.width * 0.62, cy = b.y + b.height * 0.55;
    await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.up();
    await page.waitForTimeout(500); expect(await tiros(page)).toBe(0); await expect(page.locator(".pt-estado")).toHaveText("Tira el jugador 1: el saque");
    await page.mouse.down(); await page.mouse.move(cx - 60, cy, { steps: 4 }); await page.mouse.move(cx - 170, cy, { steps: 6 });
    expect(Number(await page.getByRole("slider", { name: "Fuerza" }).getAttribute("aria-valuenow"))).toBeGreaterThan(60);
    await page.mouse.up();
    await expect.poll(() => tiros(page), { timeout: 60_000 }).toBe(1);
});

test("el efecto y la vista desde el taco también van con el teclado", async ({ page }) => {
    await abrir(page, "De a dos");
    const efecto = page.getByRole("slider", { name: /^Efecto/ }); await expect(efecto).toHaveAttribute("aria-valuetext", "Al centro");
    await efecto.focus(); await page.keyboard.press("ArrowDown"); await page.keyboard.press("ArrowDown"); await page.keyboard.press("ArrowRight");
    await expect(efecto).toHaveAttribute("aria-valuetext", "abajo 40 %, derecha 20 %");
    await tablero(page).focus(); await page.keyboard.press("c");
    await expect(page.getByRole("button", { name: "Mirar desde el taco" })).toHaveAttribute("aria-pressed", "true");
});

test("la partida a medias se sigue después de recargar", async ({ page }) => {
    test.setTimeout(90_000);
    await abrir(page, "De a dos"); await page.keyboard.press("Space");
    await expect.poll(() => tiros(page), { timeout: 60_000 }).toBe(1);
    await page.reload(); await page.getByRole("button", { name: "Seguir donde quedaste" }).click();
    await expect(tablero(page)).toHaveAttribute("data-momento", "jugando"); expect(await tiros(page)).toBe(1);
});

test("sin WebGL 2 lo dice y no queda un botón que no hace nada", async ({ page }) => {
    await page.addInitScript(() => { const o = HTMLCanvasElement.prototype.getContext; (window as unknown as { original: typeof o }).original = o; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, t: string, ...r: unknown[]) { return t === "webgl2" ? null : (o as (...a: unknown[]) => unknown).call(this, t, ...r); } as typeof o; });
    await page.goto("/juegos/pool");
    await expect(page.getByText("No se pudo dibujar la mesa en 3D")).toBeVisible();
    await expect(page.getByRole("button", { name: "Empezar", exact: true })).toHaveCount(0);
    // Si fue algo pasajero, al reintentar se dibuja y se puede jugar.
    await page.evaluate(() => { delete (HTMLCanvasElement.prototype as { getContext?: unknown }).getContext; HTMLCanvasElement.prototype.getContext = (window as unknown as { original: typeof HTMLCanvasElement.prototype.getContext }).original; });
    await page.getByRole("button", { name: "Reintentar" }).click();
    await expect(page.getByRole("button", { name: "Empezar", exact: true })).toBeVisible(); await expect(page.getByText("No se pudo dibujar la mesa en 3D")).toHaveCount(0);
});

for (const [nombre, ancho, alto] of [["parado", 390, 844], ["acostado", 844, 390], ["chico", 320, 568]] as const) {
    test(`teléfono ${nombre}: la mesa llena la pantalla, se juega con el dedo y se puede salir`, async ({ browser }) => {
        test.setTimeout(90_000);
        const ctx = await browser.newContext({ viewport: { width: ancho, height: alto }, hasTouch: true, isMobile: true }), page = await ctx.newPage();
        await page.goto("/juegos/pool"); expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(ancho);
        await page.getByRole("radio", { name: "De a dos", exact: true }).check(); await page.getByRole("button", { name: "Empezar", exact: true }).tap();
        const t = tablero(page); await expect(t).toHaveAttribute("data-llena", ""); await expect(page.locator("html[data-crece]")).toHaveCount(0); const b = (await t.boundingBox())!; expect([Math.round(b.width), Math.round(b.height)]).toEqual([ancho, alto]);
        for (const s of [page.getByRole("slider", { name: "Fuerza" }), page.getByRole("slider", { name: /^Efecto/ }), page.getByRole("button", { name: "Mirar desde el taco" }), page.getByRole("button", { name: "Salir de pantalla completa" })]) {
            const q = (await s.boundingBox())!; expect(q.x).toBeGreaterThanOrEqual(0); expect(q.x + q.width).toBeLessThanOrEqual(ancho); expect(q.y + q.height).toBeLessThanOrEqual(alto); expect(Math.min(q.width, q.height)).toBeGreaterThanOrEqual(43);
        }
        const f = (await page.getByRole("slider", { name: "Fuerza" }).boundingBox())!, cdp = await ctx.newCDPSession(page), toque = (type: "touchStart" | "touchMove" | "touchEnd", x?: number, y?: number) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: x === undefined ? [] : [{ x, y: y! }] });
        await toque("touchStart", f.x + f.width / 2, f.y + 20); for (let i = 1; i <= 6; i++) await toque("touchMove", f.x + f.width / 2, f.y + 20 + i * f.height * 0.1); await toque("touchEnd");
        await expect.poll(() => tiros(page), { timeout: 60_000 }).toBe(1);
        await page.getByRole("button", { name: "Salir de pantalla completa" }).tap(); await expect(t).not.toHaveAttribute("data-llena", "");
        await ctx.close();
    });
}

test("por enlace: dos personas ven el mismo tiro y se turnan", async ({ browser }) => {
    test.setTimeout(150_000);
    const sentar = salas("pool"), a = await browser.newContext(), b = await browser.newContext(); await sentar(a); await sentar(b);
    const uno = await a.newPage(), dos = await b.newPage();
    await uno.goto("/juegos/pool"); await uno.getByRole("radio", { name: "Por enlace" }).check(); await uno.getByRole("button", { name: "Crear una sala" }).click();
    const codigo = (await uno.locator(".pt-codigo output").innerText()).replace(/\s/g, "");
    await dos.goto(`/juegos/pool?sala=${codigo}`); await dos.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect(uno.locator(".pt-estado")).toHaveText("Ya pueden empezar", { timeout: 15_000 });
    await uno.getByRole("button", { name: "Empezar", exact: true }).click();
    await expect(tablero(dos)).toHaveAttribute("data-momento", "jugando", { timeout: 15_000 });
    await expect(dos.locator(".pt-estado")).toHaveText("Tira tu rival");
    // Cada quien tira cuando le toca, hasta que los dos hayan tirado; siempre quedan de acuerdo en el tiro y en el turno.
    const tiraron = new Set<string>();
    for (let n = 0; n < 10 && tiraron.size < 2; n++) {
        const turno = await tablero(uno).getAttribute("data-turno"), quien = turno === "0" ? uno : dos;
        await expect(quien.locator(".pt-estado")).toHaveText(/^Te toca/, { timeout: 30_000 });
        await tablero(quien).focus(); await quien.keyboard.press("ArrowLeft"); await quien.keyboard.press("Space"); tiraron.add(turno!);
        for (const p of [uno, dos]) await expect.poll(() => tiros(p), { timeout: 60_000 }).toBe(n + 1);
        expect(await tablero(dos).getAttribute("data-turno")).toBe(await tablero(uno).getAttribute("data-turno"));
        const nota = (p: Page) => p.locator(".po-tanteo li[data-dentro]").count(); expect(await nota(dos)).toBe(await nota(uno));
    }
    expect(tiraron.size).toBe(2);
    await a.close(); await b.close();
});
