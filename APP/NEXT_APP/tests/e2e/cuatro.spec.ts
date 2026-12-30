import { expect, test, type Page } from "@playwright/test";

/**
 * Cuatro en línea en /juegos/cuatro-en-linea: una fila de 7 columnas (botones), fichas que caen, el bot en su Worker sin
 * trabar la página, el marcador compartido entre pestañas.
 */
test.use({ serviceWorkers: "block" });

const columnas = (page: Page) => page.getByRole("toolbar", { name: /tablero/i }).getByRole("button");
const columna = (page: Page, c: number) => page.getByRole("button", { name: new RegExp(`^Columna ${c},`) });
const fichas = (page: Page, de: "persona" | "bot") => page.locator(`.ct [data-ficha="${de}"]`);

async function sinRuido(page: Page) {
    await page.route("**/api/analytics**", (r) => r.fulfill({ status: 204 }));
}

/** React ya tomó el tablero: antes, una flecha no llega a nadie (un clic sí, lo guarda la página). */
const despierto = (page: Page) => page.waitForFunction(() => Object.keys(document.querySelector(".ct-columna") ?? {}).some((k) => k.startsWith("__reactProps")));

async function esperarTurno(page: Page) {
    await expect(page.locator(".pt-estado")).toHaveText(/Te toca|Ganaste|Ganó el bot|Empate/, { timeout: 5000 });
}

async function elegir(page: Page, nombre: string) {
    await page.getByRole("radio", { name: nombre, exact: true }).check();
}

/** Juega columnas al azar hasta el fin; devuelve el título del diálogo. */
async function jugarHastaElFin(page: Page): Promise<string> {
    const dialogo = page.getByRole("dialog");
    for (let n = 0; n < 30; n++) {
        await esperarTurno(page);
        if (await dialogo.isVisible()) break;
        const libres: number[] = [];
        for (let c = 1; c <= 7; c++) if ((await columna(page, c).getAttribute("aria-disabled")) !== "true") libres.push(c);
        await columna(page, libres[Math.floor(Math.random() * libres.length)]).click();
        await expect(dialogo.or(page.locator(".pt-estado").filter({ hasText: /pensando|Te toca/ }))).toBeVisible();
    }
    await expect(dialogo).toBeVisible();
    return (await dialogo.getByRole("heading").textContent()) ?? "";
}

/** Siembra una partida guardada en la que la persona gana soltando en la columna 4 (solo la primera vez en cada pestaña). */
async function sembrarGanadora(page: Page) {
    await page.addInitScript(() => {
        if (sessionStorage.getItem("sembrado")) return;
        sessionStorage.setItem("sembrado", "1");
        localStorage.setItem("juegos:cuatro-en-linea:partida", JSON.stringify({
            v: 1, partida: { nivel: "facil", empieza: 0, jugadas: [0, 0, 1, 1, 2, 2] }, ajustes: { nivel: "facil", empieza: "persona" },
        }));
    });
}

const total = async (page: Page) => (await page.locator(".pt-marcador dd").allTextContents()).reduce((s, x) => s + Number(x), 0);

