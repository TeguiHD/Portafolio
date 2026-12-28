import { expect, test, type Page } from "@playwright/test";
import { REGALOS } from "../../src/modules/temporadas/navidad/regalos";

/**
 * Temporadas v2: ambiente con profundidad, el horizonte del pie, la marca que reacciona y una sorpresa por temporada.
 * Diseño: docs/superpowers/specs/2026-12-18-temporadas-v2-design.md. Las fechas van con la hora de Chile.
 */

const DIA18 = new Date("2026-12-18T12:00:00-03:00");
const sinDesborde = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
const alPie = async (page: Page) => { await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(400); };

test.describe("común a todas", () => {
    test("la marca reacciona al pasar el mouse en cada temporada", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        const animacion = () => page.locator("#nb .nb-marca i").first().evaluate((e) => getComputedStyle(e, "::after").animationName);
        for (const t of ["navidad", "anio-nuevo", "san-valentin", "pascua", "fiestas-patrias", "halloween"]) {
            await page.goto(`/?temporada=${t}`);
            await expect(page.locator(".adornos")).toBeAttached({ timeout: 15_000 });
            await page.mouse.move(640, 600);
            const quieta = await animacion();
            await page.locator("#nb .nb-marca").first().hover();
            await expect.poll(animacion, { message: t }).not.toBe(quieta);
            expect(await animacion(), t).not.toBe("none");
        }
    });

    test("ningún @keyframes de una temporada pisa a otro del sitio", async ({ page }) => {
        for (const t of ["navidad", "anio-nuevo", "san-valentin", "pascua", "fiestas-patrias", "halloween"]) {
            await page.goto(`/?temporada=${t}`);
            await expect(page.locator(".adornos")).toBeAttached({ timeout: 15_000 });
            const repetidos = await page.evaluate(() => {
                const vistos = new Map<string, number>();
                const recorrer = (reglas: CSSRuleList) => {
                    for (const r of Array.from(reglas)) {
                        if (r instanceof CSSKeyframesRule) vistos.set(r.name, (vistos.get(r.name) ?? 0) + 1);
                        else if ("cssRules" in r) recorrer((r as CSSGroupingRule).cssRules);
                    }
                };
                for (const hoja of Array.from(document.styleSheets)) { try { recorrer(hoja.cssRules); } catch { /* hoja ajena */ } }
                return [...vistos].filter(([, n]) => n > 1).map(([k]) => k);
            });
            expect(repetidos, t).toEqual([]);
        }
    });

    test("la selección de texto toma el color de cada temporada", async ({ page }) => {
        const color = async (t: string) => {
            await page.goto(`/?temporada=${t}`);
            if (t !== "ninguna") await expect(page.locator(".adornos")).toBeAttached({ timeout: 15_000 });
            return page.locator("h1").first().evaluate((e) => getComputedStyle(e, "::selection").backgroundColor);
        };
        const ninguna = await color("ninguna"), navidad = await color("navidad"), halloween = await color("halloween");
        expect(navidad).not.toBe(ninguna);
        expect(halloween).not.toBe(ninguna);
        expect(halloween).not.toBe(navidad);
    });

    test("el horizonte del pie anima solo mientras se ve", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        await page.clock.setFixedTime(DIA18);
        await page.goto("/");
        const h = page.locator(".suelo .horizonte");
        await expect(h).toBeAttached({ timeout: 15_000 });
        expect(await h.getAttribute("aria-hidden")).toBe("true");
        await expect(h).not.toHaveAttribute("data-visible", "");
        await alPie(page);
        await expect(h).toHaveAttribute("data-visible", "");
    });

    test("la escena del pie no se arma hasta que el pie se acerca, y después se queda", async ({ page }) => {
        await page.goto("/?temporada=anio-nuevo");
        const h = page.locator(".suelo .horizonte");
        await expect(h).toBeAttached({ timeout: 15_000 });
        await page.waitForTimeout(800);
        await expect(h.locator("svg")).toHaveCount(0);
        await alPie(page);
        await expect(h.locator("svg")).toHaveCount(1);
        await page.evaluate(() => scrollTo(0, 0));
        await expect(h).not.toHaveAttribute("data-visible", "");
        await expect(h.locator("svg")).toHaveCount(1);
    });

    test("en un equipo ocupado, bajar de golpe al pie igual muestra el horizonte", async ({ page }) => {
        // Con el equipo ocupado los avisos llegan juntos («no se ve» y «ya se ve»): vale el último, no el primero.
        await page.addInitScript(() => {
            const Real = window.IntersectionObserver;
            window.IntersectionObserver = class extends Real {
                constructor(avisar: IntersectionObserverCallback, opciones?: IntersectionObserverInit) {
                    const cola: IntersectionObserverEntry[] = []; let espera = 0;
                    super((avisos, ojo) => { cola.push(...avisos); clearTimeout(espera); espera = window.setTimeout(() => avisar(cola.splice(0), ojo), 1200); }, opciones);
                }
            };
        });
        await page.goto("/?temporada=navidad");
        const h = page.locator(".suelo .horizonte");
        await expect(h).toBeAttached({ timeout: 15_000 });
        await alPie(page);
        await expect(h.locator("svg")).toHaveCount(1);
        await expect(h).toHaveAttribute("data-visible", "");
    });

    test("a 360 px el horizonte de cada temporada no desborda ni tapa el pie", async ({ page }) => {
        await page.setViewportSize({ width: 360, height: 760 });
        for (const t of ["navidad", "anio-nuevo", "pascua", "halloween"]) {
            await page.goto(`/?temporada=${t}`);
            const h = page.locator(".suelo .horizonte");
            await expect(h).toBeAttached({ timeout: 15_000 });
            await alPie(page);
            await expect(h.locator("svg"), t).toHaveCount(1, { timeout: 15_000 });
            expect(await sinDesborde(page), t).toBe(true);
            // Las dos cajas en el mismo cuadro: si se miden por separado, un desplazamiento entre medio las descuadra.
            const [fondo, marca] = await page.evaluate(() => [
                document.querySelector(".suelo .horizonte")!.getBoundingClientRect().bottom,
                document.querySelector(".sl-marca")!.getBoundingClientRect().top,
            ]);
            expect(fondo, t).toBeLessThanOrEqual(marca + 1);
        }
    });
});

