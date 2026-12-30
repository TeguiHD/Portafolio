import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { NO_BASTA, PROHIBIDAS, SALUD_LEIDA } from "../../src/modules/emergencia/kit/textos";
import { SIN_TOMA } from "../../src/modules/emergencia/kit/vista";

/** /emergencia/kit en pantalla: la lista cambia con la casa, lo que ya está se va al final y nada de lo anotado sale del equipo. */
const RUTA = "/emergencia/kit", DIFICIL = { dias: 3, personas: 3, guaguas: 1, gatos: 1, toma: "hervido", cond: { concentrador: 1, dialisis: 1, insulina: 1 }, oxigeno: { flujo: 2, horas: 24, watts: 300 }, tengo: { agua_beber: 6, linterna: 1 } };
/** Lo mismo sin la parte de salud, mientras no la lea alguien de urgencias; y cuánta agua pide cada casa. */
const CASA = SALUD_LEIDA ? DIFICIL : { ...DIFICIL, toma: "pecho", cond: { cronicos: 1, silla_electrica: 1 }, oxigeno: {} }, AGUA = SALUD_LEIDA ? "104,5 litros" : "41,5 litros";
const conSalud = () => test.skip(!SALUD_LEIDA, "espera a que alguien de urgencias lea esa parte");
const con = (page: Page, e: object) => page.addInitScript((t) => { if (!sessionStorage.getItem("puesto")) { localStorage.setItem("kit-emergencia", t); sessionStorage.setItem("puesto", "1"); } }, JSON.stringify(e));
const fila = (page: Page, nombre: string) => page.locator("#lista li").filter({ has: page.getByText(nombre, { exact: true }) }), litros = (page: Page) => page.locator("#agua .litros"), marcha = (page: Page) => page.locator("#marcha");
/** Los tres momentos. En una pantalla ancha las preguntas están siempre a la vista, y se parte por lo que ya hay. */
const va = (page: Page, a: "Quiénes son" | "Lo que ya tienen" | "Lo que falta") => page.getByRole("navigation", { name: "Pasos" }).getByRole("button", { name: a }).click();
const abre = async (page: Page) => { await page.goto(RUTA); await va(page, "Lo que falta"); };
const abreEspecial = (page: Page) => page.getByText("¿Alguien necesita algo especial?").click(), desborde = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test("sin JavaScript se lee la lista para una persona y tres días", async ({ browser, baseURL }) => {
    const c = await browser.newContext({ javaScriptEnabled: false, baseURL }), page = await c.newPage(); await page.goto(RUTA);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tu kit de emergencia"); await expect(litros(page)).toHaveText("12 litros de agua"); await expect(page.getByText("Para una persona y tres días.")).toBeVisible(); await expect(page.locator("#lista li")).toHaveCount(29);
    await expect(page.getByText("¿Quiénes son?")).toBeHidden(); await expect(page.getByRole("button")).toHaveCount(0); await fila(page, "Agua para beber").locator("summary").click(); await expect(fila(page, "Agua para beber").getByText("Es un piso")).toBeVisible(); await c.close();
});

test("la lista cambia con quienes viven ahí y con los días", async ({ page }) => {
    await abre(page); await expect(litros(page)).toHaveText("12 litros de agua"); await expect(page.getByRole("button", { name: "Quitar una persona" })).toHaveAttribute("aria-disabled", "true");
    await page.getByRole("button", { name: "Agregar una persona" }).click(); await expect(litros(page)).toHaveText("24 litros de agua"); await expect(page.getByRole("status").first()).toContainText("Personas: 2. 24 litros de agua."); await expect(page.getByRole("checkbox", { name: "Agua para beber 12 L", exact: true })).toHaveAccessibleDescription(/^2 bidones de 6 L/); await page.getByText("7 días", { exact: true }).click(); await expect(litros(page)).toHaveText("56 litros de agua");
    await page.getByRole("button", { name: "Agregar una guagua" }).click(); await expect(page.getByText("Falta la de la guagua")).toBeVisible(); 
    if (SALUD_LEIDA) { await page.getByText("Fórmula en polvo, y podemos hervir todo").click(); await expect(litros(page)).toHaveText("224 litros de agua"); await expect(page.getByText("Aprende a darle la fórmula en un vaso chico", { exact: true })).toBeVisible(); }
    else { await page.getByText("Solo pecho", { exact: true }).click(); await expect(page.getByText("Falta la de la guagua")).toHaveCount(0); }
    await page.getByRole("button", { name: "Agregar un gato" }).click(); await expect(fila(page, "Comida de tus animales").locator(".cuanto")).toHaveText("7 días"); await page.getByRole("button", { name: "Quitar un gato" }).click(); await expect(fila(page, "Comida de tus animales")).toHaveCount(0);
});

