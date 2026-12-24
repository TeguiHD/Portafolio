import { expect, test, type Page } from "@playwright/test";
import { azarCon } from "@/modules/juegos/comun/azar";
import { CARTAS, repartir, type Mesa } from "@/modules/juegos/carioca/motor";
import { salas } from "./sala-de-prueba";

/** La carioca en la página: sacar, botar, bajarse y jugar por enlace. Las reglas y los bots se prueban en carioca-logica.spec.ts. */
const mesa = (page: Page) => page.getByRole("group", { name: /^Mesa de carioca/ });
const quieta = (page: Page) => expect(page.locator("html")).not.toHaveAttribute("data-crece");
const mano = (page: Page) => page.locator('.cc-naipe[data-en="mano"]');
const cartas = (page: Page) => mano(page).evaluateAll((l) => l.map((e) => Number((e as HTMLElement).dataset.mano)));
const relato = (page: Page) => page.locator(".pt-nota[aria-live]");
const meToca = (page: Page, timeout = 60_000) => expect(mesa(page)).toHaveAttribute("data-mia", /./, { timeout });
const boton = (page: Page, name: string | RegExp) => page.locator(".cc-botones").getByRole("button", { name });
/** Con el mouse, como una persona: apretar, mover en pasos y soltar. */
async function arrastra(page: Page, de: ReturnType<Page["locator"]>, x: number, y: number) { const b = (await de.boundingBox())!; await page.mouse.move(b.x + 14, b.y + b.height * 0.4); await page.mouse.down(); await page.mouse.move((b.x + x) / 2, (b.y + y) / 2, { steps: 4 }); await page.mouse.move(x, y, { steps: 4 }); await page.mouse.up(); }
async function abrir(page: Page, rivales = "1 bot") {
    await page.goto("/juegos/carioca"); await page.getByRole("radio", { name: rivales, exact: true }).check();
    await page.getByRole("button", { name: "Empezar", exact: true }).click(); await expect(mesa(page)).toHaveAttribute("data-momento", "jugando"); await quieta(page);
}
/** Una partida guardada con la mano que haga falta. Una carta: número (1 a 13) y pinta (0 a 3); el segundo mazo suma 52. */
const c = (v: number, p: number, mazo = 0) => mazo * 52 + p * 13 + v - 1;
async function seguir(page: Page, mia: number[], bot: number[], arriba: number, otros: Partial<Mesa> = {}) {
    const base = repartir(2, 0, 1, 0, [[], []], azarCon(4)), pozo = [c(13, 3, 1)], usadas = new Set([...mia, ...bot, ...pozo, arriba, ...(otros.juegos ?? []).flatMap((j) => j.cartas)]);
    // La próxima carta del mazo es la última de la lista.
    const partida: Mesa = { ...base, turno: 0, turnos: 4, manos: [mia, bot], pozo, ...otros, mazo: [...Array.from({ length: CARTAS }, (_, i) => i).filter((k) => !usadas.has(k)), arriba] };
    await page.addInitScript((p) => { if (!localStorage.getItem("juegos:carioca:partida")) localStorage.setItem("juegos:carioca:partida", JSON.stringify(p)); }, { v: 1, nivel: "facil", rivales: 1, largo: "corta", sonido: false, colores: false, partida });
    await page.goto("/juegos/carioca"); await page.getByRole("button", { name: "Seguir donde quedaste" }).click(); await meToca(page); await quieta(page);
}
const SUELTAS = [c(2, 0), c(4, 1), c(6, 2), c(8, 3), c(10, 0), c(11, 1), c(12, 2), c(3, 3)];

