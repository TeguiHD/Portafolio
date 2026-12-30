import { expect, test, type Page } from "@playwright/test";

/** /investigacion/relaves: se marca hasta dónde llegó cada derrame y después se ve lo real, el cálculo y la fórmula. Las cifras son las del CSV. */
const marca = (page: Page) => page.locator(".rl-mapa").getByRole("slider"), ver = (page: Page) => page.getByRole("button", { name: "Ver hasta dónde llegó" });
const fila = (page: Page, n: string) => page.locator(".rl-dice dl > div", { hasText: n }).locator("dd");

test("se marca tocando el valle o con el teclado, y al ver aparece la huella con las tres distancias", async ({ page }) => {
    await page.goto("/investigacion/relaves");
    await page.locator(".rl-lamina").evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" }));
    const antes = Number(await marca(page).inputValue()), c = (await page.locator(".rl-lamina svg").boundingBox())!;
    await page.mouse.click(c.x + c.width * 0.35, c.y + c.height * 0.55);
    const tocado = Number(await marca(page).inputValue()); expect(tocado).toBeGreaterThan(antes);
    await marca(page).press("ArrowRight"); await expect(marca(page)).toHaveValue(String(tocado + 1));
    await expect(page.locator(".rl-huella, .rl-calculada"), "no se adelanta la respuesta").toHaveCount(0);
    await ver(page).click();
    await expect(page.locator(".rl-dice")).toContainText("Llegó a 11 km"); await expect(fila(page, "El cálculo")).toHaveText("3 km"); await expect(fila(page, "La fórmula")).toHaveText("30 km");
    await expect(page.locator(".rl-huella")).toHaveCount(1); await expect(marca(page)).toBeDisabled();
});

test("al terminar los ocho cuenta cuántos quedaron cerca, y se puede volver a mirar cualquiera", async ({ page }) => {
    await page.goto("/investigacion/relaves");
    for (let i = 0; i < 8; i++) { await ver(page).click(); if (i < 7) await page.getByRole("button", { name: "Otro derrame" }).click(); }
    await expect(page.locator(".rl-sigue")).toContainText("de tus ocho"); await expect(page.locator(".rl-eje i")).toHaveCount(24);
    await page.getByRole("button", { name: /^Las Palmas/ }).click();
    await expect(page.locator(".rl-dice")).toContainText("Llegó a 340 metros"); await expect(page.locator(".rl-mapa figcaption")).toContainText("Su contorno no tiene permiso para publicarse"); await expect(page.locator(".rl-huella")).toHaveCount(0);
});

test("nada de lo que está debajo se mueve al ver ni al cambiar de derrame, y no se desborda", async ({ page }) => {
    for (const ancho of [320, 390, 768, 1280]) {
        await page.setViewportSize({ width: ancho, height: 900 }); await page.goto("/investigacion/relaves");
        const debajo = () => page.locator("#resultado").evaluate(async (e) => { await document.fonts.ready; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return Math.round(e.getBoundingClientRect().top - document.querySelector("h1")!.getBoundingClientRect().top); }), antes = await debajo();
        for (let i = 0; i < 8; i++) { await ver(page).click(); expect(await debajo(), `${ancho} px, derrame ${i + 1} visto`).toBe(antes); if (i < 7) { await page.getByRole("button", { name: "Otro derrame" }).click(); expect(await debajo(), `${ancho} px, derrame ${i + 2}`).toBe(antes); } }
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${ancho} px`).toBeLessThanOrEqual(0);
    }
});

test("lo que dice la página sale del CSV que se puede bajar", async ({ page, request }) => {
    const filas = (await (await request.get("/investigacion/relaves.csv")).text()).trim().split("\n").slice(1).map((l) => l.split(",")), cerca = (v: number) => v >= 0.5 && v <= 2;
    expect(filas).toHaveLength(8);
    const modelo = filas.map((f) => Number(f[6]) / Number(f[4])), errores = modelo.map((v) => Math.max(v, 1 / v));
    expect(modelo.filter(cerca), "«Del cálculo, tres»").toHaveLength(3); expect(errores.filter((e) => e > 4), "«En la mitad de los casos se equivocó en más de 4 veces»").toHaveLength(4);
    const tapa = filas.map((f) => Number(f[8]) / (Number(f[3]) ** (2 / 3) / 1e6)); expect(Math.round(Math.max(...tapa) / Math.min(...tapa) / 10) * 10, "«treinta veces más terreno»").toBe(30);
    await page.goto("/investigacion/relaves"); await expect(page.locator("#resultado")).toContainText("más de 4 veces");
});

test("segundo intento: de los doce de la tabla, tres quedan dentro de una vez y media, y cabe en un teléfono", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 }); await page.goto("/investigacion/relaves");
    const filas = await page.locator("#otra-vez tbody tr").evaluateAll((l) => l.map((f) => [...f.querySelectorAll("td")].map((c) => Number(c.textContent!.replace(",", ".").replace(/[^\d.]/g, "")))));
    expect(filas).toHaveLength(12);
    expect(filas.filter(([real, sale]) => Math.max(real! / sale!, sale! / real!) <= 1.5), "«Acertó en 3»").toHaveLength(3);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