test("al tocar una fila se marca y se va al final; si la casa crece, vuelve diciendo cuánto falta", async ({ page }) => {
    await abre(page); await expect(marcha(page)).toHaveText("Agua para beber: sin marcar. Faltan 29 cosas."); await fila(page, "Agua para beber").getByText("Agua para beber", { exact: true }).click();
    await expect(page.locator("#g0 li")).toHaveCount(1); await expect(marcha(page)).toHaveText("Agua para beber: alcanza para 3 días. Faltan 28 cosas."); await expect(page.locator("#agua i.si")).toHaveCount(1); await expect(page.locator("#lista ul").first().locator("li").first()).not.toContainText("Agua para beber");
    await page.getByRole("button", { name: "Agregar una persona" }).click(); await expect(page.locator("#g0")).toBeHidden(); await expect(page.locator("#beber")).toContainText("te faltan 6 litros"); await expect(fila(page, "Agua para beber")).toContainText("Tienes 6 L y faltan 6 L"); await expect(marcha(page)).toContainText("alcanza para 1 día.");
    await page.reload(); await expect(litros(page)).toHaveText("24 litros de agua"); await expect(fila(page, "Agua para beber")).toContainText("Tienes 6 L y faltan 6 L");
    // Una parte: el detalle deja anotar cuántos litros hay.
    await fila(page, "Agua para beber").locator("summary").click(); await fila(page, "Agua para beber").getByLabel("¿Tienes una parte?").fill("8"); await page.keyboard.press("Tab"); await expect(fila(page, "Agua para beber")).toContainText("Tienes 8 L y faltan 4 L"); await expect(marcha(page)).toContainText("alcanza para 2 días.");
});