test.describe("navidad", () => {
    test("nieve en tres planos", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        await page.clock.setFixedTime(DIA18);
        await page.goto("/");
        await expect(page.locator(".adornos .nieve i").first()).toBeAttached({ timeout: 15_000 });
        const planos = await page.locator(".adornos .nieve i").evaluateAll((els) => [...new Set(els.map((e) => e.getAttribute("data-plano")))].sort());
        expect(planos).toEqual(["cerca", "lejos", "medio"]);
    });

    test("la guirnalda cambia de secuencia cada rato", async ({ page }) => {
        await page.clock.install({ time: DIA18 });
        await page.goto("/");
        const g = page.locator(".nb .guirnalda");
        await expect(g).toHaveAttribute("data-modo", /.+/, { timeout: 15_000 });
        const antes = await g.getAttribute("data-modo");
        await page.clock.fastForward(21_000);
        await expect(g).not.toHaveAttribute("data-modo", antes!);
    });

    test("la ampolleta del día abre el regalo de hoy, con teclado y con movimiento reducido", async ({ browser }) => {
        const ctx = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1280, height: 800 } });
        const page = await ctx.newPage();
        await page.clock.setFixedTime(DIA18);
        await page.goto("/");
        const boton = page.getByRole("button", { name: "Regalo del día 18" });
        await expect(boton).toBeVisible({ timeout: 15_000 });
        // Las demás ampolletas son adorno: solo el regalo es un botón.
        expect(await page.locator(".nb .guirnalda button").count()).toBe(1);
        expect(await page.locator(".nb .guirnalda .ampolleta:not([aria-hidden='true'])").count()).toBe(0);
        await boton.focus();
        await page.keyboard.press("Enter");
        const pop = page.locator("#regalo-del-dia");
        await expect(pop).toBeVisible();
        await expect(pop).toContainText(REGALOS[17].texto);
        await expect(pop.getByRole("link", { name: REGALOS[17].enlace })).toHaveAttribute("href", REGALOS[17].href);
        await page.keyboard.press("Escape");
        await expect(pop).toBeHidden();
        await ctx.close();
    });

    test("el regalo cambia a la medianoche de Chile sin recargar", async ({ browser }) => {
        const ctx = await browser.newContext({ timezoneId: "Asia/Tokyo", viewport: { width: 1280, height: 800 } });
        const page = await ctx.newPage();
        await page.clock.install({ time: new Date("2026-12-18T23:59:20-03:00") });
        await page.goto("/");
        await expect(page.getByRole("button", { name: "Regalo del día 18" })).toBeAttached({ timeout: 15_000 });
        await page.clock.fastForward("01:40");
        await expect(page.getByRole("button", { name: "Regalo del día 19" })).toBeAttached({ timeout: 5_000 });
        await ctx.close();
    });

    test("los 26 regalos llevan a páginas que existen", async ({ request }) => {
        expect(REGALOS).toHaveLength(26);
        for (const r of REGALOS) {
            expect(r.texto.length, r.href).toBeLessThanOrEqual(120);
            expect((await request.get(r.href)).status(), r.href).toBe(200);
        }
    });

    test("el trineo cruza una vez por visita, y nunca con movimiento reducido", async ({ browser }) => {
        const ctx = await browser.newContext();
        const page = await ctx.newPage();
        await page.clock.install({ time: DIA18 });
        await page.goto("/");
        await expect(page.locator(".nb .guirnalda")).toBeAttached({ timeout: 15_000 });
        await page.clock.fastForward(12_000);
        await expect(page.locator(".adornos .trineo")).toBeAttached();
        await page.clock.fastForward(16_000);
        await expect(page.locator(".adornos .trineo")).toHaveCount(0);
        await page.reload();
        await expect(page.locator(".nb .guirnalda")).toBeAttached({ timeout: 15_000 });
        await page.clock.fastForward(14_000);
        await expect(page.locator(".adornos .trineo")).toHaveCount(0);
        await ctx.close();

        const quieto = await browser.newContext({ reducedMotion: "reduce" });
        const p2 = await quieto.newPage();
        await p2.clock.install({ time: DIA18 });
        await p2.goto("/");
        await expect(p2.locator(".nb .guirnalda")).toBeAttached({ timeout: 15_000 });
        await p2.clock.fastForward(14_000);
        await expect(p2.locator(".adornos .trineo")).toHaveCount(0);
        await quieto.close();
    });

    test("el pueblito del pie enciende más ventanas de noche que de día", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        const encendidas = async (iso: string) => {
            await page.clock.setFixedTime(new Date(iso));
            await page.goto("/");
            await expect(page.locator(".suelo .horizonte.pueblito")).toBeAttached({ timeout: 15_000 });
            await alPie(page);
            await expect(page.locator(".suelo .horizonte.pueblito .v").first()).toBeAttached();
            return page.locator(".suelo .pueblito .v[data-on]").count();
        };
        const noche = await encendidas("2026-12-18T23:00:00-03:00");
        const dia = await encendidas("2026-12-18T13:00:00-03:00");
        expect(noche).toBeGreaterThan(dia);
        expect(dia).toBeGreaterThan(0);
    });
});

