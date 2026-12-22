import { expect, test, type Page } from "@playwright/test";

/**
 * La esquina 3D del héroe y su versión del pie. Diseño: docs/superpowers/specs/2026-12-19-esquina-en-la-portada-design.md.
 * El lienzo `canvas.esquina` vive dentro de #ancla-marca y publica su estado en atributos:
 * data-estado (cargando | lista | oculta), data-sel, data-noche, data-temporada, data-anima, data-fase (solida |
 * estallando | figura | volviendo), data-giro (cuántas veces se la giró), data-local y data-cosa (lo que hay bajo el cursor),
 * data-enfoque (el local en que está la cámara, −1: ninguno) y data-tocadas (cuántas cosas distintas respondieron).
 */
const PORTADA = "/";
const esquina = (page: Page) => page.locator("#ancla-marca canvas.esquina");
const materia = (page: Page) => page.locator("canvas#materia");
const sinEsquina = () => { delete (HTMLCanvasElement.prototype as Partial<HTMLCanvasElement>).transferControlToOffscreen; };
type ConMateria = Window & { __materia: { figuraDesdeNube(n: unknown): void; velar(v: boolean): void } };
type ConEsquina = Window & { __esquina?: { zonas: { servicio: number; puntos: number[] }[] } };
type Espia = Window & { __anima: boolean[]; __dpr: number[] };
interface Cosa { id: string; x: number; y: number; visible: boolean; estado: string }
type ConWorker = Window & { __trabajador: Worker; __ids: string[] };
/** Guarda el Worker de la esquina para preguntarle dónde está cada cosa, y anota las que respondieron. */
const guardarTrabajador = () => {
    const w = window as unknown as ConWorker, enviar = Worker.prototype.postMessage as (this: Worker, ...a: unknown[]) => void;
    w.__ids = [];
    Worker.prototype.postMessage = function (this: Worker, ...a: unknown[]) {
        if ((a[0] as { t?: string })?.t === "iniciar") {
            w.__trabajador = this;
            this.addEventListener("message", (e: MessageEvent<{ t: string; id?: string }>) => { if (e.data.t === "accion") w.__ids.push(e.data.id!); });
        }
        return enviar.apply(this, a);
    } as typeof Worker.prototype.postMessage;
};
const cosas = (page: Page) => page.evaluate(() => new Promise<Cosa[]>((listo) => {
    const t = (window as unknown as ConWorker).__trabajador;
    const oir = (e: MessageEvent<{ t: string; lista: Cosa[] }>) => { if (e.data.t === "objetos") { t.removeEventListener("message", oir); listo(e.data.lista); } };
    t.addEventListener("message", oir); t.postMessage({ t: "pide", que: "objetos" });
}));
const cosaDe = async (page: Page, id: string) => (await cosas(page)).find((c) => c.id === id)!;
/** Toca una cosa donde se la ve. */
async function tocar(page: Page, id: string) {
    const caja = (await esquina(page).boundingBox())!, c = await cosaDe(page, id);
    expect(c.visible, `${id} a la vista`).toBe(true);
    await page.mouse.click(caja.x + c.x, caja.y + c.y);
}
/** Anota lo que la portada le pide al Worker: si puede animar y con qué densidad de píxeles dibuja. */
const espiarTrabajador = () => {
    const w = window as unknown as Espia;
    w.__anima = []; w.__dpr = [];
    const enviar = Worker.prototype.postMessage as (this: Worker, ...a: unknown[]) => void;
    Worker.prototype.postMessage = function (this: Worker, ...a: unknown[]) {
        const m = a[0] as { t?: string; si?: boolean; anima?: boolean; dpr?: number };
        if (m?.t === "iniciar") { w.__anima.push(!!m.anima); w.__dpr.push(m.dpr ?? 0); }
        if (m?.t === "anima") w.__anima.push(!!m.si);
        if (m?.t === "medida") w.__dpr.push(m.dpr ?? 0);
        return enviar.apply(this, a);
    } as typeof Worker.prototype.postMessage;
};

