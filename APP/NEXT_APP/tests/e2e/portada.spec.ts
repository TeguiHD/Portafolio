import { expect, test, type Page } from "@playwright/test";
import { TOOL_COUNT } from "../../src/lib/tool-count";
import { DEFAULT_TOOL_REGISTRY } from "../../src/lib/tool-registry";
import { anchoTexto, repartir } from "../../src/modules/letrero/ancho";
import { hidratada, PORTADA } from "./viva-utils";

/** La portada es un recorrido por el barrio. Diseño: docs/superpowers/specs/2026-12-22-barrio-design.md. */

const PARADAS = ["decisiones", "herramientas", "indice", "juegos", "contacto"];
const maqueta = (page: Page, nombre: string) => page.locator(`.mq[data-maqueta="${nombre}"]`);
/** Contraste WCAG entre dos colores «rgb(…)». */
function contraste(a: string, b: string): number {
    const lum = (c: string) => {
        const [r, g, z] = (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number).map((v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * z!;
    };
    const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
    return (x! + 0.05) / (y! + 0.05);
}

test.describe("letrero", () => {
    test("las líneas de un letrero quedan del mismo largo", () => {
        for (const lineas of [["Sistemas que", "trabajan por", "tu negocio."], ["Las noticias", "de hoy"], ["Juegos"]]) {
            const { em, estira } = repartir(lineas, 0.4);
            expect(em).toBeGreaterThan(0);
            for (const [i, l] of lineas.entries()) expect(Math.abs(anchoTexto(l, estira[i]!) - em) / em, `«${l}»`).toBeLessThan(0.12);
        }
    });
});

test.describe("portada", () => {
    test("un solo título, la bajada dice qué se hace y para quién, los proyectos van primero y las paradas, en orden", async ({ page }) => {
        const errores: string[] = [];
        page.on("pageerror", (e) => errores.push(String(e)));
        await page.goto(PORTADA);
        await expect(page.locator("h1")).toHaveCount(1);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sistemas que trabajan por tu negocio.");
        await expect(page.locator("#inicio .bajada")).toContainText("sistemas internos, IA que lee documentos, tiendas en línea y herramientas a medida para empresas en Chile");
        expect(await page.locator("main section[data-parada]").evaluateAll((ss) => ss.map((s) => s.id))).toEqual(["inicio", "proyectos", "servicios", "historia", ...PARADAS]);
        expect(errores).toEqual([]);
    });

    test("cada parada tiene su título y se llega a ella desde un enlace", async ({ page }) => {
        await page.goto(PORTADA);
        for (const id of ["proyectos", ...PARADAS]) await expect(page.locator(`#${id}`).getByRole("heading", { level: 2 }).first(), id).toBeAttached();
        await page.goto(`${PORTADA}#proyectos`);
        await expect(page.locator("#pr-titulo")).toBeInViewport();
        await page.locator("#inicio").getByRole("link", { name: "Revisar mi sitio gratis" }).click();
        await expect(page).toHaveURL(/\/indice-web-chilena\/revisa-tu-sitio$/);
    });

    test("el colectivo avanza con la página y anuncia la parada que sigue, para el lado que vas", async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(PORTADA);
        await hidratada(page);
        const auto = page.locator(".rec-auto"), ir = (id: string) => page.evaluate((i) => { document.documentElement.style.scrollBehavior = "auto"; document.getElementById(i)!.scrollIntoView({ block: "center" }); }, id);
        await ir("decisiones");
        await expect(auto.locator("a")).toHaveText(/Próxima parada\s*Herramientas/);
        await ir("indice");
        await expect(auto.locator("a")).toHaveText(/Próxima parada\s*Juegos/);
        await ir("herramientas");
        await expect(auto).toHaveAttribute("data-sube", "true");
        await expect(auto.locator("a")).toHaveText(/Próxima parada\s*Decisiones/);
        // Es un adorno: para el lector de pantalla y el teclado no existe.
        await expect(page.locator(".rec-via")).toHaveAttribute("aria-hidden", "true");
    });

    test("sin JavaScript se lee entera: títulos, proyectos, herramientas y juegos", async ({ browser }) => {
        const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1440, height: 900 } });
        const page = await ctx.newPage();
        await page.goto(PORTADA);
        for (const t of await page.locator("h1, h2").all()) expect(await t.evaluate((e) => getComputedStyle(e).opacity)).toBe("1");
        await expect(page.locator(".mq img").first()).toBeAttached();
        for (const { slug } of DEFAULT_TOOL_REGISTRY.filter((t) => t.isPublic && t.isActive)) await expect(page.locator(`#herramientas a[href="/herramientas/${slug}"]`), slug).toHaveCount(1);
        await ctx.close();
    });

    test("nada se mueve de su sitio al cargar", async ({ page }) => {
        await page.addInitScript(() => {
            (window as unknown as { __cls: number }).__cls = 0;
            new PerformanceObserver((l) => { for (const e of l.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!e.hadRecentInput) (window as unknown as { __cls: number }).__cls += e.value; }).observe({ type: "layout-shift", buffered: true });
        });
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(PORTADA);
        await expect(page.locator("#ancla-marca canvas.esquina")).toHaveAttribute("data-estado", "lista", { timeout: 25_000 });
        expect(await page.evaluate(() => (window as unknown as { __cls: number }).__cls)).toBeLessThan(0.02);
        const [titulo, escena] = [(await page.locator("#in-titulo").boundingBox())!, (await page.locator(".in-escena").boundingBox())!];
        expect(titulo.x + titulo.width, "el título no pisa la esquina").toBeLessThanOrEqual(escena.x + 1);
    });

    test("en los dos temas, el texto secundario y los controles se leen", async ({ page }) => {
        for (const tema of ["oscuro", "claro"]) {
            await page.addInitScript((t) => localStorage.setItem("tema", t), tema);
            await page.goto(PORTADA);
            await expect(page.locator("html")).toHaveAttribute("data-tema", tema);
            const pares = await page.evaluate(() => {
                const fondo = getComputedStyle(document.body).backgroundColor;
                const de = (s: string) => { const e = document.querySelector(s)!, c = getComputedStyle(e); return [s, c.color, c.backgroundColor === "rgba(0, 0, 0, 0)" ? fondo : c.backgroundColor] as const; };
                return [".bajada", ".py-nombres [aria-selected=false]", ".elige [aria-selected=false]", ".boton.lleno", ".he-cajones [aria-selected=false]", ".pun figcaption span"].map(de);
            });
            for (const [s, a, b] of pares) expect(contraste(a, b), `${tema}: ${s} ${a} sobre ${b}`).toBeGreaterThanOrEqual(4.5);
        }
    });
});

