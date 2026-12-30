import { expect, test, type Page } from "@playwright/test";
import { Chess } from "chess.js";

/**
 * El ajedrez en /juegos/ajedrez: el motor (Stockfish en un Worker) recién se baja al empezar; tablero de 8 × 8 con
 * teclado, clic y arrastre; promoción, jaque, pista, deshacer, girar; la partida guardada con su historial; y qué pasa
 * si el motor no carga.
 */
test.use({ serviceWorkers: "block" });

const CLAVE = "juegos:ajedrez:partida";
const tablero = (page: Page) => page.getByRole("grid", { name: /tablero/i });
const casilla = (page: Page, c: string) => tablero(page).getByRole("button", { name: new RegExp(`^${c},`) });
const estado = (page: Page) => page.locator(".pt-estado");
const jugadas = (page: Page) => page.locator(".aj-jugadas li");

async function sinRuido(page: Page) {
    await page.route("**/api/analytics**", (r) => r.fulfill({ status: 204 }));
}

/** Deja guardada una partida a medias (solo la primera carga de la pestaña; después manda lo que guarde el juego). */
async function sembrar(page: Page, lista: string[], extra: Record<string, unknown> = {}) {
    await page.addInitScript(([clave, valor]) => {
        if (sessionStorage.getItem("sembrado")) return;
        sessionStorage.setItem("sembrado", "1");
        localStorage.setItem(clave, valor);
    }, [CLAVE, JSON.stringify({ v: 1, partida: { nivel: "principiante", color: "w", jugadas: lista, ...extra }, ajustes: { nivel: "principiante", empieza: "persona" } })] as const);
}

async function empezar(page: Page) {
    await page.getByRole("button", { name: /^Empezar/ }).click();
    await expect(estado(page)).toHaveText(/Te toca/, { timeout: 15_000 });
    // Al empezar, el tablero crece a toda la ventana: medir una casilla antes de que termine da el lugar de partida.
    await expect(page.locator("html")).not.toHaveAttribute("data-crece");
}

async function mover(page: Page, de: string, a: string) {
    await casilla(page, de).click();
    await casilla(page, a).click();
}