test("contra un bot: se saca del mazo, se bota y el turno pasa", async ({ page }) => {
    test.setTimeout(120_000); const errores: string[] = []; page.on("pageerror", (e) => errores.push(e.message));
    await abrir(page); await expect(mano(page)).toHaveCount(12); await meToca(page);
    // Las cartas del otro no están en la página: solo cuántas tiene.
    await expect(page.locator(".cc-gente p")).toHaveCount(1); await expect(page.locator(".cc-gente p")).toContainText(/\d+ cartas/);
    await boton(page, "Sacar del mazo").click(); await expect(mano(page)).toHaveCount(13); await expect(relato(page)).toContainText("Sacaste"); await expect(page.locator(".cc-naipe[data-nueva]")).toHaveCount(1);
    const una = page.locator('.cc-naipe[data-en="mano"]:not([aria-label="Comodín"])').first(), nombre = (await una.getAttribute("aria-label"))!;
    await una.click({ position: { x: 10, y: 20 } }); await expect(una).toHaveAttribute("aria-pressed", "true"); await boton(page, `Botar ${nombre}`).click();
    await expect(mano(page)).toHaveCount(12); await meToca(page); await expect(mesa(page)).toHaveAttribute("data-paso", "roba"); expect(errores).toEqual([]);
});

test("con el teclado: M saca, las flechas recorren y ordenan, Enter elige y B bota", async ({ page }) => {
    test.setTimeout(120_000); await abrir(page); await expect(mesa(page)).toBeFocused(); await meToca(page);
    await page.keyboard.press("m"); await expect(mano(page)).toHaveCount(13);
    await page.keyboard.press("Home"); await expect(mano(page).first()).toBeFocused(); const antes = await cartas(page);
    await page.keyboard.press("Shift+ArrowRight"); await expect.poll(() => cartas(page)).toEqual([antes[1], antes[0], ...antes.slice(2)]);
    await page.keyboard.press("ArrowRight"); await expect(page.locator(`[data-mano="${antes[2]}"]`)).toBeFocused();
    await page.keyboard.press("Enter"); await expect(page.locator(`[data-mano="${antes[2]}"]`)).toHaveAttribute("aria-pressed", "true"); await page.keyboard.press("Escape"); await expect(page.locator(".cc-naipe[data-elegida]")).toHaveCount(0);
    await page.keyboard.press("Enter"); await page.keyboard.press("b"); await expect(mano(page)).toHaveCount(12); await expect(mesa(page)).toBeFocused();
    await page.keyboard.press("Escape"); await quieta(page); await expect(mesa(page)).not.toHaveAttribute("data-llena", /./);
});

test("arrastrando: una carta se cambia de lugar y otra se bota al pozo", async ({ page }) => {
    await seguir(page, [...SUELTAS], [c(1, 0), c(5, 1), c(7, 2), c(9, 3)], c(5, 3)); const antes = await cartas(page), quinta = (await mano(page).nth(4).boundingBox())!;
    await arrastra(page, mano(page).first(), quinta.x + quinta.width / 2, quinta.y + quinta.height / 2); await expect.poll(() => cartas(page)).toEqual([...antes.slice(1, 5), antes[0], ...antes.slice(5)]);
    // Soltarla no la deja elegida, y sin haber sacado no se puede botar.
    await expect(page.locator(".cc-naipe[data-elegida]")).toHaveCount(0); await boton(page, "Sacar del mazo").click(); await expect(mano(page)).toHaveCount(9);
    const pozo = (await page.locator(".cc-pozo").boundingBox())!, va = page.locator(`[data-mano="${antes[2]}"]`); await arrastra(page, va, pozo.x + pozo.width / 2, pozo.y + pozo.height / 2);
    await expect(mano(page)).toHaveCount(8); expect(await cartas(page)).not.toContain(antes[2]);
});