test("quien se dializa no suma agua para beber, y su trámite va antes que las compras", async ({ page }) => {
    conSalud();
    await abre(page); await page.getByRole("button", { name: "Agregar una persona" }).click(); await expect(litros(page)).toHaveText("24 litros de agua"); await abreEspecial(page); await page.getByLabel("Se dializa", { exact: true }).check();
    await expect(litros(page)).toHaveText("18 litros de agua"); await expect(fila(page, "Agua para beber")).toContainText("Sin contar a quien se dializa"); await expect(page.locator("#antes")).toContainText("su centro le dice cuánto"); await expect(page.locator("#antes").getByRole("link", { name: "National Kidney Foundation (EE.UU.)" })).toBeVisible();
    expect(await page.evaluate(() => !!(document.getElementById("antes")!.compareDocumentPosition(document.getElementById("lista")!) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
    await page.getByRole("button", { name: "Agregar una persona" }).last().click(); await expect(litros(page)).toHaveText("12 litros de agua"); await expect(fila(page, "Agua para beber")).toHaveCount(0);
});

test("con concentrador se dice que el kit no alcanza, y la cuenta sale solo con sus datos", async ({ page }) => {
    conSalud();
    await abre(page); await abreEspecial(page); await page.getByLabel("Usa un concentrador de oxígeno").check(); await expect(page.getByText("Este kit no cubre tres días con un concentrador de oxígeno.")).toBeVisible(); await expect(page.locator("#tramites li b")).toHaveText(["Inscribe a quien usa el concentrador como electrodependiente", "Pide un cilindro de respaldo a la empresa de oxígeno"]);
    await expect(page.locator("#cuenta")).toBeEmpty(); await page.getByText("Saca la cuenta del oxígeno").click(); await page.getByLabel("Litros por minuto").fill("2"); await page.getByLabel("Horas al día").fill("24"); await page.getByLabel("Watts").fill("300"); await page.keyboard.press("Tab"); await expect(page.locator("#cuenta")).toContainText("8.640 litros de oxígeno y 21,6 kWh");
});

test("nada de lo anotado sale del equipo: ni en la dirección, ni en un pedido, ni al compartir", async ({ page, context }) => {
    const pedidos: string[] = []; context.on("request", (r) => pedidos.push(`${r.url()} ${r.postData() ?? ""} ${JSON.stringify(r.headers())}`)); await page.addInitScript(() => { Object.defineProperty(navigator, "share", { value: async (d: ShareData) => { (window as unknown as { va: unknown }).va = d; } }); });
    await abre(page); await page.getByRole("button", { name: "Agregar una persona" }).click(); await abreEspecial(page); for (const k of SALUD_LEIDA ? ["Se dializa", "Usa insulina", "Está embarazada"] : ["Toma remedios todos los días", "Está embarazada"]) await page.getByLabel(k, { exact: true }).check(); await page.getByRole("button", { name: "Compartir la página" }).click(); await page.waitForTimeout(600);
    const va = await page.evaluate(() => (window as unknown as { va: ShareData }).va); expect(Object.keys(va).sort()).toEqual(["title", "url"]); expect(new URL(va.url!).pathname + new URL(va.url!).search + new URL(va.url!).hash).toBe(RUTA); expect(new URL(page.url()).search + new URL(page.url()).hash).toBe("");
    expect(pedidos.length).toBeGreaterThan(1); for (const p of pedidos) expect(p).not.toMatch(/insulin|dializ|dialisis|embaraz|personas/i);
    // Los dibujos llegan juntos: pedir uno solo diría qué se anotó.
    expect(new Set(pedidos.map((p) => /escenas\/[\w-]+/.exec(p.split(" ")[0]!)?.[0]).filter((x) => x && /cosas|\/k-/.test(x)))).toEqual(new Set(["escenas/cosas"])); expect(await context.cookies()).toEqual([]);
    for (const a of await page.locator("a[target=_blank]").all()) { expect(await a.getAttribute("rel")).toBe("noreferrer"); expect(await a.getAttribute("href")).not.toMatch(/insulin|dializ|embaraz/i); }
});

test("borrar deja la página como nueva, y se puede deshacer", async ({ page }) => {
    await con(page, CASA); await abre(page); await expect(litros(page)).toContainText(AGUA); await page.getByRole("button", { name: "Borrar lo que anoté" }).click(); await expect(litros(page)).toHaveText("12 litros de agua"); expect(await page.evaluate(() => localStorage.getItem("kit-emergencia"))).toBeNull();
    await page.getByRole("button", { name: "Deshacer el borrado" }).click(); await expect(litros(page)).toContainText(AGUA); expect(await page.evaluate(() => localStorage.getItem("kit-emergencia"))).toContain(SALUD_LEIDA ? "dialisis" : "cronicos");
    await page.getByRole("button", { name: "Borrar lo que anoté" }).click(); await page.reload(); await expect(litros(page)).toHaveText("12 litros de agua"); await expect(page.getByRole("button", { name: /Borrar|Deshacer/ })).toHaveCount(0);
});

test("quien vuelve no ve la lista de otro ni un salto, y sin almacenamiento la página igual sirve", async ({ page, browser, baseURL }) => {
    await con(page, CASA); await page.addInitScript(() => { const w = window as unknown as { salto: number }; w.salto = 0; new PerformanceObserver((l) => { for (const s of l.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) if (!s.hadRecentInput) w.salto += s.value; }).observe({ type: "layout-shift", buffered: true }); });
    await abre(page); await page.reload(); await expect(litros(page)).toContainText(AGUA); await page.waitForTimeout(500); expect(await page.evaluate(() => (window as unknown as { salto: number }).salto)).toBeLessThan(0.02);
    const c = await browser.newContext({ baseURL }), p = await c.newPage(); await p.addInitScript(() => { Object.defineProperty(window, "localStorage", { get() { throw new DOMException("no", "SecurityError"); } }); }); await abre(p); await p.getByRole("button", { name: "Agregar una persona" }).click(); await expect(litros(p)).toHaveText("24 litros de agua");
    // Y lo dice antes de que alguien arme su lista entera y la pierda.
    await abreEspecial(p); await expect(p.getByText("al cerrar se pierde")).toBeVisible(); await expect(p.getByText("Queda solo en este equipo")).toHaveCount(0); await va(p, "Lo que ya tienen"); await expect(p.locator("#solo")).toContainText("Este navegador no deja guardar lo que marques"); await expect(p.locator("#solo")).toBeVisible(); await c.close();
});

test("el recordatorio baja como calendario y la lista se imprime sin botones", async ({ page }) => {
    await con(page, CASA); await abre(page); const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Recordármelo en el calendario" }).click()]); expect(d.suggestedFilename()).toBe("cambiar-el-agua.ics");
    const t = await readFile((await d.path())!, "utf8"); expect(t).toMatch(/^BEGIN:VCALENDAR\r\n/); expect(t).toContain("SUMMARY:Cambiar el agua"); expect(t).not.toMatch(/insulin|dializ/i);
    await page.emulateMedia({ media: "print" }); await expect(page.getByText("Para 3 personas, 1 guagua y 1 gato, 3 días.")).toBeVisible(); await expect(page.getByRole("button")).toHaveCount(0); await expect(fila(page, "Agua para beber")).toBeVisible(); await expect(page.locator(".precio").first()).toBeHidden(); await expect(page.locator("#m2")).toBeVisible();
    // Lo que hace falta leer cuando no hay teléfono, sin tiendas ni enlaces; el resto de los detalles no sale.
    for (const t of ["10 gotas por litro", ...(SALUD_LEIDA ? ["No juntes agua para que tome más", "congelada no sirve", "Usa la medida exacta del envase", "Su cilindro de oxígeno portátil"] : [NO_BASTA])]) await expect(page.getByText(t).filter({ visible: true }).first(), t).toBeVisible(); await expect(page.locator(".tiendas:visible, .lista .fuente:visible, .parte:visible")).toHaveCount(0); await expect(page.getByText("Mejor una frontal")).toBeHidden();
});

test("el papel dice que falta la comida de la guagua si no se contestó qué toma", async ({ page }) => {
    await con(page, { personas: 2, guaguas: 1 }); await abre(page); await expect(marcha(page)).toContainText("sin contar el agua y la comida de la guagua"); await page.emulateMedia({ media: "print" }); await expect(page.locator("#papel")).toHaveText(`Para 2 personas y 1 guagua, 3 días. ${SIN_TOMA}`); await expect(page.locator("#papel")).toBeVisible();
});

test("con una visita a /emergencia, el kit abre sin internet y calcula", async ({ page, context }) => {
    await page.goto("/emergencia"); await expect(page.getByRole("link", { name: /Arma tu kit/ })).toHaveAttribute("href", RUTA); await expect.poll(() => page.evaluate(async () => !!(await caches.match("/emergencia/kit"))), { timeout: 15_000 }).toBe(true); await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 10_000 }).toBe(true); await context.setOffline(true); await abre(page); await page.getByRole("button", { name: "Agregar una persona" }).click(); await expect(litros(page)).toHaveText("24 litros de agua"); await page.goto("/emergencia"); await expect(page.locator(".que a").first()).toBeVisible(); await context.setOffline(false);
});

test("en el teléfono se ve un momento a la vez: quiénes son, lo que ya tienen y lo que falta", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 }); await page.goto(RUTA); const pasos = page.getByRole("navigation", { name: "Pasos" }), tienes = page.locator("#tienes"), lista = page.locator("#lista");
    await expect(page.getByRole("heading", { name: "¿Quiénes son?" })).toBeVisible(); await expect(tienes).toBeHidden(); await expect(lista).toBeHidden(); await page.getByRole("button", { name: "Agregar una persona" }).click(); await expect(pasos.getByRole("button", { name: /^Quiénes son/ })).toHaveText("Quiénes son2 personas");
    await page.getByRole("button", { name: "Ver qué ya tienen" }).click(); await expect(tienes.getByRole("heading", { level: 2 })).toBeFocused(); await expect(tienes.getByRole("heading", { level: 2 })).toBeInViewport(); await expect(page.locator(".casa")).toBeHidden(); await expect(pasos.locator("[aria-current=step]")).toHaveText(/^Lo que ya tienen/);
    const linterna = tienes.getByRole("button", { name: /^Linterna/ }); await linterna.click(); await expect(linterna).toHaveAttribute("aria-pressed", "true"); await tienes.getByRole("button", { name: /^Agua para beber/ }).click(); await tienes.getByRole("button", { name: /^Radio/ }).click(); await tienes.getByRole("button", { name: /^Radio/ }).click();
    await expect(pasos.locator("[aria-current=step] span")).toHaveText("2 de 29"); await expect(page.getByRole("status").first()).toContainText("falta"); await page.getByRole("button", { name: "Ver lo que falta" }).click(); await expect(lista.getByRole("heading", { level: 2 })).toBeInViewport(); await expect(tienes).toBeHidden(); await expect(page.locator("#g0 li")).toHaveCount(2); await expect(marcha(page)).toContainText("Faltan 27 cosas");
    // Quien vuelve viene a ver qué le falta; si la casa crece, el agua que tenía ya no alcanza y se dice.
    await page.reload(); await expect(lista).toBeVisible(); await va(page, "Quiénes son"); await page.getByRole("button", { name: "Agregar una persona" }).click(); await va(page, "Lo que ya tienen"); await expect(tienes.getByRole("button", { name: /^Agua para beber/ })).toHaveAttribute("aria-pressed", "false"); await expect(linterna).toHaveAttribute("aria-pressed", "true");
});