test.describe("portada: proyectos", () => {
    test("se recorren con las flechas, y la captura y el enlace son del elegido", async ({ page }) => {
        await page.goto(PORTADA);
        await hidratada(page);
        const nombres = page.getByRole("tablist", { name: "Proyectos" }), panel = page.locator("#py-panel");
        // NACETI es un sitio público: capturas reales y enlace directo.
        await expect(panel.locator(".py-foto")).toHaveAttribute("alt", /Captura real de NACETI/);
        await expect(panel.locator("#pr-ir")).toHaveAttribute("href", "https://naceti.cl");
        for (const n of ["Portada", "Para organizaciones"]) {
            await panel.getByRole("group", { name: "Pantallas de NACETI" }).getByRole("button", { name: n }).click();
            const foto = panel.getByRole("img", { name: `Captura real de NACETI: ${n.toLowerCase()}.` });
            await expect.poll(() => foto.evaluate((e: HTMLImageElement) => (e.complete ? e.naturalWidth : 0))).toBeGreaterThan(0);
        }
        await nombres.getByRole("tab", { name: "NACETI" }).focus();
        await page.keyboard.press("ArrowRight");
        await expect(nombres.getByRole("tab", { name: "Intranet OTEC" })).toBeFocused();
        await expect(panel).toHaveAttribute("aria-labelledby", /py-/);
        // El sistema privado no se muestra: son pantallas recreadas, y lo dicen la imagen y el texto.
        for (const n of ["Aula virtual", "Certificados", "Cursos"]) {
            await panel.getByRole("group", { name: "Pantallas de Intranet OTEC" }).getByRole("button", { name: n }).click();
            const foto = panel.getByRole("img", { name: `Recreación, con datos inventados, de Intranet OTEC: ${n.toLowerCase()}.` });
            await expect.poll(() => foto.evaluate((e: HTMLImageElement) => (e.complete ? e.naturalWidth : 0))).toBeGreaterThan(0);
        }
        await expect(panel.locator(".py-pie")).toContainText("recrean con datos inventados");
        await nombres.getByRole("tab", { name: "Intranet OTEC" }).focus();
        await page.keyboard.press("ArrowRight");
        await expect(panel.locator(".py-foto")).toHaveAttribute("alt", /Captura real de FloresDyD/);
        await expect(nombres.getByRole("tab", { name: "FloresDyD" })).toBeFocused();
        await page.keyboard.press("ArrowRight");
        await expect(panel.locator("#pr-ir")).toHaveAttribute("href", /\/herramientas/);
    });

    test("las pantallas de un proyecto cambian la captura, y la nueva termina de cargar", async ({ page }) => {
        await page.goto(PORTADA);
        await hidratada(page);
        const vistas = page.getByRole("group", { name: "Pantallas de NACETI" }).getByRole("button");
        const antes = await page.locator(".py-foto").getAttribute("src");
        await vistas.nth(1).click();
        await expect(vistas.nth(1)).toHaveAttribute("aria-pressed", "true");
        await expect(page.locator(".py-foto")).not.toHaveAttribute("src", antes!);
        await expect.poll(() => page.locator(".py-foto").evaluate((e: HTMLImageElement) => e.complete && e.naturalWidth > 0)).toBe(true);
    });
});