test("bajarse, botar en la mesa y cerrar la ronda: la cuenta sale en la tabla", async ({ page }) => {
    test.setTimeout(90_000);
    // Dos tríos y dos de más: una calza en el primero.
    await seguir(page, [c(5, 0), c(5, 1), c(5, 2), c(9, 0), c(9, 1), c(9, 2), c(5, 3), c(12, 0)], [c(1, 0), c(3, 1), c(7, 2), c(11, 3), c(2, 0)], c(8, 0), { hasta: 3 });
    await expect(boton(page, "Bajarme")).toHaveCount(0); await boton(page, "Sacar del mazo").click(); await expect(page.locator(".cc-llevo [data-lista]")).toHaveCount(2); await boton(page, "Bajarme").click();
    await expect(page.locator(".cc-juego")).toHaveCount(2); await expect(mano(page)).toHaveCount(3); await expect(relato(page)).toContainText("Te bajaste");
    // Recién bajado todavía no se puede botar en la mesa.
    const cinco = page.locator(`[data-mano="${c(5, 3)}"]`); await cinco.click({ position: { x: 10, y: 20 } }); await expect(boton(page, "Botar en la mesa")).toBeDisabled(); await cinco.click({ position: { x: 10, y: 20 } });
    await page.locator(`[data-mano="${c(8, 0)}"]`).click({ position: { x: 10, y: 20 } }); await boton(page, "Botar 8 de corazón").click(); await meToca(page);
    await boton(page, "Sacar del mazo").click(); await expect(mano(page)).toHaveCount(3); await cinco.click({ position: { x: 10, y: 20 } }); await expect(page.locator(".cc-juego[data-calza]")).toHaveCount(1); await boton(page, "Botar en la mesa").click(); await expect(mano(page)).toHaveCount(2);
    // Hasta quedar sin cartas: se bota lo que calce y una al pozo por turno.
    for (let i = 0; i < 40 && (await mesa(page).getAttribute("data-momento")) === "jugando"; i++) {
        if (await mesa(page).getAttribute("data-mia") === null) { await page.waitForTimeout(150); continue; }
        if (await mesa(page).getAttribute("data-paso") === "roba") { await page.keyboard.press("m"); await page.waitForTimeout(60); continue; }
        await mano(page).first().focus(); await page.keyboard.press("Enter"); await page.waitForTimeout(40); if (await boton(page, "Botar en la mesa").isEnabled()) await page.keyboard.press("c"); else await page.keyboard.press("b"); await page.waitForTimeout(60);
    }
    const tabla = page.locator(".cc-tabla tbody tr"); await expect(tabla.or(page.locator(".cc-naipe")).first()).toBeAttached();
    if ((await mesa(page).getAttribute("data-paso")) === "ronda") { await expect(tabla).toHaveCount(2); await expect(page.locator(".cc-cierre h3")).toHaveText(/cerr/i); }
});

test("cerrar la última ronda termina la partida y el marcador la anota", async ({ page }) => {
    const juegos = [{ clase: "escala" as const, de: 0, cartas: [c(3, 0), c(4, 0), c(5, 0), c(6, 0)] }, { clase: "escala" as const, de: 0, cartas: [c(8, 1), c(9, 1), c(10, 1), c(11, 1)] }];
    await seguir(page, [c(7, 0)], [c(1, 0), c(3, 1)], c(9, 3), { juegos, bajo: [1, -1], vuelta: 3, ronda: 2, hasta: 3, cuentas: [[0, 12], [40, 0]] });
    await expect(page.locator(".cc-cuenta dd").first()).toHaveText("0"); await page.locator(".cc-mazo").click(); await expect(mano(page)).toHaveCount(2);
    await page.locator(`[data-mano="${c(7, 0)}"]`).click({ position: { x: 10, y: 20 } }); await page.locator(".cc-juego[data-calza]").first().click(); await expect(mano(page)).toHaveCount(1);
    await mano(page).click({ position: { x: 10, y: 20 } }); await page.locator(".cc-pozo").click(); await expect(mesa(page)).toHaveAttribute("data-momento", "fin");
    await expect(page.locator(".cc-cierre h3")).toHaveText("Ganaste"); await expect(page.locator(".cc-tabla tbody tr").first()).toHaveText(/12$/); await expect(page.locator(".cc-cuenta dd").first()).toHaveText("1");
});