test.describe("cuatro en línea", () => {
    test.beforeEach(async ({ page }) => sinRuido(page));

    test("siete columnas nombradas, flechas y Enter sueltan la ficha", async ({ page }) => {
        await page.goto("/juegos/cuatro-en-linea");
        await expect(columnas(page)).toHaveCount(7);
        await expect(columna(page, 4)).toHaveAccessibleName("Columna 4, quedan 6 espacios");
        const tablero = page.getByRole("toolbar", { name: /tablero/i });
        await expect(tablero.locator('[tabindex="0"]')).toHaveCount(1);
        await despierto(page);
        await tablero.locator('[tabindex="0"]').focus();
        await page.keyboard.press("Home");
        await expect(columna(page, 1)).toBeFocused();
        await page.keyboard.press("ArrowRight");
        await page.keyboard.press("ArrowRight");
        await expect(columna(page, 3)).toBeFocused();
        await page.keyboard.press("Enter");
        await expect(columna(page, 3)).toHaveAccessibleName("Columna 3, quedan 5 espacios");
        await expect(fichas(page, "persona")).toHaveCount(1);
        await esperarTurno(page);
        await page.keyboard.press(" ");
        await expect(fichas(page, "persona")).toHaveCount(2);
    });

    test("sin Worker el bot igual juega, y no siempre en la misma columna", async ({ page }) => {
        await page.addInitScript(() => { (window as unknown as { Worker: unknown }).Worker = class { constructor() { throw new Error("sin Worker"); } }; });
        await page.goto("/juegos/cuatro-en-linea");
        const usadas = new Set<string>();
        for (let i = 0; i < 6; i++) {
            await esperarTurno(page);
            await columna(page, i % 2 ? 1 : 7).click();
            await expect(fichas(page, "bot")).toHaveCount(1);
            await esperarTurno(page);
            const c = await page.locator('.ct-columna:has([data-ficha="bot"])').getAttribute("aria-label");
            usadas.add(c!.split(",")[0]);
            await page.getByRole("button", { name: /partida nueva|nueva partida|empezar de nuevo/i }).first().click();
            await expect(fichas(page, "bot")).toHaveCount(0);
        }
        expect(usadas.size).toBeGreaterThanOrEqual(2);
    });

    test("una columna llena se anuncia como llena y no se puede elegir", async ({ page }) => {
        await page.addInitScript(() => localStorage.setItem("juegos:cuatro-en-linea:partida", JSON.stringify({
            v: 1, partida: { nivel: "facil", empieza: 0, jugadas: [3, 3, 3, 3, 3, 3] }, ajustes: { nivel: "facil", empieza: "persona" },
        })));
        await page.goto("/juegos/cuatro-en-linea");
        await expect(columna(page, 4)).toHaveAccessibleName("Columna 4, llena");
        await expect(columna(page, 4)).toHaveAttribute("aria-disabled", "true");
        await columna(page, 4).click({ force: true });
        await expect(fichas(page, "persona")).toHaveCount(3);
        await expect(page.locator(".pt-estado")).toHaveText(/Te toca/);
    });

    test("la ficha cae con una animación; con movimiento reducido aparece sin animar", async ({ browser }) => {
        for (const reducedMotion of ["no-preference", "reduce"] as const) {
            const page = await browser.newPage({ reducedMotion, serviceWorkers: "block" });
            await sinRuido(page);
            await page.goto("/juegos/cuatro-en-linea");
            await columna(page, 4).click();
            const animaciones = await page.evaluate(() => document.getAnimations().filter((a) => {
                const t = (a.effect as KeyframeEffect | null)?.target;
                return t instanceof Element && t.closest(".ct") && a.playState === "running";
            }).length);
            if (reducedMotion === "reduce") expect(animaciones).toBe(0);
            else expect(animaciones).toBeGreaterThan(0);
            await page.close();
        }
    });

    test("con el mouse sobre una columna se ve tu ficha fantasma arriba", async ({ page }) => {
        await page.goto("/juegos/cuatro-en-linea");
        const fantasma = columna(page, 5).locator(".ct-fantasma");
        await expect(fantasma).toHaveCSS("opacity", "0");
        await columna(page, 5).hover();
        await expect(fantasma).not.toHaveCSS("opacity", "0");
    });

    test("en una pantalla táctil, tocar una columna juega", async ({ browser }) => {
        const page = await browser.newPage({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
        await sinRuido(page);
        await page.goto("/juegos/cuatro-en-linea");
        await columna(page, 2).tap();
        await expect(fichas(page, "persona")).toHaveCount(1);
        await expect(columna(page, 2)).toHaveAccessibleName("Columna 2, quedan 5 espacios");
        await page.close();
    });

    test("el bot responde después de 350 ms y, en difícil, en menos de 1,9 s, sin tareas largas en la página", async ({ page }) => {
        await page.addInitScript(() => {
            const w = window as unknown as { largas: { inicio: number; duracion: number }[] };
            w.largas = [];
            new PerformanceObserver((l) => { for (const e of l.getEntries()) w.largas.push({ inicio: e.startTime, duracion: e.duration }); })
                .observe({ type: "longtask", buffered: true });
        });
        await page.goto("/juegos/cuatro-en-linea");
        await elegir(page, "Difícil");
        await page.waitForLoadState("networkidle");
        // Se mide dentro de la página, del clic a la ficha del bot (el sondeo de Playwright agregaría hasta un segundo).
        const desde = await page.evaluate(() => {
            const w = window as unknown as { tiempos: { clic?: number; bot?: number } };
            w.tiempos = {};
            document.addEventListener("click", () => { w.tiempos.clic ??= performance.now(); }, true);
            new MutationObserver(() => {
                if (!w.tiempos.bot && document.querySelector('.ct [data-ficha="bot"]')) w.tiempos.bot = performance.now();
            }).observe(document.querySelector(".ct")!, { subtree: true, childList: true });
            return performance.now();
        });
        await columna(page, 4).click();
        await expect(fichas(page, "bot")).toHaveCount(1, { timeout: 4000 });
        const t = await page.evaluate(() => {
            const { clic, bot } = (window as unknown as { tiempos: { clic: number; bot: number } }).tiempos;
            return bot - clic;
        });
        expect(t).toBeGreaterThanOrEqual(350);
        expect(t).toBeLessThanOrEqual(1900);
        const largas = await page.evaluate((d) => (window as unknown as { largas: { inicio: number; duracion: number }[] }).largas.filter((e) => e.inicio >= d).map((e) => e.duracion), desde);
        expect(largas.filter((ms) => ms > 200)).toEqual([]);
        await expect(page.locator("[aria-live=polite]").first()).toHaveText(/El bot juega en la columna \d/);
    });

    test("las fichas se distinguen también por su dibujo interior", async ({ page }) => {
        await page.goto("/juegos/cuatro-en-linea");
        await columna(page, 4).click();
        await expect(fichas(page, "bot")).toHaveCount(1, { timeout: 5000 });
        const dibujo = (de: string) => page.locator(`.ct [data-ficha="${de}"] .ct-marca`).first().evaluate((e) => e.tagName + (e.getAttribute("d") ?? e.getAttribute("r") ?? ""));
        expect(await dibujo("persona")).not.toBe(await dibujo("bot"));
    });

    test("deshacer hasta no tener jugadas aplica los ajustes que quedaron pendientes", async ({ page }) => {
        await page.goto("/juegos/cuatro-en-linea");
        await elegir(page, "Medio");
        await columna(page, 4).click();
        await esperarTurno(page);
        await elegir(page, "Difícil");
        await expect(page.getByText("Los cambios se aplican en la partida siguiente.")).toBeVisible();
        await page.getByRole("button", { name: "Deshacer" }).click();
        const nivelGuardado = () => page.evaluate(() => JSON.parse(localStorage.getItem("juegos:cuatro-en-linea:partida") ?? "null")?.partida?.nivel);
        await expect.poll(nivelGuardado).toBe("dificil");
        await expect(page.getByRole("radio", { name: "Difícil", exact: true })).toBeChecked();
    });

    test("Deshacer como en el Gato; el fin abre el diálogo y el marcador queda guardado", async ({ page }) => {
        await page.goto("/juegos/cuatro-en-linea");
        const deshacer = page.getByRole("button", { name: "Deshacer" });
        await expect(deshacer).toBeDisabled();
        await columna(page, 4).click();
        await expect(deshacer).toBeDisabled();
        await esperarTurno(page);
        await expect(deshacer).toBeEnabled();
        await deshacer.click();
        await expect(page.locator(".ct [data-ficha]")).toHaveCount(0);
        await jugarHastaElFin(page);
        await page.getByRole("button", { name: "Jugar otra" }).click();
        await expect(page.getByRole("toolbar", { name: /tablero/i }).locator(":focus")).toHaveCount(1);
        expect(await total(page)).toBe(1);
        await page.reload();
        await expect.poll(() => total(page)).toBe(1);
    });

    for (const [ancho, alto] of [[1366, 600], [1366, 768], [1920, 1080]]) {
        test(`a ${ancho} × ${alto}, el tablero y los controles principales se ven sin bajar`, async ({ page }) => {
            await page.setViewportSize({ width: ancho, height: alto });
            await page.goto("/juegos/cuatro-en-linea");
            const t = (await page.getByRole("toolbar", { name: /tablero/i }).boundingBox())!;
            const nueva = (await page.getByRole("button", { name: "Partida nueva" }).boundingBox())!;
            expect(t.width).toBeGreaterThanOrEqual(280);
            expect(t.y).toBeGreaterThanOrEqual(0);
            expect(t.y + t.height).toBeLessThanOrEqual(alto);
            expect(nueva.y + nueva.height).toBeLessThanOrEqual(alto);
            // Las luces del sitio van por delante del contenido: en un juego propio se apagan para no teñir el tablero.
        });
    }

    test("dos pestañas: las dos partidas suman, y la otra pestaña se entera", async ({ context }) => {
        const a = await context.newPage();
        const b = await context.newPage();
        for (const p of [a, b]) {
            await sinRuido(p);
            await sembrarGanadora(p);
            await p.goto("/juegos/cuatro-en-linea");
            await expect(fichas(p, "persona")).toHaveCount(3);
        }
        await columna(a, 4).click();
        await expect(a.getByRole("dialog")).toBeVisible();
        await expect(a.getByRole("heading", { name: "Ganaste" })).toBeVisible();
        await columna(b, 4).click();
        await expect(b.getByRole("dialog")).toBeVisible();
        await expect.poll(() => total(b)).toBe(2);
        await expect.poll(() => total(a)).toBe(2);
        await a.reload();
        await expect.poll(() => total(a)).toBe(2);
    });
});
