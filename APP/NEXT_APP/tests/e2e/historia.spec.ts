import { expect, test, type Page } from "@playwright/test";

/**
 * La historia de la portada (src/modules/viaje). Diseño: docs/superpowers/specs/2026-12-22-historia-3d-design.md.
 * La sección publica su estado: data-viva (hay 3D), data-mapa (se ven los nombres del mapa) y --hora (1 de noche, 0 de día).
 */
const historia = (page: Page) => page.locator("#historia");
const lienzo = (page: Page) => page.locator("#historia canvas.hi-lienzo");
/** Deja el texto del paso i al centro, más una fracción de paso. */
const irA = (page: Page, i: number) => page.evaluate((s) => {
    const b = document.querySelector(".hi-pasos")!.getBoundingClientRect();
    scrollTo({ top: scrollY + b.top + ((s + 0.5) / 6) * b.height - document.documentElement.clientHeight / 2, behavior: "instant" });
}, i);
const horaDe = (page: Page) => historia(page).evaluate((e) => Number((e as HTMLElement).style.getPropertyValue("--hora")));
const viva = async (page: Page) => { await irA(page, 0.1); await expect(historia(page)).toHaveAttribute("data-viva", "", { timeout: 30_000 }); };

test.beforeEach(async ({ page }) => { await page.route("**/api/analytics**", (r) => r.fulfill({ status: 204 })); });

test("no se arma hasta que la persona empieza a bajar", async ({ page }) => {
    await page.goto("/"); await page.waitForLoadState("load"); await page.waitForTimeout(1200);
    await expect(lienzo(page)).toHaveCount(0);
    await viva(page);
    await expect(lienzo(page)).toHaveCount(1);
});

test("sus láminas no compiten con la portada: se piden después de cargar o al empezar a bajar", async ({ page }) => {
    const pedidas: string[] = []; page.on("request", (r) => { if (r.url().includes("/historia/")) pedidas.push(r.url()); });
    await page.goto("/", { waitUntil: "load" }); expect(pedidas).toEqual([]);
    await page.mouse.wheel(0, 60); await expect.poll(() => pedidas.length).toBeGreaterThan(0);
});

test("sin JavaScript, las láminas están desde el principio", async ({ browser, baseURL }) => {
    const c = await browser.newContext({ javaScriptEnabled: false, baseURL }), p = await c.newPage(); await p.goto("/");
    await expect(p.locator("#historia .hi-lamina").first()).toBeVisible(); await c.close();
});

test("el ramo elegido sigue en los pasos que vienen", async ({ page }) => {
    await page.goto("/");
    const pasos = page.locator(".hi-pasos > li");
    await expect(pasos.nth(2)).toContainText("el ramo de girasoles");
    await irA(page, 1); await page.getByRole("radio", { name: "Lirios" }).check({ force: true });
    for (const i of [2, 3, 4]) await expect(pasos.nth(i)).toContainText("el ramo de lirios");
});

test("donde no hay 3D, el ramo elegido también se ve en las imágenes", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" }); await page.goto("/"); await irA(page, 1);
    const imagen = (i: number) => page.locator(".hi-pasos > li").nth(i).locator(".hi-lamina img").first();
    for (const [nombre, archivo] of [["Rosas", "-rosas-"], ["Lirios", "-lirios-"], ["Girasoles", ""]] as const) {
        await page.getByRole("radio", { name: nombre }).check();
        for (const i of [1, 2, 3, 4]) {
            await irA(page, i);
            await expect.poll(() => imagen(i).evaluate((e: HTMLImageElement) => (e.complete && e.naturalWidth > 300 ? e.currentSrc : "")), `${nombre}, paso ${i + 1}`).toMatch(archivo ? new RegExp(`/historia/${i + 1}${archivo}`) : new RegExp(`/historia/${i + 1}-(?:ancha|alta)-`));
        }
        await irA(page, 1);
    }
});

for (const calma of [false, true]) test(`pedir el ramo lleva a la florería${calma ? " (con menos movimiento, de una vez)" : ""}`, async ({ page }) => {
    test.slow();
    if (calma) await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/"); if (!calma) await viva(page);
    await irA(page, 1); await page.getByRole("radio", { name: "Rosas" }).check();
    await page.getByRole("button", { name: "Pedir el ramo de rosas" }).click();
    const titulo = page.getByRole("heading", { name: "El pedido entra solo" });
    await expect.poll(() => titulo.evaluate((e) => { const b = e.getBoundingClientRect(); return b.top > 0 && b.bottom < innerHeight; }), { timeout: 12_000 }).toBe(true);
    const otra = page.getByRole("button", { name: "Imprimir el ticket de nuevo" });
    if (calma) await expect(otra).toBeHidden(); else await otra.click();
});

test("un gesto corta el viaje del pedido", async ({ page }) => {
    test.slow();
    await page.goto("/"); await viva(page); await irA(page, 1);
    await page.getByRole("button", { name: /^Pedir el ramo/ }).click(); await page.waitForTimeout(700);
    await page.mouse.move(700, 300); await page.mouse.wheel(0, -40); await page.waitForTimeout(400);
    const y = await page.evaluate(() => scrollY); await page.waitForTimeout(900);
    expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThan(4);
});

