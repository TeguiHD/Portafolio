import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { PROHIBIDAS } from "../../src/modules/emergencia/kit/textos";

/** /emergencia/kit en pantalla: la lista cambia con la casa, lo que ya está se va al final y nada de lo anotado sale del equipo. */
const RUTA = "/emergencia/kit", DIFICIL = { dias: 3, personas: 3, guaguas: 1, gatos: 1, toma: "hervido", cond: { concentrador: 1, dialisis: 1, insulina: 1 }, oxigeno: { flujo: 2, horas: 24, watts: 300 }, tengo: { agua_beber: 6, linterna: 1 } };
const con = (page: Page, e: object) => page.addInitScript((t) => { if (!sessionStorage.getItem("puesto")) { localStorage.setItem("kit-emergencia", t); sessionStorage.setItem("puesto", "1"); } }, JSON.stringify(e));
const fila = (page: Page, nombre: string) => page.locator("#lista li").filter({ has: page.getByText(nombre, { exact: true }) }), litros = (page: Page) => page.locator("#agua .litros"), marcha = (page: Page) => page.locator("#marcha");
const abreEspecial = (page: Page) => page.getByText("¿Alguien necesita algo especial?").click(), desborde = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test("sin JavaScript se lee la lista para una persona y tres días", async ({ browser, baseURL }) => {
    const c = await browser.newContext({ javaScriptEnabled: false, baseURL }), page = await c.newPage(); await page.goto(RUTA);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tu kit de emergencia"); await expect(litros(page)).toHaveText("12 litros de agua"); await expect(page.getByText("Para una persona y tres días.")).toBeVisible(); await expect(page.locator("#lista li")).toHaveCount(29);
    await expect(page.getByText("¿Quiénes son?")).toBeHidden(); await expect(page.getByRole("button")).toHaveCount(0); await fila(page, "Agua para beber").locator("summary").click(); await expect(fila(page, "Agua para beber").getByText("Es un piso")).toBeVisible(); await c.close();
});

