import { expect, test, type Page } from "@playwright/test";

/** /investigacion/bofedal: primero se marca dónde se cree que está el agua, después el pozo y las dos series cambian con el año. Las cifras son las del CSV. */
const pozo = (page: Page) => page.getByRole("slider", { name: "A qué profundidad crees que está el agua hoy" }), anio = (page: Page) => page.getByRole("slider", { name: "Año" });
const cifra = (page: Page, nombre: string) => page.locator(".bo-cifras div", { hasText: nombre }).locator("dd");
const dentroDelPozo = (page: Page) => page.locator(".bo-agua").evaluate((e) => { const a = e.getBoundingClientRect(), p = e.parentElement!.getBoundingClientRect(); return (15 * (a.top - p.top)) / p.height; });

test("se marca con el puntero o el teclado y al ver el agua el nivel queda donde lo midió el pozo", async ({ page }) => {
    await page.goto("/investigacion/bofedal");
    const c = (await page.locator(".bo-pozo").boundingBox())!;
    await page.mouse.click(c.x + c.width / 2, c.y + c.height * 0.2); await expect(pozo(page)).toHaveValue("3");
    await pozo(page).press("ArrowDown"); await expect(pozo(page)).toHaveAttribute("aria-valuetext", "3,5 metros");
    expect(Math.abs((await dentroDelPozo(page)) - 3.5), "la línea calza con lo que dice").toBeLessThan(0.3);
    await expect(cifra(page, "Agua")).toHaveText("Sin ver");
    await page.getByRole("button", { name: "Ver el agua" }).click();
    await expect(page.locator(".bo-dice")).toContainText("Está a 9,4 metros. Tú marcaste 3,5 metros."); await expect(pozo(page)).toHaveCount(0);
    await expect.poll(async () => Math.abs((await dentroDelPozo(page)) - 9.4) < 0.3).toBe(true);
    await expect(cifra(page, "Agua")).toHaveText("9,4 metros");
});

test("los años mueven la foto, el pozo y las cifras; donde no hubo foto lo dice", async ({ page }) => {
    await page.goto("/investigacion/bofedal"); await page.getByRole("button", { name: "Ver el agua" }).click();
    await anio(page).fill("2005"); await expect(page.getByRole("img", { name: "El bofedal desde el satélite en 2005: 0 hectáreas de verde" })).toBeVisible();
    await expect(cifra(page, "Verde")).toHaveText("0 ha"); await expect(cifra(page, "Agua")).toHaveText("8,2 metros"); await expect(cifra(page, "Riego")).toHaveText("10 l/s");
    await anio(page).fill("2003"); await expect(cifra(page, "Verde")).toHaveText("Sin foto útil"); await expect(page.locator(".bo-arriba > div")).toHaveAttribute("data-vacio", "true");
    await anio(page).fill("2017"); await expect(cifra(page, "Agua")).toHaveText("Sin medida");
    await page.locator(".bo-series").scrollIntoViewIfNeeded(); const s = (await page.locator(".bo-series").boundingBox())!, cursor = async () => { const b = (await page.locator(".bo-cursor").boundingBox())!; return b.x + b.width / 2; };
    await page.mouse.click(s.x + s.width / 2, s.y + 60); await expect(anio(page)).toHaveValue("2007"); expect(Math.abs((await cursor()) - (s.x + s.width / 2))).toBeLessThan(2);
});

test("nada de lo que está debajo se mueve al ver el agua ni al cambiar de año", async ({ page }) => {
    for (const ancho of [320, 360, 390, 768, 1280]) {
        await page.setViewportSize({ width: ancho, height: 900 }); await page.goto("/investigacion/bofedal");
        const debajo = () => page.locator("#resultado").evaluate(async (e) => { await document.fonts.ready; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return Math.round(e.getBoundingClientRect().top + scrollY); }), antes = await debajo();
        await page.getByRole("button", { name: "Ver el agua" }).click(); expect(await debajo(), `${ancho} px`).toBe(antes);
        for (const a of ["1988", "2003", "2005", "2017"]) { await anio(page).fill(a); expect(await debajo(), `${ancho} px, ${a}`).toBe(antes); }
    }
});

test("lo que dice la página sale del CSV que se puede bajar", async ({ page, request }) => {
    await page.goto("/investigacion/bofedal"); await page.getByRole("button", { name: "Ver el agua" }).click();
    const [cab, ...filas] = (await (await request.get((await page.getByRole("link", { name: "Las series de 1988 a 2026" }).getAttribute("href"))!)).text()).trim().split("\n").map((l) => l.split(","));
    expect(filas).toHaveLength(39); const de = (f: string[], c: string) => f[cab!.indexOf(c)]!, es = (v: number) => v.toLocaleString("es-CL", { maximumFractionDigits: 1 });
    for (const f of [filas[3]!, filas[12]!, filas[27]!, filas[38]!]) {
        await anio(page).fill(f[0]!); await expect(cifra(page, "Verde")).toHaveText(`${es(Number(de(f, "verde_ha")))} ha`); await expect(cifra(page, "Agua")).toHaveText(`${es(Number(de(f, "agua_pozo_LA03_m")))} metros`);
    }
    const minimos = await page.locator(".bo-otros li").evaluateAll((l) => l.map((e) => [e.querySelector("b")!.textContent!, Number(/(\d+)\u00a0%/.exec(e.textContent!)![1])] as const));
    expect(minimos).toHaveLength(7);
    for (const [n, m] of minimos) expect(Math.round(100 * Math.min(...filas.map((f) => de(f, `relativo_${n.toLowerCase()}`)).filter(Boolean).map(Number))), n).toBe(m);
});

for (const ancho of [320, 390]) test(`en un teléfono de ${ancho} px cabe y la página baja con el dedo sobre los años`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 760 }); await page.goto("/investigacion/bofedal");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(await anio(page).evaluate((e) => getComputedStyle(e).touchAction)).toBe("pan-y");
    expect(await page.locator(".bo-cifras dd, .bo figcaption").evaluateAll((l) => l.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent))).toEqual([]);
});
