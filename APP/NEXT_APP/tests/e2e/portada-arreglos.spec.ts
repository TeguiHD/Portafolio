import { expect, test, type Page } from "@playwright/test";
import { PORTADA } from "./viva-utils";

/* Arreglos de la revisión de diseño de GPT 6.3 Astra (19-12-2026). Diseño:
   docs/superpowers/specs/2026-12-19-portada-arreglos-multidispositivo-design.md */

/** Contraste WCAG entre dos colores CSS «rgb(r, g, b)» o «rgba(…)». */
function contraste(a: string, b: string): number {
    const lum = (c: string) => {
        const [r, g, bl] = (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number).map((v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
        return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
    };
    const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
    return (x + 0.05) / (y + 0.05);
}

const alPie = (page: Page) => page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));

test.describe("Portada: arreglos de la revisión de diseño", () => {
    test("las pestañas inactivas de Proyectos tienen contraste de al menos 4,5:1", async ({ page }) => {
        await page.goto(PORTADA);
        const inactiva = page.locator(".pr-nombres button[aria-selected=false]").first();
        const { color, opacidad, fondo } = await inactiva.evaluate((e) => {
            const cs = getComputedStyle(e);
            return { color: cs.color, opacidad: cs.opacity, fondo: getComputedStyle(document.documentElement).getPropertyValue("--fondo").trim() };
        });
        expect(opacidad).toBe("1");
        const fondoRgb = await page.evaluate((f) => { const d = document.createElement("i"); d.style.color = f; document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return c; }, fondo);
        expect(contraste(color, fondoRgb)).toBeGreaterThanOrEqual(4.5);
    });

    test("cambiar de vista muestra la captura nueva en menos de 900 ms", async ({ page }) => {
        await page.goto(PORTADA);
        await page.locator("#proyectos").scrollIntoViewIfNeeded();
        await page.locator("#pr-escena").scrollIntoViewIfNeeded();
        await expect(page.locator("#pr-escena")).toHaveClass(/pr-lista/, { timeout: 15_000 });
        const vista = page.locator(".pr-vistas button").nth(1);
        const nombre = (await vista.textContent())!.trim().toLowerCase();
        // Se mide desde el clic hasta que la captura nítida de la vista nueva está a la vista (marco listo y alt nuevo).
        const ms = await page.evaluate(async (n) => {
            const b = document.querySelectorAll<HTMLButtonElement>(".pr-vistas button")[1]!;
            const escena = document.getElementById("pr-escena")!, foto = document.getElementById("pr-foto") as HTMLImageElement;
            const antes = foto.currentSrc;
            const t0 = performance.now(); b.click();
            // La captura nueva de verdad: otro archivo, ya cargado (el alt cambia al tiro con el botón, no prueba nada).
            await new Promise<void>((ok) => { const mirar = () => { if (escena.classList.contains("pr-lista") && foto.alt.toLowerCase().includes(n) && foto.currentSrc !== antes && foto.complete && foto.naturalWidth) ok(); else requestAnimationFrame(mirar); }; requestAnimationFrame(mirar); });
            return performance.now() - t0;
        }, nombre);
        expect(ms).toBeLessThan(900);
    });

    test("la bajada del héroe dice lo que se construye y para quién", async ({ page }) => {
        await page.goto(PORTADA);
        await expect(page.locator("#inicio .bajada")).toHaveText("Creo tiendas online, sistemas internos y herramientas web a medida para empresas en Chile.");
    });

    test("las tecnologías no se mueven solas", async ({ page }) => {
        await page.goto(PORTADA);
        const infinitas = await page.locator(".marcas button").evaluateAll((bs) => bs.flatMap((b) => b.getAnimations()).filter((a) => a.effect?.getTiming().iterations === Infinity).length);
        expect(infinitas).toBe(0);
    });

    test("el botón que abre el formulario tiene texto visible", async ({ page }) => {
        await page.goto(PORTADA);
        const abrir = page.locator("#ct-abrir");
        await abrir.scrollIntoViewIfNeeded();
        await expect(abrir).toContainText("Escríbeme un mensaje");
        await expect(abrir.getByText("Escríbeme un mensaje")).toBeVisible();
    });

    test("el blog de la portada no muestra cotizaciones", async ({ page }) => {
        await page.goto(PORTADA);
        await page.locator("#blog").scrollIntoViewIfNeeded();
        await expect(page.locator("#blog")).not.toContainText(/Bitcoin|Dólar|\bUF\b/);
    });

    test("sin filtro la órbita muestra 12 herramientas; con filtro, solo las de su categoría", async ({ page }) => {
        test.skip((page.viewportSize()?.width ?? 0) < 761, "en el celular va la lista corta");
        await page.goto(PORTADA);
        await page.locator("#herramientas").scrollIntoViewIfNeeded();
        const visibles = page.locator(".he-nodo:not(.he-fuera)");
        await expect(visibles).toHaveCount(12);
        const grupo = page.locator("#he-grupos button").first();
        await grupo.click();
        const cat = await page.locator(".he-nodo:not(.he-fuera)").first().getAttribute("data-c");
        const n = await visibles.count();
        expect(n).toBeGreaterThan(0);
        expect(await page.locator(`.he-nodo:not(.he-fuera)[data-c="${cat}"]`).count()).toBe(n);
        // La elegida siempre está entre las visibles.
        await expect(page.locator(".he-nodo[aria-pressed=true]:not(.he-fuera)")).toHaveCount(1);
    });

    test("el pie permite pausar el movimiento y lo recuerda", async ({ page }) => {
        await page.goto(PORTADA);
        await alPie(page);
        const pausar = page.locator(".sl-movimiento button");
        await expect(pausar).toHaveText("Pausar");
        await pausar.click();
        await expect(page.locator("html")).toHaveAttribute("data-pausa", "1");
        await expect(pausar).toHaveText("Reanudar");
        // Las que se mueven: infinitas, corriendo, ya arrancadas y pasado su retraso. Las recién creadas (pending) y las que
        // esperan su retraso no se mueven; al empezar, el script inicial las pausa en ese mismo cuadro.
        const corriendo = () => page.evaluate(() => document.getAnimations().filter((a) => {
            const t = a.effect?.getTiming();
            return t?.iterations === Infinity && a.playState === "running" && !a.pending && Number(a.currentTime ?? 0) >= Number(t.delay ?? 0);
        }).length);
        // Las que nacen con el cambio (un cuadro después) se pausan al empezar.
        await expect.poll(corriendo, { timeout: 3000 }).toBe(0);
        await page.reload();
        await expect(page.locator("html")).toHaveAttribute("data-pausa", "1");
        // Ni antes de que la página se hidrate: el script inicial las pausa al empezar (un cuadro después de crearse).
        await page.waitForTimeout(250);
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        expect(await corriendo()).toBe(0);
        await expect(page.locator("h1")).toBeVisible();
        await expect.poll(async () => page.locator("h1").evaluate((e) => Number(getComputedStyle(e.querySelector("strong span") ?? e).opacity))).toBe(1);
        await page.waitForTimeout(1500);
        expect(await corriendo()).toBe(0);
        await alPie(page);
        await page.locator(".sl-movimiento button").click();
        await expect(page.locator("html")).not.toHaveAttribute("data-pausa", "1");
    });

    test("Fiestas Patrias tiene una ramada en el horizonte del pie", async ({ page }) => {
        await page.goto(`${PORTADA}?temporada=fiestas-patrias`);
        await alPie(page);
        await expect(page.locator(".horizonte .ramada")).toBeVisible({ timeout: 10_000 });
    });

    test("las luces difusas del frente son 4", async ({ page }) => {
        await page.goto(PORTADA);
        await expect(page.locator("canvas#materia")).toHaveAttribute("data-forma-activa", /.+/, { timeout: 15_000 });
        await expect(page.locator(".frente i")).toHaveCount(4);
    });

    test("el motor dormido no pide cuadros", async ({ page }) => {
        await page.addInitScript(() => {
            const original = window.requestAnimationFrame.bind(window);
            (window as unknown as { __cuadros: number }).__cuadros = 0;
            window.requestAnimationFrame = (f) => { (window as unknown as { __cuadros: number }).__cuadros++; return original(f); };
        });
        await page.goto(`${PORTADA}?temporada=ninguna`);
        await expect(page.locator("canvas#materia")).toHaveAttribute("data-forma-activa", /.+/, { timeout: 15_000 });
        await alPie(page);
        await page.mouse.move(2, 2);
        await page.waitForTimeout(5000); // la firma se asienta y el motor se duerme
        const antes = await page.evaluate(() => (window as unknown as { __cuadros: number }).__cuadros);
        await page.waitForTimeout(2000);
        const despues = await page.evaluate(() => (window as unknown as { __cuadros: number }).__cuadros);
        expect(despues - antes).toBeLessThanOrEqual(3);
    });

    test("el motor sigue el color de la temporada al apagar los adornos", async ({ page }) => {
        await page.goto(`${PORTADA}?temporada=halloween`);
        await expect(page.locator("canvas#materia")).toHaveAttribute("data-forma-activa", /.+/, { timeout: 15_000 });
        const leer = () => page.locator("canvas#materia").getAttribute("data-acento");
        const conTemporada = await leer();
        await alPie(page);
        await page.locator(".sl-adornos button").click();
        await expect.poll(leer).not.toBe(conTemporada);
    });

    /* Revisión final de la rama (19-12): fallas reproducidas en el servidor local. */

    test("la pausa detiene el trineo que ya vuela y no deja salir otro", async ({ page }) => {
        await page.goto(`${PORTADA}?temporada=navidad`);
        const trineos = page.locator(".trineo");
        await expect.poll(async () => { await page.evaluate(() => dispatchEvent(new Event("adornos:rafaga"))); return trineos.count(); }, { timeout: 10_000 }).toBeGreaterThan(0);
        await alPie(page);
        await page.locator(".sl-movimiento button").click();
        await expect(trineos).toHaveCount(0);
        await page.evaluate(() => dispatchEvent(new Event("adornos:rafaga")));
        await page.waitForTimeout(400);
        await expect(trineos).toHaveCount(0);
        await page.locator(".sl-movimiento button").click();
        await expect(page.locator("html")).not.toHaveAttribute("data-pausa", "1");
    });

    test("la pausa también saca el volantín que cruza en Fiestas Patrias", async ({ page }) => {
        await page.goto(`${PORTADA}?temporada=fiestas-patrias`);
        await expect(page.locator(".volantin")).toHaveCount(1, { timeout: 10_000 });
        await alPie(page);
        await page.locator(".sl-movimiento button").click();
        await expect(page.locator(".volantin")).toHaveCount(0);
        await page.reload();
        await page.waitForTimeout(1500);
        await expect(page.locator(".volantin")).toHaveCount(0);
        await alPie(page);
        await page.locator(".sl-movimiento button").click();
        await expect(page.locator(".volantin")).toHaveCount(1);
    });

    test("al reanudar vuelve a moverse lo pausado, y lo que el CSS detiene sigue detenido", async ({ page }) => {
        await page.goto(`${PORTADA}?temporada=navidad`);
        await alPie(page);
        await expect(page.locator(".horizonte[data-visible]")).toHaveCount(1, { timeout: 10_000 });
        const boton = page.locator(".sl-movimiento button");
        await boton.click(); await expect(boton).toHaveText("Reanudar");
        await boton.click(); await expect(boton).toHaveText("Pausar");
        const corriendo = (sel: string) => page.evaluate((q) => [...document.querySelectorAll(q)].flatMap((e) => e.getAnimations({ subtree: true }))
            .filter((a) => a.effect?.getTiming().iterations === Infinity && a.playState === "running").length, sel);
        await expect.poll(() => corriendo(".guirnalda")).toBeGreaterThan(0);
        // Fuera de pantalla, el horizonte vuelve a quedar en pausa por su CSS (animation-play-state: paused).
        await page.evaluate(() => scrollTo(0, 0));
        await expect(page.locator(".horizonte[data-visible]")).toHaveCount(0, { timeout: 10_000 });
        await page.waitForTimeout(300);
        expect(await corriendo(".horizonte")).toBe(0);
    });

    test("con la pausa, la barra del héroe no anuncia un cambio que no llega", async ({ page }) => {
        await page.addInitScript(() => localStorage.setItem("movimiento-pausado", "1"));
        await page.goto(PORTADA);
        await expect(page.locator(".elige button[aria-selected=true]")).toBeVisible();
        await page.waitForTimeout(500);
        expect(await page.evaluate(() => document.getAnimations().filter((a) => (a as CSSAnimation).animationName === "llena").length)).toBe(0);
    });

    test("con la pausa, los indicadores de carga siguen girando", async ({ page }) => {
        await page.goto(PORTADA);
        const giro = () => page.evaluate(async () => {
            if (!document.getElementById("prueba-gira")) {
                const s = document.createElement("style"); s.id = "prueba-gira"; s.textContent = "@keyframes prueba-gira { to { rotate: 1turn } }"; document.head.append(s);
            }
            const d = document.createElement("div"); d.className = "animate-spin"; d.style.animation = "prueba-gira 1s linear infinite"; document.body.append(d);
            await new Promise((ok) => setTimeout(ok, 300));
            return [...document.querySelectorAll(".animate-spin")].map((e) => e.getAnimations()[0]?.playState);
        });
        expect(await giro()).toEqual(["running"]);
        // Al pausar, el que ya giraba sigue; uno nuevo, también.
        await alPie(page);
        await page.locator(".sl-movimiento button").click();
        await expect(page.locator("html")).toHaveAttribute("data-pausa", "1");
        expect(await giro()).toEqual(["running", "running"]);
        await page.locator(".sl-movimiento button").click();
    });
});

