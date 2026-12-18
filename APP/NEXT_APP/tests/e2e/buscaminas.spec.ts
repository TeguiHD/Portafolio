import { expect, test, type Page } from "@playwright/test";

/** Buscaminas en /juegos/buscaminas: tablero de botones, banderas, onda al abrir, tiempos guardados. */
test.use({ serviceWorkers: "block" });

const celda = (page: Page, f: number, c: number) => page.getByRole("button", { name: new RegExp(`^Fila ${f}, columna ${c},`) });
const tablero = (page: Page) => page.getByRole("group", { name: /Tablero de buscaminas/ });

/** Principiante con las minas en la fila 1 y en (2,1), y todo lo seguro abierto salvo la última casilla. */
async function sembrar(page: Page) {
    await page.addInitScript(() => {
        if (sessionStorage.getItem("sembrado")) return;
        sessionStorage.setItem("sembrado", "1");
        const mapa = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
        const abiertas = Array.from({ length: 70 }, (_, k) => k + 10);
        localStorage.setItem("juegos:buscaminas:partida", JSON.stringify({
            v: 1, nivel: "principiante", toque: "abrir", ms: 41_000,
            partida: { filas: 9, columnas: 9, minas: 10, mapa, abiertas, banderas: [], fin: null },
        }));
    });
}

test.describe("buscaminas", () => {
    test.beforeEach(async ({ page }) => { await page.route("**/api/analytics**", (r) => r.fulfill({ status: 204 })); });

    test("81 casillas nombradas; el primer toque abre una zona sin minas y echa a andar el reloj", async ({ page }) => {
        await page.goto("/juegos/buscaminas");
        await expect(tablero(page)).toHaveAccessibleName("Tablero de buscaminas, 9 por 9, 10 minas");
        await expect(tablero(page).getByRole("button")).toHaveCount(81);
        await expect(page.locator(".pt-estado")).toHaveText("Toca cualquier casilla para empezar.");
        await celda(page, 5, 5).click();
        expect(await page.locator(".bm-celda[data-abierta]").count()).toBeGreaterThanOrEqual(9);
        await expect(page.locator(".pt-estado")).toHaveText(/Quedan 10 minas/);
        await expect(page.locator(".pt-reloj")).toHaveText(/0:0[1-9]/, { timeout: 4000 });
    });

    test("bandera con clic derecho y con la tecla F; las flechas mueven el foco", async ({ page }) => {
        await page.goto("/juegos/buscaminas");
        await celda(page, 1, 1).click({ button: "right" });
        await expect(celda(page, 1, 1)).toHaveAccessibleName("Fila 1, columna 1, con bandera");
        await expect(page.locator(".pt-estado")).toHaveText("Toca cualquier casilla para empezar.");
        await celda(page, 1, 1).focus();
        await page.keyboard.press("ArrowRight");
        await expect(celda(page, 1, 2)).toBeFocused();
        await page.keyboard.press("f");
        await expect(celda(page, 1, 2)).toHaveAccessibleName("Fila 1, columna 2, con bandera");
    });

    test("modo bandera: tocar pone bandera en vez de abrir", async ({ page }) => {
        await page.goto("/juegos/buscaminas");
        await page.getByRole("radio", { name: "Poner bandera" }).check();
        await celda(page, 3, 3).click();
        await expect(celda(page, 3, 3)).toHaveAccessibleName("Fila 3, columna 3, con bandera");
    });

    test("ganar: diálogo, marcador y mejor tiempo guardado", async ({ page }) => {
        await sembrar(page);
        await page.goto("/juegos/buscaminas");
        await celda(page, 9, 9).click();
        const d = page.getByRole("dialog");
        await expect(d.getByRole("heading")).toHaveText("Despejaste el tablero");
        await expect(d).toContainText("tu mejor tiempo en Principiante");
        await d.getByRole("button", { name: "Ver el tablero" }).click();
        const marcador = page.locator(".pt-marcador");
        await expect(marcador).toContainText("Ganadas1");
        await expect(marcador).toContainText(/Mejor0:4\d/);
        expect(await page.evaluate(() => JSON.parse(localStorage.getItem("juegos:buscaminas:tiempos") ?? "{}").mejores?.principiante)).toBeGreaterThanOrEqual(41);
    });

    test("perder: la mina explota y se ven las demás", async ({ page }) => {
        await sembrar(page);
        await page.goto("/juegos/buscaminas");
        await celda(page, 1, 5).click();
        await expect(page.getByRole("dialog").getByRole("heading")).toHaveText("Pisaste una mina");
        await page.getByRole("dialog").getByRole("button", { name: "Ver el tablero" }).click();
        await expect(page.locator(".bm-celda[data-explotada]")).toHaveCount(1);
        await expect(page.locator(".bm-celda[data-mina]")).toHaveCount(10);
    });

    test("a 360 px el experto va en vertical y nada desborda", async ({ page }) => {
        await page.setViewportSize({ width: 360, height: 760 });
        await page.goto("/juegos/buscaminas");
        await page.getByRole("radio", { name: "Experto" }).check();
        await expect(tablero(page)).toHaveAccessibleName("Tablero de buscaminas, 30 por 16, 99 minas");
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
        const caja = (await tablero(page).boundingBox())!;
        expect(caja.width).toBeLessThanOrEqual(360);
    });
});