test("la última carta cierra la ronda y se reparte la siguiente", async ({ page }) => {
    const juegos = [{ clase: "trio" as const, de: 0, cartas: [c(5, 0), c(5, 1), c(5, 2)] }, { clase: "trio" as const, de: 0, cartas: [c(9, 0), c(9, 1), c(9, 2)] }];
    await seguir(page, [c(5, 3)], [c(1, 0), c(3, 1), 104], c(9, 3), { juegos, bajo: [1, -1], vuelta: 3, hasta: 3 });
    await page.locator(".cc-mazo").click(); await expect(mano(page)).toHaveCount(2); await page.locator(`[data-mano="${c(5, 3)}"]`).click({ position: { x: 10, y: 20 } }); await page.locator(".cc-juego[data-calza]").click(); await expect(mano(page)).toHaveCount(1);
    await mano(page).click({ position: { x: 10, y: 20 } }); await page.locator(".cc-pozo").click(); await expect(mesa(page)).toHaveAttribute("data-paso", "ronda");
    // As 20, tres 3 y comodín 30.
    await expect(page.locator(".cc-cierre h3")).toHaveText("Cerraste la ronda"); await expect(page.locator(".cc-tabla tbody tr").nth(1)).toHaveText(/53\s*53$/); await expect(page.locator(".cc-cierre")).toContainText("Sigue: un trío y una escala");
    await page.getByRole("button", { name: "Repartir la siguiente" }).click(); await expect(mesa(page)).toHaveAttribute("data-ronda", "1"); await expect(mano(page)).toHaveCount(12); await expect(page.locator(".cc-tarea b")).toHaveText("Un trío y una escala");
});

test("la partida a medias se sigue después de recargar, con las mismas cartas", async ({ page }) => {
    test.setTimeout(90_000); await abrir(page, "2 bots"); await meToca(page); await page.keyboard.press("m"); await expect(mano(page)).toHaveCount(13); const antes = (await cartas(page)).sort((a, b) => a - b);
    await page.reload(); await page.getByRole("button", { name: "Seguir donde quedaste" }).click(); await expect(mano(page)).toHaveCount(13); expect((await cartas(page)).sort((a, b) => a - b)).toEqual(antes);
});

test("con menos movimiento también se juega", async ({ browser }) => {
    test.setTimeout(90_000); const ctx = await browser.newContext({ reducedMotion: "reduce" }), page = await ctx.newPage(); await abrir(page); await meToca(page);
    await boton(page, "Sacar del mazo").click(); await expect(mano(page)).toHaveCount(13); await expect(page.locator(".cc-naipe[data-llega], .cc-vuelo")).toHaveCount(0); await ctx.close();
});

for (const [nombre, ancho, alto, movil] of [["teléfono", 390, 844, true], ["reloj", 240, 280, true], ["teléfono chico", 320, 568, true], ["teléfono acostado", 844, 390, true], ["tablet", 820, 1180, true], ["escritorio", 1440, 900, false], ["televisor", 1920, 1080, false]] as const) test(`${nombre}: con tres bots las cartas y los controles caben, y se puede salir`, async ({ browser }) => {
    test.setTimeout(120_000); const ctx = await browser.newContext({ viewport: { width: ancho, height: alto }, hasTouch: movil, isMobile: movil }), page = await ctx.newPage();
    await page.goto("/juegos/carioca"); expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(ancho);
    await page.getByRole("radio", { name: "3 bots", exact: true }).check(); await page.getByRole("button", { name: "Empezar", exact: true }).click(); const m = mesa(page); await expect(m).toHaveAttribute("data-llena", /./); await quieta(page); await meToca(page, 90_000);
    const b = (await m.boundingBox())!; expect([Math.round(b.width), Math.round(b.height)]).toEqual([ancho, alto]); await boton(page, "Sacar del mazo").click(); await expect(mano(page)).toHaveCount(13); await page.waitForTimeout(900);
    for (const s of [...(await page.locator(".cc-mandos button").filter({ visible: true }).all()), page.getByRole("button", { name: "Salir de pantalla completa" })]) { const q = (await s.boundingBox())!; expect(q.x).toBeGreaterThanOrEqual(0); expect(q.x + q.width).toBeLessThanOrEqual(ancho + .5); expect(q.y + q.height).toBeLessThanOrEqual(alto + .5); expect(q.height).toBeGreaterThanOrEqual(40); }
    const fuera = await page.evaluate(() => { const t = document.querySelector(".cc-mandos")!.getBoundingClientRect().top, x = document.querySelector(".cc-salir")!.getBoundingClientRect(); return { cartas: [...document.querySelectorAll(".cc-naipe")].filter((e) => { const r = e.getBoundingClientRect(); return r.left < -2 || r.right > innerWidth + 2 || r.bottom > t + 12; }).length, tapados: [...document.querySelectorAll(".cc-gente p")].filter((e) => { const r = e.getBoundingClientRect(); return r.right > x.left + 1 || r.left < -1; }).length, cortados: [...document.querySelectorAll<HTMLElement>(innerWidth < 300 ? ".cc-boton" : ".cc-gente b, .cc-boton")].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.innerText) }; });
    expect(fuera).toEqual({ cartas: 0, tapados: 0, cortados: [] });
    await page.getByRole("button", { name: "Salir de pantalla completa" }).click(); await expect(m).not.toHaveAttribute("data-llena", /./); await ctx.close();
});