test.describe("Proyectos: carga lenta de capturas", () => {
    // Sin service worker: si no, sirve las capturas de su caché y el retraso de la red no se aplica.
    test.use({ serviceWorkers: "block" });
        test("una captura que termina de cargar tarde no se muestra bajo el botón de otra", async ({ page }) => {
            // Catálogo tarda 90 ms en el servidor; Producto, 2 s. Si Catálogo termina después del clic en Producto, no se revela.
            await page.route(/py-flores-catalogo-escritorio/, async (r) => { await new Promise((ok) => setTimeout(ok, 90)); await r.continue(); });
            await page.route(/py-flores-producto-escritorio/, async (r) => { await new Promise((ok) => setTimeout(ok, 2000)); await r.continue(); });
            await page.goto(PORTADA);
            await page.locator("#pr-escena").scrollIntoViewIfNeeded();
            await expect(page.locator("#pr-escena")).toHaveClass(/pr-lista/, { timeout: 15_000 });
            // Los clics van dentro de la página, con tiempos exactos: Catálogo se pide a los 160 ms y llega a los ~260, entre el
            // clic en Producto (200 ms) y el momento en que la imagen pasa a pedir Producto (~360 ms).
            await page.evaluate(async () => {
                const b = document.querySelectorAll<HTMLButtonElement>(".pr-vistas button");
                b[1]!.click(); await new Promise((ok) => setTimeout(ok, 200)); b[2]!.click();
            });
            for (let i = 0; i < 10; i++) {
                await page.waitForTimeout(120);
                const e = await page.evaluate(() => {
                    const f = document.getElementById("pr-foto") as HTMLImageElement;
                    return { lista: document.getElementById("pr-escena")!.classList.contains("pr-lista"), cargada: f.complete && f.naturalWidth > 0 && f.currentSrc.includes("py-flores-producto") };
                });
                if (e.lista) expect(e.cargada, "el marco se reveló sin la captura de Producto").toBe(true);
            }
            await expect(page.locator("#pr-escena")).toHaveClass(/pr-lista/, { timeout: 6000 });
        });
});
