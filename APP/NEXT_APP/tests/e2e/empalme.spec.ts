import { expect, test, type Page } from "@playwright/test";
import { delDia, GRADOS, nuevoNivel, resolver, type ModoEmpalme, type NivelGuardable } from "../../src/modules/juegos/empalme/motor";

/**
 * Empalme en el navegador. El escenario publica en atributos el modo, la semilla, el camino y hacia dónde se mira
 * (data-giro y data-alto, en grados): con eso la prueba rearma el nivel y sabe qué unión sigue.
 */
const RUTA = "/juegos/empalme";
const escenario = (page: Page) => page.locator(".em-escenario");
const guardado = (modo: ModoEmpalme, semilla: number, extra: object = {}) => JSON.stringify({ v: 1, modo, fecha: null, semilla, camino: [], ayudas: 0, sonido: false, lista: false, ...extra });
async function abrir(page: Page, modo: ModoEmpalme, semilla: number, extra: object = {}): Promise<NivelGuardable> {
    await page.addInitScript(([v]) => { if (!localStorage.getItem("juegos:empalme:partida")) localStorage.setItem("juegos:empalme:partida", v); }, [guardado(modo, semilla, extra)]);
    await page.goto(RUTA);
    await expect(escenario(page)).toHaveAttribute("data-semilla", String(semilla));
    return nuevoNivel(modo, semilla);
}
const camino = async (page: Page) => (await escenario(page).getAttribute("data-camino"))!.split("-").map(Number);
/** La mirada exacta de la unión que sigue, en grados. */
async function siguiente(page: Page, n: NivelGuardable) {
    const c = await camino(page), d = resolver(n, c)![0], a = c[c.length - 1];
    const u = n.uniones.find((x) => (x.a === a && x.b === d) || (x.b === a && x.a === d))!;
    return { punto: d, giro: u.vista.giro / GRADOS, alto: u.vista.alto / GRADOS };
}
const mirada = (page: Page) => escenario(page).evaluate((e: HTMLElement) => [Number(e.dataset.giro), Number(e.dataset.alto)]);

async function arrastrarHasta(page: Page, giro: number, alto: number) {
    // Tras el primer gesto el juego crece a toda la ventana: mientras se mueve, el navegador no entrega toques.
    await expect(page.locator("html")).not.toHaveAttribute("data-crece");
    const b = (await escenario(page).boundingBox())!, [g, h] = await mirada(page);
    const x = b.x + b.width / 2, y = b.y + b.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + ((giro - g) / 150) * b.width, y + ((alto - h) / 70) * b.width, { steps: 14 });
}

