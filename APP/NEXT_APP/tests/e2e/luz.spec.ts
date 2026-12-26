import { expect, test, type Page } from "@playwright/test";
import { PARTES } from "../../src/modules/juegos/luz/Tablero";
import { armar, CASAS, subenDe, type Partida } from "../../src/modules/juegos/luz/motor";
import { solucion } from "./luz-solucion";
import { salas } from "./sala-de-prueba";

/** Se cortó la luz en la página: a solas y con gente conectada. Las reglas se prueban en luz-logica.spec.ts. */
const SEMILLA = 20261226;
const escenario = (p: Page) => p.getByRole("group", { name: "Se cortó la luz" });
const tablero = (p: Page) => p.getByRole("region", { name: "El tablero" }), manual = (p: Page) => p.locator(".lz-manual");
/** La misma semilla siempre: así la prueba sabe qué hay en el tablero y qué dice el manual. */
const fijar = (p: Page) => p.addInitScript((s) => { const real = crypto.getRandomValues.bind(crypto); crypto.getRandomValues = ((a: Uint32Array) => { real(a); if (a instanceof Uint32Array && a.length === 1) a[0] = s; return a; }) as typeof crypto.getRandomValues; }, SEMILLA);
const arma = (casa: number, intento = 0) => armar({ semilla: SEMILLA, casa, intento } as Partida);
/** Los toques de una casa, como los daría quien recibe bien las instrucciones. */
async function resolver(p: Page, casa: number, intento = 0) {
    const { tablero: t, manual: man } = arma(casa, intento);
    for (const m of t.modulos) {
        const parte = p.getByRole("group", { name: PARTES[m.tipo].nombre, exact: true }), botones = parte.getByRole("button");
        const pasos = solucion(m, t, man);
        for (const [i, c] of pasos.entries()) {
            await botones.nth(c).click();
            // En el citófono los botones cambian con cada palabra: se espera la siguiente antes de apretar.
            if (m.tipo === "citofono" && i < pasos.length - 1) await expect(parte.locator(".lz-etapas [data-hay]")).toHaveCount(i + 1);
            else if (i < pasos.length - 1) await expect(botones.nth(c)).toBeDisabled();
        }
        if (m !== t.modulos.at(-1)) await expect(parte).toHaveAttribute("data-listo", "true");
    }
}
const sinSobras = async (p: Page) => expect(await p.evaluate(() => { const e = document.querySelector(".lz-escenario")!, r = e.getBoundingClientRect(); return [...e.querySelectorAll("*")].filter((n) => !n.closest("svg, .lz-golpe")).filter((n) => { const c = n.getBoundingClientRect(); return c.width > 0 && (c.right > r.right + 1 || c.left < r.left - 1); }).map((n) => `${n.tagName}.${n.className}`); })).toEqual([]);

test("a solas: con el tablero y el manual a la vista se encienden las cinco casas y queda la marca", async ({ page }) => {
    const errores: string[] = []; page.on("pageerror", (e) => errores.push(e.message));
    await fijar(page); await page.goto("/juegos/se-corto-la-luz"); await page.getByRole("radio", { name: "A solas" }).check();
    await page.getByRole("button", { name: "Empezar", exact: true }).click(); await expect(tablero(page)).toBeVisible(); await expect(manual(page)).toBeVisible();
    for (let c = 0; c < CASAS.length; c++) {
        await expect(page.locator(".lz-hoja")).toHaveCount(CASAS[c]!.length); await sinSobras(page); await resolver(page, c);
        await expect(page.locator(".lz-casa[data-luz]")).toHaveCount(c + 1);
        if (c < CASAS.length - 1) await page.getByRole("button", { name: "La casa que sigue" }).click();
    }
    await expect(page.getByRole("heading", { name: "Volvió la luz en todo el pasaje" })).toBeVisible(); await expect(page.locator(".lz-cierre")).toContainText("ningún chispazo. Es tu mejor tiempo.");
    await page.getByRole("button", { name: "Salir de pantalla completa" }).click(); await expect(page.locator(".pt-panel")).toContainText("Tu mejor tiempo así:"); expect(errores).toEqual([]);
});

test("equivocarse da un chispazo y cuesta 15 segundos; sin tiempo se prueba de nuevo", async ({ page }) => {
    await fijar(page); await page.clock.install(); await page.goto("/juegos/se-corto-la-luz"); await page.getByRole("radio", { name: "A solas" }).check(); await page.getByRole("button", { name: "Empezar", exact: true }).click();
    const { tablero: t, manual: man } = arma(0), m = t.modulos[0]!; if (m.tipo !== "tapones") throw new Error("la primera casa parte con los tapones");
    const suben = subenDe(man, m.aparatos, t.par), mal = m.aparatos.findIndex((_, i) => !((suben >> i) & 1)), quedan = async () => Number((await page.locator(".lz-reloj time").getAttribute("aria-label"))!.match(/\d+/)![0]);
    await expect(tablero(page)).toBeVisible(); const antes = await quedan();
    await page.getByRole("group", { name: "Tapones" }).getByRole("button").nth(mal).click(); await expect(page.locator(".lz-reloj")).toContainText("1 chispazo"); expect(antes - (await quedan())).toBeGreaterThanOrEqual(15);
    await page.clock.runFor(400_000); await expect(page.getByRole("heading", { name: "Se acabó el tiempo" })).toBeVisible();
    await page.getByRole("button", { name: "Probar otra vez" }).click(); // Vuelve la misma casa, con el tiempo entero y los chispazos contados.
    await expect(tablero(page)).toBeVisible(); await expect(page.locator(".lz-marca")).toContainText("Casa 1 de 5"); await expect(page.locator(".lz-reloj")).toContainText("1 chispazo"); expect(await quedan()).toBeGreaterThanOrEqual(antes - 1);
});