test.describe("portada: herramientas", () => {
    test("cada cajón abre su familia, con el teclado también, y entre todos están todas", async ({ page }) => {
        await page.goto(PORTADA);
        await hidratada(page);
        const cajones = page.getByRole("tablist", { name: "Familias de herramientas" }).getByRole("tab");
        await expect(cajones).toHaveCount(8);
        await expect(page.locator(".rec")).not.toHaveAttribute("data-lejos"); // antes, lo de más abajo está sin dibujar y su texto se lee vacío
        const cuantas = (await cajones.locator("small").allInnerTexts()).map(Number);
        expect(cuantas.reduce((a, b) => a + b, 0)).toBe(TOOL_COUNT);
        await cajones.nth(0).focus();
        await page.keyboard.press("ArrowRight");
        await expect(cajones.nth(1)).toBeFocused();
        await expect(cajones.nth(1)).toHaveAttribute("aria-selected", "true");
        await expect(page.locator(".he-panel:visible")).toHaveCount(1);
        await expect(page.locator(".he-panel:visible a")).toHaveCount(cuantas[1]!);
    });

    test("buscar lleva al catálogo con lo escrito ya filtrado", async ({ page }) => {
        await page.goto(PORTADA);
        await hidratada(page);
        await page.getByLabel("¿Qué necesitas hacer?").fill("iva");
        await page.getByRole("button", { name: "Buscar", exact: true }).click();
        await expect(page).toHaveURL(/\/herramientas\?q=iva$/);
        await expect(page.getByRole("searchbox", { name: "Buscar herramientas" })).toHaveValue("iva");
        const filas = page.locator("a.tools-tile-enter");
        await expect(filas.filter({ hasText: "IVA" }).first()).toBeVisible();
        expect(await filas.count()).toBeLessThan(TOOL_COUNT);
    });
});

