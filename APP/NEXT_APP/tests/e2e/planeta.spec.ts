import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

/* /planeta contra el servidor compilado, con los datos de PLANETA_DIR. Sin ellos se salta todo menos la falla. */
const hayDatos = async (page: Page) => (await page.request.get("/api/planeta/indice.json")).ok();
const tira = (page: Page, id: string) => page.locator(`.pl-tira[data-id="${id}"]`);
const abre = async (page: Page, hash = "") => { await page.goto(`/planeta${hash}`); await expect(tira(page, "temperatura").locator("svg")).toBeVisible({ timeout: 15_000 }); };

test.describe("con datos", () => {
    test.beforeEach(async ({ page }) => { test.skip(!(await hayDatos(page)), "falta PLANETA_DIR"); });

    test("abre con Santiago y dice qué cambió, sin saltos ni errores", async ({ page }) => {
        const errores: string[] = []; page.on("console", (m) => { if (m.type() === "error") errores.push(m.text()); }); page.on("pageerror", (e) => errores.push(e.message));
        await page.addInitScript(() => { (window as unknown as { salto: number }).salto = 0; new PerformanceObserver((l) => { for (const e of l.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) if (!e.hadRecentInput) (window as unknown as { salto: number }).salto += e.value; }).observe({ type: "layout-shift", buffered: true }); });
        await abre(page);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("¿Cuánto cambió tu lugar?");
        await expect(page.locator(".pl-titulo h2")).toHaveText("Santiago");
        await expect(tira(page, "lluvia").locator(".pl-grande")).toHaveText("112 mm menos al año");
        await page.waitForTimeout(600);
        expect(await page.evaluate(() => (window as unknown as { salto: number }).salto)).toBeLessThan(0.1);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
        expect(errores).toEqual([]);
    });

    test("las épocas se mueven con el teclado y las frases cambian; el enlace guarda lo que se ve", async ({ page }) => {
        await abre(page);
        const antes = page.getByRole("slider", { name: /^Antes/ }); await antes.focus();
        const frase = tira(page, "lluvia").locator(".pl-dice"), era = await frase.innerText();
        for (let i = 0; i < 10; i++) await page.keyboard.press("ArrowLeft");
        await expect(antes).toHaveAttribute("aria-valuetext", "de 1961 a 1980"); expect(await frase.innerText()).not.toBe(era);
        await expect(page).toHaveURL(/#en=-33\.45,-70\.67&antes=1961-1980&despues=2006-2025$/);
        await page.getByLabel("Años por época").selectOption("30"); await expect(page).toHaveURL(/antes=1961-1990&despues=1996-2025$/);
        await page.reload(); await expect(page.getByRole("slider", { name: /^Antes/ })).toHaveAttribute("aria-valuetext", "de 1961 a 1990");
    });

    test("el mando de cada época calza con sus años en las tiras", async ({ page }) => {
        await abre(page);
        const eje = await page.locator(".pl-regla > div:last-child").boundingBox(), r = await page.getByRole("slider", { name: /^Después/ }).boundingBox();
        expect(Math.abs(eje!.x - r!.x)).toBeLessThan(1); expect(Math.abs(eje!.width - r!.width)).toBeLessThan(1.5);
    });

    test("se elige un lugar escribiendo, con coordenadas o todo el planeta", async ({ page }) => {
        await abre(page);
        const campo = page.getByLabel("Ciudad, comuna o coordenadas"), h = page.locator(".pl-titulo h2");
        await campo.fill("valparaiso"); await campo.press("Enter"); await expect(h).toHaveText("Valparaíso");
        await campo.fill("35.69, 139.75"); await campo.press("Enter"); await expect(h).toHaveText("35,7° N, 139,8° E"); await expect(tira(page, "temperatura")).toContainText("Tokyo");
        await campo.fill("zzzzzz"); await campo.press("Enter"); await expect(page.locator("#pl-aviso")).toContainText("No está en la lista"); await expect(h).toHaveText("35,7° N, 139,8° E");
        await page.getByRole("button", { name: "Todo el planeta" }).click(); await expect(h).toHaveText("Todo el planeta"); await expect(tira(page, "sismos")).toContainText("no se puede decir que tiemble más");
        await page.getByRole("button", { name: "Volver a Santiago" }).click(); await expect(h).toHaveText("Santiago");
    });

    test("mi ubicación: se usa redondeada y solo se pide el cuadro grande", async ({ page, context }) => {
        await context.grantPermissions(["geolocation"]); await context.setGeolocation({ latitude: -39.81422, longitude: -73.24589, accuracy: 20 });
        const pedidos: string[] = []; page.on("request", (r) => pedidos.push(r.url()));
        await abre(page); await page.getByRole("button", { name: "Mi ubicación" }).click();
        await expect(page.locator(".pl-titulo h2")).toHaveText("Valdivia"); await expect(page).toHaveURL(/#en=-39\.8,-73\.2&/);
        expect(pedidos.filter((u) => /39\.8|73\.2/.test(u))).toEqual([]);
    });

    test("el CSV baja con el lugar, sus notas y una fila por mes", async ({ page }) => {
        await abre(page);
        const [baja] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Para Excel" }).first().click()]);
        expect(baja.suggestedFilename()).toBe("planeta-meses_-33.45_-70.67.csv");
        const t = readFileSync((await baja.path())!, "utf8"), filas = t.split("\r\n");
        expect(t.charCodeAt(0)).toBe(0xfeff); expect(t).toContain("Una celda vacía es un mes sin dato"); expect(filas.find((f) => f.startsWith("fecha;"))).toContain("estacion_lluvia_mm"); expect(filas.filter((f) => /^\d{4}-\d{2}-01;/.test(f)).length).toBeGreaterThan(1700);
        await expect(page.getByText("Descargado: planeta-meses_-33.45_-70.67.csv")).toBeVisible();
    });

    test("tocar el mapa del planeta lleva a ese punto", async ({ page }) => {
        await abre(page); const mapa = page.locator(".pl-planeta canvas"); await mapa.scrollIntoViewIfNeeded();
        await expect(page.locator(".pl-planeta-mando p")).toHaveText("2001–2025 contra 1971–1990", { timeout: 15_000 });
        // Moscú: 55,8° N, 37,6° E, en un mapa de 84° N a 60° S.
        const c = (await mapa.boundingBox())!; await mapa.click({ position: { x: ((37.6 + 180) / 360) * c.width, y: ((84 - 55.8) / 144) * c.height } });
        await expect(page.locator(".pl-titulo h2")).toContainText("Moscú");
    });

    test("cada hallazgo abre su lugar y sus épocas", async ({ page }) => {
        await abre(page); await page.locator(".pl-hallazgos button").first().click();
        await expect(page).toHaveURL(/antes=1951-1980&despues=2013-2022$/); await expect(tira(page, "lluvia").locator(".pl-dice")).toContainText("De 301 a 183 mm al año");
    });

    test("los archivos con su versión se guardan; con otra, no; y uno que no está en la lista no existe", async ({ request }) => {
        const { base } = (await (await request.get("/api/planeta/indice.json")).json()) as { base: string };
        const cache = async (u: string) => (await request.get(u)).headers()["cache-control"];
        expect(await cache(`/api/planeta/planeta.gz?v=${base}`)).toContain("immutable"); expect(await cache("/api/planeta/planeta.gz?v=manana")).not.toContain("immutable");
        for (const u of ["/api/planeta/..%2f..%2f.env", "/api/planeta/lugar/99-99.gz", "/api/planeta/pozos/30-27.gz"]) expect((await request.get(u)).status(), u).toBe(404);
    });
});

test("si los datos no llegan, se dice y se puede volver a intentar", async ({ page }) => {
    let corta = true; await page.route("**/api/planeta/**", (r) => (corta ? r.abort() : r.continue()));
    await page.goto("/planeta"); await expect(page.locator(".pl-falla")).toContainText("No se pudieron bajar los datos de Santiago");
    corta = false; test.skip(!(await hayDatos(page)), "falta PLANETA_DIR");
    await page.getByRole("button", { name: "Volver a intentar" }).click(); await expect(tira(page, "lluvia")).toBeVisible({ timeout: 15_000 });
});
