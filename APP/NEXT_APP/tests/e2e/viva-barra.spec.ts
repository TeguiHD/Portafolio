import { expect, test, type Locator, type Page } from "@playwright/test";
import { OFICIO, RESTO } from "../../src/modules/esqueleto/enlaces";

const nb = (page: Page) => page.locator("#nb"), barra = (page: Page) => page.locator("#nb .nb-capa:not(.nb-gota)");
const explorar = (page: Page) => page.getByRole("button", { name: "Explorar" }), panel = (page: Page) => barra(page).locator(".nb-panel");
const enBarra = (page: Page, nombre: string) => barra(page).locator("a:visible", { hasText: new RegExp(`^${nombre}$`) });
/** Espera a que la barra se quede quieta: ninguna transición ni animación con fin sigue corriendo. */
const quieta = (page: Page) => expect.poll(() => nb(page).evaluate((b) => b.getAnimations({ subtree: true }).filter((a) => a.playState === "running" && a.effect?.getTiming().iterations !== Infinity).length)).toBe(0);
/** Dónde se ve la gota, en px de la pantalla. */
const gota = (page: Page) => page.locator(".nb-gota").evaluate((g) => {
    const c = g.getBoundingClientRect(), e = c.width / (g as HTMLElement).offsetWidth, s = getComputedStyle(g);
    const px = (v: string, total: number) => { const pc = /(-?[\d.]+)%/.exec(v), p = [...v.matchAll(/([+-]?) ?(-?[\d.]+)px/g)].reduce((n, m) => n + (m[1] === "-" ? -1 : 1) * Number(m[2]), 0); return (pc ? (Number(pc[1]) / 100) * total : 0) + p * e; };
    const [t, r, b, l] = ["t", "r", "b", "l"].map((k, i) => px(s.getPropertyValue(`--nb-${k}`), i % 2 ? c.width : c.height)) as [number, number, number, number];
    return { x: c.left + l, y: c.top + t, width: c.width - l - r, height: c.height - t - b };
});
async function gotaEn(page: Page, donde: Locator) {
    await quieta(page); const g = await gota(page), d = (await donde.boundingBox())!;
    for (const k of ["x", "y", "width", "height"] as const) expect(Math.abs(g[k] - d[k]), `${k}: la gota ${JSON.stringify(g)}, lo señalado ${JSON.stringify(d)}`).toBeLessThan(1.5);
}
/** Con la portada cargada, un segundo clic la cerraría: solo se toca si sigue cerrada. */
const estaAbierta = (page: Page) => page.locator("#nb-llave").evaluate((l) => l.matches(":popover-open"));
const abrir = async (page: Page) => { await expect(async () => { if (!(await estaAbierta(page))) await explorar(page).click(); await expect(panel(page)).toBeVisible({ timeout: 1500 }); }).toPass(); await quieta(page); expect(await estaAbierta(page)).toBe(true); };
const PC = { width: 1440, height: 900 }, TEL = { width: 390, height: 844 };