test("con teclado se marca una fila y el foco pasa a la siguiente", async ({ page }) => {
    await abre(page); const l = page.locator("#g1 li"); await l.nth(1).locator("input[type=checkbox]").focus(); await page.keyboard.press("Tab"); await page.keyboard.press("Shift+Tab"); const siguiente = await l.nth(2).getAttribute("id"); await page.keyboard.press("Space"); await expect(page.locator("#g0 li")).toHaveCount(1); await expect.poll(() => page.evaluate(() => document.activeElement?.closest("li")?.id)).toBe(siguiente);
    await page.getByRole("button", { name: "Agregar una persona" }).focus(); await page.keyboard.press("Enter"); await page.keyboard.press("Enter"); await expect(litros(page)).toHaveText("36 litros de agua"); await expect(page.getByRole("button", { name: "Agregar una persona" })).toBeFocused(); await page.getByRole("radio", { name: "3 días" }).focus(); await page.keyboard.press("ArrowRight"); await expect(litros(page)).toHaveText("84 litros de agua");
});

/** Lo que se toca y mide menos de 44 píxeles por algún lado. */
const chicos = (page: Page) => page.locator("button:visible, .boton:visible, summary:visible, .lista>li>label:visible, .opcion:visible, .dias label:visible, .tiendas a:visible, .sernac a:visible, .citas a:visible, .texto:visible, .cab a").evaluateAll((l) => l.filter((x) => { const r = x.getBoundingClientRect(); return r.height < 43.5 || r.width < 43.5; }).map((x) => x.textContent));
for (const ancho of [320, 390, 820, 1280]) test(`a ${ancho} px cabe con una familia difícil, y lo que se toca mide al menos 44`, async ({ page }) => {
    await con(page, CASA); await page.setViewportSize({ width: ancho, height: 800 }); await page.goto(RUTA); await expect(litros(page)).toContainText(AGUA); if (ancho < 1000) await va(page, "Quiénes son"); await abreEspecial(page); expect(await desborde(page)).toBeLessThanOrEqual(0); expect(await chicos(page)).toEqual([]); await va(page, "Lo que ya tienen"); expect(await desborde(page)).toBeLessThanOrEqual(0); expect(await chicos(page)).toEqual([]); await va(page, "Lo que falta"); await page.locator("#g1 summary").first().click(); await page.getByText("Fuentes y en qué difieren").click(); expect(await desborde(page)).toBeLessThanOrEqual(0);
    expect(await chicos(page)).toEqual([]);
    expect(await page.locator("body").innerText()).not.toMatch(PROHIBIDAS); await page.addStyleTag({ content: "html{font-size:200%}" }); expect(await desborde(page)).toBeLessThanOrEqual(0);
});

