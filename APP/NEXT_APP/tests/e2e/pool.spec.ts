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
    await page.goto("/juegos/pool"); await expect(page.getByRole("button", { name: "Empezar", exact: true })).toBeVisible(); await expect(page.locator(".po-tanteo")).toBeHidden();
    await abrir(page); await expect(page.locator(".po-tanteo")).toBeVisible();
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
        const nota = (p: Page) => p.locator(".po-tanteo li[style]").count(); expect(await nota(dos)).toBe(await nota(uno));
    }
    expect(tiraron.size).toBe(2);
    await a.close(); await b.close();
});

/** Deja a medias una partida con estas bolas en la mesa (n: [x, y], en metros) y la retoma. Las demás ya entraron. */
async function retomar(page: Page, bolas: Record<number, [number, number]>) {
    const mesa = `S${JSON.stringify([0, 20, 0, 1, 0, 0, 0, ...Array.from({ length: 16 }, (_, n) => (bolas[n] ? [Math.round(bolas[n]![0] * 1e6), Math.round(bolas[n]![1] * 1e6), 0] : [1_296_000, 661_000, 3])).flat()])}`;
    await page.addInitScript((g) => localStorage.setItem("juegos:pool:partida", g), JSON.stringify({ v: 1, nivel: "facil", sonido: false, camara: "mesa", partida: { modo: "bot", mesa } }));
    await page.goto("/juegos/pool"); await page.getByRole("button", { name: "Seguir donde quedaste" }).click();
    await expect(tablero(page)).toHaveAttribute("data-momento", "jugando"); await page.waitForTimeout(1200);
}

test("el aro rodea a su bola y en la madera no quedan puntitos sueltos", async ({ page }) => {
    await page.setViewportSize({ width: 1900, height: 930 }); await retomar(page, { 0: [-0.3, 0.3], 5: [0.85, 0.38], 8: [-0.9, -0.4], 12: [-0.9, 0.4] });
    // El 27-12-2026 el aro iba en el paño y la bola un radio más arriba: en perspectiva parecía que la bola se había corrido.
    const r = await page.evaluate(async (png) => {
        const i = new Image(); i.src = `data:image/png;base64,${png}`; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const x = c.getContext("2d")!; x.drawImage(i, 0, 0);
        const W = c.width, H = c.height, d = x.getImageData(0, 0, W, H).data, en = (px: number, py: number) => { const k = (py * W + px) * 4; return [d[k]!, d[k + 1]!, d[k + 2]!] as const; };
        const caja = (vale: (r: number, g: number, b: number) => boolean, x0: number, y0: number, x1: number, y1: number) => { const l = [Infinity, Infinity, -Infinity, -Infinity]; for (let py = y0; py < y1; py++) for (let px = x0; px < x1; px++) if (vale(...en(px, py))) { l[0] = Math.min(l[0]!, px); l[1] = Math.min(l[1]!, py); l[2] = Math.max(l[2]!, px); l[3] = Math.max(l[3]!, py); } return l; };
        // A la derecha de la blanca solo hay una bola, la 5 (naranja), con su aro dorado.
        const bola = caja((r, g, b) => r > 170 && g < 0.62 * r && b < 0.45 * r, W >> 1, 200, Math.round(W * 0.8), H >> 1);
        const aro = caja((r, g, b) => r > 160 && g > 125 && b < 135 && r - b > 55 && g / r > 0.72, bola[0]! - 16, bola[1]! - 16, bola[2]! + 16, bola[3]! + 16);
        // Un punto suelto: claro, con todo oscuro a dos píxeles a la redonda. Había 49; solo aparecen con una tarjeta de video de verdad.
        let sueltos = 0; const luz = (px: number, py: number) => { const [r, g, b] = en(px, py); return (r + g + b) / 3; };
        for (let py = 100; py < H - 60; py++) for (let px = 100; px < W - 100; px++) { const v = luz(px, py); if (v < 95) continue; let solo = true; for (let k = -2; solo && k <= 2; k++) solo = luz(px + k, py - 2) < v * 0.62 && luz(px + k, py + 2) < v * 0.62 && luz(px - 2, py + k) < v * 0.62 && luz(px + 2, py + k) < v * 0.62; if (solo) sueltos++; }
        return { aro, bola, sueltos };
    }, (await page.screenshot()).toString("base64"));
    const centro = (l: number[]) => [(l[0]! + l[2]!) / 2, (l[1]! + l[3]!) / 2] as const, a = centro(r.aro), b = centro(r.bola);
    expect(r.bola[2]! - r.bola[0]!, JSON.stringify(r)).toBeGreaterThan(12); expect(r.aro[2]! - r.aro[0]!, JSON.stringify(r)).toBeGreaterThan(1.3 * (r.bola[2]! - r.bola[0]!));
    expect(Math.hypot(a[0] - b[0], a[1] - b[1]), JSON.stringify(r)).toBeLessThan(2.6);
    expect(r.sueltos).toBeLessThan(4);
});