test.describe("la gota", () => {
    for (const [equipo, viewport] of [["computador", PC], ["teléfono", TEL]] as const) {
        test(`descansa en «Hablemos» antes de que cargue el código (${equipo})`, async ({ browser }) => {
            const ctx = await browser.newContext({ viewport, javaScriptEnabled: true }), page = await ctx.newPage();
            await page.route("**/_next/static/**/*.js*", (r) => r.abort());
            await page.goto("/sobre-mi", { waitUntil: "domcontentloaded" }); await page.evaluate(() => document.fonts.ready);
            await gotaEn(page, enBarra(page, "Hablemos")); await ctx.close();
        });
    }

    test("sigue lo que señalas y vuelve", async ({ page }) => {
        await page.setViewportSize(PC); await page.goto("/sobre-mi"); await page.waitForLoadState("networkidle");
        for (const n of ["Proyectos", "Servicios"]) { await enBarra(page, n).hover(); await gotaEn(page, enBarra(page, n)); }
        await barra(page).getByRole("button", { name: "Buscar en el sitio" }).hover(); await gotaEn(page, barra(page).getByRole("button", { name: "Buscar en el sitio" }));
        await page.mouse.move(700, 600); await gotaEn(page, enBarra(page, "Hablemos"));
    });

    test("también en una pantalla 4K, donde la página se agranda", async ({ page }) => {
        await page.setViewportSize({ width: 3840, height: 2160 }); await page.goto("/sobre-mi"); await page.waitForLoadState("networkidle");
        await enBarra(page, "Servicios").hover(); await gotaEn(page, enBarra(page, "Servicios"));
    });

    test("cada letra pintada va justo encima de la suya", async ({ page }) => {
        for (const v of [PC, TEL]) {
            await page.setViewportSize(v); await page.goto("/juegos"); await page.waitForLoadState("networkidle"); await abrir(page);
            const corridas = await page.evaluate(() => {
                const [a, b] = [...document.querySelectorAll("#nb .nb-capa")].map((c) => [...c.querySelectorAll<HTMLElement>("[data-p]")].map((e) => { const r = e.getBoundingClientRect(); return [e.textContent, Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)].join(" "); }));
                return a!.map((x, i) => [x, b![i]]).filter(([x, y]) => x !== y);
            });
            expect(corridas).toEqual([]);
        }
    });

    test("con el teclado va al enlace que tiene el foco", async ({ page }) => {
        await page.setViewportSize(PC); await page.goto("/sobre-mi"); await page.waitForLoadState("networkidle");
        await barra(page).locator(".nb-marca").focus(); await page.keyboard.press("Tab"); await expect(enBarra(page, "Proyectos")).toBeFocused(); await gotaEn(page, enBarra(page, "Proyectos"));
        await page.keyboard.press("Tab"); await gotaEn(page, enBarra(page, "Servicios"));
    });

    test("al cambiar de página parte desde lo elegido y vuelve a «Hablemos»", async ({ page }) => {
        await page.setViewportSize(PC); await page.goto("/sobre-mi"); await page.waitForLoadState("networkidle");
        const x = (await enBarra(page, "Servicios").boundingBox())!.x;
        await page.evaluate(() => { const w = window as unknown as { alLlegar: string[] }; w.alLlegar = []; new MutationObserver(() => { if (location.pathname === "/servicios") w.alLlegar.push(getComputedStyle(document.querySelector(".nb-gota")!).getPropertyValue("--nb-l")); }).observe(document.body, { childList: true, subtree: true }); });
        await enBarra(page, "Servicios").click(); await expect(page).toHaveURL(/\/servicios$/); await page.mouse.move(700, 700); await gotaEn(page, enBarra(page, "Hablemos"));
        // A medio camino el navegador la da como «calc(12 % + 256px)» del ancho de la barra.
        const [, parte, px] = (await page.evaluate(() => (window as unknown as { alLlegar: string[] }).alLlegar))[0]!.match(/^calc\((-?[\d.]+)% ([+-] [\d.]+)px\)$/) ?? [], { x: borde, width } = (await page.locator(".nb-cuerpo").boundingBox())!;
        const primera = (Number(parte) / 100) * width + Number(px?.replace(" ", ""));
        expect(Math.abs(primera - (x - borde))).toBeLessThan(40);
    });

    test("si la página tarda, espera en lo elegido", async ({ page }) => {
        await page.setViewportSize(PC); await page.goto("/sobre-mi"); await page.waitForLoadState("networkidle"); await abrir(page);
        let soltar = () => {}; const espera = new Promise<void>((r) => { soltar = r; });
        await page.route(/\/blog\?/, async (r) => { await espera; await r.continue(); });
        await enBarra(page, "Blog").click(); await expect(page.locator(".nb-cuerpo")).toHaveAttribute("data-espera", ""); await page.mouse.move(700, 700); await page.waitForTimeout(500);
        await expect(enBarra(page, "Blog")).toHaveAttribute("data-si", ""); await expect(panel(page)).toBeVisible();
        soltar(); await expect(page).toHaveURL(/\/blog$/); await expect(page.locator(".nb-cuerpo[data-espera]")).toHaveCount(0); await expect(panel(page)).toBeHidden();
    });
});