test.describe("motor: nube dada y velo", () => {
    test("forma la nube que se le da, y velado deja de pedir cuadros", async ({ page }) => {
        await page.addInitScript(sinEsquina);
        await page.addInitScript(() => {
            const original = window.requestAnimationFrame.bind(window);
            (window as unknown as { __cuadros: number }).__cuadros = 0;
            window.requestAnimationFrame = (f) => { (window as unknown as { __cuadros: number }).__cuadros++; return original(f); };
        });
        await page.goto(`${PORTADA}?temporada=ninguna`);
        await expect(materia(page)).toHaveAttribute("data-forma-activa", "figuras", { timeout: 15_000 });
        // Elegir una pestaña detiene la rotación 14 s: si no, cada 4,2 s el héroe pide otra figura y despierta al motor.
        await page.locator("#elige-1").click();
        await page.evaluate(() => {
            const n = 400, x = new Float32Array(n), y = new Float32Array(n);
            for (let i = 0; i < n; i++) { x[i] = (i % 20) * 6 - 60; y[i] = Math.floor(i / 20) * 6 - 60; }
            (window as unknown as ConMateria).__materia.figuraDesdeNube({ x, y, marca: new Uint8Array(n), n });
        });
        await expect(materia(page)).toHaveAttribute("data-figura", "nube");
        await page.evaluate(() => (window as unknown as ConMateria).__materia.velar(true));
        await expect(materia(page)).toHaveAttribute("data-velada", "");
        await page.mouse.move(2, 2);
        // Se apaga y se duerme: con la máquina cargada tarda más que los ~2 s de siempre, así que se espera a que lo haga.
        const cuadros = () => page.evaluate(() => (window as unknown as { __cuadros: number }).__cuadros);
        await expect.poll(async () => { const antes = await cuadros(); await page.waitForTimeout(2000); return (await cuadros()) - antes; },
            { timeout: 20_000, intervals: [0] }).toBeLessThanOrEqual(3);
        await page.evaluate(() => (window as unknown as ConMateria).__materia.velar(false));
        await expect(materia(page)).not.toHaveAttribute("data-velada", /.*/);
    });
});