test.describe("año nuevo", () => {
    const DIA28 = new Date("2026-12-28T22:00:00-03:00");

    test("chispas que suben y los cerros de Valparaíso en el pie", async ({ page }) => {
        await page.clock.setFixedTime(DIA28);
        await page.goto("/");
        await expect(page.locator(".adornos .chispas i").first()).toBeAttached({ timeout: 15_000 });
        await expect(page.locator(".suelo .horizonte.valparaiso")).toBeAttached();
        await alPie(page);
        await expect(page.locator(".suelo .valparaiso .v[data-on]").first()).toBeAttached();
    });

    test("el matasuegra del pie lanza confeti", async ({ page }) => {
        await page.clock.setFixedTime(DIA28);
        await page.goto("/");
        const boton = page.locator(".sl-cuenta").getByRole("button", { name: "Lanzar confeti" });
        await expect(boton).toBeVisible({ timeout: 15_000 });
        await boton.click();
        await expect(page.locator("canvas.confeti")).toBeAttached({ timeout: 5_000 });
        await expect(page.locator("canvas.confeti")).toHaveCount(0, { timeout: 15_000 });
    });

    test("con movimiento reducido no hay chispas ni matasuegra", async ({ browser }) => {
        const ctx = await browser.newContext({ reducedMotion: "reduce" });
        const page = await ctx.newPage();
        await page.clock.setFixedTime(DIA28);
        await page.goto("/");
        await expect(page.locator(".adornos")).toBeAttached({ timeout: 15_000 });
        await expect(page.locator(".sl-cuenta")).toHaveText("Faltan 4 días para 2027.");
        await page.waitForTimeout(1500);
        expect(await page.locator(".adornos .chispas i").count()).toBe(0);
        expect(await page.getByRole("button", { name: "Lanzar confeti" }).count()).toBe(0);
        await ctx.close();
    });
});

