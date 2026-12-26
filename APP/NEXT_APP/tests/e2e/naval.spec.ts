import { expect, test, type Page } from "@playwright/test";
import { casillas, esFlota, nombre } from "../../src/modules/juegos/naval/motor";
import { salas } from "./sala-de-prueba";

/** Batalla naval en la página: contra el bot y por enlace. Las reglas, el bot y el sello se prueban en naval-logica.spec.ts. */
interface Guardado { juego: { mia: number[]; bot: number[]; jugadas: string[] } }
const abrir = async (page: Page, url = "/juegos/batalla-naval") => { await page.goto(url); await expect(page.locator(".nv-mar").first()).toBeVisible(); };
const guardado = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("juegos:batalla-naval:partida")!) as Guardado);
const mio = (page: Page) => page.locator(".nv[data-mio]"), casilla = (page: Page, c: number) => page.locator(`.nv-casilla[data-casilla="${c}"]`);
const deLaFlota = (f: number[]) => f.flatMap((l, b) => casillas(b, l));
const barcoEn = async (page: Page, n: number) => (await page.locator(".nv-barco-casilla").nth(n).getAttribute("aria-label"))!;

test("contra el bot: si aciertas sigues, y al hundir los cinco ganas y queda anotado", async ({ page }) => {
    const errores: string[] = []; page.on("pageerror", (e) => errores.push(e.message)); await abrir(page);
    await page.getByRole("button", { name: "Listo, a jugar" }).click(); await expect(mio(page)).toHaveCount(1); await expect(page.locator(".pt-estado")).toHaveText("Te toca disparar");
    const { juego } = await guardado(page), van = deLaFlota(juego.bot), agua = Array.from({ length: 100 }, (_, c) => c).find((c) => !van.includes(c))!;
    await casilla(page, agua).click(); await expect(casilla(page, agua)).toHaveAttribute("aria-label", `${nombre(agua)}, agua`); await expect(mio(page)).toHaveCount(0); await expect(mio(page)).toHaveCount(1, { timeout: 40_000 }); // El bot contesta y vuelve el turno.
    for (const [i, c] of van.entries()) { await casilla(page, c).click(); await expect(casilla(page, c)).toHaveAttribute("aria-label", /tocado|hundido/); if (i < van.length - 1) await expect(mio(page)).toHaveCount(1); }
    await expect(page.locator(".pt-fin")).toContainText("Ganaste"); await expect(page.locator(".pt-fin")).toContainText(`con ${van.length + 1} tiros`); await expect(page.locator(".nv-faltan [data-hundido]")).toHaveCount(5); expect(errores).toEqual([]);
});

test("los barcos se arrastran, se giran con un toque y se mueven con las flechas; nunca quedan encimados", async ({ page }) => {
    await abrir(page); await page.getByRole("button", { name: "Pantalla completa" }).click(); await expect(page.locator("[data-llena]:popover-open")).toHaveCount(1); await expect(page.locator("html[data-crece]")).toHaveCount(0); const mar = (await page.locator(".nv-astillero").boundingBox())!, lado = mar.width / 10, escuela = page.locator(".nv-barco-casilla").first();
    const a = (await escuela.boundingBox())!, antes = await barcoEn(page, 0); await page.mouse.move(a.x + lado / 2, a.y + lado / 2); await page.mouse.down(); const lejos = a.y < mar.y + lado * 5 ? mar.y + lado * 9.5 : mar.y + lado * 0.5; await page.mouse.move(a.x + lado / 2, lejos, { steps: 8 }); await page.mouse.up();
    await expect.poll(() => barcoEn(page, 0)).not.toBe(antes); expect(esFlota((await guardado(page)).juego.mia)).toBe(true);
    await escuela.focus(); const giro = await barcoEn(page, 0); await page.keyboard.press("Enter"); await expect.poll(() => barcoEn(page, 0)).not.toBe(giro); expect((await barcoEn(page, 0)).includes("hacia abajo")).toBe(!giro.includes("hacia abajo"));
    for (const t of ["ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown"]) { await page.keyboard.press(t); expect(esFlota((await guardado(page)).juego.mia)).toBe(true); } await page.getByRole("button", { name: "Otro orden" }).click(); expect(esFlota((await guardado(page)).juego.mia)).toBe(true);
});