test("la lista cambia con quienes viven ahí y con los días", async ({ page }) => {
    await page.goto(RUTA); await expect(litros(page)).toHaveText("12 litros de agua"); await expect(page.getByRole("button", { name: "Quitar una persona" })).toHaveAttribute("aria-disabled", "true");
    await page.getByRole("button", { name: "Agregar una persona" }).click(); await expect(litros(page)).toHaveText("24 litros de agua"); await expect(page.getByRole("status").first()).toContainText("Personas: 2. 24 litros de agua."); await expect(page.getByRole("checkbox", { name: "Agua para beber 12 L", exact: true })).toHaveAccessibleDescription(/^2 bidones de 6 L/); await page.getByText("7 días", { exact: true }).click(); await expect(litros(page)).toHaveText("56 litros de agua");
    await page.getByRole("button", { name: "Agregar una guagua" }).click(); await expect(page.getByText("Falta la de la guagua")).toBeVisible(); await page.getByText("Fórmula en polvo, y podemos hervir todo").click(); await expect(litros(page)).toHaveText("224 litros de agua"); await expect(page.getByText("Aprende a darle la fórmula en un vaso chico", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Agregar un gato" }).click(); await expect(fila(page, "Comida de tus animales").locator(".cuanto")).toHaveText("7 días"); await page.getByRole("button", { name: "Quitar un gato" }).click(); await expect(fila(page, "Comida de tus animales")).toHaveCount(0);
});

test("al tocar una fila se marca y se va al final; si la casa crece, vuelve diciendo cuánto falta", async ({ page }) => {
    await page.goto(RUTA); await expect(marcha(page)).toHaveText("Agua para beber: sin marcar. Faltan 29 cosas."); await fila(page, "Agua para beber").getByText("Agua para beber", { exact: true }).click();
    await expect(page.locator("#g0 li")).toHaveCount(1); await expect(marcha(page)).toHaveText("Agua para beber: alcanza para 3 días. Faltan 28 cosas."); await expect(page.locator("#agua i.si")).toHaveCount(1); await expect(page.locator("#lista ul").first().locator("li").first()).not.toContainText("Agua para beber");
    await page.getByRole("button", { name: "Agregar una persona" }).click(); await expect(page.locator("#g0")).toBeHidden(); await expect(fila(page, "Agua para beber")).toContainText("Tienes 6 L y faltan 6 L"); await expect(marcha(page)).toContainText("alcanza para 1 día.");
    await page.reload(); await expect(litros(page)).toHaveText("24 litros de agua"); await expect(fila(page, "Agua para beber")).toContainText("Tienes 6 L y faltan 6 L");
    // Una parte: el detalle deja anotar cuántos litros hay.
    await fila(page, "Agua para beber").locator("summary").click(); await fila(page, "Agua para beber").getByLabel("¿Tienes una parte?").fill("8"); await page.keyboard.press("Tab"); await expect(fila(page, "Agua para beber")).toContainText("Tienes 8 L y faltan 4 L"); await expect(marcha(page)).toContainText("alcanza para 2 días.");
});

test("quien se dializa no suma agua para beber, y su trámite va antes que las compras", async ({ page }) => {
    await page.goto(RUTA); await page.getByRole("button", { name: "Agregar una persona" }).click(); await expect(litros(page)).toHaveText("24 litros de agua"); await abreEspecial(page); await page.getByLabel("Se dializa").check();
    await expect(litros(page)).toHaveText("18 litros de agua"); await expect(fila(page, "Agua para beber")).toContainText("Sin contar a quien se dializa"); await expect(page.locator("#antes")).toContainText("su centro le dice cuánto"); await expect(page.locator("#antes").getByRole("link", { name: "National Kidney Foundation (EE.UU.)" })).toBeVisible();
    expect(await page.evaluate(() => !!(document.getElementById("antes")!.compareDocumentPosition(document.getElementById("lista")!) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
    await page.getByRole("button", { name: "Agregar una persona" }).last().click(); await expect(litros(page)).toHaveText("12 litros de agua"); await expect(fila(page, "Agua para beber")).toHaveCount(0);
});

test("con concentrador se dice que el kit no alcanza, y la cuenta sale solo con sus datos", async ({ page }) => {
    await page.goto(RUTA); await abreEspecial(page); await page.getByLabel("Usa un concentrador de oxígeno").check(); await expect(page.getByText("Este kit no cubre tres días con un concentrador de oxígeno.")).toBeVisible(); await expect(page.locator("#tramites li b")).toHaveText(["Inscribe a quien usa el concentrador como electrodependiente", "Pide un cilindro de respaldo a la empresa de oxígeno"]);
    await expect(page.locator("#cuenta")).toBeEmpty(); await page.getByText("Saca la cuenta del oxígeno").click(); await page.getByLabel("Litros por minuto").fill("2"); await page.getByLabel("Horas al día").fill("24"); await page.getByLabel("Watts").fill("300"); await page.keyboard.press("Tab"); await expect(page.locator("#cuenta")).toContainText("8.640 litros de oxígeno y 21,6 kWh");
});

test("nada de lo anotado sale del equipo: ni en la dirección, ni en un pedido, ni al compartir", async ({ page, context }) => {
    const pedidos: string[] = []; context.on("request", (r) => pedidos.push(`${r.url()} ${r.postData() ?? ""} ${JSON.stringify(r.headers())}`)); await page.addInitScript(() => { Object.defineProperty(navigator, "share", { value: async (d: ShareData) => { (window as unknown as { va: unknown }).va = d; } }); });
    await page.goto(RUTA); await page.getByRole("button", { name: "Agregar una persona" }).click(); await abreEspecial(page); for (const k of ["Se dializa", "Usa insulina", "Está embarazada"]) await page.getByLabel(k).check(); await page.getByRole("button", { name: "Compartir la página" }).click(); await page.waitForTimeout(600);
    const va = await page.evaluate(() => (window as unknown as { va: ShareData }).va); expect(Object.keys(va).sort()).toEqual(["title", "url"]); expect(new URL(va.url!).pathname + new URL(va.url!).search + new URL(va.url!).hash).toBe(RUTA); expect(new URL(page.url()).search + new URL(page.url()).hash).toBe("");
    expect(pedidos.length).toBeGreaterThan(1); for (const p of pedidos) expect(p).not.toMatch(/insulin|dializ|dialisis|embaraz|personas/i); expect(await context.cookies()).toEqual([]);
    for (const a of await page.locator("a[target=_blank]").all()) { expect(await a.getAttribute("rel")).toBe("noreferrer"); expect(await a.getAttribute("href")).not.toMatch(/insulin|dializ|embaraz/i); }
});

test("borrar deja la página como nueva, y se puede deshacer", async ({ page }) => {
    await con(page, DIFICIL); await page.goto(RUTA); await expect(litros(page)).toContainText("104,5 litros"); await page.getByRole("button", { name: "Borrar lo que anoté" }).click(); await expect(litros(page)).toHaveText("12 litros de agua"); expect(await page.evaluate(() => localStorage.getItem("kit-emergencia"))).toBeNull();
    await page.getByRole("button", { name: "Deshacer el borrado" }).click(); await expect(litros(page)).toContainText("104,5 litros"); expect(await page.evaluate(() => localStorage.getItem("kit-emergencia"))).toContain("dialisis");
    await page.getByRole("button", { name: "Borrar lo que anoté" }).click(); await page.reload(); await expect(litros(page)).toHaveText("12 litros de agua"); await expect(page.getByRole("button", { name: /Borrar|Deshacer/ })).toHaveCount(0);
});

test("quien vuelve no ve la lista de otro ni un salto, y sin almacenamiento la página igual sirve", async ({ page, browser, baseURL }) => {
    await con(page, DIFICIL); await page.addInitScript(() => { const w = window as unknown as { salto: number }; w.salto = 0; new PerformanceObserver((l) => { for (const s of l.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) if (!s.hadRecentInput) w.salto += s.value; }).observe({ type: "layout-shift", buffered: true }); });
    await page.goto(RUTA); await page.reload(); await expect(litros(page)).toContainText("104,5 litros"); await page.waitForTimeout(500); expect(await page.evaluate(() => (window as unknown as { salto: number }).salto)).toBeLessThan(0.02);
    const c = await browser.newContext({ baseURL }), p = await c.newPage(); await p.addInitScript(() => { Object.defineProperty(window, "localStorage", { get() { throw new DOMException("no", "SecurityError"); } }); }); await p.goto(RUTA); await p.getByRole("button", { name: "Agregar una persona" }).click(); await expect(litros(p)).toHaveText("24 litros de agua"); await c.close();
});

test("el recordatorio baja como calendario y la lista se imprime sin botones", async ({ page }) => {
    await con(page, DIFICIL); await page.goto(RUTA); const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Recordármelo en el calendario" }).click()]); expect(d.suggestedFilename()).toBe("cambiar-el-agua.ics");
    const t = await readFile((await d.path())!, "utf8"); expect(t).toMatch(/^BEGIN:VCALENDAR\r\n/); expect(t).toContain("SUMMARY:Cambiar el agua"); expect(t).not.toMatch(/insulin|dializ/i);
    await page.emulateMedia({ media: "print" }); await expect(page.getByText("Para 3 personas, 1 guagua y 1 gato, 3 días.")).toBeVisible(); await expect(page.getByRole("button")).toHaveCount(0); await expect(fila(page, "Agua para beber")).toBeVisible(); await expect(page.locator(".precio").first()).toBeHidden(); await expect(page.locator("#m2")).toBeVisible();
});

test("con una visita a /emergencia, el kit abre sin internet y calcula", async ({ page, context }) => {
    await page.goto("/emergencia"); await expect(page.getByRole("link", { name: /Arma tu kit/ })).toHaveAttribute("href", RUTA); await expect.poll(() => page.evaluate(async () => !!(await caches.match("/emergencia/kit"))), { timeout: 15_000 }).toBe(true); await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 10_000 }).toBe(true); await context.setOffline(true); await page.goto(RUTA); await page.getByRole("button", { name: "Agregar una persona" }).click(); await expect(litros(page)).toHaveText("24 litros de agua"); await page.goto("/emergencia"); await expect(page.locator("summary b").first()).toBeVisible(); await context.setOffline(false);
});

test("con teclado se marca una fila y el foco pasa a la siguiente", async ({ page }) => {
    await page.goto(RUTA); const l = page.locator("#g1 li"); await l.nth(1).locator("input[type=checkbox]").focus(); await page.keyboard.press("Tab"); await page.keyboard.press("Shift+Tab"); const siguiente = await l.nth(2).getAttribute("id"); await page.keyboard.press("Space"); await expect(page.locator("#g0 li")).toHaveCount(1); await expect.poll(() => page.evaluate(() => document.activeElement?.closest("li")?.id)).toBe(siguiente);
    await page.getByRole("button", { name: "Agregar una persona" }).focus(); await page.keyboard.press("Enter"); await page.keyboard.press("Enter"); await expect(litros(page)).toHaveText("36 litros de agua"); await expect(page.getByRole("button", { name: "Agregar una persona" })).toBeFocused(); await page.getByRole("radio", { name: "3 días" }).focus(); await page.keyboard.press("ArrowRight"); await expect(litros(page)).toHaveText("84 litros de agua");
});

for (const ancho of [320, 390, 820, 1280]) test(`a ${ancho} px cabe con una familia difícil, y lo que se toca mide al menos 44`, async ({ page }) => {
    await con(page, DIFICIL); await page.setViewportSize({ width: ancho, height: 800 }); await page.goto(RUTA); await expect(litros(page)).toContainText("104,5 litros"); await abreEspecial(page); await page.locator("#g1 summary").first().click(); await page.getByText("Fuentes y en qué difieren").click(); expect(await desborde(page)).toBeLessThanOrEqual(0);
    expect(await page.locator("button:visible, .boton:visible, summary:visible, .lista>li>label:visible, .opcion:visible, .dias label:visible, .tiendas a:visible, .cab a").evaluateAll((l) => l.filter((x) => { const r = x.getBoundingClientRect(); return r.height < 43.5 || r.width < 43.5; }).map((x) => x.textContent))).toEqual([]);
    expect(await page.locator("body").innerText()).not.toMatch(PROHIBIDAS); await page.addStyleTag({ content: "html{font-size:200%}" }); expect(await desborde(page)).toBeLessThanOrEqual(0);
});
