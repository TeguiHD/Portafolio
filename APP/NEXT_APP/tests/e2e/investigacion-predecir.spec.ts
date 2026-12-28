import { expect, test, type Page } from "@playwright/test";

/** /investigacion/terremotos y /investigacion/pizza: mover la perilla cambia la cuenta, el dibujo la acompaña y nada salta. */
// Se espera la letra: al llegar puede cambiar en cuántas líneas cae el título, y eso no es de la perilla.
const debajo = (page: Page, id: string) => page.locator(id).evaluate(async (e) => { await document.fonts.ready; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return Math.round(e.getBoundingClientRect().top + scrollY); });

test("la alarma: al subir el límite suena menos y se le pasan más", async ({ page }) => {
    await page.goto("/investigacion/terremotos");
    const perilla = page.getByRole("slider", { name: /Que suene si una zona junta en 30 días/ }), dice = page.locator(".te-cuenta [role=status]");
    await expect(dice).toHaveText("Suena 46 veces y acierta 3.Se le pasan 7 terremotos de 10."); await expect(page.locator('.te-tira i[data-que="acierto"]')).toHaveCount(3); await expect(page.locator('.te-tira i:not([data-que="replicas"])')).toHaveCount(46);
    await perilla.press("ArrowRight"); await expect(perilla).toHaveAttribute("aria-valuetext", "6 sismos en 30 días"); await expect(dice).toContainText("Suena 30 veces y acierta 2.");
    await perilla.fill("1"); await expect(dice).toHaveText("Suena 336 veces y acierta 7.Se le pasan 2 terremotos de 10."); await expect(page.locator(".te-regla")).toContainText("en 30 días 1 sismo");
    await perilla.fill("40"); await expect(dice).toHaveText("No suena nunca.Se le pasan 10 terremotos de 10.");
    await expect(page.locator(".te-grande")).toHaveCount(10);
});

test("la luna: sin las réplicas queda lo que da el azar", async ({ page }) => {
    await page.goto("/investigacion/terremotos"); const luna = page.locator(".te-luna"), altos = () => luna.locator('[role="img"] b').allTextContents();
    expect((await altos()).map(Number)[4]).toBe(604); await luna.getByRole("checkbox").uncheck();
    await expect(luna.locator("figcaption")).toHaveText("872 sismos. Las diferencias que quedan son las que da el azar."); expect(Math.max(...(await altos()).map(Number))).toBe(126);
});

test("las pizzas: más plazo, más aciertos, y otras cien noches al pedirlas", async ({ page }) => {
    await page.goto("/investigacion/pizza"); const cuantas = async () => Number(/^(\d+) de 100/.exec((await page.locator(".pz-cuenta").textContent())!)![1]), llenas = page.locator(".pz .pz-noches i[data-si]"), plazo = page.getByRole("slider", { name: /Plazo para acertar/ });
    const tres = await cuantas(); await expect(llenas).toHaveCount(tres); await plazo.fill("14"); const catorce = await cuantas(); expect(catorce).toBeGreaterThan(tres); await expect(llenas).toHaveCount(catorce);
    await expect(page.locator(".pz-famosas")).toContainText("Aciertan 7 de 7."); await plazo.fill("1"); await expect(page.locator(".pz-famosas")).toContainText("Aciertan 3 de 7.");
    const antes = await page.locator(".pz .pz-noches").innerHTML(); await page.getByRole("button", { name: "Otras 100 noches" }).click(); expect(await page.locator(".pz .pz-noches").innerHTML()).not.toBe(antes);
});

for (const [ruta, perilla, fin] of [["/investigacion/terremotos", ".te-regla + input", 40], ["/investigacion/pizza", ".pz-lado input", 14]] as const) for (const ancho of [320, 360, 390, 768, 1280]) test(`${ruta} a ${ancho} px: cabe y nada de abajo se mueve`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 800 }); await page.goto(ruta);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    const id = ruta.endsWith("pizza") ? "#leyenda" : "#resultado", antes = await debajo(page, id);
    for (let v = 1; v <= fin; v++) { await page.locator(perilla).fill(String(v)); expect(await debajo(page, id), `con ${v}`).toBe(antes); }
    expect(await page.locator(perilla).evaluate((e) => getComputedStyle(e).touchAction)).toBe("pan-y");
});