test.describe("ajedrez", () => {
    test.beforeEach(async ({ page }) => sinRuido(page));

    test("antes de empezar no se baja el motor y el botón dice cuánto pesa; al empezar baja eso", async ({ page }) => {
        const motor: string[] = [];
        let bytes = 0;
        page.on("request", (r) => { if (r.url().includes("/motores/")) motor.push(r.url()); });
        page.on("requestfinished", async (r) => { if (r.url().includes("/motores/")) bytes += (await r.sizes()).responseBodySize; });
        await page.goto("/juegos/ajedrez");
        await page.waitForLoadState("networkidle");
        expect(motor).toEqual([]);
        await expect(page.getByRole("button", { name: /^Empezar \(descarga 1,9\sMB\)$/ })).toBeVisible();
        await empezar(page);
        expect(motor.some((u) => u.endsWith(".wasm"))).toBe(true);
        expect(bytes / 1e6).toBeLessThanOrEqual(1.95);
    });

    test("llegando desde la portada sin recargar, el motor responde con una jugada legal", async ({ page }) => {
        await page.goto("/");
        await page.evaluate(() => { (window as unknown as { sinRecargar: boolean }).sinRecargar = true; });
        await page.locator('a[href="/juegos/ajedrez#jugar"]').first().click();
        await expect(page).toHaveURL(/\/juegos\/ajedrez$/);
        expect(await page.evaluate(() => (window as unknown as { sinRecargar?: boolean }).sinRecargar)).toBe(true);
        await empezar(page);
        await mover(page, "e2", "e4");
        await expect(jugadas(page).first()).toHaveText(/^1\.\s*e4\s+\S+/, { timeout: 15_000 });
        await expect(estado(page)).toHaveText(/Te toca/);
    });

    test("casillas nombradas por coordenada y contenido; Enter elige y mueve, Escape cancela", async ({ page }) => {
        await sembrar(page, ["d2d4", "a7a6", "b1c3", "a6a5", "c3e4", "h7h6"]);
        await page.goto("/juegos/ajedrez");
        await expect(estado(page)).toHaveText(/Te toca/, { timeout: 15_000 });
        await expect(tablero(page).getByRole("row")).toHaveCount(8);
        await expect(tablero(page).getByRole("button")).toHaveCount(64);
        await expect(casilla(page, "e4")).toHaveAccessibleName("e4, caballo blanco");
        await expect(tablero(page).locator('[tabindex="0"]')).toHaveCount(1);
        await casilla(page, "d4").focus();
        await page.keyboard.press("Enter");
        await expect(casilla(page, "d5")).toHaveAccessibleName("d5, vacía, destino posible");
        await page.keyboard.press("Escape");
        await expect(casilla(page, "d5")).toHaveAccessibleName("d5, vacía");
        await page.keyboard.press("Enter");
        await page.keyboard.press("ArrowUp");
        await expect(casilla(page, "d5")).toBeFocused();
        await page.keyboard.press("Enter");
        await expect(casilla(page, "d5")).toHaveAccessibleName("d5, peón blanco");
        await expect(casilla(page, "d4")).toHaveAttribute("data-ultimo", "");
        await expect(casilla(page, "d5")).toHaveAttribute("data-ultimo", "");
    });

    test("arrastrar una pieza con el mouse la mueve", async ({ page }) => {
        await page.goto("/juegos/ajedrez");
        await empezar(page);
        const de = (await casilla(page, "g1").boundingBox())!;
        const a = (await casilla(page, "f3").boundingBox())!;
        await page.mouse.move(de.x + de.width / 2, de.y + de.height / 2);
        await page.mouse.down();
        await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2, { steps: 8 });
        await page.mouse.up();
        await expect(casilla(page, "f3")).toHaveAccessibleName(/^f3, caballo blanco/);
        await expect(casilla(page, "g1")).toHaveAccessibleName("g1, vacía");
    });

    test("Escape durante un arrastre lo cancela: soltar después no mueve", async ({ page }) => {
        await page.goto("/juegos/ajedrez");
        await empezar(page);
        const de = (await casilla(page, "g1").boundingBox())!;
        const a = (await casilla(page, "f3").boundingBox())!;
        await page.mouse.move(de.x + de.width / 2, de.y + de.height / 2);
        await page.mouse.down();
        await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2, { steps: 8 });
        await expect(page.locator(".aj-flotante")).toHaveCount(1);
        await page.keyboard.press("Escape");
        await expect(page.locator(".aj-flotante")).toHaveCount(0);
        await page.mouse.up();
        await expect(casilla(page, "g1")).toHaveAccessibleName(/^g1, caballo blanco/);
        await expect(casilla(page, "f3")).toHaveAccessibleName("f3, vacía");
    });

    test("recargar mientras el bot prepara su primera jugada la retoma, sin volver a «Empezar»", async ({ page }) => {
        // El motor tarda en bajar: la recarga llega antes de que el bot juegue.
        await page.route("**/motores/**", async (r) => { await new Promise((listo) => setTimeout(listo, 1500)); await r.continue(); });
        await page.goto("/juegos/ajedrez");
        await page.getByRole("radio", { name: "El bot", exact: true }).check();
        await page.getByRole("button", { name: /^Empezar/ }).click();
        await page.reload();
        await expect(jugadas(page)).toHaveCount(1, { timeout: 20_000 });
        await expect(estado(page)).toHaveText(/Te toca/);
        await expect(page.getByRole("button", { name: /^Empezar/ })).toHaveCount(0);
    });

    test("deshacer hasta no tener jugadas aplica los ajustes que quedaron pendientes", async ({ page }) => {
        await page.goto("/juegos/ajedrez");
        await empezar(page);
        await mover(page, "e2", "e4");
        await expect(jugadas(page).first()).toHaveText(/^1\.\s*e4\s+\S+/, { timeout: 15_000 });
        await expect(estado(page)).toHaveText(/Te toca/);
        await page.getByRole("radio", { name: "Club", exact: true }).check();
        await expect(page.getByText("Los cambios se aplican en la partida siguiente.")).toBeVisible();
        await page.getByRole("button", { name: "Deshacer" }).click();
        const nivelGuardado = () => page.evaluate(() => JSON.parse(localStorage.getItem("juegos:ajedrez:partida") ?? "null")?.partida?.nivel);
        await expect.poll(nivelGuardado).toBe("club");
        await expect(page.getByRole("radio", { name: "Club", exact: true })).toBeChecked();
    });

    const REPETICION = ["g1f3", "g8f6", "f3g1", "f6g8", "g1f3", "g8f6", "f3g1", "f6g8"];
    for (const [caso, lista] of [["jugadas que no son texto", [["e2e4"]]], ["jugadas después de unas tablas por repetición", [...REPETICION, "e2e4"]]] as const) {
        test(`una partida guardada con ${caso} se descarta`, async ({ page }) => {
            await sembrar(page, lista as unknown as string[]);
            await page.goto("/juegos/ajedrez");
            const guardadas = () => page.evaluate(() => JSON.parse(localStorage.getItem("juegos:ajedrez:partida") ?? "null")?.partida?.jugadas);
            await expect.poll(guardadas).toEqual([]);
            await expect(page.getByRole("button", { name: /^Empezar/ })).toBeVisible();
        });
    }

    test("coronar abre un selector y pone la pieza elegida", async ({ page }) => {
        await sembrar(page, ["a2a4", "b7b5", "a4b5", "a7a6", "b5a6", "c8b7", "a6b7", "h7h6"]);
        await page.goto("/juegos/ajedrez");
        await expect(estado(page)).toHaveText(/Te toca/, { timeout: 15_000 });
        await mover(page, "b7", "a8");
        const selector = page.getByRole("dialog", { name: /coronar/i });
        await expect(selector).toBeVisible();
        await selector.getByRole("button", { name: "Caballo" }).click();
        await expect(selector).toBeHidden();
        await expect(casilla(page, "a8")).toHaveAccessibleName(/^a8, caballo blanco/);
    });

    test("el jaque se marca en el rey y se anuncia", async ({ page }) => {
        await sembrar(page, ["e2e4", "d7d5"]);
        await page.goto("/juegos/ajedrez");
        await expect(estado(page)).toHaveText(/Te toca/, { timeout: 15_000 });
        await mover(page, "f1", "b5");
        await expect(casilla(page, "e8")).toHaveAccessibleName("e8, rey negro, en jaque");
        await expect(casilla(page, "e8")).toHaveAttribute("data-jaque", "");
        await expect(page.locator(".pt-anuncio")).toHaveText(/jaque/i);
    });

    test("a1 y h8 son casillas oscuras, h1 y a8 claras, también con el tablero girado", async ({ page }) => {
        await page.goto("/juegos/ajedrez");
        const fondo = (c: string) => casilla(page, c).evaluate((el) => getComputedStyle(el).backgroundColor);
        const OSCURA = "rgb(142, 154, 173)", CLARA = "rgb(227, 231, 238)";
        for (let vuelta = 0; vuelta < 2; vuelta++) {
            expect(await fondo("a1")).toBe(OSCURA);
            expect(await fondo("h8")).toBe(OSCURA);
            expect(await fondo("h1")).toBe(CLARA);
            expect(await fondo("a8")).toBe(CLARA);
            expect(await fondo("d1"), "la dama blanca empieza en su color").toBe(CLARA);
            await page.getByRole("button", { name: "Girar" }).click();
        }
    });

    test("el foco del teclado se ve en casillas claras y oscuras (contraste de 3:1 o más), en ambos temas", async ({ page }) => {
        for (const tema of ["oscuro", "claro"]) {
            await page.goto("/juegos/ajedrez");
            await page.evaluate((t) => { localStorage.setItem("tema", t); document.documentElement.dataset.tema = t; }, tema);
            await empezar(page);
            // «Te toca» sale apenas empieza la partida; el foco llega al tablero cuando el motor termina de cargar.
            await expect(tablero(page).locator(":focus")).toHaveCount(1);
            for (const tecla of ["ArrowRight", "ArrowRight"]) {
                await page.keyboard.press(tecla);
                const m = await page.evaluate(() => {
                    const el = document.activeElement as HTMLElement;
                    const cs = getComputedStyle(el);
                    const lum = (c: string) => {
                        const [r, g, b] = (c.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
                        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
                    };
                    const [x, y] = [lum(cs.outlineColor), lum(cs.backgroundColor)].sort((a, b) => b - a);
                    return { casilla: el.getAttribute("aria-label"), visible: el.matches(":focus-visible") && cs.outlineStyle !== "none", contraste: (x + 0.05) / (y + 0.05) };
                });
                expect(m.visible, `${tema} ${m.casilla}`).toBe(true);
                expect(m.contraste, `${tema} ${m.casilla}`).toBeGreaterThanOrEqual(3);
            }
        }
    });

    test("las coordenadas del borde se leen sobre casillas claras y oscuras (contraste de 4,5:1 o más)", async ({ page }) => {
        await page.goto("/juegos/ajedrez");
        const medidas = await page.locator(".aj-coord-fila, .aj-coord-col").evaluateAll((els) => els.map((el) => {
            const lum = (c: string) => {
                const [r, g, b] = (c.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
                return 0.2126 * r + 0.7152 * g + 0.0722 * b;
            };
            const fondo = getComputedStyle(el.parentElement!.querySelector(".aj-casilla")!).backgroundColor;
            const [x, y] = [lum(getComputedStyle(el).color), lum(fondo)].sort((a, b) => b - a);
            return { texto: el.textContent, contraste: (x + 0.05) / (y + 0.05) };
        }));
        expect(medidas).toHaveLength(16);
        for (const m of medidas) expect(m.contraste, m.texto ?? "").toBeGreaterThanOrEqual(4.5);
    });

    test("girar el tablero invierte las coordenadas", async ({ page }) => {
        await page.goto("/juegos/ajedrez");
        const primera = () => tablero(page).getByRole("button").first().getAttribute("aria-label");
        expect(await primera()).toMatch(/^a8,/);
        await page.getByRole("button", { name: "Girar" }).click();
        expect(await primera()).toMatch(/^h1,/);
        await expect(page.locator(".aj-coord-col").first()).toHaveText("h");
    });

    test("la pista marca una jugada legal en menos de 1,5 s; deshacer vuelve dos medias jugadas", async ({ page }) => {
        await page.goto("/juegos/ajedrez");
        await empezar(page);
        // Se mide dentro de la página, del clic a la marca (el sondeo de Playwright agregaría hasta un segundo).
        await page.evaluate(() => {
            const w = window as unknown as { tiempos: { clic?: number; pista?: number } };
            w.tiempos = {};
            document.addEventListener("click", () => { w.tiempos.clic ??= performance.now(); }, true);
            new MutationObserver(() => {
                if (!w.tiempos.pista && document.querySelector("[data-pista]")) w.tiempos.pista = performance.now();
            }).observe(document.querySelector(".aj")!, { subtree: true, attributes: true, attributeFilter: ["data-pista"] });
        });
        await page.getByRole("button", { name: "Pista" }).click();
        await expect(tablero(page).locator("[data-pista]")).toHaveCount(2, { timeout: 4000 });
        const t = await page.evaluate(() => {
            const { clic, pista } = (window as unknown as { tiempos: { clic: number; pista: number } }).tiempos;
            return pista - clic;
        });
        expect(t).toBeLessThanOrEqual(1500);
        const [de, a] = await tablero(page).locator("[data-pista]").evaluateAll((bs) => bs.map((b) => (b.getAttribute("aria-label") ?? "").slice(0, 2)));
        const c = new Chess();
        expect(c.moves({ verbose: true }).some((m) => (m.from === de && m.to === a) || (m.from === a && m.to === de))).toBe(true);
        await mover(page, "e2", "e4");
        await expect(jugadas(page).first()).toHaveText(/^1\.\s*e4\s+\S+/, { timeout: 15_000 });
        await expect(estado(page)).toHaveText(/Te toca/);
        await page.getByRole("button", { name: "Deshacer" }).click();
        await expect(jugadas(page)).toHaveCount(0);
        await expect(casilla(page, "e2")).toHaveAccessibleName("e2, peón blanco");
    });

    test("en un equipo lento, el foco igual llega al tablero cuando carga el motor", async ({ page }) => {
        await page.goto("/juegos/ajedrez");
        await page.waitForLoadState("networkidle"); // el botón ya responde: lo lento empieza después
        const cdp = await page.context().newCDPSession(page);
        await cdp.send("Emulation.setCPUThrottlingRate", { rate: 10 });
        await empezar(page);
        await expect(tablero(page).locator(":focus")).toHaveCount(1);
    });

    test("recargar a media partida trae el historial completo, y la lista se desplaza en su panel", async ({ page }) => {
        // Una partida larga y legal, sin que termine.
        const c = new Chess();
        let semilla = 3;
        const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647);
        const lista: string[] = [];
        while (lista.length < 70) {
            const m = c.moves({ verbose: true }).filter((x) => { c.move(x); const fin = c.isGameOver(); c.undo(); return !fin; });
            const x = m[Math.floor(azar() * m.length)];
            c.move(x);
            lista.push(x.from + x.to + (x.promotion ?? ""));
        }
        await sembrar(page, lista);
        await page.goto("/juegos/ajedrez");
        await expect(estado(page)).toHaveText(/Te toca/, { timeout: 15_000 });
        await expect(jugadas(page)).toHaveCount(35);
        await page.reload();
        await expect(jugadas(page)).toHaveCount(35);
        const panel = page.locator(".aj-jugadas");
        const m = await panel.evaluate((e) => ({ alto: e.scrollHeight, visible: e.clientHeight, abajo: e.scrollTop + e.clientHeight, desborde: getComputedStyle(e).overflowY }));
        expect(m.alto).toBeGreaterThan(m.visible);
        expect(m.desborde).toBe("auto");
        expect(m.abajo).toBeGreaterThanOrEqual(m.alto - 2);
    });

    test("los créditos enlazan la licencia y el código fuente exacto del motor, y las licencias de chess.js y las piezas", async ({ page }) => {
        await page.goto("/juegos/ajedrez");
        const creditos = page.locator("#creditos");
        await expect(creditos.locator('a[href="/motores/stockfish-19.0.2/COPYING.txt"]')).toBeVisible();
        await expect(creditos.locator('a[href="/motores/stockfish-19.0.2/fuentes/stockfish.js-19.0.2.tar.gz"]')).toBeVisible();
        await expect(creditos).toContainText("GPL-3");
        await expect(creditos).toContainText("chess.js");
        await expect(creditos).toContainText("BSD-2");
        await expect(creditos).toContainText("CC BY-SA 3.0");
    });

    test("si el motor no carga, se dice por qué y «Reintentar» funciona cuando vuelve", async ({ page, context }) => {
        await context.route("**/motores/**", (r) => r.abort());
        await page.goto("/juegos/ajedrez");
        await page.getByRole("button", { name: /^Empezar/ }).click();
        await expect(page.getByText(/No se pudo cargar el motor/)).toBeVisible({ timeout: 25_000 });
        await context.unroute("**/motores/**");
        await page.getByRole("button", { name: "Reintentar" }).click();
        await expect(estado(page)).toHaveText(/Te toca/, { timeout: 15_000 });
        await mover(page, "e2", "e4");
        await expect(jugadas(page).first()).toHaveText(/^1\.\s*e4\s+\S+/, { timeout: 15_000 });
    });
});