test.describe("la esquina en el héroe", () => {
    test("reemplaza el dibujo de partículas, más grande que él y sin salto de diseño", async ({ page }) => {
        await page.addInitScript(() => {
            (window as unknown as { __cls: number }).__cls = 0;
            new PerformanceObserver((l) => { for (const e of l.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!e.hadRecentInput) (window as unknown as { __cls: number }).__cls += e.value; })
                .observe({ type: "layout-shift", buffered: true });
        });
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(PORTADA);
        await expect(esquina(page)).toHaveAttribute("data-estado", "lista", { timeout: 25_000 });
        await expect(esquina(page)).toHaveAttribute("aria-hidden", "true");
        await expect(materia(page)).toHaveAttribute("data-velada", "");
        await expect(materia(page)).toHaveAttribute("data-figura", "nube");
        // La maqueta se sale de la caja del dibujo (más protagonismo), sin mover nada: ni tapa el titular ni pasa del borde.
        const [a, c, h] = await Promise.all([page.locator("#ancla-marca").boundingBox(), esquina(page).boundingBox(), page.locator(".heroe h1 strong > span").boundingBox()]);
        expect(c!.width).toBeGreaterThan(560); // antes, 491
        expect(c!.height).toBeGreaterThan(a!.height * 1.1);
        expect(c!.x).toBeGreaterThan(h!.x + h!.width - 2);
        expect(c!.x + c!.width).toBeLessThanOrEqual(1440);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440);
        expect(await page.evaluate(() => (window as unknown as { __cls: number }).__cls)).toBeLessThan(0.01);
    });

    for (const ancho of [1440, 1920]) test(`el titular cabe en su columna y no empuja la maqueta (${ancho} px)`, async ({ page }) => {
        // Si «soluciones.» no cabe, la columna del texto crece al llegar la fuente: la maqueta se angosta de golpe (CLS).
        await page.setViewportSize({ width: ancho, height: 900 });
        await page.goto(PORTADA);
        await page.evaluate(() => document.fonts.ready);
        const m = await page.evaluate(() => {
            const h = document.querySelector(".viva-portada h1")!, col = h.parentElement!.getBoundingClientRect().width;
            const palabras = [...h.querySelectorAll(".linea-r > span")].map((s) => { const r = document.createRange(); r.selectNodeContents(s); return r.getBoundingClientRect().width; });
            const heroe = document.querySelector(".heroe")!.getBoundingClientRect().width, gap = parseFloat(getComputedStyle(document.querySelector(".heroe")!).columnGap);
            return { palabra: Math.max(...palabras), col, previsto: (heroe - gap) * 1.15 / 2 };
        });
        expect(m.palabra).toBeLessThanOrEqual(m.previsto);
        expect(Math.abs(m.col - m.previsto)).toBeLessThanOrEqual(1);
    });

    test("cada pestaña ilumina su local", async ({ page }) => {
        await page.goto(PORTADA);
        await expect(esquina(page)).toHaveAttribute("data-estado", "lista", { timeout: 25_000 });
        for (const k of [2, 1, 0]) {
            await page.locator(`#elige-${k}`).click();
            await expect(esquina(page)).toHaveAttribute("data-sel", String(k));
        }
    });

    for (const [ancho, alto] of [[1440, 900], [3840, 2160]]) test(`pasar el cursor por un local elige su pestaña (${ancho} px)`, async ({ page }) => {
        await page.setViewportSize({ width: ancho, height: alto }); // en 4K el sitio usa zoom 2: las zonas deben seguirlo
        await page.goto(PORTADA);
        await expect(esquina(page)).toHaveAttribute("data-estado", "lista", { timeout: 25_000 });
        const caja = (await esquina(page).boundingBox())!;
        const zonas = await page.evaluate(() => (window as unknown as ConEsquina).__esquina?.zonas ?? []);
        expect(zonas.map((z) => z.servicio).sort()).toEqual([0, 1, 2]);
        for (const z of zonas) {
            // El centro del polígono convexo cae dentro del local.
            const n = z.puntos.length / 2;
            let cx = 0, cy = 0;
            for (let i = 0; i < n; i++) { cx += z.puntos[i * 2] / n; cy += z.puntos[i * 2 + 1] / n; }
            await page.mouse.move(caja.x + cx, caja.y + cy, { steps: 4 });
            await expect(page.locator(`#elige-${z.servicio}`)).toHaveAttribute("aria-selected", "true");
        }
    });

    test("al señalar una tecnología la esquina vuelve a ser materia y después regresa", async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(PORTADA);
        await expect(esquina(page)).toHaveAttribute("data-estado", "lista", { timeout: 25_000 });
        await page.locator(".marcas button").first().hover();
        await expect(esquina(page)).toHaveAttribute("data-estado", "oculta");
        await expect(materia(page)).toHaveAttribute("data-figura", "trazo");
        await expect(materia(page)).not.toHaveAttribute("data-velada", /.*/);
        await page.mouse.move(2, 2);
        await expect(esquina(page)).toHaveAttribute("data-estado", "lista", { timeout: 12_000 });
        await expect(materia(page)).toHaveAttribute("data-figura", "nube");
        await expect(materia(page)).toHaveAttribute("data-velada", "");
    });

    test("si se señala una tecnología durante el vuelo, la esquina igual regresa", async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(PORTADA);
        await page.waitForFunction(() => (window as ConEsquina).__esquina !== undefined, null, { timeout: 25_000 });
        await expect(esquina(page)).toHaveAttribute("data-estado", "cargando"); // las partículas vuelan 1,1 s
        await page.locator(".marcas button").first().hover();
        await expect(esquina(page)).toHaveAttribute("data-estado", "oculta");
        await page.mouse.move(2, 2);
        await expect(esquina(page)).toHaveAttribute("data-estado", "lista", { timeout: 12_000 });
        await expect(materia(page)).toHaveAttribute("data-velada", "");
    });

    test("solo anima mientras se ve: ni en el vuelo ni con un logo encima", async ({ page }) => {
        await page.addInitScript(espiarTrabajador);
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(PORTADA);
        await expect(esquina(page)).toHaveAttribute("data-estado", "lista", { timeout: 25_000 });
        const anima = () => page.evaluate(() => (window as unknown as Espia).__anima);
        expect((await anima())[0], "al iniciar todavía no se ve").toBe(false);
        await expect.poll(async () => (await anima()).at(-1)).toBe(true);
        await page.locator(".marcas button").first().hover();
        await expect(esquina(page)).toHaveAttribute("data-estado", "oculta");
        await expect.poll(async () => (await anima()).at(-1)).toBe(false);
        await page.mouse.move(2, 2);
        await expect(esquina(page)).toHaveAttribute("data-estado", "lista", { timeout: 12_000 });
        await expect.poll(async () => (await anima()).at(-1)).toBe(true);
    });

    test("si el equipo pide menos movimiento con la página abierta, deja de animar", async ({ page }) => {
        await page.addInitScript(espiarTrabajador);
        await page.goto(PORTADA);
        await expect(esquina(page)).toHaveAttribute("data-estado", "lista", { timeout: 25_000 });
        await expect.poll(() => page.evaluate(() => (window as unknown as Espia).__anima.at(-1))).toBe(true);
        await page.emulateMedia({ reducedMotion: "reduce" });
        await expect.poll(() => page.evaluate(() => (window as unknown as Espia).__anima.at(-1))).toBe(false);
        await expect(esquina(page)).toHaveAttribute("data-anima", "0");
    });

    test("al cambiar la densidad de píxeles se vuelve a medir", async ({ page }) => {
        await page.addInitScript(espiarTrabajador);
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(PORTADA);
        await expect(esquina(page)).toHaveAttribute("data-estado", "lista", { timeout: 25_000 });
        const antes = await page.evaluate(() => (window as unknown as Espia).__dpr.length);
        const cdp = await page.context().newCDPSession(page);
        await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false });
        await expect.poll(() => page.evaluate(() => (window as unknown as Espia).__dpr.length)).toBeGreaterThan(antes);
        expect(await page.evaluate(() => (window as unknown as Espia).__dpr.at(-1))).toBeGreaterThan(1);
    });

    test("de noche en Santiago se encienden las ventanas", async ({ page }) => {
        await page.clock.install({ time: new Date("2026-12-19T23:30:00-03:00") });
        await page.goto(PORTADA);
        await expect(esquina(page)).toHaveAttribute("data-estado", "lista", { timeout: 25_000 });
        await expect(esquina(page)).toHaveAttribute("data-noche", "");
        await page.clock.setFixedTime(new Date("2026-12-20T11:00:00-03:00"));
        await page.clock.runFor(61_000);
        await expect(esquina(page)).not.toHaveAttribute("data-noche", /.*/);
    });

    test("se viste con la temporada y se la saca al apagar los adornos", async ({ page }) => {
        await page.goto(`${PORTADA}?temporada=halloween`);
        await expect(esquina(page)).toHaveAttribute("data-estado", "lista", { timeout: 25_000 });
        await expect(esquina(page)).toHaveAttribute("data-temporada", "halloween");
        const apagar = page.locator(".sl-adornos button");
        await expect(apagar).toHaveText("Apagar", { timeout: 15_000 });
        await apagar.click();
        await expect(esquina(page)).toHaveAttribute("data-temporada", "");
    });

    test("con movimiento reducido o pausado, nada se anima solo", async ({ browser }) => {
        const ctx = await browser.newContext({ reducedMotion: "reduce" });
        const page = await ctx.newPage();
        await page.goto(PORTADA);
        await expect(esquina(page)).toHaveAttribute("data-estado", "lista", { timeout: 25_000 });
        await expect(esquina(page)).toHaveAttribute("data-anima", "0");
        await ctx.close();

        const p2 = await browser.newPage();
        await p2.addInitScript(() => localStorage.setItem("movimiento-pausado", "1"));
        await p2.goto(PORTADA);
        await expect(esquina(p2)).toHaveAttribute("data-estado", "lista", { timeout: 25_000 });
        await expect(esquina(p2)).toHaveAttribute("data-anima", "0");
        await p2.close();
    });

    test("sin WebGL2 en un Worker, con ahorro de datos o en un reloj, queda la materia de siempre", async ({ browser }) => {
        const casos: { nombre: string; ancho: number; init?: () => void }[] = [
            { nombre: "sin OffscreenCanvas", ancho: 1280, init: sinEsquina },
            { nombre: "ahorro de datos", ancho: 1280, init: () => { Object.defineProperty(navigator, "connection", { value: { saveData: true } }); } },
            { nombre: "reloj", ancho: 220 },
        ];
        for (const c of casos) {
            const page = await browser.newPage({ viewport: { width: c.ancho, height: c.ancho < 300 ? 220 : 800 } });
            if (c.init) await page.addInitScript(c.init);
            await page.goto(PORTADA);
            await expect(materia(page), c.nombre).toHaveAttribute("data-forma-activa", /.+/, { timeout: 15_000 });
            await page.waitForTimeout(2500);
            await expect(esquina(page), c.nombre).toHaveCount(0);
            await expect(materia(page), c.nombre).not.toHaveAttribute("data-velada", /.*/);
            await page.close();
        }
    });
});

