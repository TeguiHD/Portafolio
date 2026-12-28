import { expect, test, type Page } from "@playwright/test";

/** /investigacion/territorio: la línea se mueve con el puntero y el teclado, cada lugar trae sus fotos y las cifras de la página son las del CSV. */
const linea = (page: Page) => page.getByRole("slider", { name: "Cuánto se ve de la foto de antes" });
const cargadas = (page: Page) => page.locator(".tr-foto img").evaluateAll((l) => (l as HTMLImageElement[]).every((i) => i.complete && i.naturalWidth === 1024));

test("la línea se arrastra y se mueve con el teclado; la foto de antes se recorta donde está la línea", async ({ page }) => {
    await page.goto("/investigacion/territorio"); await expect.poll(() => cargadas(page)).toBe(true);
    const caja = (await page.locator(".tr-foto").boundingBox())!, donde = () => page.locator(".tr-linea").evaluate((e) => { const l = e.getBoundingClientRect(), f = e.parentElement!.getBoundingClientRect(); return Math.round((100 * (l.x + l.width / 2 - f.x)) / f.width); });
    expect(await donde()).toBe(50);
    expect(await page.locator(".tr-linea").evaluate((e) => { const l = e.getBoundingClientRect(), p = e.firstElementChild!.getBoundingClientRect(); return Math.abs(l.x + l.width / 2 - (p.x + p.width / 2)); }), "la perilla va centrada en la línea").toBeLessThan(1);
    await page.mouse.move(caja.x + caja.width / 2, caja.y + 200); await page.mouse.down(); await page.mouse.move(caja.x + caja.width * 0.2, caja.y + 220, { steps: 5 }); await page.mouse.up();
    expect(Math.abs((await donde()) - 20)).toBeLessThanOrEqual(1);
    await linea(page).press("End"); expect(await donde()).toBe(100);
    await linea(page).press("ArrowLeft"); await expect(linea(page)).toHaveAttribute("aria-valuetext", "99 % de la foto de antes");
});

test("cada lugar carga sus dos fotos y dice cuánto marcó, sin mover lo que está debajo", async ({ page }) => {
    await page.goto("/investigacion/territorio");
    const lugares = page.getByRole("group", { name: "Lugar" }).getByRole("radio"), dato = page.locator(".tr-dato"), debajo = () => page.locator(".tr-marcar").evaluate((e) => Math.round(e.getBoundingClientRect().top + scrollY));
    await expect(lugares).toHaveCount(6); const antes = await debajo();
    for (let i = 0; i < 6; i++) { await lugares.nth(i).check(); await expect.poll(() => cargadas(page)).toBe(true); await expect(dato).toContainText(i === 5 ? "Nada marcado" : /[\d.]+ hectáreas marcadas de 10\.486/); expect(await debajo(), `lugar ${i}`).toBe(antes); }
    await lugares.first().check(); expect(await dato.textContent(), "la cifra no se separa de su %").toContain("86\u00a0%");
    await lugares.nth(2).check(); await expect(page.locator(".tr-mancha")).toBeVisible();
    await page.getByRole("checkbox", { name: "Marcar lo que cambió" }).uncheck(); await expect(page.locator(".tr-mancha")).toHaveCount(0);
});

test("las cifras de la página salen del CSV que se puede bajar", async ({ page, request }) => {
    await page.goto("/investigacion/territorio");
    const filas = (await (await request.get((await page.getByRole("link", { name: "Las medidas de los cinco lugares" }).getAttribute("href"))!)).text()).trim().split("\n").slice(1).map((f) => f.split(","));
    const dichas = (await page.locator(".tr-medidas tbody td").allTextContents()).map((t) => Number.parseFloat(t.replace(",", ".")));
    const orden = (l: number[]) => [...l].sort((a, b) => a - b), medidas = orden(filas.map((f) => Number(f[5])));
    expect(dichas).toHaveLength(medidas.length);
    for (const [i, d] of orden(dichas).entries()) expect(Math.abs(d - medidas[i]!), `${d} % frente a ${medidas[i]} %`).toBeLessThanOrEqual(0.5);
});

for (const ancho of [320, 390]) test(`en un teléfono de ${ancho} px cabe y la página sigue bajando con el dedo sobre la foto`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 760 }); await page.goto("/investigacion/territorio");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(await linea(page).evaluate((e) => getComputedStyle(e).touchAction)).toBe("pan-y");
    const f = (await page.locator(".tr-foto").boundingBox())!; expect(f.x).toBeGreaterThanOrEqual(0); expect(f.x + f.width).toBeLessThanOrEqual(ancho);
});