test.describe("lo que se ve", () => {
    test("a la vista va lo que se vende, y en total son siete nombres", async ({ page }) => {
        await page.setViewportSize(PC); await page.goto("/sobre-mi");
        for (const n of ["Proyectos", "Servicios", "Hablemos"]) await expect(enBarra(page, n)).toBeVisible();
        await abrir(page); expect(await barra(page).locator("a:visible:not(.nb-marca)").allTextContents()).toEqual([...OFICIO, ...RESTO].map((l) => l.nombre).concat("Hablemos"));
    });

    test("cada enlace lleva a una página que existe", async ({ request }) => {
        for (const l of [...OFICIO, ...RESTO]) expect((await request.get(l.href.replace(/#.*/, ""))).status(), l.href).toBe(200);
    });

    test("al bajar se junta en la marca y «Hablemos», y al subir vuelve entera", async ({ page }) => {
        await page.setViewportSize(PC); await page.goto("/"); await page.waitForLoadState("networkidle"); await page.mouse.move(700, 500);
        await page.mouse.wheel(0, 300); await page.waitForTimeout(200); await expect(nb(page)).not.toHaveClass(/nb-oculta/);
        for (let k = 0; k < 8; k++) { await page.mouse.wheel(0, 200); await page.waitForTimeout(60); }
        await expect(nb(page)).toHaveClass(/nb-oculta/); await quieta(page);
        await expect(barra(page).locator(".nb-marca")).toBeInViewport(); await expect(enBarra(page, "Hablemos")).toBeInViewport(); await expect(enBarra(page, "Proyectos")).toHaveCount(0); await gotaEn(page, enBarra(page, "Hablemos"));
        // Lo que queda a los lados de la pastilla junta se puede tocar.
        expect(await page.evaluate(() => { const c = document.querySelector("#nb")!.getBoundingClientRect(); return !!document.elementFromPoint(c.left + 40, c.top + 28)?.closest("#nb"); })).toBe(false);
        await page.mouse.wheel(0, -200); await expect(nb(page)).not.toHaveClass(/nb-oculta/); await expect(enBarra(page, "Proyectos")).toBeVisible();
    });

    test("junta, con el cursor o el foco encima vuelve entera", async ({ page }) => {
        await page.setViewportSize(PC); await page.goto("/"); await page.waitForLoadState("networkidle");
        const bajar = async () => { await page.mouse.move(700, 500); for (let k = 0; k < 10; k++) { await page.mouse.wheel(0, 200); await page.waitForTimeout(60); } await expect(nb(page)).toHaveClass(/nb-oculta/); await quieta(page); };
        await bajar(); await enBarra(page, "Hablemos").hover(); await expect(nb(page)).not.toHaveClass(/nb-oculta/);
        await bajar(); await barra(page).locator(".nb-marca").focus(); await expect(nb(page)).not.toHaveClass(/nb-oculta/);
    });

    test("en el teléfono se esconde al bajar y vuelve al subir", async ({ page }) => {
        await page.setViewportSize(TEL); await page.goto("/servicios"); await page.waitForLoadState("networkidle"); await page.mouse.move(200, 500);
        for (let k = 0; k < 8; k++) { await page.mouse.wheel(0, 200); await page.waitForTimeout(60); }
        await expect(barra(page).locator(".nb-marca")).not.toBeInViewport(); await page.mouse.wheel(0, -200); await expect(barra(page).locator(".nb-marca")).toBeInViewport();
    });

    test("el tema se cambia desde «Explorar», se recuerda y la lista sigue abierta", async ({ page }) => {
        await page.setViewportSize(PC); await page.goto("/sobre-mi"); await abrir(page); await page.locator("#nb-tema").click();
        await expect(page.locator("html")).toHaveAttribute("data-tema", "claro"); expect(await page.evaluate(() => localStorage.getItem("tema"))).toBe("claro"); await expect(panel(page)).toBeVisible();
    });

    test("marca el lugar en que estás sin mover nada, también al recorrer la portada", async ({ page }) => {
        await page.setViewportSize(PC); await page.goto("/herramientas/qr"); await abrir(page); const a = enBarra(page, "Herramientas");
        await expect(a).toHaveAttribute("aria-current", "true"); await expect(barra(page).locator("[aria-current]")).toHaveCount(1); expect(await a.evaluate((e) => getComputedStyle(e, "::after").content)).toMatch(/^"\."/);
        const ancho = async (ruta: string) => { await page.goto(ruta); await page.evaluate(() => document.fonts.ready); return (await enBarra(page, "Servicios").boundingBox())!.width; };
        expect(await ancho("/servicios")).toBe(await ancho("/sobre-mi"));
        await page.goto("/"); await page.evaluate(() => document.getElementById("proyectos")!.scrollIntoView({ block: "center" })); await expect(enBarra(page, "Proyectos")).toHaveAttribute("aria-current", "location");
    });

    for (const ancho of [240, 258, 280, 320, 345, 390, 600, 740, 768, 1440]) {
        test(`en ${ancho} px va al centro, cabe y nada se monta, cerrada ni abierta`, async ({ page }) => {
            await page.setViewportSize({ width: ancho, height: 844 }); await page.goto("/sobre-mi"); await page.evaluate(() => document.fonts.ready);
            for (const paso of ["cerrada", "abierta"]) {
                if (paso === "abierta") await abrir(page);
                const m = await page.evaluate(() => {
                    const c = document.querySelector<HTMLElement>(".nb-cuerpo")!, r = c.getBoundingClientRect(), v = [...c.querySelectorAll<HTMLElement>(".nb-capa:not(.nb-gota) :is(a, button)")].filter((e) => e.checkVisibility({ visibilityProperty: true })).map((e) => ({ n: e.textContent!.trim() || e.ariaLabel, b: e.getBoundingClientRect(), corta: e.scrollWidth > e.clientWidth + 1 }));
                    const cruces = v.flatMap((a, i) => v.slice(i + 1).filter((b) => a.b.left < b.b.right - 0.5 && b.b.left < a.b.right - 0.5 && a.b.top < b.b.bottom - 0.5 && b.b.top < a.b.bottom - 0.5).map((b) => `${a.n} con ${b.n}`));
                    return { centro: Math.abs(r.left + r.width / 2 - document.documentElement.clientWidth / 2) < 1, sale: r.right > innerWidth || r.left < 0, cruces, fuera: v.filter((e) => e.b.right > r.right || e.b.left < r.left || e.b.bottom > r.bottom).map((e) => e.n), cortados: v.filter((e) => e.corta).map((e) => e.n), chicos: v.filter((e) => e.b.height < 43.5 || e.b.width < 43.5).map((e) => e.n), ancho: document.documentElement.scrollWidth <= innerWidth };
                });
                expect(m, paso).toEqual({ centro: true, sale: false, cruces: [], fuera: [], cortados: [], chicos: [], ancho: true });
            }
        });
    }
});

test.describe("«Explorar»", () => {
    test("se abre al quedarse encima, no al pasar de largo, y se cierra al salir", async ({ page }) => {
        await page.setViewportSize(PC); await page.goto("/sobre-mi"); await page.waitForLoadState("networkidle");
        await enBarra(page, "Servicios").hover(); await explorar(page).hover(); await enBarra(page, "Hablemos").hover(); await page.waitForTimeout(400); await expect(panel(page)).toBeHidden();
        await explorar(page).hover(); await expect(panel(page)).toBeVisible(); await enBarra(page, "Juegos").hover(); await gotaEn(page, enBarra(page, "Juegos"));
        await page.mouse.move(700, 700); await expect(panel(page)).toBeHidden(); await gotaEn(page, enBarra(page, "Hablemos"));
    });

    test("con un clic queda fija; otro clic, tocar afuera o Escape la cierran", async ({ page }) => {
        await page.setViewportSize(PC); await page.goto("/sobre-mi"); await page.waitForLoadState("networkidle");
        await explorar(page).hover(); await expect(panel(page)).toBeVisible(); await explorar(page).click(); await page.mouse.move(700, 700); await page.waitForTimeout(500); await expect(panel(page)).toBeVisible();
        await explorar(page).click(); await expect(panel(page)).toBeHidden();
        await page.mouse.move(700, 700); await abrir(page); await page.mouse.click(300, 700); await expect(panel(page)).toBeHidden();
        await explorar(page).focus(); await page.keyboard.press("Enter"); await expect(panel(page)).toBeVisible(); await page.keyboard.press("Tab"); await expect(enBarra(page, "Herramientas")).toBeFocused();
        await page.keyboard.press("Escape"); await expect(panel(page)).toBeHidden(); await expect(explorar(page)).toBeFocused();
    });

    test("cerrada, el teclado no entra a lo que no se ve; al salir con Tab se cierra", async ({ page }) => {
        await page.setViewportSize(PC); await page.goto("/sobre-mi"); await page.waitForLoadState("networkidle");
        await explorar(page).focus(); await page.keyboard.press("Tab"); await expect(barra(page).getByRole("button", { name: "Buscar en el sitio" })).toBeFocused();
        await explorar(page).focus(); await page.keyboard.press("Enter"); for (let k = 0; k < 8; k++) await page.keyboard.press("Tab"); await expect(panel(page)).toBeHidden();
    });

    test("abre sin JavaScript", async ({ browser }) => {
        for (const viewport of [PC, TEL]) {
            const ctx = await browser.newContext({ viewport, javaScriptEnabled: false }), page = await ctx.newPage();
            await page.goto("/sobre-mi"); await explorar(page).click(); await expect(enBarra(page, "Juegos")).toBeVisible(); await ctx.close();
        }
    });

    test("abierta antes de que cargue el código, sigue abierta cuando carga", async ({ page }) => {
        let soltar = () => {}; const espera = new Promise<void>((r) => { soltar = r; });
        await page.route("**/_next/static/**/*.js*", async (r) => { await espera; await r.continue(); });
        await page.goto("/servicios", { waitUntil: "commit" }); await explorar(page).click(); await expect(panel(page)).toBeVisible();
        soltar(); await page.waitForTimeout(900); await expect(panel(page)).toBeVisible(); await page.keyboard.press("Escape"); await expect(panel(page)).toBeHidden();
    });

    test("al elegir se cierra, y «atrás» no la trae abierta", async ({ page }) => {
        await page.setViewportSize(PC); await page.goto("/"); await page.waitForLoadState("networkidle"); await abrir(page);
        await enBarra(page, "Juegos").click(); await expect(page).toHaveURL(/\/juegos$/); await expect(panel(page)).toBeHidden(); await page.goBack(); await expect(page).toHaveURL(/\/$/); await expect(panel(page)).toBeHidden();
        await enBarra(page, "Proyectos").click(); await expect(page).toHaveURL(/#proyectos$/); await expect(page.locator("#proyectos")).toBeInViewport();
    });

    test("buscar la cierra primero: nunca una cosa sobre otra", async ({ page }) => {
        for (const v of [PC, TEL]) {
            await page.setViewportSize(v); await page.goto("/sobre-mi"); await abrir(page); await barra(page).getByRole("button", { name: "Buscar en el sitio" }).click();
            await expect(page.getByRole("combobox", { name: "Buscar en el sitio" })).toBeFocused(); await expect(panel(page)).toBeHidden(); await page.keyboard.press("Escape"); await expect(page.locator(".bs")).toHaveCount(0);
        }
    });

    for (const [w, h] of [[390, 844], [360, 640], [667, 375], [844, 390], [320, 256]] as const) {
        test(`con el dedo, en ${w} × ${h}: todo a la vista, y la gota va a lo que tocas`, async ({ browser }) => {
            const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }), page = await ctx.newPage();
            await page.goto("/sobre-mi"); await page.waitForLoadState("networkidle"); await explorar(page).tap(); await expect(panel(page)).toBeVisible(); await quieta(page);
            for (const l of [...OFICIO, ...RESTO]) { const a = enBarra(page, l.nombre); await expect(a).toBeInViewport({ ratio: 1 }); expect((await a.boundingBox())!.height).toBeGreaterThanOrEqual(44); }
            await enBarra(page, "Juegos").dispatchEvent("pointerdown", { pointerType: "touch", bubbles: true }); await gotaEn(page, enBarra(page, "Juegos"));
            await enBarra(page, "Juegos").tap(); await expect(page).toHaveURL(/\/juegos$/); await expect(panel(page)).toBeHidden(); await ctx.close();
        });
    }

    test("si la página de atrás se desplaza, se cierra", async ({ page }) => {
        await page.setViewportSize(TEL); await page.goto("/servicios"); await page.waitForLoadState("networkidle"); await abrir(page); await page.mouse.move(200, 700); await page.mouse.wheel(0, 300); await expect(panel(page)).toBeHidden();
    });

    test("con menos movimiento todo cambia al tiro", async ({ page }) => {
        await page.emulateMedia({ reducedMotion: "reduce" }); await page.setViewportSize(PC); await page.goto("/sobre-mi"); await page.waitForLoadState("networkidle"); await enBarra(page, "Proyectos").hover();
        expect(await nb(page).evaluate((b) => b.getAnimations({ subtree: true }).length)).toBe(0); await gotaEn(page, enBarra(page, "Proyectos"));
    });
});