/** El centro de un local en la página. */
async function centroDe(page: Page, servicio: number): Promise<[number, number]> {
    const caja = (await esquina(page).boundingBox())!;
    const p = await page.evaluate((s) => (window as unknown as ConEsquina).__esquina!.zonas.find((z) => z.servicio === s)!.puntos, servicio);
    let x = 0, y = 0;
    for (let i = 0; i < p.length; i += 2) { x += (p[i] * 2) / p.length; y += (p[i + 1] * 2) / p.length; }
    return [caja.x + x, caja.y + y];
}
const lista = (page: Page) => expect(esquina(page)).toHaveAttribute("data-estado", "lista", { timeout: 25_000 });

test.describe("la esquina se toca", () => {
    test("cada cosa responde a su manera, y la maqueta no se deshace por tocarla", async ({ page }) => {
        await page.addInitScript(guardarTrabajador);
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(`${PORTADA}?temporada=ninguna`);
        await lista(page);
        const antes = (await cosaDe(page, "cortina")).estado;
        await tocar(page, "cortina");
        await expect.poll(() => page.evaluate(() => (window as unknown as ConWorker).__ids)).toEqual(["cortina"]);
        await expect(page.locator("#elige-2")).toHaveAttribute("aria-selected", "true");
        await expect(esquina(page)).toHaveAttribute("data-tocadas", "1");
        await expect(esquina(page)).toHaveAttribute("data-fase", "solida");
        await expect(esquina(page)).toHaveAttribute("data-enfoque", "-1");
        await expect.poll(async () => (await cosaDe(page, "cortina")).estado).not.toMatch(new RegExp(`^(activo|${antes})$`));
        // La misma cosa otra vez responde, pero no cuenta dos veces.
        await tocar(page, "cortina");
        await expect.poll(() => page.evaluate(() => (window as unknown as ConWorker).__ids.length)).toBe(2);
        await expect(esquina(page)).toHaveAttribute("data-tocadas", "1");
    });

    test("el farol cambia la hora de la esquina, y el reloj ya no la devuelve", async ({ page }) => {
        await page.addInitScript(guardarTrabajador);
        await page.clock.install({ time: new Date("2026-12-20T11:00:00-03:00") });
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(PORTADA);
        await lista(page);
        await expect(esquina(page)).not.toHaveAttribute("data-noche", /.*/);
        await tocar(page, "farol");
        await expect(esquina(page)).toHaveAttribute("data-noche", "", { timeout: 10_000 });
        await page.clock.runFor(61_000);
        await expect(esquina(page)).toHaveAttribute("data-noche", "");
    });

    test("una pestaña acerca la cámara a su local, y se sale con el botón, con Escape o con la misma pestaña", async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(PORTADA);
        await lista(page);
        const salida = page.getByRole("button", { name: "Ver toda la esquina" });
        await expect(salida).toBeHidden();
        for (const salir of [() => salida.click(), () => page.keyboard.press("Escape"), () => page.locator("#elige-1").click()]) {
            await page.locator("#elige-1").click();
            await expect(esquina(page)).toHaveAttribute("data-enfoque", "1");
            await expect(salida).toBeVisible();
            await expect(page.locator("#elige-1")).toHaveAttribute("aria-selected", "true");
            await salir();
            await expect(esquina(page)).toHaveAttribute("data-enfoque", "-1");
            await expect(salida).toBeHidden();
        }
    });

    test("con la cámara dentro de un local, el héroe no cambia de pestaña solo", async ({ page }) => {
        await page.clock.install();
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(PORTADA);
        await lista(page);
        await page.locator("#elige-2").click();
        await expect(esquina(page)).toHaveAttribute("data-enfoque", "2");
        await page.mouse.move(2, 2);
        await page.clock.runFor(30_000);
        await expect(page.locator("#elige-2")).toHaveAttribute("aria-selected", "true");
        await expect(esquina(page)).toHaveAttribute("data-enfoque", "2");
    });

    test("con el teclado: Enter entra al local, el foco va a la salida y vuelve a la pestaña", async ({ page }) => {
        await page.goto(PORTADA);
        await lista(page);
        await page.locator("#elige-1").focus();
        await page.keyboard.press("Enter");
        await expect(esquina(page)).toHaveAttribute("data-enfoque", "1");
        const salida = page.getByRole("button", { name: "Ver toda la esquina" });
        await salida.focus();
        await page.keyboard.press("Enter");
        await expect(esquina(page)).toHaveAttribute("data-enfoque", "-1");
        await expect(page.locator("#elige-1")).toBeFocused();
        // Las flechas solo cambian de pestaña.
        await page.keyboard.press("ArrowRight");
        await expect(esquina(page)).toHaveAttribute("data-sel", "2");
        await expect(esquina(page)).toHaveAttribute("data-enfoque", "-1");
    });

    test("al bajar la página, la cámara vuelve sola a la esquina completa", async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(PORTADA);
        await lista(page);
        await page.locator("#elige-0").click();
        await expect(esquina(page)).toHaveAttribute("data-enfoque", "0");
        await page.evaluate(() => scrollTo({ top: innerHeight * 2, behavior: "instant" }));
        await expect(esquina(page)).toHaveAttribute("data-enfoque", "-1");
    });

    test("quien toca las once cosas ve a la esquina deshacerse en la marca y volver a armarse", async ({ page }) => {
        test.slow();
        await page.addInitScript(guardarTrabajador);
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(`${PORTADA}?temporada=ninguna`);
        await lista(page);
        const ids = (await cosas(page)).map((c) => c.id).filter((id) => !id.startsWith("ventana:"));
        expect(ids).toHaveLength(11);
        for (const id of ids) await page.evaluate((i) => (window as unknown as ConWorker).__trabajador.postMessage({ t: "acciona", id: i }), id);
        await expect(esquina(page)).toHaveAttribute("data-tocadas", "11");
        await expect(page.locator(".esquina-pista a")).toHaveAttribute("href", "/3d");
        await expect(esquina(page)).toHaveAttribute("data-fase", /estallando|figura/, { timeout: 15_000 });
        await expect(esquina(page)).toHaveAttribute("data-fase", "solida", { timeout: 20_000 });
    });

    test("se gira arrastrando, y arrastrar no cuenta como clic", async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(PORTADA);
        await lista(page);
        const antes = Number(await esquina(page).getAttribute("data-giro"));
        const [x, y] = await centroDe(page, 0);
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + 140, y + 6, { steps: 8 });
        await expect(esquina(page)).toHaveAttribute("data-agarrada", "");
        await page.mouse.up();
        await expect(esquina(page)).not.toHaveAttribute("data-agarrada", /.*/);
        expect(Number(await esquina(page).getAttribute("data-giro"))).toBe(antes + 1);
        await expect(esquina(page)).toHaveAttribute("data-fase", "solida");
    });

    test("en el celular, deslizar hacia el lado la gira y hacia abajo baja la página", async ({ browser }) => {
        const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
        const page = await ctx.newPage();
        await page.goto(PORTADA);
        await lista(page);
        expect(await esquina(page).evaluate((e) => getComputedStyle(e).touchAction)).toBe("pan-y");
        const [x, y] = await centroDe(page, 0);
        const dedo = await ctx.newCDPSession(page);
        const deslizar = async (dx: number, dy: number) => {
            await dedo.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
            for (let i = 1; i <= 8; i++) await dedo.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + (dx * i) / 8, y: y + (dy * i) / 8 }] });
            await dedo.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        };
        await deslizar(110, 4);
        await expect(esquina(page)).toHaveAttribute("data-giro", "1");
        expect(await page.evaluate(() => scrollY)).toBeLessThan(5);
        await deslizar(0, -160);
        await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(60);
        await expect(esquina(page)).toHaveAttribute("data-giro", "1");
        await ctx.close();
    });

    for (const [ancho, alto] of [[390, 844], [820, 1180]]) test(`no tapa los botones del héroe (${ancho} px)`, async ({ page }) => {
        await page.setViewportSize({ width: ancho, height: alto });
        await page.goto(PORTADA);
        await lista(page);
        for (const nombre of ["Cuéntame tu idea", "Herramientas gratis"]) {
            const recibe = await page.locator("#inicio").getByRole("link", { name: nombre }).evaluate((e) => {
                const b = e.getBoundingClientRect(), arriba = document.elementFromPoint(b.left + b.width / 2, b.bottom - 3);
                return arriba === e || e.contains(arriba);
            });
            expect(recibe, `${nombre}: el toque en su borde de abajo`).toBe(true);
        }
    });

    test("cuenta que se puede tocar, y deja de decirlo cuando se toca", async ({ page }) => {
        await page.addInitScript(guardarTrabajador);
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(PORTADA);
        await lista(page);
        const pista = page.locator("#ancla-marca .esquina-pista");
        await expect(pista).toHaveText(/Gírala y toca/i);
        await expect(pista).toHaveCSS("opacity", "1");
        // Al girarla se va; al tocar algo dice cuántas cosas van, y se va también.
        const [x, y] = await centroDe(page, 1);
        await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 80, y, { steps: 5 }); await page.mouse.up();
        await expect(pista).toHaveCSS("opacity", "0");
        await tocar(page, "toldo");
        await expect(pista).toHaveText("1 de 11 cosas");
        await expect(pista).toHaveCSS("opacity", "1");
        await expect(pista).toHaveCSS("opacity", "0", { timeout: 8_000 });
    });

    test("con menos movimiento, todo responde sin animarse y el arrastre la gira sin inercia", async ({ browser }) => {
        const ctx = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });
        const page = await ctx.newPage();
        await page.addInitScript(guardarTrabajador);
        await page.goto(`${PORTADA}?temporada=ninguna`);
        await lista(page);
        const antes = (await cosaDe(page, "toldo")).estado;
        await tocar(page, "toldo");
        await expect(page.locator("#elige-0")).toHaveAttribute("aria-selected", "true");
        // Al tiro en su posición final: nunca pasa por «activo».
        expect((await cosaDe(page, "toldo")).estado).not.toBe(antes);
        expect((await cosaDe(page, "toldo")).estado).not.toBe("activo");
        await page.locator("#elige-2").click();
        await expect(esquina(page)).toHaveAttribute("data-enfoque", "2");
        await page.keyboard.press("Escape");
        await expect(esquina(page)).toHaveAttribute("data-enfoque", "-1");
        const [x, y] = await centroDe(page, 2);
        await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 120, y, { steps: 5 }); await page.mouse.up();
        await expect(esquina(page)).toHaveAttribute("data-giro", "1");
        await expect(esquina(page)).toHaveAttribute("data-fase", "solida");
        await ctx.close();
    });
});

test.describe("la esquina en el pie", () => {
    test("está sobre el horizonte con la hora y la temporada, sin pesar al cargar", async ({ page }) => {
        await page.clock.install({ time: new Date("2026-12-19T23:30:00-03:00") });
        await page.goto("/blog?temporada=navidad");
        const img = page.locator("footer.suelo img.esquina-pie");
        await expect(img).toHaveAttribute("loading", "lazy");
        await expect(img).toHaveAttribute("width", /\d+/);
        await expect(img).toHaveAttribute("height", /\d+/);
        await expect(img).toHaveAttribute("alt", "");
        await expect(img).toHaveAttribute("src", /noche-navidad/);
        await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
        await expect.poll(() => img.evaluate((e: HTMLImageElement) => e.complete && e.naturalWidth > 0)).toBe(true);
    });

    test("en el reloj no aparece", async ({ page }) => {
        await page.setViewportSize({ width: 220, height: 220 });
        await page.goto("/blog");
        await expect(page.locator("footer.suelo img.esquina-pie")).toBeHidden();
    });
});