/** Toca o hace clic en un punto fijo de la pantalla, como una persona: sin buscar de nuevo la fila. */
const contextoDe = (ancho: number, baseURL?: string) => ({ baseURL, viewport: { width: ancho, height: 844 }, hasTouch: ancho < 1000, isMobile: ancho < 1000 });
const toca = (page: Page, ancho: number, x: number, y: number) => (ancho < 1000 ? page.touchscreen.tap(x, y) : page.mouse.click(x, y)), marcadas = (page: Page) => page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("kit-emergencia") ?? "{}").tengo ?? {}).sort());
for (const ancho of [320, 390, 1280]) test(`a ${ancho} px, marcar una fila no mueve la pantalla ni la fila que sigue`, async ({ browser, baseURL }) => {
    const c = await browser.newContext(contextoDe(ancho, baseURL)), page = await c.newPage(); await abre(page); await expect(page.locator("html")).toHaveClass(/listo/); await page.locator("#lista").evaluate((x) => x.scrollIntoView()); await page.waitForTimeout(300);
    const l = page.locator("#g1 li"), sigue = page.locator(`#${await l.nth(1).getAttribute("id")}`), antes = (await sigue.boundingBox())!.y, a = (await l.first().boundingBox())!; await toca(page, ancho, a.x + 60, a.y + 24);
    for (const ms of [50, 400, 2200]) { await page.waitForTimeout(ms); expect(Math.abs((await sigue.boundingBox())!.y - antes), `${ms} ms después`).toBeLessThanOrEqual(1.5); } await expect(page.locator("#g0 li")).toHaveCount(1); await c.close();
});

for (const cada of [250, 600]) test(`tocando cuatro filas seguidas, una cada ${cada} ms, se marcan esas cuatro`, async ({ browser, baseURL }) => {
    const c = await browser.newContext(contextoDe(390, baseURL)), page = await c.newPage(); await abre(page); await expect(page.locator("html")).toHaveClass(/listo/); await page.locator("#g1").evaluate((x) => x.scrollIntoView()); await page.waitForTimeout(300);
    const puntos = await page.locator("#g1 li").evaluateAll((l) => l.slice(0, 4).map((x) => { const r = x.getBoundingClientRect(); return [r.x + 60, r.y + 24] as const; })); for (const [x, y] of puntos) { await page.touchscreen.tap(x, y); await page.waitForTimeout(cada); }
    expect(await marcadas(page)).toEqual(["agua_beber", "comida_cereales", "comida_fruta", "comida_proteina"]); await expect(page.locator("#g0 li")).toHaveCount(4); expect(await marcadas(page)).toHaveLength(4); await c.close();
});

