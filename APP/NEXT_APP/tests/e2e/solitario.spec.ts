import { expect, test, type Page } from "@playwright/test";
import { destinos, donde, escribir, jugar, repartir, todoALaVista, tomar, type Jugada, type Mesa } from "../../src/modules/juegos/solitario/motor";
import { GANABLES } from "../../src/modules/juegos/solitario/semillas";
import { resolver } from "../../src/modules/juegos/solitario/solucion";

/** Solitario en la página. Las reglas y los repartos se prueban en solitario-logica.spec.ts. */
const SEMILLA = GANABLES[1][0]!;
const poner = (page: Page, jugadas: string[], sabe = true) => page.addInitScript((v) => { if (!localStorage.getItem("juegos:solitario:partida")) localStorage.setItem("juegos:solitario:partida", v); }, JSON.stringify({ v: 1, nivel: "una", semilla: SEMILLA, jugadas, ms: 0, sabe }));
const abrir = async (page: Page) => { await page.goto("/juegos/solitario"); await expect(page.locator(".so-naipe")).toHaveCount(52); };
const movidas = (page: Page) => page.locator(".pt-marcador div", { hasText: "Movimientos" }).locator("dd");
const naipe = (page: Page, c: number) => page.locator(`.so-naipe[data-c="${c}"]`);
const lista = () => { const s = resolver(repartir(SEMILLA, 1), 400_000); if (!s) throw new Error("el reparto se puede ganar"); return s; };

test("la primera vez enseña: cuatro jugadas señaladas con su porqué, y después se juega sin ayuda", async ({ page }) => {
    await abrir(page); await page.getByRole("button", { name: "Pantalla completa" }).click(); await expect(page.locator("[data-llena]:popover-open")).toHaveCount(1); await expect(page.locator("html[data-crece]")).toHaveCount(0);
    for (let i = 0; i < 4; i++) { await expect(movidas(page)).toHaveText(String(i)); const s = page.locator(".so-mazo[data-pista], .so-naipe[data-pista]"); await expect(s).toHaveCount(1, { timeout: 15_000 }); await expect(page.locator(".so-dice")).toHaveText(/^(Saca|Pasa|Sube|Se acabó)/); await s.click({ force: true, position: { x: 18, y: 6 } }); } // Arriba: lo demás puede estar tapado por la carta de encima.
    await expect(movidas(page)).toHaveText("4"); await page.waitForTimeout(1200); await expect(page.locator("[data-pista]")).toHaveCount(0); await expect(page.locator(".so-dice")).toHaveText(/^Toca una carta/);
});

test("sin nada tapado, «Terminar solo» sube las que faltan, y cuenta la ganada", async ({ page }) => {
    const errores: string[] = []; page.on("pageerror", (e) => errores.push(e.message));
    const js: string[] = []; let m: Mesa = repartir(SEMILLA, 1); for (const j of lista()) { if (todoALaVista(m)) break; m = jugar(m, j); js.push(escribir(j)); }
    await poner(page, js); await abrir(page); await expect(movidas(page)).toHaveText(String(js.length)); await page.getByRole("button", { name: "Terminar solo" }).click();
    await expect(page.locator(".pt-fin")).toContainText("Ganaste", { timeout: 25_000 }); await expect(page.locator(".pt-fin")).toContainText("Es tu mejor tiempo."); await expect(page.locator(".pt-marcador")).toContainText("Ganadas1"); expect(errores).toEqual([]);
});

test("arrastrar, tocar y deshacer; una carta que no calza vuelve; la partida se retoma", async ({ page }) => {
    const antes: string[] = []; let m: Mesa = repartir(SEMILLA, 1), j: Exclude<Jugada, "m"> | null = null;
    for (const x of lista()) { if (x !== "m" && x.de[0] === "c" && x.a[0] === "c" && m.columnas[Number(x.a[1])]!.cartas.length) { j = x; break; } m = jugar(m, x); antes.push(escribir(x)); }
    const c = tomar(m, j!.de, j!.n)![0]!, sobre = m.columnas[Number(j!.a[1])]!.cartas.at(-1)!;
    await poner(page, antes); await abrir(page); const n = antes.length; await page.getByRole("button", { name: "Pantalla completa" }).click(); await expect(page.locator("html[data-crece]")).toHaveCount(0); await expect(page.locator("[data-llena]:popover-open")).toHaveCount(1); await expect(movidas(page)).toHaveText(String(n));
    const a = (await naipe(page, c).boundingBox())!, b = (await naipe(page, sobre).boundingBox())!, toma = async (x: number, y: number) => { await page.mouse.move(a.x + a.width / 2, a.y + 8); await page.mouse.down(); await page.mouse.move(x, y, { steps: 8 }); await page.mouse.up(); };
    await toma(a.x + a.width / 2, a.y + 420); await expect(movidas(page)).toHaveText(String(n)); await expect.poll(async () => Math.round((await naipe(page, c).boundingBox())!.x - a.x)).toBe(0);
    await toma(b.x + b.width / 2, b.y + 16); await expect(movidas(page)).toHaveText(String(n + 1)); await expect.poll(async () => Math.abs((await naipe(page, c).boundingBox())!.x - b.x)).toBeLessThan(2);
    await page.getByRole("button", { name: "Deshacer" }).click(); await expect(movidas(page)).toHaveText(String(n)); await expect.poll(async () => Math.abs((await naipe(page, c).boundingBox())!.x - a.x)).toBeLessThan(2);
    const d = donde(m, c)!; expect(destinos(m, d.de, d.n).length).toBeGreaterThan(0); await naipe(page, c).click({ position: { x: 20, y: 8 } }); await expect(movidas(page)).toHaveText(String(n + 1));
    await page.reload(); await expect(movidas(page)).toHaveText(String(n + 1));
});

test("con el teclado: Enter saca del mazo, las flechas llegan a las columnas y hay una sola parada", async ({ page }) => {
    await poner(page, []); await abrir(page); const mesa = page.getByRole("group", { name: "Mesa del solitario" }); await expect(mesa.locator('button[tabindex="0"]')).toHaveCount(1);
    await mesa.locator(".so-mazo").focus(); await page.keyboard.press("Enter"); await expect(movidas(page)).toHaveText("1"); await expect(mesa.locator(".so-mazo")).toBeFocused(); await expect(page.locator(".pt-anuncio").first()).toContainText("Salió");
    await page.keyboard.press("ArrowDown"); await expect(mesa.locator(".so-naipe:focus")).toHaveAttribute("aria-label", /columna \d/); await page.keyboard.press("ArrowRight"); await expect(mesa.locator(".so-naipe:focus")).toHaveCount(1); await expect(mesa.locator('button[tabindex="0"]')).toHaveCount(1);
});

test("en un teléfono angosto caben las siete columnas", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 }); await poner(page, []); await abrir(page);
    const m = await page.evaluate(() => { const r = [...document.querySelectorAll(".so-naipe")].map((e) => e.getBoundingClientRect()); return { izq: Math.min(...r.map((x) => x.left)), der: Math.max(...r.map((x) => x.right)), sobra: document.documentElement.scrollWidth - innerWidth }; });
    expect(m.izq).toBeGreaterThanOrEqual(0); expect(m.der).toBeLessThanOrEqual(320); expect(m.sobra).toBeLessThanOrEqual(0);
});