test.describe("portada: índice", () => {
    test("elegir una categoría enciende sus puntos, dice su mediana y ofrece verla", async ({ page }) => {
        await page.goto(PORTADA);
        await hidratada(page);
        const g = page.getByRole("group", { name: "Destacar una categoría" }), todos = (await page.locator(".pun figcaption b").textContent())!; // innerText viene vacío mientras la sección no se calcula
        await g.getByRole("button").nth(1).click();
        await expect(g.getByRole("button").nth(1)).toHaveAttribute("aria-pressed", "true");
        await expect(page.locator(".pun figcaption b")).not.toHaveText(todos);
        await expect(page.locator(".pun-puntos[data-elegido]")).toHaveCount(1);
        await expect(page.locator("#indice .enlace-ir")).toHaveAttribute("href", /^\/indice-web-chilena\//);
        await g.getByRole("button", { name: /^Todos/ }).click();
        await expect(page.locator(".pun figcaption b")).toHaveText(todos);
    });
});

test.describe("maquetas del barrio", () => {
    test.use({ viewport: { width: 1440, height: 900 } });
    const verla = async (page: Page, nombre: string) => {
        await expect(page.locator(".rec")).not.toHaveAttribute("data-lejos"); // con los altos ya calculados: antes, el salto queda corrido
        await page.evaluate((n) => { document.documentElement.style.scrollBehavior = "auto"; document.querySelector(`.mq[data-maqueta="${n}"]`)!.scrollIntoView({ block: "center" }); }, nombre);
        await expect(maqueta(page, nombre)).toHaveAttribute("data-viva", "", { timeout: 25_000 });
    };

    test("cada lámina baja solo la del tema, y pasa a 3D al acercarse", async ({ page }) => {
        const laminas: string[] = [];
        page.on("request", (r) => { if (/\/barrio\/.*\.avif/.test(r.url())) laminas.push(r.url()); });
        await page.goto(PORTADA);
        for (const n of ["mirador", "ferreteria", "plaza", "puerta"]) await verla(page, n);
        expect(laminas.length).toBeGreaterThan(0);
        expect(laminas.filter((u) => /dia/.test(u)), "de noche no se piden las de día").toEqual([]);
    });

    test("abrir un cajón de la página lo abre en la ferretería", async ({ page }) => {
        await page.goto(PORTADA);
        await verla(page, "ferreteria");
        await page.getByRole("tab", { name: /^Redes/ }).click();
        await expect(maqueta(page, "ferreteria").locator("canvas")).toHaveAttribute("data-ultima", "cajon:redes");
    });

    test("tocar el citófono de la casa abre el formulario", async ({ page }) => {
        await page.goto(PORTADA);
        await verla(page, "puerta");
        const lienzo = maqueta(page, "puerta").locator("canvas"), b = (await lienzo.boundingBox())!;
        // Se busca con el cursor, como una persona: la maqueta dice qué hay debajo.
        let hallado: [number, number] | null = null;
        for (let y = 0.3; y < 0.8 && !hallado; y += 0.025) for (let x = 0.2; x < 0.8 && !hallado; x += 0.02) {
            await page.mouse.move(b.x + b.width * x, b.y + b.height * y);
            await page.waitForTimeout(12);
            const encima = async () => /^(citofono|timbre)$/.test((await lienzo.getAttribute("data-pieza")) ?? "");
            if (!(await encima())) continue;
            // El aviso llega un cuadro después: se devuelve hasta quedar de verdad encima, como quien busca con el cursor.
            for (let atras = 0; atras < 6 && !hallado; atras++) {
                const px = b.x + b.width * (x - atras * 0.01); await page.mouse.move(px, b.y + b.height * y); await page.waitForTimeout(350);
                if (await encima()) hallado = [px, b.y + b.height * y];
            }
        }
        expect(hallado, "el citófono está a la vista").not.toBeNull();
        await page.waitForTimeout(150);
        await page.mouse.click(...hallado!);
        await expect(page.getByRole("dialog", { name: "Escríbeme" })).toBeVisible();
    });

    test("con ahorro de datos o sin OffscreenCanvas quedan las láminas, y la página no falla", async ({ browser }) => {
        for (const [nombre, init] of [["ahorro de datos", () => { Object.defineProperty(navigator, "connection", { value: { saveData: true } }); }], ["sin OffscreenCanvas", () => { delete (HTMLCanvasElement.prototype as { transferControlToOffscreen?: unknown }).transferControlToOffscreen; }]] as const) {
            const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errores: string[] = [];
            page.on("pageerror", (e) => errores.push(String(e)));
            await page.addInitScript(init);
            await page.goto(PORTADA);
            await page.locator("#herramientas").scrollIntoViewIfNeeded();
            await page.waitForTimeout(1500);
            await expect(page.locator(".mq canvas, canvas.esquina"), nombre).toHaveCount(0);
            await expect(maqueta(page, "ferreteria").locator("img:visible").first(), nombre).toBeVisible();
            expect(errores, nombre).toEqual([]);
            await page.close();
        }
    });
});

test.describe("tema por la hora", () => {
    const con = async (page: Page, hora: string) => { await page.clock.install({ time: new Date(hora) }); await page.goto(PORTADA); return page.locator("html").getAttribute("data-tema"); };
    test.describe("con el sistema en claro", () => {
        test.use({ colorScheme: "light" });
        test("de día en Santiago el sitio amanece claro", async ({ page }) => { expect(await con(page, "2026-12-22T12:00:00-03:00")).toBe("claro"); });
        test("y de noche se oscurece", async ({ page }) => { expect(await con(page, "2026-12-22T23:30:00-03:00")).toBe("oscuro"); });
        test("en invierno anochece antes", async ({ page }) => { expect(await con(page, "2026-06-21T18:30:00-04:00")).toBe("oscuro"); });
    });
    test("con el sistema en oscuro va oscuro a cualquier hora, y lo elegido a mano manda", async ({ page }) => {
        expect(await con(page, "2026-12-22T12:00:00-03:00")).toBe("oscuro");
        await page.evaluate(() => localStorage.setItem("tema", "claro"));
        await page.reload();
        await expect(page.locator("html")).toHaveAttribute("data-tema", "claro");
    });
});

test.describe("portada: las secciones de abajo se calculan al acercarse", () => {
    const quieta = async (page: import("@playwright/test").Page) => { let y = -1; await expect.poll(async () => { const a = await page.evaluate(() => scrollY); const q = a === y && a > 0; y = a; return q; }, { intervals: [250] }).toBe(true); };
    const arriba = (page: import("@playwright/test").Page, id: string) => page.locator(id).evaluate((e) => Math.round(e.getBoundingClientRect().top));
    for (const [nombre, width, height] of [["escritorio", 1440, 900], ["teléfono", 390, 844]] as const) {
        test(`en ${nombre}, los saltos llegan a su sección aunque las del medio no se hayan visto`, async ({ page }) => {
            await page.setViewportSize({ width, height });
            await page.goto(PORTADA); await hidratada(page);
            await page.locator("#inicio").getByRole("link", { name: "Cuéntame tu idea" }).click();
            await quieta(page);
            await expect.poll(() => arriba(page, "#contacto").then(Math.abs)).toBeLessThanOrEqual(130);
            // Entrando directo a una sección, y desde otra página del sitio.
            await page.goto("/sobre-mi"); await page.goto("/#juegos", { waitUntil: "load" }); await quieta(page);
            await expect.poll(() => arriba(page, "#juegos").then(Math.abs)).toBeLessThanOrEqual(130);
            await page.goto("/sobre-mi"); await hidratada(page);
            await page.evaluate(() => { const a = document.querySelector<HTMLAnchorElement>('a[href="/#contacto"]')!; a.click(); });
            await expect(page.locator("#contacto")).toBeAttached(); await quieta(page);
            await expect.poll(() => arriba(page, "#contacto").then(Math.abs)).toBeLessThanOrEqual(130);
        });
    }

    test("la historia no corre la página cuando se enciende después de un salto", async ({ page }) => {
        // Sin el ajuste automático del desplazamiento, que Safari no tiene: si algo de arriba cambia de alto, aquí se nota.
        await page.setViewportSize({ width: 390, height: 844 });
        await page.addInitScript(() => addEventListener("DOMContentLoaded", () => { document.documentElement.style.overflowAnchor = "none"; }));
        await page.goto("/sobre-mi"); await page.goto("/#juegos", { waitUntil: "load" }); await quieta(page);
        await page.waitForTimeout(1500);
        expect(Math.abs(await arriba(page, "#juegos"))).toBeLessThanOrEqual(130);
        // Se vuelve hacia arriba hasta que asoma su final: lo que se está leyendo debajo no se mueve.
        const debajo = await page.evaluate(() => { const h = document.querySelector("#historia")!; scrollTo({ top: scrollY + h.getBoundingClientRect().bottom - 500, behavior: "instant" }); return Math.round(h.nextElementSibling!.getBoundingClientRect().top); });
        await expect(page.locator("#historia")).toHaveAttribute("data-viva", "", { timeout: 15_000 }); await quieta(page);
        expect(Math.abs(await page.evaluate(() => Math.round(document.querySelector("#historia")!.nextElementSibling!.getBoundingClientRect().top)) - debajo)).toBeLessThanOrEqual(3);
    });

    test("lo que sigue a la historia no se mueve cuando ella se enciende, tampoco si la página va en camino a otra parte", async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.addInitScript(() => {
            const w = window as unknown as { altos: [boolean, number][] }; w.altos = [];
            const mirar = () => { const h = document.querySelector<HTMLElement>("#historia"); if (h?.nextElementSibling && document.readyState === "complete") { const v = [h.dataset.viva !== undefined, Math.round(h.nextElementSibling!.getBoundingClientRect().top - h.getBoundingClientRect().top)] as [boolean, number], u = w.altos.at(-1); if (!u || u[0] !== v[0] || u[1] !== v[1]) w.altos.push(v); } requestAnimationFrame(mirar); };
            requestAnimationFrame(mirar);
        });
        await page.goto(PORTADA); await page.waitForTimeout(300); await page.mouse.wheel(0, 400); await page.waitForTimeout(400); await page.evaluate(() => document.querySelector("#historia")!.scrollIntoView({ block: "center", behavior: "instant" })); await expect(page.locator("#historia")).toHaveAttribute("data-viva", "", { timeout: 15_000 }); await page.waitForTimeout(500);
        const altos = await page.evaluate(() => (window as unknown as { altos: [boolean, number][] }).altos), apagada = altos.filter(([v]) => !v).at(-1), encendidas = altos.filter(([v]) => v);
        expect(apagada, "se alcanzó a medir apagada").toBeTruthy(); for (const [, alto] of encendidas) expect(Math.abs(alto - apagada![1])).toBeLessThanOrEqual(1);
    });

    test("para el primer pintado quedan sin calcular, y se calculan solas al terminar la carga", async ({ page }) => {
        const html = await (await page.request.get("/")).text(); expect(html).toMatch(/class="rec" data-lejos=""/);
        await page.goto(PORTADA); await expect(page.locator(".rec")).not.toHaveAttribute("data-lejos");
    });

    test("con el teclado se salta la historia, se pasa a Decisiones y a Herramientas, y lo enfocado queda a la vista", async ({ page }) => {
        await page.goto(PORTADA); await hidratada(page);
        await page.getByRole("link", { name: "Saltar la historia" }).focus(); await page.keyboard.press("Enter"); await expect(page).toHaveURL(/#decisiones$/); await page.keyboard.press("Tab");
        await expect(page.locator("#decisiones :focus")).toBeInViewport();
        for (let i = 0; i < 30 && !(await page.locator("#herramientas :focus").count()); i++) await page.keyboard.press("Tab");
        await expect(page.locator("#herramientas :focus")).toBeInViewport();
    });
});