test("en computador, la pregunta por lo especial se alcanza a ver aunque la columna no quepa", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 650 }); await abre(page); const p = page.locator(".especial>summary"); await p.evaluate((x) => x.scrollIntoView({ block: "center" })); await expect(p).toBeInViewport({ ratio: 1 }); await page.evaluate(() => scrollTo(0, 0)); await page.getByRole("button", { name: "Agregar una guagua" }).click(); await p.evaluate((x) => x.scrollIntoView({ block: "center" })); await expect(p).toBeInViewport({ ratio: 1 });
    await p.focus(); await page.keyboard.press("Enter"); await page.keyboard.press("Tab"); await expect(page.locator(":focus")).toBeInViewport({ ratio: 1 });
    // Si cabe entera, acompaña a la lista.
    await page.setViewportSize({ width: 1366, height: 1300 }); await abre(page); await page.reload(); await page.getByRole("button", { name: "Quitar una guagua" }).click(); await page.mouse.wheel(0, 1500); await expect.poll(async () => Math.round((await page.locator(".casa").boundingBox())!.y)).toBe(20);
});

test("con mala señal, lo que se toca antes de que llegue el programa no se pierde", async ({ page }) => {
    let suelta = () => {}; const llega = new Promise<void>((r) => { suelta = r; }); await page.route(/\/emergencia\/kit\.js/, async (r) => { await llega; await r.continue(); }); await page.goto(RUTA, { waitUntil: "commit" }); await page.getByRole("button", { name: /^Frazada/ }).click(); await va(page, "Lo que falta");
    const mas = page.getByRole("button", { name: "Agregar una persona" }); await mas.click(); await mas.click(); await expect(mas.locator("xpath=..").locator("b")).toHaveText("3"); await page.getByRole("checkbox", { name: "Linterna 1", exact: true }).check(); suelta();
    await expect(litros(page)).toHaveText("36 litros de agua"); await expect(marcha(page)).toContainText("sin marcar"); expect(await marcadas(page)).toEqual(["frazada", "linterna"]); await expect(page.locator("#lista")).toBeVisible(); await expect(fila(page, "Linterna").getByRole("checkbox")).toBeChecked();
});

test("si el programa no llega, a los ocho segundos se lee la lista base", async ({ page }) => {
    await page.clock.install(); await page.route(/\/emergencia\/kit\.js/, () => {}); await page.goto(RUTA, { waitUntil: "commit" }); await expect(page.getByRole("button", { name: "Agregar una persona" })).toBeVisible(); await page.clock.fastForward(8500); await expect(page.getByText("Para una persona y tres días.")).toBeVisible(); await expect(page.getByRole("button", { name: "Agregar una persona" })).toBeHidden(); await page.unrouteAll({ behavior: "ignoreErrors" });
    // Si se sabe antes que no va a llegar (la copia de respaldo no trae el programa), no se espera.
    await page.route(/\/emergencia\/kit\.js/, (r) => r.fulfill({ status: 530 })); await page.reload(); await expect(page.getByText("Para una persona y tres días.")).toBeVisible(); await expect(page.getByRole("button")).toHaveCount(0);
});

test("los números del oxígeno: con punto de miles valen miles, y uno que no calza no se cambia ni se usa", async ({ page }) => {
    conSalud();
    await abre(page); await abreEspecial(page); await page.getByLabel("Usa un concentrador de oxígeno").check(); await page.getByText("Saca la cuenta del oxígeno").click(); const flujo = page.getByLabel("Litros por minuto"), horas = page.getByLabel("Horas al día"), watts = page.getByLabel("Watts"), cuenta = page.locator("#cuenta");
    await horas.fill("24"); await watts.fill("1.200"); await page.keyboard.press("Tab"); await expect(cuenta).toContainText("86,4 kWh"); await expect(watts).toHaveValue("1.200"); await page.reload(); await va(page, "Lo que falta"); await expect(watts).toHaveValue("1.200"); await abreEspecial(page); await page.getByText("Saca la cuenta del oxígeno").click(); await watts.fill("1.250"); await page.keyboard.press("Tab"); await expect(cuenta).toContainText("90 kWh"); await expect(cuenta).not.toContainText("litros");
    await flujo.fill("20"); await page.keyboard.press("Tab"); await expect(flujo).toHaveValue("20"); await expect(flujo).toHaveAccessibleDescription("Revisa ese número: aquí va hasta 15."); await expect(flujo).toHaveAttribute("aria-invalid", "true"); await expect(page.locator("#voz")).toHaveText("Litros por minuto que le indicaron Revisa ese número: aquí va hasta 15."); await expect(cuenta).not.toContainText("litros"); await flujo.fill("2"); await page.keyboard.press("Tab"); await expect(cuenta).toContainText("8.640 litros"); await expect(flujo).not.toHaveAttribute("aria-invalid"); await expect(page.locator("#flujom")).toBeHidden();
    // Al quitar el oxígeno no queda guardado.
    await page.locator("#tramites input").first().check(); await page.getByLabel("Usa un concentrador de oxígeno").uncheck(); expect(await page.evaluate(() => JSON.parse(localStorage.getItem("kit-emergencia")!))).toMatchObject({ cond: {}, oxigeno: {}, tengo: {} });
});