test.describe("Empalme", () => {
    test("dibuja la maqueta y explica qué hacer", async ({ page }) => {
        const n = await abrir(page, "facil", 13);
        await expect(escenario(page)).toHaveAttribute("data-dibujo", "lista", { timeout: 30_000 });
        await expect(page.locator(".pt-estado")).toHaveText(`La chispa está en ${n.puntos[n.inicio].nombre}`);
        await expect(page.locator(".em-mision")).toContainText("Gira la esquina");
        await expect(page.locator("[data-punto]")).toHaveCount(n.puntos.length);
        await expect(page.getByRole("button", { name: "Unir", exact: true })).toBeDisabled();
        await expect(page).toHaveTitle("Jugar Empalme en el navegador | devnico.cl");
    });

    test("se resuelve girando con el mouse: al soltar con dos puntos juntos quedan unidos", async ({ page }) => {
        const n = await abrir(page, "facil", 13);
        for (let i = 0; i < n.optimo; i++) {
            const s = await siguiente(page, n);
            await arrastrarHasta(page, s.giro, s.alto);
            await expect(escenario(page)).toHaveAttribute("data-alineado", "true");
            await expect(page.locator(".em-aviso")).toContainText(n.puntos[s.punto].nombre);
            await page.mouse.up();
            await expect.poll(async () => (await camino(page)).length).toBe(i + 2);
        }
        await expect(escenario(page)).toHaveAttribute("data-fin", "true");
        const fin = page.getByRole("dialog", { name: "Se encendió Las Camelias" });
        await expect(fin).toContainText("el camino más corto");
        await expect(fin).toContainText("Sin ayuda y sin deshacer");
        await fin.getByRole("button", { name: "Ver el tablero" }).click();
        await expect(page.locator(".pt-marcador dd")).toHaveText([String(n.energia - n.optimo), "1", "1"]);
    });

    test("mientras la maqueta carga, el aviso de unir reemplaza al de carga", async ({ page }) => {
        await page.route("**/escena.worker*", async (r) => { await new Promise((f) => setTimeout(f, 8000)); await r.continue().catch(() => {}); });
        const n = await abrir(page, "facil", 13), s = await siguiente(page, n);
        await expect(escenario(page)).toHaveAttribute("data-dibujo", "cargando");
        await expect(page.locator(".em-aviso")).toHaveText("Encendiendo la maqueta");
        await arrastrarHasta(page, s.giro, s.alto);
        await expect(escenario(page)).toHaveAttribute("data-alineado", "true");
        await expect(page.locator(".em-aviso")).toHaveCount(1);
        await expect(page.locator(".em-aviso")).toContainText(n.puntos[s.punto].nombre);
        await page.mouse.up();
    });

    test("soltar sin que nada se toque no une ni gasta energía", async ({ page }) => {
        const n = await abrir(page, "facil", 13), s = await siguiente(page, n);
        await arrastrarHasta(page, s.giro + (s.giro > 0 ? -20 : 20), s.alto);
        await expect(escenario(page)).not.toHaveAttribute("data-alineado", "true");
        await page.mouse.up();
        expect(await camino(page)).toEqual([n.inicio]);
    });

    test("con el teclado: flechas, Enter, deshacer y pista", async ({ page }) => {
        const n = await abrir(page, "facil", 13), s = await siguiente(page, n);
        await escenario(page).focus();
        await page.keyboard.press("p");
        await expect(page.locator(".em-mision")).toContainText(`Busca ${n.puntos[s.punto].nombre}`);
        await expect(page.locator(`[data-punto="${s.punto}"]`)).toHaveAttribute("data-pista", "true");
        for (const [eje, mas, menos] of [[0, "ArrowRight", "ArrowLeft"], [1, "ArrowDown", "ArrowUp"]] as const) {
            for (let i = 0; i < 70; i++) {
                const falta = [s.giro, s.alto][eje] - (await mirada(page))[eje];
                if (Math.abs(falta) < 1.1) break;
                await page.keyboard.press(falta > 0 ? mas : menos);
            }
        }
        await expect(escenario(page)).toHaveAttribute("data-alineado", "true");
        await page.keyboard.press("Enter");
        expect(await camino(page)).toEqual([n.inicio, s.punto]);
        await page.keyboard.press("z");
        expect(await camino(page)).toEqual([n.inicio]);
    });

    test("la lista de uniones permite jugar sin girar, y no cuenta como directo", async ({ page }) => {
        const n = await abrir(page, "dificil", 13);
        await page.getByLabel("Lista de uniones").check();
        for (let i = 0; i < n.optimo; i++) {
            const { punto } = await siguiente(page, n), nombre = n.puntos[punto].nombre;
            await page.locator(".em-lista").getByRole("button", { name: new RegExp(`^${nombre}$`, "i") }).click();
            await expect.poll(async () => (await camino(page)).length).toBe(i + 2);
        }
        await expect(page.getByRole("dialog")).toBeVisible();
        await page.getByRole("button", { name: "Ver el tablero" }).click();
        await expect(page.locator(".pt-marcador dd")).toHaveText(["0", "1", "0"]);
    });

    test("al recargar sigue donde quedó, y una partida alterada vuelve a empezar", async ({ page }) => {
        const n = await abrir(page, "medio", 99, { lista: true }), { punto } = await siguiente(page, n);
        await page.locator(".em-lista").getByRole("button", { name: new RegExp(`^${n.puntos[punto].nombre}$`, "i") }).click();
        await expect.poll(() => camino(page)).toEqual([n.inicio, punto]);
        await page.reload();
        await expect(escenario(page)).toHaveAttribute("data-camino", `${n.inicio}-${punto}`);
        await page.evaluate(() => { const g = JSON.parse(localStorage.getItem("juegos:empalme:partida")!); g.camino = [0, 1, 2, 3, 4]; localStorage.setItem("juegos:empalme:partida", JSON.stringify(g)); });
        await page.reload();
        await expect(escenario(page)).toHaveAttribute("data-camino", /^\d+(-\d+)*$/);
        expect((await camino(page))[0]).toBe(n.inicio);
    });

    test("el del día es el de la fecha de Chile", async ({ page }) => {
        await page.clock.setFixedTime(new Date("2026-12-21T01:30:00Z")); // en Santiago todavía es el 20
        await page.goto(RUTA);
        await page.getByRole("radio", { name: "Del día" }).check({ force: true });
        await expect(escenario(page)).toHaveAttribute("data-semilla", String(delDia("2026-12-20").semilla));
    });

    test("sin WebGL se juega sobre los volúmenes del barrio", async ({ page }) => {
        await page.addInitScript(() => { delete (HTMLCanvasElement.prototype as Partial<HTMLCanvasElement>).transferControlToOffscreen; });
        const n = await abrir(page, "facil", 13), s = await siguiente(page, n);
        await expect(escenario(page)).toHaveAttribute("data-dibujo", "volumenes");
        await expect(page.locator("[data-volumen]")).toHaveCount(4);
        await arrastrarHasta(page, s.giro, s.alto);
        await page.mouse.up();
        await expect.poll(() => camino(page)).toEqual([n.inicio, s.punto]);
    });

    test("con menos movimiento todo es inmediato", async ({ browser }) => {
        const ctx = await browser.newContext({ reducedMotion: "reduce" }), page = await ctx.newPage();
        const n = await abrir(page, "facil", 13), s = await siguiente(page, n);
        await arrastrarHasta(page, s.giro, s.alto);
        await page.mouse.up();
        expect(await page.locator(".em-volantin").first().evaluate((e) => getComputedStyle(e).animationName)).toBe("none");
        const [g, h] = await mirada(page);
        expect(Math.hypot(g - s.giro, h - s.alto)).toBeLessThan(0.1);
        await ctx.close();
    });

    for (const [ancho, alto] of [[320, 568], [390, 844], [820, 1180], [1920, 1080], [3840, 2160]]) test(`cabe en ${ancho} × ${alto} y los bornes se pueden ver`, async ({ page }) => {
        await page.setViewportSize({ width: ancho, height: alto });
        await abrir(page, "dificil", 13);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
        const b = (await escenario(page).boundingBox())!;
        expect(b.width / b.height).toBeCloseTo(1.25, 1);
        const borne = (await page.locator("[data-punto] .em-borne").first().boundingBox())!;
        expect(borne.width).toBeGreaterThanOrEqual(11);
    });
});