test("por enlace: nadie ve lo del otro, el tablero cambia de manos y se avisan cosas", async ({ browser }) => {
    test.setTimeout(120_000); const sala = salas("se-corto-la-luz"), paginas: Page[] = [], errores: string[] = [];
    for (let i = 0; i < 3; i++) {
        const ctx = await browser.newContext({ viewport: i === 2 ? { width: 390, height: 844 } : { width: 1280, height: 800 }, serviceWorkers: "block" }); await sala(ctx); const p = await ctx.newPage(); p.on("pageerror", (e) => errores.push(e.message)); await fijar(p); paginas.push(p);
    }
    const [ana, beto, caro] = paginas as [Page, Page, Page];
    await ana.goto("/juegos/se-corto-la-luz"); await ana.getByRole("button", { name: /Crear/ }).first().click(); await expect(ana).toHaveURL(/sala=/); const url = ana.url();
    for (const p of [beto, caro]) { await p.goto(url); await p.locator(".pt-previa").getByRole("button", { name: /Entrar/ }).click(); }
    await expect(ana.locator(".pt-estado")).toHaveText("Ya pueden empezar"); await expect(ana.locator(".pt-previa")).toContainText(/3/);
    await ana.locator(".pt-previa").getByRole("button", { name: /Empezar/ }).click();
    const quienes = [ana, beto, caro], frente = async () => { await expect.poll(async () => (await Promise.all(quienes.map((p) => tablero(p).count()))).reduce((a, b) => a + b)).toBe(1); for (const p of quienes) if (await tablero(p).count()) return p; throw new Error("nadie tiene el tablero"); };
    const pasaron = new Set<Page>();
    for (let c = 0; c < 3; c++) {
        for (const p of quienes) await expect(p.locator(".lz-marca")).toContainText(`Casa ${c + 1} de 5`);
        const f = await frente(), leen = quienes.filter((p) => p !== f); pasaron.add(f);
        await expect(f.locator(".lz-hoja")).toHaveCount(0); let hojas = 0; for (const p of leen) { await expect(p.locator(".lz-hoja").first()).toBeVisible(); await expect(tablero(p)).toHaveCount(0); hojas += await p.locator(".lz-hoja").count(); } expect(hojas).toBeGreaterThanOrEqual(CASAS[c]!.length);
        for (const p of quienes) await sinSobras(p);
        if (c === 0) { await leen[0]!.getByRole("button", { name: "Espera un poco" }).click(); await expect(f.locator(".lz-dicho")).toContainText("Espera un poco"); await expect(leen[1]!.locator(".lz-dicho")).toContainText("Espera un poco"); }
        await resolver(f, c); for (const p of quienes) await expect(p.getByRole("heading", { name: `Volvió la luz en la casa ${c + 1}` })).toBeVisible();
        await expect(beto.getByRole("button", { name: "La casa que sigue" })).toHaveCount(0); await ana.getByRole("button", { name: "La casa que sigue" }).click();
    }
    expect(pasaron.size).toBe(3);
    // Si alguien se va, los que quedan siguen: entre los dos tienen el tablero y todas las hojas.
    await expect(ana.locator(".lz-marca")).toContainText("Casa 4 de 5"); await caro.close(); quienes.pop();
    await expect(async () => { expect(await tablero(ana).count() + await tablero(beto).count()).toBe(1); expect(await ana.locator(".lz-hoja").count() + await beto.locator(".lz-hoja").count()).toBe(CASAS[3]!.length); }).toPass({ timeout: 15_000 });
    await resolver(await frente(), 3); await expect(beto.getByRole("heading", { name: "Volvió la luz en la casa 4" })).toBeVisible(); expect(errores).toEqual([]);
});

test("en un teléfono angosto cabe todo, y a solas se cambia entre el tablero y el manual", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 }); await fijar(page); await page.goto("/juegos/se-corto-la-luz"); await page.getByRole("radio", { name: "A solas" }).check(); await page.getByRole("button", { name: "Empezar", exact: true }).click();
    await expect(tablero(page)).toBeVisible(); await expect(manual(page)).toBeHidden(); await sinSobras(page);
    await page.getByRole("button", { name: "Manual", exact: true }).click(); await expect(manual(page)).toBeVisible(); await expect(tablero(page)).toBeHidden(); await sinSobras(page);
    expect(await escenario(page).evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
});