test("lo que se escribe en «¿Tienes una parte?» se guarda sin salir del campo, y acepta «6 litros»", async ({ page }) => {
    await con(page, { personas: 2 }); await abre(page); const f = fila(page, "Agua para beber"), campo = f.getByLabel("¿Tienes una parte?"); await f.locator("summary").click(); await campo.fill("8"); await expect(f).toContainText("Tienes 8 L y faltan 4 L"); await expect(campo).toBeFocused(); await page.reload(); await expect(f).toContainText("Tienes 8 L y faltan 4 L");
    await f.locator("summary").click(); await campo.fill("6 litros"); await page.keyboard.press("Tab"); await expect(f).toContainText("Tienes 6 L y faltan 6 L"); await campo.fill("seis"); await page.keyboard.press("Tab"); await expect(campo).toHaveValue("seis"); await expect(campo).toHaveAccessibleDescription("Escribe solo cuántos litros.");
});

test("deshacer el borrado queda a la vista, dura veinte segundos y no espera a que la persona vuelva", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 }); await page.clock.install(); await con(page, CASA); await abre(page); await expect(litros(page)).toContainText(AGUA); const borra = page.locator("#borrar"); await borra.scrollIntoViewIfNeeded(); await borra.click(); await expect(borra).toHaveText("Deshacer el borrado"); await expect(borra).toBeInViewport({ ratio: 1 });
    await page.clock.runFor(19_000); await expect(borra).toBeVisible(); await page.clock.runFor(2000); await expect(borra).toBeHidden(); await expect(page.locator("#tramites li")).toHaveCount(0); expect(await page.evaluate(() => localStorage.getItem("kit-emergencia"))).toBeNull();
    // Y al dejar la página, aunque no hayan pasado.
    await va(page, "Quiénes son"); await page.getByRole("button", { name: "Agregar un gato" }).click(); await va(page, "Lo que falta"); await borra.click(); await expect(borra).toHaveText("Deshacer el borrado"); await page.evaluate(() => { Object.defineProperty(document, "hidden", { value: true, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); }); await expect(borra).toBeHidden();
});

test("al marcar una condición se ve ahí mismo qué cambió, y se puede borrar sin ir al final", async ({ page }) => {
    conSalud();
    await page.setViewportSize({ width: 390, height: 844 }); await abre(page); await abreEspecial(page); await expect(page.getByText("quien lo use puede verlo")).toBeVisible(); await page.getByLabel("Usa un concentrador de oxígeno").check(); const ver = page.getByRole("button", { name: "Ver 2 trámites" }); await expect(ver).toBeInViewport({ ratio: 1 }); await expect(page.locator("#sigue").getByRole("button", { name: "Borrar lo que anoté" })).toBeInViewport({ ratio: 1 });
    await ver.click(); await expect(page.getByRole("heading", { name: "Antes de comprar" })).toBeInViewport(); expect(new URL(page.url()).hash).toBe(""); await expect(page.locator("#alcanza")).toContainText("inscribir a quien lo usa como electrodependiente"); await expect(marcha(page)).toContainText("y 2 trámites");
});

test("quien se dializa y además marca otra dieta: se pregunta si es otra persona", async ({ page }) => {
    conSalud();
    await con(page, { personas: 2, cond: { dialisis: 1 } }); await abre(page); await abreEspecial(page); const pregunta = page.getByLabel("Es otra persona, no la que se dializa"); await expect(pregunta).toBeHidden(); await page.getByLabel("No puede comer de todo: celiaquía, alergia u otra dieta").check(); await expect(pregunta).toBeVisible(); await expect(pregunta).not.toBeChecked(); await expect(fila(page, "Verduras y legumbres en conserva").locator(".cuanto")).toHaveText("1,2 kg"); await expect(fila(page, "Comida apta para su dieta")).toHaveCount(0);
    await pregunta.check(); await expect(fila(page, "Comida apta para su dieta")).toHaveCount(1); await expect(fila(page, "Verduras y legumbres en conserva")).toHaveCount(0);
});

