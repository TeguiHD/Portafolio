import { expect, test, type Page } from "@playwright/test";
import { delDia, nuevoNivel, puedeIr, resolver, type ModoColectivo } from "../../src/modules/juegos/colectivo/motor";

/** ¿Me deja en la esquina? en el navegador: el mapa publica el modo, la semilla, el turno y los dos planes. */
const RUTA = "/juegos/colectivo";
const mapa = (page: Page) => page.locator(".co-mapa");
async function abrir(page: Page, modo: ModoColectivo, semilla: number) {
    await page.addInitScript(([v]) => { if (!localStorage.getItem("juegos:colectivo:partida")) localStorage.setItem("juegos:colectivo:partida", v); }, [JSON.stringify({ v: 1, modo, fecha: null, semilla, planes: [[], []], turno: 0, pistas: 0 })]);
    await page.goto(RUTA);
    await expect(mapa(page)).toHaveAttribute("data-semilla", String(semilla));
    return nuevoNivel(modo, semilla);
}
const tocar = (page: Page, lugar: number) => page.locator(`[data-lugar="${lugar}"][data-puede]`).click();
const planes = (page: Page) => mapa(page).getAttribute("data-planes");

test.describe("¿Me deja en la esquina?", () => {
    test("se planifica uno, se maneja el otro y los dos llegan", async ({ page }) => {
        const n = await abrir(page, "facil", 4), [a, b] = resolver(n)!;
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("¿Me deja en la esquina?");
        await expect(page).toHaveTitle("¿Me deja en la esquina? Juego en el navegador | devnico.cl");
        await expect(page.locator(".pt-estado")).toHaveText(`Planifica el primero, turno 1 de ${n.turnos}`);
        for (const i of a.slice(1)) await tocar(page, i);
        await page.getByRole("button", { name: "Manejar el segundo" }).click();
        await expect(mapa(page)).toHaveAttribute("data-auto", "1");
        for (const i of b.slice(1)) await tocar(page, i);
        const fin = page.getByRole("dialog", { name: "Llegaron los dos" });
        await expect(fin).toContainText(`en ${n.turnos} turnos, sin pedir pistas`);
        await fin.getByRole("button", { name: "Ver el tablero" }).click();
        await expect(page.locator(".pt-marcador dd")).toHaveText([`${n.turnos} de ${n.turnos}`, "1", "1"]);
    });

    test("solo se ofrecen los movimientos que permite el recorrido", async ({ page }) => {
        const n = await abrir(page, "dificil", 12);
        const ofrece = await page.locator("[data-puede]").evaluateAll((xs) => xs.map((x) => Number((x as SVGElement).dataset.lugar)));
        expect(ofrece.sort((x, y) => x - y)).toEqual(n.lugares.map((_, i) => i).filter((i) => puedeIr(n, 0, n.inicios[0], i, 1)));
    });

    test("con el teclado: flechas, Espacio, deshacer y Enter", async ({ page }) => {
        const n = await abrir(page, "facil", 4), de = n.inicios[0];
        const vecino = n.lugares.findIndex((_, i) => i !== de && puedeIr(n, 0, de, i, 1)), dx = n.lugares[vecino].x - n.lugares[de].x, dy = n.lugares[vecino].y - n.lugares[de].y;
        await mapa(page).focus();
        await page.keyboard.press(dx > 0 ? "ArrowRight" : dx < 0 ? "ArrowLeft" : dy > 0 ? "ArrowDown" : "ArrowUp");
        expect(await planes(page)).toBe(`${de}-${vecino}|${n.inicios[1]}`);
        await page.keyboard.press("Space");
        expect(await planes(page)).toBe(`${de}-${vecino}-${vecino}|${n.inicios[1]}`);
        await page.keyboard.press("z");
        expect(await planes(page)).toBe(`${de}-${vecino}|${n.inicios[1]}`);
        await page.keyboard.press("Enter");
        await expect(mapa(page)).toHaveAttribute("data-auto", "1");
        await page.keyboard.press("z");
        await expect(mapa(page)).toHaveAttribute("data-auto", "0");
    });

    test("seguir las pistas resuelve el nivel, pero no cuenta como sin pistas", async ({ page }) => {
        const n = await abrir(page, "medio", 21);
        for (const auto of [0, 1]) {
            for (let i = 0; i <= n.turnos; i++) {
                if (await page.getByRole("dialog").isVisible()) break;
                await page.getByRole("button", { name: "Pista" }).click();
                const s = page.locator("[data-sugerido][data-puede]");
                if (!(await s.count())) break;
                await s.click();
                if (auto && (await mapa(page).getAttribute("data-fin"))) break;
            }
            if (!auto) await page.getByRole("button", { name: "Manejar el segundo" }).click();
        }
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
        await page.getByRole("radio", { name: "Del día" }).check({ force: true });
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
