import { expect, test, type Page } from "@playwright/test";

/**
 * El Gato en /juegos/gato: teclado, el bot en su Worker, el marcador, recargar a media partida y sin localStorage.
 * La persona juega con X; el bot con O.
 */
test.use({ serviceWorkers: "block" });

const casillas = (page: Page) => page.getByRole("grid", { name: /tablero/i }).getByRole("button");
const casilla = (page: Page, i: number) => page.getByRole("button", { name: new RegExp(`^Fila ${Math.floor(i / 3) + 1}, columna ${(i % 3) + 1}:`) });
const LINEAS = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

async function tablero(page: Page): Promise<string[]> {
    const nombres = await casillas(page).evaluateAll((bs) => bs.map((b) => b.getAttribute("aria-label") ?? ""));
    return nombres.map((n) => (/: X/.test(n) ? "X" : /: O/.test(n) ? "O" : ""));
}

async function elegir(page: Page, nombre: string) {
    await page.getByRole("radio", { name: nombre, exact: true }).check();
}

/** Espera el turno de la persona o el fin de la partida. */
async function esperarTurno(page: Page) {
    await expect(page.locator(".pt-estado")).toHaveText(/Te toca|Ganaste|Ganó el bot|Empate/, { timeout: 5000 });
}

/** Juega al azar hasta que se abre el diálogo de fin; devuelve su título. */
async function jugarHastaElFin(page: Page, elegirCasilla?: (t: string[]) => number): Promise<string> {
    const dialogo = page.getByRole("dialog");
    for (let n = 0; n < 40; n++) {
        await esperarTurno(page);
        if (await dialogo.isVisible()) break;
        const t = await tablero(page);
        const libres = t.flatMap((v, i) => (v ? [] : [i]));
        await casilla(page, elegirCasilla ? elegirCasilla(t) : libres[Math.floor(Math.random() * libres.length)]).click();
        await expect(dialogo.or(page.locator(".pt-estado").filter({ hasText: /pensando|Te toca/ }))).toBeVisible();
    }
    await expect(dialogo).toBeVisible();
    return (await dialogo.getByRole("heading").textContent()) ?? "";
}

async function sinRuido(page: Page) {
    // El servidor local no tiene base de datos: la analítica respondería 500 y ensuciaría la consola.
    await page.route("**/api/analytics**", (r) => r.fulfill({ status: 204 }));
}

