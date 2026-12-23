import { expect, test, type Page } from "@playwright/test";
import { salas } from "./sala-de-prueba";

/** El dudo en la página: se canta, se duda y se cuenta. Las reglas, los bots y el sellado de los dados se prueban en dudo-logica.spec.ts. */
const mesa = (page: Page) => page.getByRole("group", { name: /^Mesa de dudo/ });
const estado = (page: Page) => page.locator(".pt-estado");
const quieta = (page: Page) => expect(page.locator("html")).not.toHaveAttribute("data-crece");
const pinta = (page: Page) => page.locator(".du-pintas input:checked").getAttribute("value");
async function abrir(page: Page, { modo, rivales }: { modo?: string; rivales?: string } = {}) {
    await page.goto("/juegos/dudo");
    if (modo) await page.getByRole("radio", { name: modo, exact: true }).check({ force: true });
    if (rivales) await page.getByRole("radio", { name: rivales, exact: true }).check({ force: true });
    await page.locator(".du-centro").getByRole("button", { name: modo === "Solo el cacho" ? "Revolver" : "Empezar", exact: true }).click();
    await expect(mesa(page)).toHaveAttribute("data-momento", "jugando"); await quieta(page);
}
const meToca = (page: Page, timeout = 60_000) => expect(mesa(page)).toHaveAttribute("data-mia", /./, { timeout });

test("contra un bot: se canta, se cuentan los dados y pasa a la otra ronda", async ({ page }) => {
    test.setTimeout(150_000);
    const errores: string[] = []; page.on("pageerror", (e) => errores.push(e.message));
    await abrir(page, { rivales: "1 bot" }); await meToca(page);
    // Un cacho cerrado no muestra sus dados: el nombre y cuántos le quedan, y nada más.
    await expect(page.locator(".du-gente > div")).toHaveCount(1); await expect(page.locator(".du-gente s[data-queda]")).toHaveCount(5);
    await page.getByRole("button", { name: /^Cantar/ }).click(); await expect(mesa(page)).not.toHaveAttribute("data-mia", /./);
    await expect(page.locator(".pt-nota[aria-live]")).toContainText(/Cantaste/);
    // Se sigue hasta que alguien dude o calce: cuando toca, se duda.
    for (let i = 0; i < 200 && (await mesa(page).getAttribute("data-fase")) === "canta"; i++) { if (await mesa(page).getAttribute("data-mia") !== null) await page.getByRole("button", { name: "Dudo", exact: true }).click(); await page.waitForTimeout(150); }
    await expect(mesa(page)).toHaveAttribute("data-fase", "mira", { timeout: 40_000 });
    await expect(page.locator(".du-aviso")).toContainText(/Había|No había/);
    await expect(mesa(page)).toHaveAttribute("data-ronda", "2", { timeout: 30_000 });
    expect(errores).toEqual([]);
});

test("con el teclado: se elige la pinta, se sube la cantidad, se canta y se duda", async ({ page }) => {
    test.setTimeout(150_000);
    await abrir(page, { rivales: "1 bot" }); await expect(mesa(page)).toBeFocused(); await meToca(page);
    const antes = await pinta(page); await page.keyboard.press("ArrowRight"); expect(await pinta(page)).not.toBe(antes);
    const cantidad = page.getByRole("status", { name: "Cantidad" }), n = Number(await cantidad.innerText()); await page.keyboard.press("ArrowUp"); await expect(cantidad).toHaveText(String(n + 1)); await page.keyboard.press("ArrowDown"); await expect(cantidad).toHaveText(String(n));
    await page.keyboard.press("Enter"); await expect(mesa(page)).not.toHaveAttribute("data-mia", /./); await expect(mesa(page)).toBeFocused();
    for (let i = 0; i < 200 && (await mesa(page).getAttribute("data-fase")) === "canta"; i++) { if (await mesa(page).getAttribute("data-mia") !== null) await page.keyboard.press("d"); await page.waitForTimeout(150); }
    await expect(mesa(page)).toHaveAttribute("data-fase", /cuenta|mira/);
    await page.keyboard.press("Escape"); await quieta(page); await expect(mesa(page)).not.toHaveAttribute("data-llena", /./);
});