test.describe("san valentín y pascua", () => {
    test("los corazones suben en planos distintos", async ({ page }) => {
        await page.clock.install({ time: new Date("2027-02-12T12:00:00-03:00") });
        await page.goto("/");
        await expect(page.locator(".adornos .corazones")).toBeAttached({ timeout: 15_000 });
        await page.clock.fastForward(5_000);
        await expect(page.locator(".corazones i").first()).toBeAttached();
        const planos = await page.locator(".corazones i").evaluateAll((els) => new Set(els.map((e) => e.getAttribute("data-plano"))).size);
        expect(planos).toBeGreaterThanOrEqual(2);
    });

    test("en Pascua caen hojas de otoño y un conejo asoma en el pie; al tocarlo se esconde", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        await page.clock.setFixedTime(new Date("2027-03-26T12:00:00-03:00"));
        await page.goto("/");
        await expect(page.locator(".adornos .hojas i").first()).toBeAttached({ timeout: 15_000 });
        const conejo = page.locator(".suelo .horizonte.conejo .bicho");
        await alPie(page);
        await expect(conejo).toBeAttached();
        await conejo.dispatchEvent("pointerdown");
        await expect(page.locator(".suelo .horizonte.conejo")).toHaveAttribute("data-escondido", "");
        await page.waitForTimeout(700);
        // Escondido de verdad: la punta de cada oreja queda bajo la línea de la loma.
        const asoma = await page.evaluate(() => {
            const svg = document.querySelector<SVGSVGElement>(".horizonte.conejo svg")!;
            const loma = svg.querySelector<SVGPathElement>(".loma")!, ctm = svg.getScreenCTM()!, largo = loma.getTotalLength();
            return [...svg.querySelectorAll(".oreja")].map((o) => {
                const r = o.getBoundingClientRect(), cx = r.left + r.width / 2;
                let suelo = Infinity;
                for (let l = 0; l < largo; l += 0.5) {
                    const q = new DOMPoint(loma.getPointAtLength(l).x, loma.getPointAtLength(l).y).matrixTransform(ctm);
                    if (Math.abs(q.x - cx) < 2 && q.y < suelo) suelo = q.y;
                }
                return suelo - r.top;
            });
        });
        for (const a of asoma) expect(a).toBeLessThanOrEqual(0);
    });

    test("con movimiento reducido no caen hojas, pero el conejo está", async ({ browser }) => {
        const ctx = await browser.newContext({ reducedMotion: "reduce" });
        const page = await ctx.newPage();
        await page.clock.setFixedTime(new Date("2027-03-26T12:00:00-03:00"));
        await page.goto("/");
        await expect(page.locator(".suelo .horizonte.conejo")).toBeAttached({ timeout: 15_000 });
        await page.waitForTimeout(1500);
        expect(await page.locator(".adornos .hojas i").count()).toBe(0);
        await ctx.close();
    });
});