test("el tanteo dice qué le queda a cada uno, y a quien ya metió las suyas, que va por la 8", async ({ page }) => {
    await retomar(page, { 0: [-0.3, 0.3], 8: [0.85, 0.38], 12: [-0.9, 0.4], 14: [-0.9, -0.4] });
    const [yo, bot] = [page.locator(".po-tanteo > div").nth(0), page.locator(".po-tanteo > div").nth(1)];
    await expect(yo).toContainText("vas por la 8"); await expect(yo.locator("li")).toHaveCount(1); await expect(yo).toHaveAttribute("data-turno", "true");
    await expect(bot).toContainText("rayadas"); await expect(bot.locator("li")).toHaveCount(7); await expect(bot.locator("li[style]")).toHaveCount(2);
    const [a, b] = [(await yo.boundingBox())!, (await bot.boundingBox())!]; expect(Math.abs(a.height - b.height)).toBeLessThanOrEqual(1); expect(Math.abs((a.x + b.x + b.width) / 2 - page.viewportSize()!.width / 2)).toBeLessThanOrEqual(2);
});

/** El color medio de un cuadro del centro de la mesa, donde solo hay paño: sale de una captura, que es lo que se ve. */
const pano = async (page: Page) => {
    const b = (await tablero(page).boundingBox())!, foto = await page.screenshot({ clip: { x: Math.round(b.x + b.width / 2 - 8), y: Math.round(b.y + b.height * 0.3), width: 16, height: 16 } });
    return page.evaluate(async (t) => {
        const m = await createImageBitmap(new Blob([Uint8Array.from(atob(t), (c) => c.charCodeAt(0))])), x = new OffscreenCanvas(m.width, m.height).getContext("2d")!; x.drawImage(m, 0, 0);
        const d = x.getImageData(0, 0, m.width, m.height).data, s = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) s[k] += (d[i + k]! * 4) / d.length; return s;
    }, foto.toString("base64"));
};

test("se elige paño, madera, taco y bolas, se ve puesto y queda guardado", async ({ page }) => {
    await page.goto("/juegos/pool"); await page.getByRole("button", { name: "Mesa, taco y bolas" }).click();
    const caja = page.getByRole("group", { name: "Mesa, taco y bolas" }); await expect(caja).toBeVisible(); await expect(page.getByRole("button", { name: "Empezar", exact: true })).toBeHidden();
    await expect(caja.getByRole("radio", { name: "Paño" })).toBeFocused();
    await caja.getByRole("radio", { name: "Azul de torneo" }).check({ force: true }); await expect(page.locator(".po-cual")).toHaveText("Azul de torneo");
    await caja.getByRole("radio", { name: "Bolas" }).check({ force: true }); await caja.getByRole("radio", { name: "Encendidas, sobre negro" }).check({ force: true });
    await caja.getByRole("radio", { name: "Taco" }).check({ force: true }); await caja.getByRole("radio", { name: "Copihue" }).check({ force: true });
    // Escape cierra y el foco vuelve al botón de donde se partió.
    await page.keyboard.press("Escape"); await expect(caja).toHaveCount(0); await expect(page.getByRole("button", { name: "Mesa, taco y bolas" })).toBeFocused();
    await page.reload(); await page.getByRole("button", { name: "Mesa, taco y bolas" }).click(); await expect(page.locator(".po-cual")).toHaveText("Azul de torneo");
    await caja.getByRole("radio", { name: "Madera" }).check({ force: true }); await expect(caja.getByRole("radio", { name: "Nogal" })).toBeChecked();
    // «Al azar» cambia las cuatro cosas.
    await page.getByRole("button", { name: "Al azar" }).click(); await expect(caja.getByRole("radio", { name: "Nogal" })).not.toBeChecked();
    expect(JSON.parse((await page.evaluate(() => localStorage.getItem("juegos:pool:partida")))!).gusto).not.toMatchObject({ bolas: "neon" });
});