test("la hora del cuento corre con el scroll y vuelve al tema de la página", async ({ page }) => {
    test.slow();
    await page.goto("/"); await page.evaluate(() => { document.documentElement.dataset.tema = "claro"; }); await viva(page);
    const reloj = page.locator(".hi-reloj");
    await irA(page, 1); await expect(reloj).toHaveText(/^22:4\d$/); await expect.poll(() => horaDe(page)).toBe(1);
    await irA(page, 3); await expect(reloj).toHaveText(/^08:\d\d$/); await expect.poll(() => horaDe(page)).toBe(0);
    await irA(page, 1); await expect.poll(() => horaDe(page)).toBe(1);
    await irA(page, 5); await expect.poll(() => horaDe(page)).toBe(0);
    await page.evaluate(() => { document.documentElement.dataset.tema = "oscuro"; });
    await expect.poll(() => horaDe(page)).toBe(1);
});

test("se elige el ramo tocándolo en el dibujo", async ({ page }) => {
    test.slow();
    await page.goto("/"); await viva(page); await irA(page, 1.05); await page.waitForTimeout(2500);
    const c = (await lienzo(page).boundingBox())!;
    let punto: [number, number] | null = null;
    for (let x = 0.97; x > 0.55 && !punto; x -= 0.03) {
        await page.mouse.move(c.x + c.width * x, c.y + c.height * 0.48); await page.waitForTimeout(260);
        if (/lirios/.test((await lienzo(page).getAttribute("data-pieza")) ?? "")) punto = [c.x + c.width * x, c.y + c.height * 0.48];
    }
    expect(punto, "los lirios están a la vista").not.toBeNull();
    await page.mouse.click(...punto!);
    await expect(page.getByRole("radio", { name: "Lirios" })).toBeChecked();
});

for (const [nombre, ancho, alto] of [["teléfono", 390, 844], ["escritorio", 1440, 900]] as const) {
    test(`al final es un mapa: los nombres se ven, no se tapan y llevan a su sección (${nombre})`, async ({ page }) => {
        test.slow();
        await page.setViewportSize({ width: ancho, height: alto });
        await page.goto("/"); await viva(page); await irA(page, 5);
        await expect(historia(page)).toHaveAttribute("data-mapa", "", { timeout: 30_000 });
        await page.waitForTimeout(1500);
        const nombres = page.locator(".hi-mapa a"), cajas = [];
        for (let i = 0; i < 6; i++) { await expect(nombres.nth(i)).toBeVisible(); cajas.push((await nombres.nth(i).boundingBox())!); }
        for (const [i, a] of cajas.entries()) {
            expect(a.x).toBeGreaterThanOrEqual(0); expect(a.x + a.width).toBeLessThanOrEqual(ancho);
            for (const b of cajas.slice(i + 1)) expect(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y, "dos nombres se tapan").toBe(true);
        }
        const texto = (await page.locator(".hi-pasos > li:last-child .hi-texto").boundingBox())!;
        for (const a of cajas) expect(a.x + a.width <= texto.x || texto.x + texto.width <= a.x || a.y + a.height <= texto.y || texto.y + texto.height <= a.y, "un nombre tapa el texto").toBe(true);
        await nombres.filter({ hasText: "Juegos" }).click();
        await expect(page).toHaveURL(/#juegos$/);
        await expect(page.locator("#juegos")).toBeInViewport();
    });
}

test("con menos movimiento quedan las láminas y todo el texto a la vista", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    for (let i = 0; i < 6; i++) {
        await irA(page, i);
        const paso = page.locator(".hi-pasos > li").nth(i);
        await expect(paso.locator(".hi-texto")).toHaveCSS("opacity", "1");
        const img = paso.locator(".hi-lamina img").locator("visible=true").first();
        await expect.poll(() => img.evaluate((e: HTMLImageElement) => e.complete && e.naturalWidth)).toBeGreaterThan(300);
    }
    await expect(lienzo(page)).toHaveCount(0);
    for (const n of await page.locator(".hi-mapa a").all()) await expect(n).toBeVisible();
});

test("pausar el movimiento a mitad de camino devuelve las láminas sin mover la página", async ({ page }) => {
    await page.goto("/"); await viva(page); await irA(page, 2);
    const alto = () => page.locator("#historia .hi-pasos > li").nth(2).evaluate((e) => e.getBoundingClientRect().top), antes = await alto();
    await page.evaluate(() => { document.documentElement.dataset.pausa = "1"; dispatchEvent(new Event("movimiento")); });
    await expect(lienzo(page)).toHaveCount(0); await expect(historia(page)).not.toHaveAttribute("data-viva", "");
    expect(Math.abs((await alto()) - antes), "lo que se estaba leyendo no se corre").toBeLessThan(2);
});

test("«Saltar la historia» lleva a los proyectos", async ({ page }) => {
    await page.goto("/"); await irA(page, 0);
    await page.getByRole("link", { name: "Saltar la historia" }).click();
    await expect(page).toHaveURL(/#proyectos$/);
    await expect(page.locator("#pr-titulo")).toBeInViewport();
});

test("el botón deshace la esquina en partículas y vuelve a armarse", async ({ page }) => {
    test.slow();
    await page.goto("/");
    const c = page.locator("canvas.esquina"); await expect(c).toHaveAttribute("data-estado", "lista", { timeout: 30_000 });
    await page.getByRole("button", { name: /en partículas/ }).click();
    await expect(c).not.toHaveAttribute("data-fase", "solida", { timeout: 10_000 });
    await expect(c).toHaveAttribute("data-fase", "solida", { timeout: 30_000 });
});