test("a 320 px, marcar una condición no empuja a las de abajo", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 }); await con(page, { personas: 3 }); await page.goto(RUTA); await abreEspecial(page); const sigue = page.getByLabel(SALUD_LEIDA ? "Usa un concentrador de oxígeno" : "Tiene una alergia grave"), sube = async () => (await sigue.boundingBox())!.y - (await page.locator("#c0").boundingBox())!.y, antes = await sube(); await page.getByLabel(SALUD_LEIDA ? "Se dializa" : "Toma remedios todos los días", { exact: true }).check(); await expect(page.locator("#marcadas")).toHaveText("1 anotada"); expect(Math.abs((await sube()) - antes)).toBeLessThanOrEqual(1);
});

test("con teclado, al terminar un grupo el foco pasa al siguiente y nada se desmarca", async ({ page }) => {
    await abre(page); const n = await page.locator("#g1 li").count(); await page.locator("#g1 li input[type=checkbox]").first().focus(); await page.keyboard.press("Tab"); await page.keyboard.press("Shift+Tab");
    for (let i = 1; i <= n + 2; i++) { await page.keyboard.press("Space"); await expect(page.locator("#g0 li")).toHaveCount(i); await expect(page.locator(":focus")).toBeInViewport({ ratio: 1 }); } await expect(page.locator("#g1")).toBeHidden(); expect(await page.evaluate(() => document.activeElement?.closest("div[id]")?.id)).toBe("g2");
});

test("el círculo elegido se nota también con los colores del sistema", async ({ page }) => {
    await page.emulateMedia({ forcedColors: "active" }); await con(page, { personas: 2, guaguas: 1, toma: SALUD_LEIDA ? "hervido" : "pecho" }); await abre(page); const punto = (v: string) => page.locator(`[name=toma][value="${v}"]`).evaluate((x) => { const s = getComputedStyle(x, "::before"); return `${s.scale} ${s.backgroundColor}`; }); await expect.poll(() => punto(SALUD_LEIDA ? "hervido" : "pecho")).toMatch(/^1 rgb/); expect(await punto(SALUD_LEIDA ? "pecho" : "")).toMatch(/^0 /);
});

test("con letra al doble, la barra de abajo no se come la pantalla ni tapa lo que tiene el foco", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 }); await con(page, CASA); await abre(page); await page.addStyleTag({ content: "html{font-size:200%}" }); await expect(marcha(page)).toHaveCSS("position", "static"); await page.locator("#g1 li input[type=checkbox]").first().focus();
    // Al girar, la barra vuelve a pegarse: el espacio que se le reserva cambia en ese mismo momento.
    await page.setViewportSize({ width: 390, height: 844 }); await expect(marcha(page)).toHaveCSS("position", "sticky"); for (let i = 0; i < 14; i++) { await page.keyboard.press("Tab"); expect(await page.evaluate(() => { const m = document.getElementById("marcha")!, r = document.activeElement!.getBoundingClientRect(), b = m.getBoundingClientRect(); return document.activeElement!.closest("#lista") && getComputedStyle(m).position === "sticky" && r.bottom > b.top + 1 && r.top < b.bottom; }), `salto ${i + 1}`).toBeFalsy(); }
});

test("al girar el teléfono con letra al doble, lo que tenía el foco no queda debajo de la barra", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 }); await con(page, CASA); await abre(page); await page.addStyleTag({ content: "html{font-size:200%}" }); await expect(marcha(page)).toHaveCSS("position", "static");
    // El foco parte pegado al borde de abajo de la pantalla que viene: ahí caería la barra.
    await page.locator("#g1 li input[type=checkbox]").nth(2).focus(); await page.evaluate(() => window.scrollBy({ top: document.activeElement!.getBoundingClientRect().bottom - 560, behavior: "instant" }));
    await page.setViewportSize({ width: 390, height: 844 }); await expect(marcha(page)).toHaveCSS("position", "sticky");
    await page.evaluate(() => window.scrollBy({ top: document.activeElement!.getBoundingClientRect().bottom - 840, behavior: "instant" }));
    await page.setViewportSize({ width: 320, height: 568 }); await expect(marcha(page)).toHaveCSS("position", "static"); await page.setViewportSize({ width: 390, height: 844 }); await expect(marcha(page)).toHaveCSS("position", "sticky");
    expect(await page.evaluate(() => document.activeElement!.getBoundingClientRect().bottom <= document.getElementById("marcha")!.getBoundingClientRect().top + 1)).toBe(true);
});
