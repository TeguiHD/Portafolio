import { expect, test, type Page } from "@playwright/test";
import { azarCon } from "../../src/modules/juegos/comun/azar";
import { aplicar, inicial, jugadas, type Jugada } from "../../src/modules/juegos/damas/motor";
import { hidratada } from "./viva-utils";

/** Damas en /juegos/damas: 64 casillas nombradas, elegir y mover, captura obligatoria marcada, el bot responde. */
test.use({ serviceWorkers: "block" });

const casilla = (page: Page, n: string) => page.getByRole("button", { name: new RegExp(`^${n},`) });
const esperarTurno = (page: Page) => expect(page.locator(".pt-estado")).toHaveText(/^Te toca/, { timeout: 8000 });

test.describe("damas", () => {
    test.beforeEach(async ({ page }) => { await page.route("**/api/analytics**", (r) => r.fulfill({ status: 204 })); });

    test("64 casillas; elegir una pieza muestra sus destinos, mover y el bot responde", async ({ page }) => {
        await page.goto("/juegos/damas");
        await expect(page.locator(".dm-casilla")).toHaveCount(64);
        await expect(casilla(page, "c3")).toHaveAccessibleName("c3, tu peón");
        await expect(casilla(page, "f6")).toHaveAccessibleName("f6, peón del bot");
        await hidratada(page); // el tablero ya viene en el HTML: sin esto, en un equipo ocupado el clic llega antes de que responda
        await expect(casilla(page, "c3")).toHaveAttribute("data-movible", "true"); // recién ahí partió la partida
        await casilla(page, "c3").click();
        await expect(casilla(page, "c3")).toHaveAccessibleName("c3, tu peón, elegida");
        await expect(casilla(page, "b4")).toHaveAccessibleName("b4, vacía, destino");
        await expect(casilla(page, "d4")).toHaveAccessibleName("d4, vacía, destino");
        await casilla(page, "d4").click();
        await expect(casilla(page, "d4")).toHaveAccessibleName(/^d4, tu peón/);
        await esperarTurno(page);
        await expect(page.locator(".pt-anuncio")).toContainText("El bot mueve");
    });

    test("la captura obligatoria se marca y es la única jugada", async ({ page }) => {
        await page.addInitScript(() => {
            if (sessionStorage.getItem("sembrado")) return;
            sessionStorage.setItem("sembrado", "1");
            localStorage.setItem("juegos:damas:partida", JSON.stringify({ v: 1, ajustes: { nivel: "facil", empieza: "persona" },
                partida: { nivel: "facil", empieza: "b", jugadas: [{ camino: [42, 35], capturas: [] }, { camino: [21, 28], capturas: [] }] } }));
        });
        await page.goto("/juegos/damas");
        await expect(page.locator(".pt-estado")).toHaveText("Te toca: tienes que comer.");
        await expect(casilla(page, "d4")).toHaveAccessibleName("d4, tu peón, tiene que comer");
        await casilla(page, "a3").click();
        await expect(page.locator(".pt-anuncio")).toHaveText("Tienes que comer con una de las piezas marcadas.");
        await casilla(page, "d4").click();
        await expect(casilla(page, "f6")).toHaveAccessibleName("f6, vacía, destino, come 1");
        await casilla(page, "f6").click();
        await expect(page.locator(".pt-anuncio")).toContainText("Mueves d4 a f6, come una pieza");
    });

    test("dos capturas que terminan en la misma casilla: se elige por dónde pasar", async ({ page }) => {
        // Veinte medias jugadas al azar (semilla 140) dejan dos caminos desde e3 a e7: por c5 (come d4 y d6) o por g5 (f4 y f6).
        const azar = azarCon(140);
        let e = inicial("b");
        const hechas: Jugada[] = [];
        for (let k = 0; k < 20; k++) { const js = jugadas(e); const j = js[Math.floor(azar() * js.length)]; hechas.push(j); e = aplicar(e, j); }
        await page.addInitScript((js) => {
            if (sessionStorage.getItem("sembrado")) return;
            sessionStorage.setItem("sembrado", "1");
            localStorage.setItem("juegos:damas:partida", JSON.stringify({ v: 1, ajustes: { nivel: "facil", empieza: "persona" },
                partida: { nivel: "facil", empieza: "b", jugadas: js } }));
        }, hechas);
        await page.goto("/juegos/damas");
        await expect(page.locator(".pt-estado")).toHaveText("Te toca: tienes que comer.");
        await casilla(page, "e3").click();
        // e7 no se puede tocar todavía: primero el paso.
        await expect(casilla(page, "e7")).not.toHaveAccessibleName(/destino/);
        await expect(casilla(page, "c5")).toHaveAccessibleName(/paso de la captura/);
        await expect(casilla(page, "g5")).toHaveAccessibleName(/paso de la captura/);
        await casilla(page, "g5").click();
        await expect(casilla(page, "e7")).toHaveAccessibleName(/destino, come 2/);
        await casilla(page, "e7").click();
        await expect(page.locator(".pt-anuncio")).toContainText("come 2 piezas");
        await expect(casilla(page, "f4")).toHaveAccessibleName(/^f4, vacía/);
        await expect(casilla(page, "f6")).toHaveAccessibleName(/^f6, vacía/);
        await expect(casilla(page, "d4")).not.toHaveAccessibleName(/^d4, vacía/);
    });

    test("deshacer vuelve atrás tu jugada y la del bot", async ({ page }) => {
        await page.goto("/juegos/damas");
        await casilla(page, "c3").click();
        await casilla(page, "d4").click();
        await esperarTurno(page);
        await page.getByRole("button", { name: "Deshacer" }).click();
        await expect(casilla(page, "c3")).toHaveAccessibleName("c3, tu peón");
        await expect(casilla(page, "d4")).toHaveAccessibleName("d4, vacía");
    });

    test("teclado: flechas y Enter eligen y mueven", async ({ page }) => {
        await page.goto("/juegos/damas");
        // Hasta que termina de cargar la partida guardada, el tablero no recibe jugadas.
        await expect(page.locator(".dm")).toHaveAttribute("data-turno", "persona");
        await casilla(page, "c3").focus();
        await page.keyboard.press("Enter");
        await page.keyboard.press("ArrowUp");
        await page.keyboard.press("ArrowRight");
        await expect(casilla(page, "d4")).toBeFocused();
        await page.keyboard.press("Enter");
        await expect(casilla(page, "d4")).toHaveAccessibleName(/^d4, tu peón/);
    });

    test("a 360 px el tablero cabe", async ({ page }) => {
        await page.setViewportSize({ width: 360, height: 760 });
        await page.goto("/juegos/damas");
        await expect(page.locator(".dm-casilla")).toHaveCount(64);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    });
});