test("cambiar el paño antes de seguir una partida a medias no la borra", async ({ page }) => {
    test.setTimeout(90_000);
    await abrir(page, "De a dos"); await page.keyboard.press("Space"); await expect.poll(() => tiros(page), { timeout: 60_000 }).toBe(1);
    await page.reload(); await page.getByRole("button", { name: "Mesa, taco y bolas" }).click();
    const caja = page.getByRole("group", { name: "Mesa, taco y bolas" }); await caja.getByRole("radio", { name: "Morado" }).check({ force: true }); await page.getByRole("button", { name: "Listo" }).click();
    await page.reload(); await page.getByRole("button", { name: "Seguir donde quedaste" }).click();
    await expect(tablero(page)).toHaveAttribute("data-momento", "jugando"); expect(await tiros(page)).toBe(1);
    await page.getByRole("button", { name: "Cambiar mesa, taco y bolas" }).click(); await expect(page.locator(".po-cual")).toHaveText("Morado");
});

test("jugando, abrir las muestras no gasta el tiro y la partida sigue igual", async ({ page }) => {
    test.setTimeout(90_000);
    await abrir(page, "De a dos"); await page.getByRole("button", { name: "Cambiar mesa, taco y bolas" }).click();
    const caja = page.getByRole("group", { name: "Mesa, taco y bolas" }); await caja.getByRole("radio", { name: "Grafito" }).check({ force: true });
    await page.keyboard.press("Space"); await page.keyboard.press("ArrowRight"); await page.keyboard.press("Enter");
    const b = (await tablero(page).boundingBox())!; await page.mouse.move(b.x + b.width * 0.6, b.y + b.height * 0.35); await page.mouse.down(); await page.mouse.move(b.x + b.width * 0.3, b.y + b.height * 0.35, { steps: 5 }); await page.mouse.up();
    await page.waitForTimeout(500); expect(await tiros(page)).toBe(0);
    await page.getByRole("button", { name: "Listo" }).click(); await expect(tablero(page)).toBeFocused();
    await page.keyboard.press("Space"); await expect.poll(() => tiros(page), { timeout: 60_000 }).toBe(1);
});

test("el paño elegido se ve en la mesa", async ({ page }) => {
    await page.goto("/juegos/pool"); await page.getByRole("button", { name: "Mesa, taco y bolas" }).click();
    const caja = page.getByRole("group", { name: "Mesa, taco y bolas" }), manda = (de: number, a: number) => expect.poll(async () => { const c = await pano(page); return c[a]! / Math.max(1, c[de]!); }, { timeout: 15_000 });
    await caja.getByRole("radio", { name: "Azul de torneo" }).check({ force: true }); await manda(0, 2).toBeGreaterThan(1.4);
    await caja.getByRole("radio", { name: "Burdeo" }).check({ force: true }); await manda(2, 0).toBeGreaterThan(1.4);
});

for (const [ancho, alto] of [[390, 844], [320, 568], [844, 390]] as const) test(`las muestras caben y se tocan con el dedo a ${ancho} por ${alto}`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: ancho, height: alto }, hasTouch: true, isMobile: true }), page = await ctx.newPage(); await page.goto("/juegos/pool");
    await page.getByRole("button", { name: "Mesa, taco y bolas" }).tap(); await expect(page.locator("html[data-crece]")).toHaveCount(0); const e = (await tablero(page).boundingBox())!;
    for (const parte of ["Paño", "Madera", "Taco", "Bolas"]) {
        await page.locator(".po-partes label", { hasText: parte }).tap();
        for (const m of await page.locator(".po-muestras label").all()) { const q = (await m.boundingBox())!; expect(q.x, parte).toBeGreaterThanOrEqual(e.x); expect(q.x + q.width, parte).toBeLessThanOrEqual(e.x + e.width); expect(Math.min(q.width, q.height), parte).toBeGreaterThanOrEqual(30); }
    }
    // Los nombres de las partes y los botones no se enciman, y sobre las muestras queda mesa a la vista.
    const cajas = await page.locator(".po-partes span, .po-gustos button").evaluateAll((l) => l.map((x) => x.getBoundingClientRect()).map((r) => [r.left, r.top, r.right, r.bottom]));
    cajas.forEach((a, i) => cajas.slice(i + 1).forEach((b) => expect(a[0]! < b[2]! - 1 && b[0]! < a[2]! - 1 && a[1]! < b[3]! - 1 && b[1]! < a[3]! - 1, `${a} con ${b}`).toBe(false)));
    const f = (await page.locator(".po-gustos").boundingBox())!; expect(e.height - f.height).toBeGreaterThan(200);
    await page.getByRole("button", { name: "Listo" }).tap(); await expect(tablero(page)).not.toHaveAttribute("data-llena", ""); expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(ancho);
    await ctx.close();
});
