import { expect, test } from "@playwright/test";
import { MENU_JUEGOS } from "../../src/lib/menu-juegos";

// La barra se prueba en la portada real.
const RUTA = "/";

test.describe("Materia viva: barra", () => {
    test("se recoge al bajar, se esconde si sigues bajando y vuelve al subir", async ({ page }) => {
        await page.goto(RUTA);
        const nb = page.locator("#nb");
        await expect(nb).not.toHaveClass(/nb-baja/);
        await page.mouse.move(700, 500);
        await page.mouse.wheel(0, 400);
        await expect(nb).toHaveClass(/nb-baja/);
        for (let k = 0; k < 8; k++) { await page.mouse.wheel(0, 200); await page.waitForTimeout(60); }
        await expect(nb).toHaveClass(/nb-oculta/);
        await page.mouse.wheel(0, -200);
        await expect(nb).not.toHaveClass(/nb-oculta/);
    });

    test("si el foco entra a la barra escondida, vuelve a verse", async ({ page }) => {
        await page.goto(RUTA);
        const nb = page.locator("#nb");
        await page.mouse.move(700, 500);
        await page.mouse.wheel(0, 400);
        for (let k = 0; k < 8; k++) { await page.mouse.wheel(0, 200); await page.waitForTimeout(60); }
        await expect(nb).toHaveClass(/nb-oculta/);
        await nb.locator("a").first().focus();
        await expect(nb).not.toHaveClass(/nb-oculta/);
    });

    test("marca la sección actual", async ({ page }) => {
        await page.goto(RUTA);
        // La parada del blog vive en el menú «Explorar».
        const enlace = page.locator("#nb-ir").getByRole("button", { name: "Explorar" });
        await expect(enlace).not.toHaveAttribute("aria-current", /.+/);
        await page.locator("#blog").scrollIntoViewIfNeeded();
        await page.evaluate(() => document.getElementById("blog")!.scrollIntoView({ block: "center" }));
        await expect(enlace).toHaveAttribute("aria-current", "location");
    });

    test("el botón de tema cambia el tema y lo recuerda", async ({ page }) => {
        await page.goto(RUTA);
        await page.locator("#nb-tema").click();
        await expect(page.locator("html")).toHaveAttribute("data-tema", "claro");
        expect(await page.evaluate(() => localStorage.getItem("tema"))).toBe("claro");
    });

    for (const ancho of [360, 390, 768, 900, 1440]) {
        test(`cabe en ${ancho} px`, async ({ page }) => {
            await page.setViewportSize({ width: ancho, height: 844 });
            await page.goto(RUTA);
            await expect(page.locator("#nb")).toBeVisible();
            expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
            if (ancho <= 860) {
                // Celular: arriba marca, tema y «Menú»; nada fijo abajo tapando el contenido.
                const menu = page.getByRole("button", { name: "Menú" });
                await expect(menu).toBeVisible();
                await expect(page.locator("#nb-lista a").first()).toBeHidden();
                const caja = await page.locator("#nb").boundingBox();
                expect(caja!.y).toBeLessThan(20);
                expect(caja!.height).toBeLessThan(844 * 0.12);
            } else {
                await expect(page.locator("#nb-ir a").first()).toBeVisible();
                await expect(page.getByRole("button", { name: "Menú" })).toBeHidden();
            }
        });
    }

    test("en celular «Menú» abre el sitio entero, cabe en la pantalla y se cierra al elegir", async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto(RUTA);
        const menu = page.getByRole("button", { name: "Menú" }), hoja = page.locator("#nb-lista");
        await expect(menu).toHaveAttribute("aria-expanded", "false");
        await menu.click();
        await expect(menu).toHaveAttribute("aria-expanded", "true");
        for (const n of ["Servicios", "Herramientas", "Juegos", "Blog", "Proyectos", "Índice web chilena", "IA en tu navegador", "Investigación", "Taller 3D", "Cómo se hizo", "Sobre mí", "Modo escritorio", "Hablemos de tu proyecto"]) await expect(hoja.getByRole("link", { name: n, exact: true })).toBeVisible();
        expect(await hoja.evaluate((h) => [h.scrollWidth - h.clientWidth, h.scrollHeight - h.clientHeight].map((x) => x <= 1)), "sin desplazar a lo ancho ni a lo alto").toEqual([true, true]);
        await page.keyboard.press("Escape");
        await expect(hoja).toBeHidden();
        // Elegir una sección de la misma página cierra el menú y baja hasta ella.
        await menu.click();
        await hoja.getByRole("link", { name: "Proyectos" }).click();
        await expect(page).toHaveURL(/#proyectos$/);
        await expect(hoja).toBeHidden();
        // En otra página, el destino actual queda marcado.
        await page.goto("/herramientas");
        await page.getByRole("button", { name: "Menú" }).click();
        await expect(page.locator("#nb-lista").getByRole("link", { name: "Herramientas" })).toHaveAttribute("aria-current", "page");
    });

    test("el menú del celular abre sin JavaScript", async ({ browser }) => {
        const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false }), page = await ctx.newPage();
        await page.goto("/sobre-mi");
        await page.getByRole("button", { name: "Menú" }).click();
        await expect(page.locator("#nb-lista").getByRole("link", { name: "Juegos" })).toBeVisible();
        await ctx.close();
    });

    test("en ancho, cada menú lleva a su sección y a sus destinos, y Escape lo cierra", async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(RUTA);
        for (const [nombre, todo, ...otros] of [["Herramientas", "/herramientas", "/herramientas/qr"], ["Juegos", "/juegos", ...MENU_JUEGOS.map((j) => `/juegos/${j.slug}`)], ["Explorar", "/indice-web-chilena", "/blog", "/ia", "/investigacion", "/3d", "/como-se-hizo", "/sobre-mi", "/escritorio", "/indice-web-chilena/revisa-tu-sitio"]]) {
            const boton = page.locator("#nb-ir").getByRole("button", { name: nombre });
            await boton.click();
            await expect(boton).toHaveAttribute("aria-expanded", "true");
            const panel = page.locator(`#${await boton.getAttribute("aria-controls")}`);
            await expect(panel.locator(`.nb-portada[href="${todo}"]`)).toBeVisible();
            for (const o of otros) await expect(panel.locator(`a[href="${o}"]`)).toBeVisible();
            // La lámina del tema se ve; la del otro ni se pide.
            await expect.poll(() => panel.locator(".nb-lamina").evaluateAll((l) => l.map((e) => (e as HTMLImageElement).naturalWidth > 0).filter(Boolean).length)).toBe(1);
            await page.keyboard.press("Escape");
            await expect(panel).toBeHidden();
            await expect(boton).toHaveAttribute("aria-expanded", "false");
        }
    });

    test("los tres paneles ocupan el mismo lugar: al pasar de uno a otro la caja no salta", async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto("/herramientas");
        const cajas: number[][] = [];
        for (const nombre of ["Herramientas", "Juegos", "Explorar"]) {
            const boton = page.locator("#nb-ir").getByRole("button", { name: nombre }); await boton.click();
            const panel = page.locator(`#${await boton.getAttribute("aria-controls")}`); await expect(panel).toBeVisible(); await expect(panel).toHaveCSS("opacity", "1");
            const c = (await panel.boundingBox())!; cajas.push([c.x, c.y, c.width].map(Math.round)); expect(c.y + c.height).toBeLessThan(900);
        }
        expect(cajas[1]).toEqual(cajas[0]); expect(cajas[2]).toEqual(cajas[0]);
    });

    // Con la barra centrada por translate, el anclaje CSS dejaba el panel 340 px a la derecha y cortado (24-11-2026).
    for (const ancho of [1440, 1100, 900]) {
        test(`en ${ancho} px, cada panel cabe en la pantalla y queda bajo su botón`, async ({ page }) => {
            await page.setViewportSize({ width: ancho, height: 900 });
            await page.goto("/herramientas");
            for (const nombre of ["Herramientas", "Juegos", "Explorar"]) {
                const boton = page.locator("#nb-ir").getByRole("button", { name: nombre });
                await boton.click();
                const panel = page.locator(`#${await boton.getAttribute("aria-controls")}`);
                await expect(panel).toBeVisible();
                const [b, p] = [(await boton.boundingBox())!, (await panel.boundingBox())!];
                expect(p.x, `${nombre}: borde izquierdo`).toBeGreaterThanOrEqual(0);
                expect(p.x + p.width, `${nombre}: borde derecho`).toBeLessThanOrEqual(ancho);
                expect(p.y, `${nombre}: bajo la barra`).toBeGreaterThan(b.y + b.height);
                // Debajo del botón: el panel cubre al menos parte de su ancho.
                expect(Math.min(p.x + p.width, b.x + b.width) - Math.max(p.x, b.x), `${nombre}: bajo su botón`).toBeGreaterThan(0);
                await page.keyboard.press("Escape");
                await expect(panel).toBeHidden();
            }
        });
    }
    // Recogida medía 680 px fijos y su contenido unos 800: «Hablemos» quedaba en 32 px («Ha») y el tema encima (24-11-2026).
    for (const ancho of [1440, 1100, 900]) {
        test(`en ${ancho} px, recogida no aplasta nada`, async ({ page }) => {
            await page.setViewportSize({ width: ancho, height: 900 });
            await page.goto("/herramientas");
            await page.mouse.move(ancho / 2, 600);
            await page.mouse.wheel(0, 400);
            await expect(page.locator("#nb")).toHaveClass(/nb-baja/);
            await page.waitForTimeout(900); // la cápsula termina de recogerse
            const m = await page.evaluate(() => {
                const caja = (s: string) => document.querySelector(s)!.getBoundingClientRect();
                const h = document.querySelector<HTMLElement>("#nb-hablar")!;
                const [t, b, nb] = [caja("#nb-tema"), caja("#nb-hablar"), caja("#nb")];
                return { ancho: b.width, corta: h.scrollWidth > h.clientWidth + 1, cruce: t.right > b.left + 1, derecha: nb.right, vista: innerWidth };
            });
            expect(m.ancho, "ancho de «Hablemos»").toBeGreaterThanOrEqual(100);
            expect(m.corta, "«Hablemos» cortado").toBe(false);
            expect(m.cruce, "el tema se monta sobre «Hablemos»").toBe(false);
            expect(m.derecha, "la barra cabe").toBeLessThanOrEqual(m.vista);
        });
    }

    test("los paneles abren con intención: rozar el botón no los abre, quedarse sí", async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto("/herramientas");
        const panel = page.locator("#nb-sub-herramientas");
        await expect(panel).toHaveAttribute("popover", "auto");
        // La barra entra bajando: se mide cuando ya llegó (si no, el botón está más arriba que al volver con el cursor).
        // Las animaciones infinitas (los adornos de temporada que cuelgan de la barra) no se esperan.
        await page.waitForFunction(() => document.getElementById("nb")!.getAnimations({ subtree: true }).every((a) => a.playState !== "running" || a.timeline !== document.timeline || a.effect?.getTiming().iterations === Infinity));
        const b = (await page.locator("#nb-ir").getByRole("button", { name: "Herramientas" }).boundingBox())!;
        const otro = (await page.locator("#nb-ir").getByRole("link", { name: "Servicios" }).boundingBox())!;
        // Cruzar la barra pasando por «Herramientas»: el panel no se abre en el camino.
        await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
        await page.waitForTimeout(60);
        expect(await panel.isVisible(), "abierto al rozar").toBe(false);
        await page.mouse.move(otro.x + otro.width / 2, otro.y + otro.height / 2, { steps: 4 });
        await page.waitForTimeout(400);
        expect(await panel.isVisible(), "abierto después de pasar").toBe(false);
        // Quedarse encima sí lo abre.
        await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 4 });
        await page.waitForTimeout(400);
        await expect(panel).toBeVisible();
    });

    for (const ancho of [1440, 1100]) {
        test(`en ${ancho} px, cada destino de los paneles se describe en una línea`, async ({ page }) => {
            await page.setViewportSize({ width: ancho, height: 900 });
            await page.goto("/herramientas");
            for (const [nombre, id] of [["Herramientas", "herramientas"], ["Explorar", "explorar"]]) {
                await page.locator("#nb-ir").getByRole("button", { name: nombre }).click();
                await expect(page.locator(`#nb-sub-${id}`)).toBeVisible();
                const altos = await page.locator(`#nb-sub-${id} .nb-panel-lista span`).evaluateAll((s) => s.map((e) => e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)));
                expect(altos.length).toBe(8);
                for (const a of altos) expect(a, nombre).toBeLessThanOrEqual(1.4);
            }
        });
    }

    // «white-space: nowrap» en los hijos de la barra se heredaba a los paneles: la frase del Índice se salía (24-11-2026).
    for (const ancho of [1440, 1100, 900]) {
        test(`en ${ancho} px, el texto de los paneles no se sale de su panel`, async ({ page }) => {
            await page.setViewportSize({ width: ancho, height: 900 });
            await page.goto("/herramientas");
            for (const nombre of ["Herramientas", "Juegos", "Explorar"]) {
                const boton = page.locator("#nb-ir").getByRole("button", { name: nombre });
                await boton.click();
                const panel = page.locator(`#${await boton.getAttribute("aria-controls")}`);
                await expect(panel).toBeVisible();
                const fuera = await panel.evaluate((p) => { const r = p.getBoundingClientRect(); return [...p.querySelectorAll("b, span, a")].filter((e) => e.getBoundingClientRect().right > r.right + 1).map((e) => e.textContent!.slice(0, 40)); });
                expect(fuera, nombre).toEqual([]);
                await page.keyboard.press("Escape");
            }
        });
    }

    test("el menú abierto antes de que cargue el código sigue abierto cuando carga", async ({ page }) => {
        // Se retiene el código de la página hasta después de abrir: así se ve en una conexión lenta.
        let soltar = () => {}; const espera = new Promise<void>((r) => { soltar = r; });
        await page.route("**/_next/static/**/*.js*", async (r) => { await espera; await r.continue(); });
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto("/servicios", { waitUntil: "commit" });
        const boton = page.getByRole("button", { name: "Menú" }), hoja = page.locator("#nb-lista");
        await boton.click(); await expect(hoja).toBeVisible();
        soltar();
        await expect(boton).toHaveAttribute("aria-expanded", "true"); await page.waitForTimeout(600);
        await expect(hoja).toBeVisible();
    });

    // A 861 px la barra abierta mide 829 px y su contenido ~835: «Hablemos» asomaba 6 px fuera de la cápsula.
    test("a 861 px, arriba y recogida, «Hablemos» queda dentro de la barra", async ({ page }) => {
        await page.setViewportSize({ width: 861, height: 900 });
        await page.goto("/herramientas");
        const dentro = () => page.evaluate(() => document.querySelector("#nb-hablar")!.getBoundingClientRect().right <= document.querySelector("#nb")!.getBoundingClientRect().right + 0.5);
        // Las animaciones infinitas (los adornos de temporada que cuelgan de la barra) no se esperan.
        await page.waitForFunction(() => document.getElementById("nb")!.getAnimations({ subtree: true }).every((a) => a.playState !== "running" || a.timeline !== document.timeline || a.effect?.getTiming().iterations === Infinity));
        expect(await dentro(), "arriba").toBe(true);
        await page.mouse.move(430, 600); await page.mouse.wheel(0, 400);
        await expect(page.locator("#nb")).toHaveClass(/nb-baja/);
        await page.waitForTimeout(900);
        expect(await dentro(), "recogida").toBe(true);
    });
});
