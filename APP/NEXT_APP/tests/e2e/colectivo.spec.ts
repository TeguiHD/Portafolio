import { expect, test, type Page } from "@playwright/test";
import { LECCIONES } from "../../src/modules/juegos/colectivo/lecciones";
import { comoVan, delDia, jugar, leToca, nuevoNivel, puedeIr, resolver, type ModoColectivo, type NivelColectivo, type Planes } from "../../src/modules/juegos/colectivo/motor";

/** ¿Me deja en la esquina? en el navegador: el mapa publica el modo, la semilla, el turno, a quién le toca y los dos planes. */
const RUTA = "/juegos/colectivo";
const mapa = (page: Page) => page.locator(".co-mapa");
async function abrir(page: Page, modo: ModoColectivo, semilla: number) {
    await page.addInitScript(([v]) => { if (!localStorage.getItem("juegos:colectivo:partida")) localStorage.setItem("juegos:colectivo:partida", v); }, [JSON.stringify({ v: 2, modo, fecha: null, semilla, planes: [[], []], pistas: 0 })]);
    await page.goto(RUTA);
    await expect(mapa(page)).toHaveAttribute("data-semilla", String(semilla));
    return nuevoNivel(modo, semilla);
}
const tocar = (page: Page, lugar: number) => page.locator(`[data-lugar="${lugar}"][data-puede]`).click();
const planes = (page: Page) => mapa(page).getAttribute("data-planes");
/** Las jugadas que hay que elegir para seguir un plan: las esperas de quien ya terminó se hacen solas. */
function jugadas(n: NivelColectivo, plan: Planes): number[] {
    let p: Planes = [[n.inicios[0]], [n.inicios[1]]]; const r: number[] = [];
    while (!comoVan(n, p).gana) { const v = leToca(p), x = plan[v][p[v].length]; r.push(x); p = jugar(n, p, x); }
    return r;
}