test("una partida a medias se retoma, y con el teclado se apunta y se dispara", async ({ page }) => {
    await abrir(page); await page.getByRole("button", { name: "Listo, a jugar" }).click(); await expect(mio(page)).toHaveCount(1); await casilla(page, 44).focus(); await page.keyboard.press("ArrowRight"); await expect(casilla(page, 45)).toBeFocused(); await page.keyboard.press("Enter"); await expect(casilla(page, 45)).not.toHaveAttribute("aria-label", /sin disparar/);
    await page.reload(); await expect(casilla(page, 45)).not.toHaveAttribute("aria-label", /sin disparar/); await expect(page.getByRole("button", { name: "Listo, a jugar" })).toHaveCount(0);
});

test("por enlace: cada quien acomoda los suyos, se disparan por turnos y al final los barcos calzan", async ({ browser }) => {
    test.setTimeout(90_000); const sala = salas("batalla-naval"), errores: string[] = [], nueva = async (width: number, height: number) => { const c = await browser.newContext({ viewport: { width, height }, serviceWorkers: "block" }); await sala(c); const p = await c.newPage(); p.on("pageerror", (e) => errores.push(e.message)); return p; };
    const ana = await nueva(1280, 800), beto = await nueva(390, 844);
    await abrir(ana); await ana.locator(".pt-segmentos label", { hasText: "Por enlace" }).click(); await ana.getByRole("button", { name: /Crear/ }).first().click(); await expect(ana).toHaveURL(/sala=/);
    await beto.goto(ana.url()); await beto.getByRole("button", { name: /Entrar/ }).first().click(); await ana.locator(".pt-previa").getByRole("button", { name: "Empezar" }).click();
    for (const p of [ana, beto]) await expect(p.getByRole("button", { name: "Listo, a jugar" })).toBeEnabled({ timeout: 15_000 });
    const flota = (p: Page) => p.evaluate(() => (JSON.parse(localStorage.getItem("juegos:batalla-naval:partida:enlace")!) as { mia: number[] }).mia);
    await ana.getByRole("button", { name: "Listo, a jugar" }).click(); await expect(ana.locator(".pt-estado")).toHaveText("Tu rival está acomodando sus barcos"); await beto.getByRole("button", { name: "Listo, a jugar" }).click();
    await expect.poll(async () => (await mio(ana).count()) + (await mio(beto).count())).toBe(1); const abre = (await mio(ana).count()) ? ana : beto, sigue = abre === ana ? beto : ana;
    // Quien abre falla, quien sigue acierta todo y gana.
    const suyos = deLaFlota(await flota(abre)), agua = Array.from({ length: 100 }, (_, c) => c), libres = deLaFlota(await flota(sigue)); await casilla(abre, agua.find((c) => !libres.includes(c))!).click(); await expect(mio(sigue)).toHaveCount(1, { timeout: 10_000 });
    for (const [i, c] of suyos.entries()) { await casilla(sigue, c).click(); await expect(casilla(sigue, c)).toHaveAttribute("aria-label", /tocado|hundido/, { timeout: 10_000 }); if (i < suyos.length - 1) await expect(mio(sigue)).toHaveCount(1, { timeout: 10_000 }); }
    await expect(sigue.locator(".pt-estado")).toHaveText("Ganaste.", { timeout: 10_000 }); await expect(abre.locator(".pt-estado")).toHaveText("Ganó tu rival.", { timeout: 10_000 });
    await expect(abre.locator(".nv-grande .nv-barco")).toHaveCount(5, { timeout: 10_000 }); for (const p of [ana, beto]) await expect(p.locator(".nv-dice")).not.toContainText("no calzan"); expect(errores).toEqual([]);
});

test("en un teléfono angosto caben los dos mares, sin desplazar a lo ancho", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 }); await abrir(page); const cabe = async () => { const m = await page.evaluate(() => { const r = [...document.querySelectorAll(".nv-mar, .nv-faltan, .nv-lado")].map((e) => e.getBoundingClientRect()); return { izq: Math.min(...r.map((x) => x.left)), der: Math.max(...r.map((x) => x.right)), sobra: document.documentElement.scrollWidth - innerWidth }; }); expect(m.izq).toBeGreaterThanOrEqual(0); expect(m.der).toBeLessThanOrEqual(320); expect(m.sobra).toBeLessThanOrEqual(0); };
    await cabe(); await page.getByRole("button", { name: "Listo, a jugar" }).click(); await expect(page.locator('.nv[data-fase="jugar"]')).toBeVisible(); await cabe();
});