test.describe("fiestas patrias y halloween", () => {
    test("con movimiento reducido los banderines llegan quietos", async ({ browser }) => {
        const ctx = await browser.newContext({ reducedMotion: "reduce" });
        const page = await ctx.newPage();
        await page.goto("/?temporada=fiestas-patrias");
        await expect(page.locator(".banderines")).toBeAttached({ timeout: 15_000 });
        expect(await page.locator(".banderines").evaluate((e) => getComputedStyle(e).animationName)).toBe("none");
        await ctx.close();
    });

    test("un volantín lejano siempre; la comisión solo el 18 y el 19", async ({ page }) => {
        const comision = async (iso: string) => {
            await page.clock.install({ time: new Date(iso) });
            await page.goto("/");
            await expect(page.locator(".adornos .volantin-lejano")).toBeAttached({ timeout: 15_000 });
            await page.clock.fastForward(11_000);
            return page.locator(".adornos .comision").count();
        };
        expect(await comision("2027-09-17T12:00:00-03:00")).toBe(0);
    });

    test("el 18 un volantín le corta el hilo a otro, una vez por visita", async ({ page }) => {
        await page.clock.install({ time: new Date("2027-09-18T12:00:00-03:00") });
        await page.goto("/");
        await expect(page.locator(".adornos .volantin-lejano")).toBeAttached({ timeout: 15_000 });
        await page.clock.fastForward(11_000);
        await expect(page.locator(".adornos .comision")).toBeAttached();
        await page.reload();
        await expect(page.locator(".adornos .volantin-lejano")).toBeAttached({ timeout: 15_000 });
        await page.clock.fastForward(11_000);
        await expect(page.locator(".adornos .comision")).toHaveCount(0);
    });

    test("en Halloween hay niebla y ojos en el pie", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        await page.clock.setFixedTime(new Date("2027-10-28T22:00:00-03:00"));
        await page.goto("/");
        await expect(page.locator(".adornos .niebla")).toBeAttached({ timeout: 15_000 });
        expect(await page.locator(".adornos .niebla").evaluate((e) => getComputedStyle(e).pointerEvents)).toBe("none");
        await alPie(page);
        await expect(page.locator(".suelo .horizonte.ojos .ojo").first()).toBeAttached();
        expect(await page.locator(".suelo .horizonte.ojos .ojo").count()).toBeGreaterThanOrEqual(3);
    });

    test("la noche del 31 la página se oscurece una vez por visita, y apagar los adornos lo quita", async ({ browser }) => {
        const pagina = async (iso: string) => {
            const ctx = await browser.newContext();
            const page = await ctx.newPage();
            await page.clock.install({ time: new Date(iso) });
            await page.goto("/");
            await expect(page.locator(".adornos .niebla")).toBeAttached({ timeout: 15_000 });
            return { ctx, page };
        };
        const antes = await pagina("2027-10-30T21:00:00-03:00");
        await antes.page.clock.fastForward(9_000);
        await expect(antes.page.locator(".apagon")).toHaveCount(0);
        await antes.ctx.close();

        const { ctx, page } = await pagina("2027-10-31T21:00:00-03:00");
        await page.clock.fastForward(7_000);
        await expect(page.locator(".adornos .apagon")).toBeAttached();
        expect(await page.locator(".adornos .apagon").evaluate((e) => getComputedStyle(e).pointerEvents)).toBe("none");
        await page.locator(".sl-adornos button").click();
        await expect(page.locator(".apagon")).toHaveCount(0);
        await page.locator(".sl-adornos button").click();
        await expect(page.locator(".adornos .niebla")).toBeAttached({ timeout: 15_000 });
        await page.clock.fastForward(9_000);
        await expect(page.locator(".apagon")).toHaveCount(0);
        await ctx.close();
    });
});