test("la partida a medias se sigue después de recargar, con los mismos dados", async ({ page }) => {
    test.setTimeout(120_000);
    await abrir(page, { rivales: "2 bots" }); await meToca(page);
    const dados = await page.locator(".du-pintas input").evaluateAll((l) => l.map((e) => e.getAttribute("aria-label")));
    await page.reload(); await page.getByRole("button", { name: "Seguir donde quedaste" }).click(); await meToca(page);
    expect(await page.locator(".du-pintas input").evaluateAll((l) => l.map((e) => e.getAttribute("aria-label")))).toEqual(dados);
});

test("solo el cacho: revuelve, tapa y cambia cuántos dados tiene", async ({ page }) => {
    await abrir(page, { modo: "Solo el cacho" }); await expect(mesa(page)).toHaveAttribute("data-fase", "canta", { timeout: 15_000 });
    await expect(estado(page)).toHaveText(/^Tienes [1-6](, [1-6]){4}$/);
    await page.getByRole("button", { name: "Tapar" }).click(); await expect(estado(page)).toHaveText("Tus dados están tapados"); await page.getByRole("button", { name: "Mirar" }).click();
    await page.getByRole("button", { name: "Sacar un dado" }).click(); await expect(estado(page)).toHaveText(/^Tienes [1-6](, [1-6]){3}$/, { timeout: 15_000 });
});

test("con menos movimiento también se juega", async ({ browser }) => {
    test.setTimeout(90_000);
    const ctx = await browser.newContext({ reducedMotion: "reduce" }), page = await ctx.newPage();
    await abrir(page, { rivales: "1 bot" }); await meToca(page); await page.getByRole("button", { name: /^Cantar/ }).click(); await expect(mesa(page)).not.toHaveAttribute("data-mia", /./);
    await ctx.close();
});

test("sin WebGL 2 lo dice y no queda un botón que no hace nada", async ({ page }) => {
    await page.addInitScript(() => { const o = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, t: string, ...r: unknown[]) { return t === "webgl2" ? null : (o as (...a: unknown[]) => unknown).call(this, t, ...r); } as typeof o; });
    await page.goto("/juegos/dudo");
    await expect(page.getByRole("button", { name: "Reintentar" })).toBeVisible(); await expect(page.getByRole("button", { name: "Empezar", exact: true })).toHaveCount(0);
});

for (const [nombre, ancho, alto, movil] of [["teléfono parado", 390, 844, true], ["teléfono acostado", 844, 390, true], ["teléfono chico", 320, 568, true], ["tablet", 820, 1180, true], ["televisor", 1920, 1080, false]] as const) {
    test(`${nombre}: la mesa llena la pantalla, los controles caben y se puede salir`, async ({ browser }) => {
        test.setTimeout(120_000);
        const ctx = await browser.newContext({ viewport: { width: ancho, height: alto }, hasTouch: movil, isMobile: movil }), page = await ctx.newPage();
        await page.goto("/juegos/dudo"); expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(ancho);
        await page.getByRole("radio", { name: "5 bots", exact: true }).check({ force: true }); await page.getByRole("button", { name: "Empezar", exact: true }).click();
        const m = mesa(page); await expect(m).toHaveAttribute("data-llena", /./); await quieta(page); await meToca(page, 90_000);
        const b = (await m.boundingBox())!; expect([Math.round(b.width), Math.round(b.height)]).toEqual([ancho, alto]);
        for (const s of [...(await page.locator(".du-pintas label, .du-pasos button, .du-boton").all()), page.getByRole("button", { name: "Salir de pantalla completa" })]) {
            const q = (await s.boundingBox())!; expect(q.x).toBeGreaterThanOrEqual(0); expect(q.x + q.width).toBeLessThanOrEqual(ancho); expect(q.y + q.height).toBeLessThanOrEqual(alto); expect(Math.min(q.width, q.height)).toBeGreaterThanOrEqual(40);
        }
        // Los nombres de la mesa no se salen ni quedan bajo los controles.
        const techo = (await page.locator(".du-mandos").boundingBox())!.y; for (const p of await page.locator(".du-gente p").all()) { const q = (await p.boundingBox())!; expect(q.x).toBeGreaterThanOrEqual(-1); expect(q.x + q.width).toBeLessThanOrEqual(ancho + 1); expect(q.y).toBeGreaterThanOrEqual(-1); expect(q.y + q.height).toBeLessThanOrEqual(techo); }
        await page.getByRole("button", { name: "Salir de pantalla completa" }).click(); await expect(m).not.toHaveAttribute("data-llena", /./);
        await ctx.close();
    });
}