test.describe("gato", () => {
    test.beforeEach(async ({ page }) => sinRuido(page));

    test("nueve casillas nombradas, un solo punto de foco, flechas y Enter", async ({ page }) => {
        await page.goto("/juegos/gato");
        await expect(casillas(page)).toHaveCount(9);
        await expect(casilla(page, 0)).toHaveAccessibleName("Fila 1, columna 1: vacía");
        const grilla = page.getByRole("grid", { name: /tablero/i });
        await expect(grilla.locator('[tabindex="0"]')).toHaveCount(1);
        await grilla.locator('[tabindex="0"]').focus();
        await page.keyboard.press("ArrowUp");
        await page.keyboard.press("ArrowLeft");
        await expect(casilla(page, 0)).toBeFocused();
        await page.keyboard.press("ArrowLeft"); // en el borde no pasa nada
        await expect(casilla(page, 0)).toBeFocused();
        await page.keyboard.press("ArrowRight");
        await expect(casilla(page, 1)).toBeFocused();
        await expect(grilla.locator('[tabindex="0"]')).toHaveCount(1);
        await page.keyboard.press("Enter");
        await expect(casilla(page, 1)).toHaveAccessibleName("Fila 1, columna 2: X");
    });

    test("la X aparece al instante y el bot responde después de 350 ms, anunciado", async ({ page }) => {
        await page.goto("/juegos/gato");
        await expect(casilla(page, 4)).toBeEnabled();
        const t0 = Date.now();
        await casilla(page, 4).click();
        await expect(casilla(page, 4)).toHaveAccessibleName(/: X$/, { timeout: 150 });
        await expect(page.locator(".pt-estado")).toHaveText(/pensando/);
        await expect.poll(async () => (await tablero(page)).filter((v) => v === "O").length, { timeout: 5000 }).toBe(1);
        expect(Date.now() - t0).toBeGreaterThanOrEqual(350);
        await expect(page.locator("[aria-live=polite]").first()).toHaveText(/El bot juega en la fila \d, columna \d/);
    });

    test("en imbatible, tres partidas al azar nunca se ganan, y «Jugar otra» deja el foco en el tablero", async ({ page }) => {
        test.setTimeout(60_000);
        await page.goto("/juegos/gato");
        await elegir(page, "Imbatible");
        for (let p = 0; p < 3; p++) {
            const titulo = await jugarHastaElFin(page);
            expect(titulo).not.toBe("Ganaste");
            await page.getByRole("button", { name: "Jugar otra" }).click();
            await expect(page.getByRole("dialog")).toBeHidden();
            await expect(page.getByRole("grid", { name: /tablero/i }).locator(":focus")).toHaveCount(1);
            await expect.poll(async () => (await tablero(page)).every((v) => v === "")).toBe(true);
        }
    });

    test("«Partida nueva» no se destaca mientras se juega, porque borra lo que llevas; al terminar, sí", async ({ page }) => {
        await page.goto("/juegos/gato"); const nueva = page.getByRole("button", { name: "Partida nueva" });
        await expect(nueva).toBeVisible(); await expect(nueva).not.toHaveClass(/lleno/);
        await jugarHastaElFin(page); await page.getByRole("dialog").getByRole("button", { name: "Ver el tablero" }).click(); await expect(nueva).toHaveClass(/lleno/);
    });

    test("al terminar contra el bot se puede invitar a alguien: queda lista la sala por enlace", async ({ page }) => {
        await page.goto("/juegos/gato"); await jugarHastaElFin(page);
        await page.getByRole("dialog").getByRole("button", { name: "Invitar a alguien" }).click();
        await expect(page.getByRole("dialog")).toBeHidden(); await expect(page.getByRole("radio", { name: "Por enlace" })).toBeChecked();
        const aqui = page.getByRole("button", { name: "Crear la sala aquí" }), costado = page.getByRole("button", { name: "Crear una sala" }), fondo = (b: typeof aqui) => b.evaluate((el) => getComputedStyle(el).backgroundColor);
        await expect(aqui).toBeVisible();
        // Las dos hacen lo mismo: se destaca solo la del tablero.
        await expect(costado).toBeVisible(); expect(await fondo(costado)).not.toBe(await fondo(aqui));
    });

    test("el diálogo de fin sale centrado; el marcador suma y sigue ahí tras recargar", async ({ page }) => {
        await page.goto("/juegos/gato");
        await jugarHastaElFin(page);
        const caja = (await page.getByRole("dialog").boundingBox())!;
        const vista = page.viewportSize()!;
        expect(Math.abs(caja.x + caja.width / 2 - vista.width / 2)).toBeLessThan(2);
        expect(Math.abs(caja.y + caja.height / 2 - vista.height / 2)).toBeLessThan(2);
        await page.getByRole("button", { name: "Ver el tablero" }).click();
        const total = async () => {
            const n = await page.locator(".pt-marcador dd").allTextContents();
            return n.reduce((s, x) => s + Number(x), 0);
        };
        expect(await total()).toBe(1);
        await page.reload();
        await expect.poll(total).toBe(1);
    });

    test("recargar con el bot por mover termina con la jugada del bot hecha", async ({ page }) => {
        await page.goto("/juegos/gato");
        await casilla(page, 0).click();
        await page.reload();
        await expect.poll(async () => (await tablero(page)).join(","), { timeout: 5000 }).toMatch(/^X,(?=.*O)/);
        expect((await tablero(page)).filter((v) => v === "O")).toHaveLength(1);
        await expect(page.locator(".pt-estado")).toHaveText(/Te toca/);
    });

    test("si localStorage lanza, se juega igual y sin errores en la consola", async ({ page }) => {
        const errores: string[] = [];
        page.on("pageerror", (e) => errores.push(e.message));
        page.on("console", (m) => { if (m.type() === "error" && !m.text().includes("SW registration failed")) errores.push(m.text()); });
        await page.addInitScript(() => {
            Object.defineProperty(window, "localStorage", { get() { throw new DOMException("bloqueado", "SecurityError"); } });
        });
        await page.goto("/juegos/gato");
        await casilla(page, 4).click();
        await expect.poll(async () => (await tablero(page)).filter((v) => v === "O").length, { timeout: 5000 }).toBe(1);
        await jugarHastaElFin(page);
        expect(errores).toEqual([]);
    });

    test("Deshacer: apagado mientras piensa y al terminar; retrocede la jugada propia y la del bot", async ({ page }) => {
        await page.goto("/juegos/gato");
        const deshacer = page.getByRole("button", { name: "Deshacer" });
        await expect(deshacer).toBeDisabled();
        await casilla(page, 4).click();
        await expect(deshacer).toBeDisabled();
        await esperarTurno(page);
        await expect(deshacer).toBeEnabled();
        await deshacer.click();
        expect((await tablero(page)).every((v) => v === "")).toBe(true);
        await jugarHastaElFin(page);
        await page.getByRole("button", { name: "Ver el tablero" }).click();
        await expect(deshacer).toBeDisabled();
    });

    test("en «Infinito» la ficha que se va se ve atenuada y la casilla lo dice", async ({ page }) => {
        await page.goto("/juegos/gato");
        await elegir(page, "Fácil");
        await elegir(page, "Infinito");
        const mias: number[] = [];
        for (let k = 0; k < 3; k++) {
            await esperarTurno(page);
            const t = await tablero(page);
            const i = [0, 1, 5, 6, 8, 3, 2, 7, 4].find((c) => !t[c] && !LINEAS.some((l) => l.includes(c) && l.every((x) => x === c || mias.includes(x))))!;
            await casilla(page, i).click();
            mias.push(i);
        }
        await expect(casilla(page, mias[0])).toHaveAccessibleName(/: X, desaparece en tu próxima jugada$/);
        await expect(casilla(page, mias[0]).locator("svg")).toHaveCSS("opacity", /^0\.[0-6]/);
        await expect(casilla(page, mias[1])).toHaveAccessibleName(/: X$/);
    });

    test("cambiar el nivel a media partida se aplica en la siguiente", async ({ page }) => {
        await page.goto("/juegos/gato");
        await elegir(page, "Medio");
        await casilla(page, 4).click();
        await esperarTurno(page);
        await elegir(page, "Imbatible");
        await expect(page.getByText("Los cambios se aplican en la partida siguiente.")).toBeVisible();
        const nivelGuardado = () => page.evaluate(() => JSON.parse(localStorage.getItem("juegos:gato:partida") ?? "null")?.partida?.nivel);
        expect(await nivelGuardado()).toBe("medio");
        await page.getByRole("button", { name: "Partida nueva" }).click();
        await expect.poll(nivelGuardado).toBe("imbatible");
        await expect(page.getByText("Los cambios se aplican en la partida siguiente.")).toBeHidden();
    });

    test("deshacer hasta no tener jugadas aplica los ajustes que quedaron pendientes", async ({ page }) => {
        await page.goto("/juegos/gato");
        await elegir(page, "Medio");
        await casilla(page, 4).click();
        await esperarTurno(page);
        await elegir(page, "Imbatible");
        await expect(page.getByText("Los cambios se aplican en la partida siguiente.")).toBeVisible();
        await page.getByRole("button", { name: "Deshacer" }).click();
        const nivelGuardado = () => page.evaluate(() => JSON.parse(localStorage.getItem("juegos:gato:partida") ?? "null")?.partida?.nivel);
        await expect.poll(nivelGuardado).toBe("imbatible");
        await expect(page.getByRole("radio", { name: "Imbatible", exact: true })).toBeChecked();
    });

    test("a 1366 × 600, el tablero y los controles principales se ven sin bajar", async ({ page }) => {
        await page.setViewportSize({ width: 1366, height: 600 });
        await page.goto("/juegos/gato");
        const t = (await page.getByRole("grid", { name: /tablero/i }).boundingBox())!;
        const nueva = (await page.getByRole("button", { name: "Partida nueva" }).boundingBox())!;
        expect(t.width).toBeGreaterThanOrEqual(280);
        expect(t.y).toBeGreaterThanOrEqual(0);
        expect(t.y + t.height).toBeLessThanOrEqual(600);
        expect(nueva.y + nueva.height).toBeLessThanOrEqual(600);
    });

    test("a 320 px de ancho el tablero mide al menos 280 px y la página no se desborda", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 640 });
        await page.goto("/juegos/gato");
        const t = (await page.getByRole("grid", { name: /tablero/i }).boundingBox())!;
        expect(t.width).toBeGreaterThanOrEqual(280);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    });

    test("antes de jugar no se crea el Worker ni se baja nada de otros juegos", async ({ page }) => {
        const workers: string[] = [];
        const pedidos: string[] = [];
        page.on("worker", (w) => workers.push(w.url()));
        page.on("request", (r) => pedidos.push(r.url()));
        await page.goto("/juegos/gato");
        await page.waitForLoadState("networkidle");
        expect(workers).toEqual([]);
        expect(pedidos.filter((u) => /hypersomnia\.io|\/motores\/|stockfish|cuatro|ajedrez/i.test(u))).toEqual([]);
        await casilla(page, 4).click();
        await expect.poll(() => workers.length).toBe(1);
    });
});
