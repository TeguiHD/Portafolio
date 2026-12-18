import { expect, test, type Page } from "@playwright/test";
import { azarCon } from "../../src/modules/juegos/comun/azar";
import { abrir, nuevo } from "../../src/modules/juegos/buscaminas/motor";

/** Buscaminas en /juegos/buscaminas: tablero de botones, banderas, onda al abrir, tiempos guardados. */
test.use({ serviceWorkers: "block" });

const celda = (page: Page, f: number, c: number) => page.getByRole("button", { name: new RegExp(`^Fila ${f}, columna ${c},`) });
const tablero = (page: Page) => page.getByRole("group", { name: /Tablero de buscaminas/ });
/** React ya conectó sus manejadores a las casillas (los eventos despachados antes se pierden). */
const hidratado = (page: Page) => page.waitForFunction(() => {
    const c = document.querySelector(".bm-celda");
    return !!c && Object.keys(c).some((k) => k.startsWith("__reactProps"));
});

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
        // El diálogo deja inerte el resto: él mismo dice dónde estaba la mina.
        await expect(page.getByRole("dialog")).toHaveAccessibleDescription(/^Mina en fila 1, columna 5\./);
        await page.getByRole("dialog").getByRole("button", { name: "Ver el tablero" }).click();
        await expect(page.locator(".bm-celda[data-explotada]")).toHaveCount(1);
        await expect(page.locator(".bm-celda[data-mina]")).toHaveCount(10);
    });

    test("el reloj guardado incluye lo que se pensó antes de salir, aunque no se haya jugado", async ({ page }) => {
        await page.clock.install();
        await sembrar(page);
        await page.goto("/juegos/buscaminas");
        await expect(page.locator(".pt-reloj")).toHaveText(/0:4\d/);
        await page.clock.fastForward(60_000);
        await page.goto("/juegos");
        const ms = await page.evaluate(() => JSON.parse(localStorage.getItem("juegos:buscaminas:partida")!).ms);
        expect(ms).toBeGreaterThanOrEqual(100_000);
    });

    test("al navegar dentro del sitio también se guarda el tiempo", async ({ page }) => {
        await page.clock.install();
        await sembrar(page);
        await page.goto("/juegos/buscaminas");
        await expect(page.locator(".pt-reloj")).toHaveText(/0:4\d/);
        await page.clock.fastForward(30_000);
        await page.evaluate(() => (document.querySelector('a[href="/juegos"]') as HTMLAnchorElement).click());
        await page.waitForURL(/\/juegos$/);
        // El juego se desmonta después de que cambia la dirección: se espera ese guardado, sin leer antes de tiempo.
        await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("juegos:buscaminas:partida")!).ms), { timeout: 5_000 })
            .toBeGreaterThanOrEqual(70_000);
    });

    test("toque largo: una bandera aunque el navegador mande además su menú contextual", async ({ page }) => {
        await page.goto("/juegos/buscaminas");
        await hidratado(page);
        const c = celda(page, 3, 3);
        const tocar = (tipo: string) => c.dispatchEvent(tipo, { pointerType: "touch", pointerId: 7, isPrimary: true, bubbles: true, button: 0 });
        // El menú llega después del toque largo…
        await tocar("pointerdown");
        await page.waitForTimeout(700);
        await c.dispatchEvent("contextmenu", { bubbles: true, cancelable: true });
        await tocar("pointerup");
        await c.dispatchEvent("click", { bubbles: true, detail: 1 });
        await expect(c).toHaveAccessibleName("Fila 3, columna 3, con bandera");
        // …o antes de que se cumpla el tiempo.
        const d = celda(page, 4, 4);
        const tocarD = (tipo: string) => d.dispatchEvent(tipo, { pointerType: "touch", pointerId: 8, isPrimary: true, bubbles: true, button: 0 });
        await tocarD("pointerdown");
        await d.dispatchEvent("contextmenu", { bubbles: true, cancelable: true });
        await page.waitForTimeout(700);
        await tocarD("pointerup");
        await d.dispatchEvent("click", { bubbles: true, detail: 1 });
        await expect(d).toHaveAccessibleName("Fila 4, columna 4, con bandera");
    });

    test("un toque largo sin clic después no se come el clic siguiente", async ({ page }) => {
        await page.goto("/juegos/buscaminas");
        await hidratado(page);
        const c = celda(page, 3, 3);
        await c.dispatchEvent("pointerdown", { pointerType: "touch", pointerId: 9, isPrimary: true, bubbles: true });
        await page.waitForTimeout(700);
        await c.dispatchEvent("pointerup", { pointerType: "touch", pointerId: 9, isPrimary: true, bubbles: true });
        await expect(c).toHaveAccessibleName("Fila 3, columna 3, con bandera");
        // El clic siguiente abre su casilla (la primera nunca es mina): no queda «cerrada».
        await celda(page, 7, 7).click();
        await expect(celda(page, 7, 7)).not.toHaveAccessibleName(/cerrada$/);
    });

    test("al reventar una mina vecina con el acorde, el aviso nombra la mina, no el número", async ({ page }) => {
        // Minas en toda la fila 1 y en (2,1); (2,2) muestra un 4; una bandera mal puesta en (2,3).
        await page.addInitScript(() => {
            localStorage.setItem("juegos:buscaminas:partida", JSON.stringify({
                v: 1, nivel: "principiante", toque: "abrir", ms: 0,
                partida: { filas: 9, columnas: 9, minas: 10, mapa: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], abiertas: [10], banderas: [0, 1, 2, 11], fin: null },
            }));
        });
        await page.goto("/juegos/buscaminas");
        await celda(page, 2, 2).click();
        await expect(page.getByRole("dialog").getByRole("heading")).toHaveText("Pisaste una mina");
        await expect(page.locator(".pt-anuncio")).toHaveText(/^Mina en fila 2, columna 1\./);
    });

    test("si el acorde abre una sola casilla, el aviso nombra esa casilla", async ({ page }) => {
        // Todo lo seguro abierto salvo (2,3) y (9,9); banderas justas alrededor del 4 de (2,2).
        await page.addInitScript(() => {
            const abiertas = Array.from({ length: 81 }, (_, i) => i).filter((i) => i > 9 && i !== 11 && i !== 80);
            localStorage.setItem("juegos:buscaminas:partida", JSON.stringify({
                v: 1, nivel: "principiante", toque: "abrir", ms: 0,
                partida: { filas: 9, columnas: 9, minas: 10, mapa: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], abiertas, banderas: [0, 1, 2, 9], fin: null },
            }));
        });
        await page.goto("/juegos/buscaminas");
        await celda(page, 2, 2).click();
        await expect(page.locator(".pt-anuncio")).toHaveText("Fila 2, columna 3: 3 minas cerca.");
    });

    test("una partida guardada que no calza con su nivel se descarta", async ({ page }) => {
        const experto = abrir(nuevo(16, 30, 99), 7 * 30 + 10, azarCon(3));
        await page.addInitScript((partida) => {
            localStorage.setItem("juegos:buscaminas:partida", JSON.stringify({ v: 1, nivel: "principiante", toque: "abrir", ms: 0, partida }));
        }, experto);
        await page.goto("/juegos/buscaminas");
        await hidratado(page);
        // El tablero inicial del HTML ya es 9 × 9: la señal de que se leyó lo guardado es que se reemplazó por uno válido.
        await expect.poll(() => page.evaluate(() => {
            const g = JSON.parse(localStorage.getItem("juegos:buscaminas:partida") ?? "null");
            return g && `${g.nivel} ${g.partida.filas}x${g.partida.columnas} ${g.partida.mapa === null}`;
        })).toBe("principiante 9x9 true");
        await expect(tablero(page)).toHaveAccessibleName("Tablero de buscaminas, 9 por 9, 10 minas");
    });

    test("una partida experta horizontal se recupera en vertical a 360 px, y vuelve a horizontal al ensanchar", async ({ page }) => {
        const experto = abrir(nuevo(16, 30, 99), 7 * 30 + 10, azarCon(3));
        await page.addInitScript((partida) => {
            if (sessionStorage.getItem("sembrado")) return;
            sessionStorage.setItem("sembrado", "1");
            localStorage.setItem("juegos:buscaminas:partida", JSON.stringify({ v: 1, nivel: "experto", toque: "abrir", ms: 5000, partida }));
        }, experto);
        await page.setViewportSize({ width: 360, height: 760 });
        await page.goto("/juegos/buscaminas");
        await expect(tablero(page)).toHaveAccessibleName("Tablero de buscaminas, 30 por 16, 99 minas");
        // La casilla que se tocó, (8, 11), quedó en (11, 8), abierta.
        await expect(celda(page, 11, 8)).not.toHaveAccessibleName(/cerrada$/);
        const abiertas = await page.locator(".bm-celda[data-abierta]").count();
        expect(abiertas).toBe(experto.abiertas.length);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
        await page.setViewportSize({ width: 1280, height: 800 });
        await expect(tablero(page)).toHaveAccessibleName("Tablero de buscaminas, 16 por 30, 99 minas");
        await expect(celda(page, 8, 11)).not.toHaveAccessibleName(/cerrada$/);
        expect(await page.locator(".bm-celda[data-abierta]").count()).toBe(abiertas);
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

    test("cerrar una pestaña vieja no pisa la partida que siguió en otra", async ({ context }) => {
        await context.route("**/api/analytics**", (r) => r.fulfill({ status: 204 }));
        const vieja = await context.newPage();
        await sembrar(vieja);
        await vieja.goto("/juegos/buscaminas");
        await hidratado(vieja);
        const otra = await context.newPage();
        await otra.goto("/juegos/buscaminas");
        await hidratado(otra);
        await celda(otra, 9, 9).click();
        await expect(otra.getByRole("dialog").getByRole("heading")).toHaveText("Despejaste el tablero");
        await vieja.evaluate(() => dispatchEvent(new PageTransitionEvent("pagehide")));
        expect(await vieja.evaluate(() => JSON.parse(localStorage.getItem("juegos:buscaminas:partida")!).partida.fin)).toBe("ganada");
    });

    test("si la hora del equipo retrocede, el tiempo guardado no baja", async ({ page }) => {
        await page.clock.install({ time: new Date("2026-12-18T15:00:00Z") });
        await sembrar(page);
        await page.goto("/juegos/buscaminas");
        await expect(page.locator(".pt-reloj")).toHaveText(/0:4\d/);
        await page.clock.setSystemTime(new Date("2026-12-18T14:00:00Z"));
        await page.evaluate(() => dispatchEvent(new PageTransitionEvent("pagehide")));
        expect(await page.evaluate(() => JSON.parse(localStorage.getItem("juegos:buscaminas:partida")!).ms)).toBeGreaterThanOrEqual(41_000);
    });

    test("ganar en menos de un segundo no deja un récord de 0:00", async ({ page }) => {
        const T0 = new Date("2026-12-18T15:00:00Z");
        await page.clock.install({ time: T0 });
        await page.addInitScript(() => {
            const mapa = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
            localStorage.setItem("juegos:buscaminas:partida", JSON.stringify({
                v: 1, nivel: "principiante", toque: "abrir", ms: 0,
                partida: { filas: 9, columnas: 9, minas: 10, mapa, abiertas: Array.from({ length: 70 }, (_, k) => k + 10), banderas: [], fin: null },
            }));
        });
        await page.goto("/juegos/buscaminas");
        await hidratado(page);
        // El reloj vuelve al instante de la carga: la partida dura 0 ms (como el tablero de respaldo, que se gana de un toque).
        await page.clock.setSystemTime(T0);
        await celda(page, 9, 9).click();
        await expect(page.getByRole("dialog").getByRole("heading")).toHaveText("Despejaste el tablero");
        expect(await page.evaluate(() => JSON.parse(localStorage.getItem("juegos:buscaminas:tiempos") ?? "{}").mejores?.principiante)).toBeUndefined();
        await expect(page.locator(".pt-marcador")).toContainText("Ganadas1");
    });

    test("un segundo dedo no deshace la bandera del primero", async ({ page }) => {
        await page.goto("/juegos/buscaminas");
        await hidratado(page);
        const a = celda(page, 3, 3), b = celda(page, 6, 6);
        await a.dispatchEvent("pointerdown", { pointerType: "touch", pointerId: 1, isPrimary: true, bubbles: true });
        await page.waitForTimeout(700);
        await b.dispatchEvent("pointerdown", { pointerType: "touch", pointerId: 2, isPrimary: false, bubbles: true });
        await a.dispatchEvent("contextmenu", { bubbles: true, cancelable: true });
        await a.dispatchEvent("pointerup", { pointerType: "touch", pointerId: 1, isPrimary: true, bubbles: true });
        await a.dispatchEvent("click", { bubbles: true, detail: 1 });
        await expect(a).toHaveAccessibleName("Fila 3, columna 3, con bandera");
    });

    test("al darse vuelta el tablero, el foco del teclado sigue en la misma casilla", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        await page.goto("/juegos/buscaminas");
        await hidratado(page);
        await page.getByRole("radio", { name: "Experto" }).check();
        await expect(tablero(page)).toHaveAccessibleName("Tablero de buscaminas, 16 por 30, 99 minas");
        await celda(page, 1, 1).focus();
        for (let k = 0; k < 7; k++) await page.keyboard.press("ArrowRight");
        await expect(page.locator(":focus")).toHaveAccessibleName(/^Fila 1, columna 8,/);
        await page.setViewportSize({ width: 390, height: 844 });
        await expect(tablero(page)).toHaveAccessibleName("Tablero de buscaminas, 30 por 16, 99 minas");
        // (1, 8) del tablero horizontal es (8, 1) del vertical; F pone la bandera justo ahí.
        await expect(page.locator(":focus")).toHaveAccessibleName(/^Fila 8, columna 1,/);
        await page.keyboard.press("f");
        await expect(celda(page, 8, 1)).toHaveAccessibleName("Fila 8, columna 1, con bandera");
    });
});