test("por enlace, tres personas: cada una con su mano, el turno da la vuelta y a quien se va lo suple el bot", async ({ browser }) => {
    test.setTimeout(150_000); const sentar = salas("carioca"), ctx = await Promise.all([0, 1, 2].map(() => browser.newContext({ viewport: { width: 900, height: 640 } }))); for (const k of ctx) await sentar(k);
    const p = await Promise.all(ctx.map((k) => k.newPage())), uno = p[0]!; await uno.goto("/juegos/carioca"); await uno.getByRole("radio", { name: "Por enlace" }).check(); await uno.getByRole("button", { name: "Crear una sala" }).click();
    const codigo = (await uno.locator(".pt-codigo output").innerText()).replace(/\s/g, ""); for (const q of p.slice(1)) { await q.goto(`/juegos/carioca?sala=${codigo}`); await q.getByRole("button", { name: "Entrar", exact: true }).click(); }
    await expect(uno.locator(".cc-centro .pt-puestos li:not([data-vacio])")).toHaveCount(3, { timeout: 20_000 }); await uno.getByRole("button", { name: "Empezar", exact: true }).click();
    for (const q of p) { await expect(mesa(q)).toHaveAttribute("data-momento", "jugando", { timeout: 20_000 }); await expect(mano(q)).toHaveCount(12, { timeout: 20_000 }); }
    const manos = await Promise.all(p.map(cartas)); expect(new Set(manos.flat()).size, "ninguna carta está en dos manos").toBe(36);
    const aQuien = async () => { for (let i = 0; i < 250; i++) { for (const q of p) if (!q.isClosed() && await mesa(q).getAttribute("data-mia") !== null) return q; await uno.waitForTimeout(100); } throw new Error("a nadie le toca"); }, pasaron: Page[] = [];
    for (let i = 0; i < 3; i++) { const q = await aQuien(); pasaron.push(q); await boton(q, "Sacar del mazo").click(); await expect(mano(q)).toHaveCount(13, { timeout: 15_000 }); const una = q.locator('.cc-naipe[data-en="mano"]:not([aria-label="Comodín"])').first(), nombre = (await una.getAttribute("aria-label"))!; await una.click({ position: { x: 10, y: 20 } }); await boton(q, `Botar ${nombre}`).click(); await expect(mano(q)).toHaveCount(12, { timeout: 15_000 }); for (const r of p) if (r !== q) await expect(relato(r)).toContainText(`botó ${nombre}`, { timeout: 15_000 }); }
    expect(new Set(pasaron).size, "jugaron las tres").toBe(3);
    // La tercera cierra la página: cuando le toque, el bot juega por ella y los demás lo ven.
    await p[2]!.close(); await expect(uno.locator(".cc-gente small")).toHaveText("(juega el bot)", { timeout: 25_000 }); await expect(p[1]!.locator(".cc-gente small")).toHaveText("(juega el bot)", { timeout: 15_000 });
    for (const k of ctx) await k.close();
});
