import { expect, test, type Page } from "@playwright/test";

/** Reversi en /juegos/reversi: 64 casillas, las jugadas posibles marcadas, las fichas se dan vuelta y el bot responde. */
test.use({ serviceWorkers: "block" });

const casilla = (page: Page, n: string) => page.getByRole("button", { name: new RegExp(`^${n},`) });
const esperarTurno = (page: Page) => expect(page.locator(".pt-estado")).toHaveText(/^Te toca/, { timeout: 8000 });

test.describe("reversi", () => {
    test.beforeEach(async ({ page }) => { await page.route("**/api/analytics**", (r) => r.fulfill({ status: 204 })); });

    test("salen las negras (tú): cuatro jugadas marcadas; jugar da vuelta y el bot responde", async ({ page }) => {
        await page.goto("/juegos/reversi");
        await expect(page.locator(".rv-casilla")).toHaveCount(64);
        await expect(page.locator(".rv-casilla[data-puede]")).toHaveCount(4);
        await expect(casilla(page, "d3")).toHaveAccessibleName("d3, libre, das vuelta 1 ficha");
        await expect(casilla(page, "d4")).toHaveAccessibleName("d4, del bot");
        await casilla(page, "d3").click();
        await expect(casilla(page, "d4")).toHaveAccessibleName("d4, tuya");
        await expect(page.locator(".rv-cuenta")).toContainText("Tú: 4 fichas");
        await esperarTurno(page);
        await expect(page.locator(".pt-anuncio")).toContainText("El bot juega");
    });

    test("tocar una casilla sin jugada lo explica y no juega", async ({ page }) => {
        await page.goto("/juegos/reversi");
        await casilla(page, "a1").click();
        await expect(page.locator(".pt-anuncio")).toHaveText("En a1 no encierras ninguna ficha.");
        await expect(casilla(page, "a1")).toHaveAccessibleName("a1, libre");
    });

    test("sin jugadas propias se pasa solo y el bot vuelve a jugar", async ({ page }) => {
        // Una partida real (empezó el bot; tú llevas las blancas) en que a las blancas no les queda jugada.
        await page.addInitScript(() => {
            if (sessionStorage.getItem("sembrado")) return;
            sessionStorage.setItem("sembrado", "1");
            localStorage.setItem("juegos:reversi:partida", JSON.stringify({ v: 1, ajustes: { nivel: "facil", empieza: "bot" },
                partida: { nivel: "facil", persona: 2, jugadas: [29, 21, 20, 37, 22, 13, 38, 19, 26, 15, 46, 45, 44, 53, 30, 43, 5, 54, 47, 12, 23, 25, 55, 31, 39, 14, 7] } }));
        });
        await page.goto("/juegos/reversi");
        await expect(page.locator(".pt-estado")).toHaveText("No tienes jugadas: pasas.");
        await expect(page.locator(".rv-casilla[data-puede]")).toHaveCount(0);
        await expect(page.locator(".pt-anuncio")).toContainText(/No tienes jugadas: pasas el turno\.|El bot juega/, { timeout: 5000 });
        await expect(page.locator(".pt-anuncio")).toContainText("El bot juega", { timeout: 8000 });
    });

    test("deshacer vuelve a antes de tu jugada", async ({ page }) => {
        await page.goto("/juegos/reversi");
        await casilla(page, "d3").click();
        await esperarTurno(page);
        await page.getByRole("button", { name: "Deshacer" }).click();
        await expect(page.locator(".rv-casilla[data-puede]")).toHaveCount(4);
        await expect(casilla(page, "d4")).toHaveAccessibleName("d4, del bot");
    });

    test("a 360 px el tablero cabe", async ({ page }) => {
        await page.setViewportSize({ width: 360, height: 760 });
        await page.goto("/juegos/reversi");
        await expect(page.locator(".rv-casilla")).toHaveCount(64);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    });
});