test("por enlace, tres personas: cada quien ve solo sus dados y todos cuentan lo mismo", async ({ browser }) => {
    test.setTimeout(180_000);
    // Ventanas chicas: sin tarjeta de video, tres mesas 3D a tamaño completo no alcanzan a dibujarse a tiempo.
    const viewport = { width: 420, height: 420 }, sentar = salas("dudo"), ctx = await Promise.all([0, 1, 2].map(() => browser.newContext({ viewport }))); for (const c of ctx) await sentar(c);
    const p = await Promise.all(ctx.map((c) => c.newPage())), uno = p[0]!;
    await uno.goto("/juegos/dudo"); await uno.getByRole("radio", { name: "Por enlace" }).check({ force: true }); await uno.getByRole("button", { name: "Crear una sala" }).click();
    const codigo = (await uno.locator(".pt-codigo output").innerText()).replace(/\s/g, "");
    for (const q of p.slice(1)) { await q.goto(`/juegos/dudo?sala=${codigo}`); await q.getByRole("button", { name: "Entrar", exact: true }).click(); }
    await expect(uno.locator(".du-centro .pt-puestos li:not([data-vacio])")).toHaveCount(3, { timeout: 20_000 });
    await uno.getByRole("button", { name: "Empezar", exact: true }).click();
    for (const q of p) { await expect(mesa(q)).toHaveAttribute("data-momento", "jugando", { timeout: 20_000 }); await quieta(q); await expect(mesa(q)).toHaveAttribute("data-fase", "canta", { timeout: 40_000 }); }
    const dados = await Promise.all(p.map((q) => q.locator(".du-pintas input").evaluateAll((l) => l.map((e) => e.getAttribute("aria-label")).join())));
    expect(new Set(dados).size, "dados distintos en cada ventana").toBeGreaterThan(1);
    const aQuien = async () => { for (let i = 0; i < 200; i++) { for (const q of p) if (await mesa(q).getAttribute("data-mia") !== null) return q; await uno.waitForTimeout(100); } throw new Error("a nadie le toca"); };
    const a = await aQuien(); await a.getByRole("button", { name: /^Cantar/ }).click(); await expect(mesa(a)).not.toHaveAttribute("data-mia", /./);
    const b = await aQuien(); expect(b).not.toBe(a); await b.getByRole("button", { name: "Dudo", exact: true }).click();
    for (const q of p) await expect(mesa(q)).toHaveAttribute("data-fase", /cuenta|mira/, { timeout: 30_000 });
    for (const q of p) await expect(mesa(q)).toHaveAttribute("data-ronda", "2", { timeout: 60_000 });
    // Nadie alegó que los dados no calzan con lo sellado, y a todos les quedan los mismos.
    const quedan = await Promise.all(p.map((q) => q.locator(".du-gente s[data-queda]").count())); expect(quedan.reduce((x, y) => x + y)).toBe(2 * 14);
    for (const q of p) await expect(q.locator(".pt-nota[aria-live]")).not.toContainText("Ojo");
    for (const c of ctx) await c.close();
});