test.describe("¿Me deja en la esquina?", () => {
    test("quien llega por primera vez parte por las lecciones, y con ellas basta para aprender", async ({ page }) => {
        await page.goto(RUTA);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("¿Me deja en la esquina?");
        await expect(page).toHaveTitle("¿Me deja en la esquina? Juego en el navegador | devnico.cl");
        await expect(page.getByRole("radio", { name: "Aprender" })).toBeChecked();
        for (const [i, l] of LECCIONES.entries()) {
            await expect(page.locator(".pt-marcador dd").first()).toHaveText(`${i + 1} de ${LECCIONES.length}`);
            await expect(page.locator(".pt-estado")).toHaveText(`Turno 1 de ${l.nivel.turnos}: mueve el 1`);
            const textos = new Set<string>();
            // Siempre hay un lugar marcado y un texto que dice qué hacer: se gana solo con eso.
            for (let k = 0; k < jugadas(l.nivel, l.plan).length; k++) {
                textos.add(await page.locator(".co-ayuda").innerText());
                await page.locator("[data-sugerido]").click();
            }
            expect(textos.size, "un texto distinto por jugada").toBe(jugadas(l.nivel, l.plan).length);
            const fin = page.getByRole("dialog");
            await expect(fin).toContainText(l.aprendiste);
            await fin.getByRole("button", { name: i < LECCIONES.length - 1 ? "Siguiente lección" : "Jugar en fácil" }).click();
        }
        await expect(mapa(page)).toHaveAttribute("data-modo", "facil");
    });

    test("en una lección se puede ir por otro lado, y la pista dice si todavía se llega", async ({ page }) => {
        await page.goto(RUTA);
        await page.getByRole("button", { name: "Esperar", exact: true }).click();
        await expect(page.locator(".co-ayuda")).toContainText("Vas por otro camino");
        await page.getByRole("button", { name: "Pista" }).click();
        await expect(page.locator(".co-ayuda")).toContainText("no alcanzan a llegar");
        await page.getByRole("button", { name: "Deshacer" }).click();
        await expect(page.locator(".co-ayuda")).toHaveText(LECCIONES[0].dice("Patricia", "Luis")[0]);
    });

    test("se mueven los dos por turno, se cambian y los dos llegan", async ({ page }) => {
        const n = await abrir(page, "facil", 4), js = jugadas(n, resolver(n)!);
        await expect(page.locator(".pt-estado")).toHaveText(`Turno 1 de ${n.turnos}: mueve el 1`);
        await expect(page.locator(".co-encargo li").first()).toContainText("Ahí solo llega el 2");
        await tocar(page, js[0]);
        await expect(page.locator(".pt-estado")).toHaveText(`Turno 1 de ${n.turnos}: mueve el 2`);
        for (const i of js.slice(1)) await tocar(page, i);
        const fin = page.getByRole("dialog", { name: "Llegaron los dos" });
        await expect(fin).toContainText(`en ${n.turnos} turnos, sin pedir pistas`);
        await fin.getByRole("button", { name: "Ver el tablero" }).click();
        await expect(page.locator(".pt-marcador dd")).toHaveText([`${n.turnos} de ${n.turnos}`, "1", "1"]);
        await expect(page.locator(".co-encargo li").first()).toContainText("llegó");
    });

    test("solo se ofrecen los movimientos que permite el recorrido", async ({ page }) => {
        const n = await abrir(page, "dificil", 12);
        const ofrece = () => page.locator("[data-puede]").evaluateAll((xs) => xs.map((x) => Number((x as SVGElement).dataset.lugar)).sort((x, y) => x - y));
        const puede = (v: 0 | 1) => n.lugares.map((_, i) => i).filter((i) => puedeIr(n, v, n.inicios[v], i, 1));
        expect(await ofrece()).toEqual(puede(0));
        await page.getByRole("button", { name: "Esperar", exact: true }).click();
        await expect(mapa(page)).toHaveAttribute("data-auto", "1");
        expect(await ofrece()).toEqual(puede(1));
    });

    test("con el teclado: flechas, Espacio y deshacer", async ({ page }) => {
        const n = await abrir(page, "facil", 4), de = n.inicios[0], otro = n.inicios[1];
        const vecino = n.lugares.findIndex((_, i) => i !== de && puedeIr(n, 0, de, i, 1)), dx = n.lugares[vecino].x - n.lugares[de].x, dy = n.lugares[vecino].y - n.lugares[de].y;
        await mapa(page).focus();
        await page.keyboard.press(dx > 0 ? "ArrowRight" : dx < 0 ? "ArrowLeft" : dy > 0 ? "ArrowDown" : "ArrowUp");
        expect(await planes(page)).toBe(`${de}-${vecino}|${otro}`);
        await page.keyboard.press("Space");
        expect(await planes(page)).toBe(`${de}-${vecino}|${otro}-${otro}`);
        await expect(mapa(page)).toHaveAttribute("data-turno", "1");
        await page.keyboard.press("z"); await page.keyboard.press("z");
        expect(await planes(page)).toBe(`${de}|${otro}`);
    });

    test("seguir las pistas resuelve el nivel, pero no cuenta como sin pistas", async ({ page }) => {
        const n = await abrir(page, "medio", 21);
        for (let i = 0; i < 2 * n.turnos && !(await mapa(page).getAttribute("data-fin")); i++) { await page.getByRole("button", { name: "Pista" }).click(); await page.locator("[data-sugerido]").click(); }
        await expect(page.getByRole("dialog", { name: "Llegaron los dos" })).not.toContainText("sin pedir pistas");
        await page.getByRole("button", { name: "Ver el tablero" }).click();
        await expect(page.locator(".pt-marcador dd")).toHaveText([`${n.turnos} de ${n.turnos}`, "1", "0"]);
    });

    test("al recargar sigue igual, y un plan alterado se corta donde deja de valer", async ({ page }) => {
        const n = await abrir(page, "facil", 4), [a] = resolver(n)!;
        await tocar(page, a[1]);
        const antes = await planes(page);
        await page.reload();
        await expect(mapa(page)).toHaveAttribute("data-planes", antes!);
        const lejos = n.lugares.findIndex((_, i) => !puedeIr(n, 0, n.inicios[0], i, 1));
        await page.evaluate((l) => { const g = JSON.parse(localStorage.getItem("juegos:colectivo:partida")!); g.planes[0] = [g.planes[0][0], l, l]; localStorage.setItem("juegos:colectivo:partida", JSON.stringify(g)); }, lejos);
        await page.reload();
        await expect(mapa(page)).toHaveAttribute("data-planes", `${n.inicios[0]}|${n.inicios[1]}`);
    });

    test("el del día es el de la fecha de Chile", async ({ page }) => {
        await page.clock.setFixedTime(new Date("2026-12-21T01:30:00Z"));
        await page.goto(RUTA);
        await page.getByRole("radio", { name: "Del día" }).check();
        await expect(mapa(page)).toHaveAttribute("data-semilla", String(delDia("2026-12-20").semilla));
    });

    for (const [ancho, alto] of [[320, 568], [390, 844], [820, 1180], [1920, 1080], [3840, 2160]]) test(`cabe en ${ancho} × ${alto}, se lee y se puede tocar`, async ({ page }) => {
        await page.setViewportSize({ width: ancho, height: alto });
        await abrir(page, "dificil", 12);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
        const toque = (await page.locator("[data-puede] .co-toque").first().boundingBox())!;
        expect(Math.min(toque.width, toque.height)).toBeGreaterThanOrEqual(44);
        const letra = await page.locator(".co-nombre").first().evaluate((e: SVGTextElement) => parseFloat(getComputedStyle(e).fontSize) * e.getScreenCTM()!.a);
        expect(letra).toBeGreaterThanOrEqual(10.5);
    });
});
