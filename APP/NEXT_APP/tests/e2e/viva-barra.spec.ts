import { expect, test, type Page } from "@playwright/test";
import { MENU_JUEGOS } from "../../src/lib/menu-juegos";
import { MOTIVOS } from "../../src/lib/contacto/motivos";
import { RESTO, SECCIONES } from "../../src/modules/esqueleto/enlaces";

const NOMBRES = [...SECCIONES.map((s) => s.nombre), "Hablemos"];
const cortina = (page: Page) => page.locator("#cortina"), menu = (page: Page) => page.getByRole("button", { name: "Menú", exact: true });
const nombre = (page: Page, n: string) => cortina(page).locator(".crt-nombre", { hasText: new RegExp(`^${n}$`) });
/** Abre y espera a que la cortina termine de caer. */
async function bajar(page: Page) {
    await menu(page).click(); await expect(cortina(page)).toHaveAttribute("open", "");
    await expect.poll(() => cortina(page).evaluate((d) => d.getAnimations({ subtree: true }).filter((a) => a.playState === "running" && a.effect?.getTiming().iterations !== Infinity).length)).toBe(0);
}

test.describe("la pastilla", () => {
    test("se queda al bajar un poco, se esconde si sigues bajando y vuelve al subir", async ({ page }) => {
        await page.goto("/"); const nb = page.locator("#nb");
        await page.mouse.move(700, 500); await page.mouse.wheel(0, 300); await page.waitForTimeout(200); await expect(nb).not.toHaveClass(/nb-oculta/);
        for (let k = 0; k < 8; k++) { await page.mouse.wheel(0, 200); await page.waitForTimeout(60); }
        await expect(nb).toHaveClass(/nb-oculta/);
        await page.mouse.wheel(0, -200); await expect(nb).not.toHaveClass(/nb-oculta/);
    });

    test("si el foco entra a la barra escondida, vuelve a verse", async ({ page }) => {
        await page.goto("/"); const nb = page.locator("#nb"); await page.mouse.move(700, 500);
        for (let k = 0; k < 10; k++) { await page.mouse.wheel(0, 200); await page.waitForTimeout(60); }
        await expect(nb).toHaveClass(/nb-oculta/);
        await nb.locator("a").first().focus(); await expect(nb).not.toHaveClass(/nb-oculta/);
    });

    test("el botón de tema cambia el tema y lo recuerda", async ({ page }) => {
        await page.goto("/"); await page.locator("#nb-tema").click();
        await expect(page.locator("html")).toHaveAttribute("data-tema", "claro");
        expect(await page.evaluate(() => localStorage.getItem("tema"))).toBe("claro");
    });

    for (const ancho of [240, 258, 280, 320, 345, 390, 768, 1440]) {
        test(`en ${ancho} px va al centro, cabe y nada se aplasta`, async ({ page }) => {
            await page.setViewportSize({ width: ancho, height: 844 }); await page.goto("/sobre-mi");
            const m = await page.evaluate(() => {
                const p = document.querySelector<HTMLElement>("#nb .nb-pastilla")!, r = p.getBoundingClientRect(), hijos = [...p.children].map((h) => h.getBoundingClientRect()).filter((b) => b.width);
                return { centro: r.left + r.width / 2 - document.documentElement.clientWidth / 2, sale: r.right > innerWidth || r.left < 0, alto: r.bottom, cruces: hijos.filter((h, i) => i && h.left < hijos[i - 1]!.right - 0.5).length, fuera: hijos.at(-1)!.right > r.right, ancho: document.documentElement.scrollWidth <= innerWidth };
            });
            expect(Math.abs(m.centro)).toBeLessThan(1);
            expect(m).toMatchObject({ sale: false, cruces: 0, fuera: false, ancho: true }); expect(m.alto).toBeLessThan(844 * 0.12);
        });
    }
});

