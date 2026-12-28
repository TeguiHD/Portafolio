import { expect, test, type Page } from "@playwright/test";
import cartas from "../../src/modules/juegos/antes/cartas.json" with { type: "json" };
import { deCodigo, POR_UBICAR, type Carta } from "../../src/modules/juegos/antes/motor";

/** Antes o después en pantalla: con el dedo, el mouse y el teclado; el reto por enlace y lo que queda guardado. */
const TODAS = cartas as Carta[], ANO = new Map(TODAS.map((c) => [c.t, c.a]));
const hecho = (page: Page) => page.locator(".an-hecho"), dicho = (page: Page) => page.locator(".an-dicho"), lugares = (page: Page) => page.locator(".an-lugar");
const anos = (page: Page) => page.locator(".an-linea [data-carta] b").evaluateAll((l) => l.map((e) => (/a\. C\./.test(e.textContent!) ? -1 : 1) * parseInt(e.textContent!, 10)));
/** Pone la carta que toca: bien, o en la otra punta. */
async function poner(page: Page, bien = true, con: "clic" | "teclado" = "clic") {
    const t = (await hecho(page).textContent())!, a = ANO.get(t)!, l = await anos(page), bueno = l.filter((x) => x < a).length, i = bien ? bueno : bueno > l.length / 2 ? 0 : l.length;
    if (con === "clic") await lugares(page).nth(i).click(); else { await lugares(page).first().focus(); for (let k = 0; k < i; k++) await page.keyboard.press("ArrowDown"); await expect(lugares(page).nth(i)).toBeFocused(); await page.keyboard.press("Enter"); }
    await expect(page.locator(".an-linea [data-carta]")).toHaveCount(l.length + 1); return a;
}
test.beforeEach(async ({ page }) => { await page.route("**/api/analytics**", (r) => r.fulfill({ status: 204 })); });

test("la de hoy: se juega entera, queda guardada, cuenta como reto y se comparte", async ({ page, context, baseURL }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: new URL(baseURL!).origin });
    await page.goto("/juegos/antes-o-despues"); await expect(lugares(page)).toHaveCount(2); await expect(dicho(page)).toHaveText("Toca el lugar de la línea donde va.");
    const a = await poner(page); await expect(dicho(page)).toHaveText(`Bien: fue en ${a}.`);
    const b = await poner(page, false); await expect(dicho(page)).toContainText(`Fue en ${b}: `); await expect(page.locator('[data-salio="mal"]')).toHaveCount(1);
    await page.reload(); await expect(page.locator(".pt-estado")).toHaveText("Carta 3 de 8");
    for (let i = 2; i < POR_UBICAR; i++) await poner(page);
    const l = await anos(page); expect(l).toEqual([...l].sort((x, y) => x - y)); expect(l).toHaveLength(POR_UBICAR + 1);
    await expect(page.locator(".an-total")).toHaveText("7 de 8"); await expect(page.getByRole("group", { name: "Resultado" })).toBeFocused(); await expect(lugares(page)).toHaveCount(0);
    await expect(page.locator(".an-linea a").first()).toHaveAttribute("href", /^https:\/\/es\.wikipedia\.org\/wiki\//);
    await page.getByRole("button", { name: "Compartir" }).click(); await expect(page.getByRole("button", { name: "Copiado" })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^Antes o después del \d\d-\d\d-\d{4}: 7 de 8\n🟩🟥🟩{6}\nhttps:\/\/devnico\.cl\/juegos\/antes-o-despues$/u);
    await page.reload(); await expect(page.locator(".an-total")).toHaveText("7 de 8");
    await page.goto("/juegos"); await expect(page.locator(".rt li[data-hecho]")).toContainText("7 de 8");
});

test("solo con el teclado: las flechas eligen el lugar y Enter pone la carta", async ({ page }) => {
    await page.goto("/juegos/antes-o-despues"); await expect(lugares(page)).toHaveCount(2);
    for (let i = 0; i < POR_UBICAR; i++) await poner(page, true, "teclado");
    await expect(page.locator(".an-total")).toHaveText("8 de 8");
});

test("un reto: las mismas ocho, dice quién ganó y se devuelve con la marca nueva", async ({ page, context, baseURL }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: new URL(baseURL!).origin });
    await page.goto("/juegos/antes-o-despues?mazo=K7M2QX&marca=5"); await expect(page).toHaveTitle(/Antes o después/);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", "Te retan: 5 de 8 en «Antes o después»");
    await expect(page.locator(".pt-estado")).toHaveText("Te retaron: hay que superar 5 de 8"); await expect(hecho(page)).toHaveText(deCodigo(TODAS, "K7M2QX")[1]!.t);
    for (let i = 0; i < POR_UBICAR; i++) await poner(page, i !== 3);
    await expect(page.locator(".an-total")).toHaveText("Ganaste: 7 contra 5");
    await page.getByRole("button", { name: "Devolver el reto" }).click(); await expect(page.getByRole("button", { name: "Reto copiado" })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("?mazo=K7M2QX&marca=7");
    await page.getByRole("button", { name: "Otra partida" }).click(); await expect(page).toHaveURL(/antes-o-despues$/); await expect(page.locator(".pt-estado")).toHaveText("Carta 1 de 8"); await expect(lugares(page)).toHaveCount(2);
});

test("una dirección cambiada a mano abre la de hoy", async ({ page }) => {
    for (const q of ["?mazo=xx&marca=5", "?mazo=K7M2QX&marca=99", "?marca=3"]) { await page.goto(`/juegos/antes-o-despues${q}`); await expect(lugares(page)).toHaveCount(2); await expect(page.locator(".pt-estado")).not.toContainText("retaron"); }
});

for (const [w, h] of [[320, 640], [390, 844], [820, 1180], [1366, 768]] as const) test(`a ${w} px la carta que toca está siempre a la vista y los lugares se tocan bien`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h }); await page.goto("/juegos/antes-o-despues"); await expect(lugares(page)).toHaveCount(2);
    for (let i = 0; i < POR_UBICAR; i++) {
        const m = await page.evaluate(() => ({ ancho: document.documentElement.scrollWidth - document.documentElement.clientWidth, altos: [...document.querySelectorAll(".an-lugar")].map((e) => e.getBoundingClientRect().height), se: [...document.querySelectorAll<HTMLElement>(".an-linea span, .an-hecho")].filter((e) => e.scrollWidth > e.clientWidth + 1 && !e.matches(".an-oculto")).length }));
        expect(m.ancho).toBeLessThanOrEqual(0); expect(Math.min(...m.altos)).toBeGreaterThanOrEqual(44); expect(m.se).toBe(0);
        if (i) await expect(hecho(page)).toBeInViewport({ ratio: 1 });
        // La última, en el lugar de más abajo: con la línea corrida hasta el final es cuando el resultado queda lejos.
        if (i === POR_UBICAR - 1) await lugares(page).last().click(); else await poner(page, i % 3 !== 1);
    }
    // El resultado entero, con sus botones, y sin quedar debajo de la barra: al terminar nadie tiene que buscarlo.
    const mano = page.locator(".an-mano"); await expect(mano).toBeInViewport({ ratio: 1 });
    await expect.poll(() => mano.evaluate((e) => { const r = e.getBoundingClientRect(), en = document.elementFromPoint(r.left + r.width / 2, r.top + 6); return !!en && e.contains(en); })).toBe(true);
});
