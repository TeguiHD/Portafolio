import { expect, test, type Page } from "@playwright/test";

/**
 * La esquina 3D del héroe y su versión del pie. Diseño: docs/superpowers/specs/2026-12-19-esquina-en-la-portada-design.md.
 * El lienzo `canvas.esquina` vive dentro de #ancla-marca y publica su estado en atributos:
 * data-estado (cargando | lista | oculta), data-sel, data-noche, data-temporada y data-anima.
 */
const PORTADA = "/";
const esquina = (page: Page) => page.locator("#ancla-marca canvas.esquina");
const materia = (page: Page) => page.locator("canvas#materia");
const sinEsquina = () => { delete (HTMLCanvasElement.prototype as Partial<HTMLCanvasElement>).transferControlToOffscreen; };
type ConMateria = Window & { __materia: { figuraDesdeNube(n: unknown): void; velar(v: boolean): void } };
type ConEsquina = Window & { __esquina?: { zonas: { servicio: number; puntos: number[] }[] } };
type Espia = Window & { __anima: boolean[]; __dpr: number[] };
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
    test("reemplaza el dibujo de partículas, del mismo tamaño y sin salto de diseño", async ({ page }) => {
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
        const [a, c] = await Promise.all([page.locator("#ancla-marca").boundingBox(), esquina(page).boundingBox()]);
        expect(Math.abs(a!.width - c!.width)).toBeLessThanOrEqual(1);
        expect(Math.abs(a!.height - c!.height)).toBeLessThanOrEqual(1);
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
