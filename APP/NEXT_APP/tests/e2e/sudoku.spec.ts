import { expect, test, type Page } from "@playwright/test";

/** Sudoku en /juegos/sudoku: casillas, cifras por teclado y con el teclado de la página, notas, repetidos, del día. */
test.use({ serviceWorkers: "block" });

const celda = (page: Page, f: number, c: number) => page.getByRole("button", { name: new RegExp(`^Fila ${f}, columna ${c},`) });
const tablero = (page: Page) => page.getByRole("group", { name: "Tablero de sudoku, 9 por 9" });

const SOLUCION = "534678912672195348198342567859761423426853791713924856961537284287419635345286179";
const PUZZLE = "53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79";

/** El sudoku clásico con todo puesto salvo la casilla (1,3), que lleva un 4. */
async function sembrarCasiListo(page: Page) {
    await page.addInitScript(([s, p]) => {
        if (sessionStorage.getItem("sembrado")) return;
        sessionStorage.setItem("sembrado", "1");
        const solucion = [...s].map(Number), puzzle = [...p].map((c) => (c === "." ? 0 : Number(c)));
        const valores = solucion.slice(); valores[2] = 0;
        localStorage.setItem("juegos:sudoku:partida", JSON.stringify({ v: 1, modo: "facil", fecha: null, ms: 200_000, resuelto: false, repetidos: true, partida: { puzzle, solucion, valores, notas: new Array(81).fill(0) } }));
    }, [SOLUCION, PUZZLE]);
}

async function vacia(page: Page) {
    const i = await page.locator(".sd-celda").evaluateAll((els) => els.findIndex((e) => !e.hasAttribute("data-pista")));
    return celda(page, Math.floor(i / 9) + 1, (i % 9) + 1);
}

test.describe("sudoku", () => {
    test.beforeEach(async ({ page }) => { await page.route("**/api/analytics**", (r) => r.fulfill({ status: 204 })); });

    test("si el Worker falla después de recibir el pedido, el tablero se arma aquí mismo", async ({ page }) => {
        await page.addInitScript(() => {
            class WorkerQueFalla extends EventTarget {
                postMessage() { setTimeout(() => this.dispatchEvent(new Event("error")), 50); }
                terminate() {}
            }
            (window as unknown as { Worker: unknown }).Worker = WorkerQueFalla;
        });
        await page.goto("/juegos/sudoku");
        await expect(page.locator(".sd")).not.toHaveAttribute("aria-busy", "true", { timeout: 8000 });
        expect(await page.locator(".sd-valor").count()).toBeGreaterThan(20);
    });

    test("81 casillas; poner y borrar con el teclado; las pistas no se tocan", async ({ page }) => {
        await page.goto("/juegos/sudoku");
        await expect(tablero(page)).not.toHaveAttribute("aria-busy", "true", { timeout: 10_000 });
        await expect(tablero(page).getByRole("button")).toHaveCount(81);
        expect(await page.locator(".sd-celda[data-pista]").count()).toBeGreaterThanOrEqual(36);
        const c = await vacia(page);
        await c.click();
        await page.keyboard.press("7");
        await expect(c).toHaveAccessibleName(/, 7(, se repite)?$/);
        await page.keyboard.press("Delete");
        await expect(c).toHaveAccessibleName(/, vacía$/);
        const pista = page.locator(".sd-celda[data-pista]").first();
        const antes = await pista.getAttribute("aria-label");
        await pista.click();
        await page.keyboard.press("1");
        await expect(pista).toHaveAttribute("aria-label", antes!);
    });

    test("notas con N y deshacer", async ({ page }) => {
        await page.goto("/juegos/sudoku");
        await expect(tablero(page)).not.toHaveAttribute("aria-busy", "true", { timeout: 10_000 });
        const c = await vacia(page);
        await c.click();
        await page.keyboard.press("n");
        await expect(page.getByRole("button", { name: "Notas" })).toHaveAttribute("aria-pressed", "true");
        await page.keyboard.press("2");
        await page.keyboard.press("5");
        await expect(c).toHaveAccessibleName(/vacía, notas 2 5$/);
        await page.getByRole("button", { name: "Deshacer" }).click();
        await expect(c).toHaveAccessibleName(/vacía, notas 2$/);
    });

    test("una cifra repetida se marca; con el aviso apagado, no", async ({ page }) => {
        await sembrarCasiListo(page);
        await page.goto("/juegos/sudoku");
        await celda(page, 1, 3).click();
        await page.keyboard.press("5");
        await expect(celda(page, 1, 3)).toHaveAccessibleName("Fila 1, columna 3, 5, se repite");
        await page.getByRole("radio", { name: "No", exact: true }).check();
        await expect(celda(page, 1, 3)).toHaveAccessibleName("Fila 1, columna 3, 5");
    });

    test("poner la última cifra resuelve: diálogo, marcador y mejor tiempo", async ({ page }) => {
        await sembrarCasiListo(page);
        await page.goto("/juegos/sudoku");
        await expect(page.locator(".pt-estado")).toHaveText("Falta 1 casilla.");
        await celda(page, 1, 3).click();
        await page.getByRole("button", { name: /^Poner 4,/ }).click();
        const d = page.getByRole("dialog");
        await expect(d.getByRole("heading")).toHaveText("Sudoku resuelto");
        await expect(d).toContainText("tu mejor tiempo en Fácil");
        await d.getByRole("button", { name: "Ver el tablero" }).click();
        await expect(page.locator(".pt-marcador")).toContainText("Resueltos1");
    });

    test("el del día es el mismo al volver a cargar", async ({ page }) => {
        await page.goto("/juegos/sudoku");
        await page.getByRole("radio", { name: "Del día" }).check();
        await expect(page.locator(".pt-estado")).toContainText("del Sudoku del día", { timeout: 10_000 });
        const pistas = () => page.locator(".sd-celda").evaluateAll((els) => els.map((e) => (e.hasAttribute("data-pista") ? e.textContent : "")).join(","));
        const antes = await pistas();
        await page.reload();
        await expect(page.locator(".pt-estado")).toContainText("del Sudoku del día", { timeout: 10_000 });
        expect(await pistas()).toBe(antes);
        await page.getByRole("button", { name: "Partida nueva" }).click();
        await expect(page.locator(".pt-estado")).toContainText("del Sudoku del día", { timeout: 10_000 });
        expect(await pistas()).toBe(antes);
    });

    test("a 360 px el tablero y las cifras caben", async ({ page }) => {
        await page.setViewportSize({ width: 360, height: 760 });
        await page.goto("/juegos/sudoku");
        await expect(tablero(page)).not.toHaveAttribute("aria-busy", "true", { timeout: 10_000 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
        const t = (await page.locator(".sd-teclado").boundingBox())!;
        expect(t.x + t.width).toBeLessThanOrEqual(360);
    });
});