test.describe("la cortina", () => {
    test("la pastilla no se mueve al abrir, y «Cerrar» queda donde estaba «Menú»", async ({ page }) => {
        for (const [w, h] of [[1440, 900], [390, 844]] as const) {
            await page.setViewportSize({ width: w, height: h }); await page.goto("/sobre-mi");
            await expect(page.locator("#nb")).toBeVisible(); const antes = await menu(page).boundingBox();
            await bajar(page); expect(await cortina(page).getByRole("button", { name: "Cerrar" }).boundingBox()).toEqual(antes);
            await cortina(page).getByRole("button", { name: "Cerrar" }).click(); await expect(cortina(page)).toBeHidden(); await expect(menu(page)).toBeFocused();
        }
    });

    test("con cursor, cada nombre lleva a su sección y muestra a dónde ir directo, sin dibujos", async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 }); await page.goto("/sobre-mi"); await bajar(page);
        await expect(cortina(page).locator("img, canvas")).toHaveCount(0);
        for (const s of SECCIONES) {
            const n = nombre(page, s.nombre); await n.hover(); await expect(n).toHaveAttribute("href", s.href);
            for (const d of s.dentro) await expect(cortina(page).locator(`.crt-dentro a[href="${d.href}"]`), d.nombre).toBeVisible();
            await expect(cortina(page).locator(".crt-dentro:visible")).toHaveCount(s.dentro.length ? 1 : 0);
        }
        expect(SECCIONES.find((s) => s.nombre === "Juegos")!.dentro.length).toBe(MENU_JUEGOS.length);
        await nombre(page, "Hablemos").hover(); for (const m of MOTIVOS) await expect(cortina(page).getByRole("link", { name: m.nombre })).toBeVisible();
    });

    test("ir en diagonal hacia lo de adentro no cambia de sección", async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 }); await page.goto("/sobre-mi"); await bajar(page);
        await nombre(page, "Laboratorio").hover(); const meta = cortina(page).getByRole("link", { name: "Índice web chilena" }); await expect(meta).toBeVisible();
        const b = (await meta.boundingBox())!; await page.mouse.move(b.x + 20, b.y + b.height / 2, { steps: 12 }); await page.waitForTimeout(250);
        await expect(meta).toBeVisible();
    });

    for (const [w, h] of [[1440, 900], [1024, 640], [900, 560], [1920, 1080]] as const) {
        test(`en ${w} × ${h} todo cabe: ni se desplaza ni se monta`, async ({ page }) => {
            await page.setViewportSize({ width: w, height: h }); await page.goto("/sobre-mi"); await bajar(page);
            for (const n of NOMBRES) {
                await nombre(page, n).hover(); await page.waitForTimeout(550);
                const m = await cortina(page).evaluate((d) => {
                    const ch = d.querySelector(".crt-chapa")!, derecha = Math.max(...[...d.querySelectorAll(".crt-nombre")].map((e) => e.getBoundingClientRect().right)), l = d.querySelector("[data-si] > .crt-dentro"), r = l?.getBoundingClientRect(), suelo = ch.getBoundingClientRect().bottom - 12;
                    return { baja: ch.scrollHeight - ch.clientHeight, cruza: !!r && derecha > r.left, corta: !!l && [...l.querySelectorAll("a")].some((a) => { const b = a.getBoundingClientRect(); return b.bottom > suelo || b.right > innerWidth || b.top < 84; }) };
                });
                expect(m, n).toEqual({ baja: 0, cruza: false, corta: false });
            }
        });
    }

    test("con el teclado: las flechas pasan de nombre en nombre, Tab entra a lo de adentro y Escape cierra", async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 }); await page.goto("/sobre-mi");
        await expect(async () => { await menu(page).focus(); await page.keyboard.press("Enter"); await expect(cortina(page)).toBeVisible({ timeout: 500 }); }).toPass();
        await expect(cortina(page).getByRole("button", { name: "Cerrar" })).toBeFocused();
        await page.keyboard.press("Tab"); await expect(nombre(page, "Servicios")).toBeFocused();
        await page.keyboard.press("ArrowDown"); await page.keyboard.press("ArrowDown"); await expect(nombre(page, "Juegos")).toBeFocused();
        await page.keyboard.press("Tab"); await expect(cortina(page).getByRole("link", { name: MENU_JUEGOS[0].nombre })).toBeFocused();
        await page.keyboard.press("Escape"); await expect(cortina(page)).toBeHidden(); await expect(menu(page)).toBeFocused();
    });

    test("marca la sección en que estás, también al recorrer la portada", async ({ page }) => {
        await page.goto("/herramientas/qr"); await bajar(page); await expect(nombre(page, "Herramientas")).toHaveAttribute("aria-current", "page");
        await expect(cortina(page).locator(".crt-nombre[aria-current]")).toHaveCount(1);
        expect(await nombre(page, "Herramientas").evaluate((e) => getComputedStyle(e, "::after").content)).toMatch(/^"\."/);
        await page.goto("/"); await page.evaluate(() => document.getElementById("juegos")!.scrollIntoView({ block: "center" }));
        await expect(nombre(page, "Juegos")).toHaveAttribute("aria-current", "location");
    });

    test("al ir a otra página, la cortina sube con la nueva ya puesta; en la misma, sube y baja hasta la sección", async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 }); await page.goto("/"); await bajar(page);
        await cortina(page).getByRole("link", { name: "Proyectos", exact: true }).click(); await expect(page).toHaveURL(/#proyectos$/); await expect(cortina(page)).toBeHidden(); await expect(page.locator("#proyectos")).toBeInViewport();
        await page.evaluate(() => { const w = window as unknown as { alLlegar: boolean[] }; w.alLlegar = []; new MutationObserver(() => { if (location.pathname === "/blog") w.alLlegar.push(document.querySelector<HTMLDialogElement>("#cortina")?.open ?? false); }).observe(document.body, { childList: true, subtree: true }); });
        await page.mouse.wheel(0, -300); await bajar(page); await nombre(page, "Blog").click(); await expect(page).toHaveURL(/\/blog$/);
        await expect(cortina(page)).toBeHidden(); expect(await page.evaluate(() => (window as unknown as { alLlegar: boolean[] }).alLlegar[0])).toBe(true);
        // «Atrás» no la trae de vuelta.
        await page.goBack(); await expect(page).toHaveURL(/#proyectos$/); await expect(cortina(page)).toBeHidden();
    });

    test("si la página tarda, lo elegido lo muestra y la cortina espera", async ({ page }) => {
        await page.goto("/sobre-mi"); await page.waitForLoadState("networkidle"); await bajar(page);
        let soltar = () => {}; const espera = new Promise<void>((r) => { soltar = r; });
        await page.route(/\/blog\?/, async (r) => { await espera; await r.continue(); });
        await nombre(page, "Blog").click(); await expect(nombre(page, "Blog")).toHaveAttribute("data-va", ""); await expect(cortina(page)).toBeVisible();
        soltar(); await expect(page).toHaveURL(/\/blog$/); await expect(cortina(page)).toBeHidden(); await expect(cortina(page).locator("[data-va]")).toHaveCount(0);
    });

    test("buscar desde la cortina la cierra primero: nunca una ventana sobre otra", async ({ page }) => {
        await page.goto("/sobre-mi"); await bajar(page); await cortina(page).getByRole("button", { name: "Buscar en el sitio" }).click();
        await expect(page.getByRole("combobox", { name: "Buscar en el sitio" })).toBeFocused(); await expect(cortina(page)).toBeHidden();
    });

    for (const [w, h] of [[390, 844], [360, 640], [844, 390]] as const) {
        test(`con el dedo, en ${w} × ${h}: los nombres y todo lo demás a la vista`, async ({ browser }) => {
            const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }), page = await ctx.newPage();
            await page.goto("/sobre-mi"); await bajar(page);
            for (const n of NOMBRES) await expect(nombre(page, n)).toBeInViewport();
            for (const r of RESTO) { const a = cortina(page).locator(".crt-resto").getByRole("link", { name: r.nombre, exact: true }); await a.scrollIntoViewIfNeeded(); await expect(a).toBeInViewport(); expect((await a.boundingBox())!.height).toBeGreaterThanOrEqual(44); }
            expect(await cortina(page).locator(".crt-chapa").evaluate((c) => c.scrollWidth - c.clientWidth)).toBe(0);
            await nombre(page, "Juegos").tap(); await expect(page).toHaveURL(/\/juegos$/); await expect(cortina(page)).toBeHidden(); await ctx.close();
        });
    }

    test("abre sin JavaScript", async ({ browser }) => {
        const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false }), page = await ctx.newPage();
        await page.goto("/sobre-mi"); await menu(page).click(); await expect(nombre(page, "Juegos")).toBeVisible(); await ctx.close();
    });

    test("abierta antes de que cargue el código, sigue abierta cuando carga", async ({ page }) => {
        let soltar = () => {}; const espera = new Promise<void>((r) => { soltar = r; });
        await page.route("**/_next/static/**/*.js*", async (r) => { await espera; await r.continue(); });
        await page.goto("/servicios", { waitUntil: "commit" }); await menu(page).click(); await expect(cortina(page)).toBeVisible();
        soltar(); await page.waitForTimeout(900); await expect(cortina(page)).toBeVisible();
        await cortina(page).getByRole("button", { name: "Cerrar" }).click(); await expect(cortina(page)).toBeHidden();
    });

    test("con menos movimiento abre y cierra al tiro", async ({ page }) => {
        await page.emulateMedia({ reducedMotion: "reduce" }); await page.goto("/sobre-mi"); await bajar(page);
        await nombre(page, "Blog").click(); await expect(page).toHaveURL(/\/blog$/); await expect(cortina(page)).toBeHidden();
    });
});
