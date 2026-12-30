import { createServer, request as pedir } from "node:http";
import type { AddressInfo } from "node:net";
import { expect, test, type Page } from "@playwright/test";
import { OFICIALES } from "../../src/modules/manual/oficial";
import { PARA_APRENDER, SALIERON } from "../../src/modules/manual/tipos";

/** /manual en pantalla: se lee sin JavaScript, busca sin mandar nada a ninguna parte y sigue entero cuando se corta la red. */
const desborde = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), COPIADAS = new Set(OFICIALES.map((o) => `/manual/${o.id}`));
/** Todo lo que lleva el índice, una vez cada una: la misma ficha puede estar en dos situaciones. */
const rutasDe = (page: Page) => page.locator('.guia .lleva a[href^="/manual/"], #aprender + div a').evaluateAll((l) => [...new Set(l.map((a) => (a as HTMLAnchorElement).pathname))]);
/** Las escritas aquí; las de salud son texto copiado y tienen su propia forma. */
const fichas = async (page: Page) => { const l = await page.locator('.guia .lleva a[href^="/manual/"]').evaluateAll((l) => l.map((a) => [(a as HTMLAnchorElement).pathname, a.querySelector("b")!.textContent!] as const)); return [...new Map(l)].filter(([r]) => !COPIADAS.has(r)); };
async function conCorte(destino: string) {
    const { hostname, port, host } = new URL(destino), s = createServer((q, r) => { const ida = pedir({ hostname, port, path: q.url, method: q.method, headers: { ...q.headers, host } }, (v) => { r.writeHead(v.statusCode ?? 502, v.headers); v.pipe(r); }); ida.on("error", () => r.destroy()); q.pipe(ida); });
    await new Promise<void>((listo) => s.listen(0, "127.0.0.1", listo)); return { origen: `http://localhost:${(s.address() as AddressInfo).port}`, cortar: () => { s.close(); s.closeAllConnections(); } };
}
test.beforeEach(async ({ request }) => { const r = await request.get("/manual"); test.skip(!/<a href="\/manual\/(?!completo)/.test(await r.text()), "Todavía no hay fichas publicadas."); });

test("sin JavaScript se llega a una ficha y se lee entera", async ({ browser, baseURL }) => {
    const c = await browser.newContext({ javaScriptEnabled: false, baseURL }), page = await c.newPage(); await page.goto("/manual"); await expect(page.getByRole("searchbox")).toBeHidden();
    await page.getByRole("link", { name: "No hay luz" }).click(); await expect(page.locator("#entradas")).toBeHidden(); await page.locator("#luz").getByRole("link", { name: "La comida cuando no hay luz" }).click(); await expect(page.getByRole("heading", { level: 1 })).toBeVisible(); expect(await page.locator(".pasos li").count()).toBeGreaterThanOrEqual(3);
    await page.getByText("De dónde sale").click(); await expect(page.locator(".citas a").first()).toHaveAttribute("href", /^https:/); await c.close();
});
test("el buscador encuentra cada ficha por su título y no manda lo escrito", async ({ page }) => {
    const pedidos: string[] = []; await page.goto("/manual"); await expect(page.locator("#guardado")).toContainText("abre sin internet", { timeout: 30_000 });
    page.on("request", (r) => pedidos.push(r.url())); const q = page.getByRole("searchbox", { name: "¿Qué está pasando?" });
    for (const [, t] of await fichas(page)) { await q.fill(t); await expect(page.locator("#salida .lleva b").filter({ hasText: t })).toHaveCount(1); await expect(page.locator("#salida > p").first(), "ofrece, no asegura").toHaveText(/^(Lo más cercano|Para leer con tiempo|Llama|También se parece):$|^¿Alguien está en peligro/); }
    await q.fill("no respira"); await expect(page.locator("#salida a").first(), "sin ficha publicada, el teléfono").toHaveAttribute("href", "tel:131");
    await q.fill("resultado del partido de ayer"); await expect(page.locator("#salida")).toContainText("El manual no trata eso"); await expect(page.locator('#telefonos + ul a[href="tel:131"]')).toBeVisible(); await expect(page.locator("#entradas")).toBeHidden();
    await q.fill(""); await expect(page.locator("#entradas")).toBeVisible(); expect(pedidos).toEqual([]);
});
test("lo que se lee con tiempo va aparte: en su lista, y en el buscador después de lo urgente", async ({ page }) => {
    await page.goto("/manual"); const lista = page.locator("#aprender + div"), q = page.getByRole("searchbox"), salida = page.locator("#salida"); await expect(page.locator("#guardado")).toContainText("abre sin internet", { timeout: 30_000 });
    await expect(lista.locator("details")).toHaveCount(PARA_APRENDER.length); expect(await lista.locator("a").count()).toBeGreaterThan(30); await lista.getByText("Entender cómo funciona").click(); await expect(lista.getByRole("link", { name: "El eco y el radar" })).toBeVisible();
    await q.fill("cómo funciona un radar"); await expect(salida).toContainText("Para leer con tiempo:"); await expect(salida.locator('a[href="/manual/radar"]')).toBeVisible();
    await q.fill("mi hijo se tragó una pila del radar"); await expect(salida.locator("a").first()).toHaveAttribute("href", "tel:131"); await expect(salida).not.toContainText("Para aprender"); expect(await desborde(page)).toBeLessThanOrEqual(0);
});
test("las fichas que explican algo no llevan la barra para llamar, y las demás sí", async ({ request }) => {
    const hoja = async (id: string) => (await request.get(`/manual/${id}`)).text();
    for (const id of ["volar", "radar", "aprender-solo", "motor"]) expect(await hoja(id), id).not.toContain('class="llama"');
    for (const id of ["terremoto-y-tsunami", "metales", "repartir", "sembrar"]) expect(await hoja(id), id).toContain('class="llama"');
});
test("con mala señal, mientras no llega todo el buscador, contesta igual y no dice que el manual no lo trata", async ({ page }) => {
    await page.route("**/emergencia/pesos.json*", (r) => r.abort()); await page.goto("/manual"); const q = page.getByRole("searchbox"), salida = page.locator("#salida"), primero = salida.locator("a").first();
    for (const [t, a] of [["huele a gas", "tel:132"], ["no respira", "tel:131"], ["se tragó una pila", "tel:131"], ["le explotó el celular en la mano", "tel:131"], ["hay fuego cerca", "/emergencia#incendio"], ["me está pegando mi marido", "tel:133"]] as const) { await q.fill(t); await expect(primero, t).toHaveAttribute("href", a); await expect(salida, t).not.toContainText("no trata eso"); await expect(page.locator("#entradas"), t).toBeVisible(); }
    await q.fill("jajaja"); await expect(salida).toHaveText("Si es urgente, llama."); await expect(page.locator("#entradas")).toBeVisible();
});
test("cuando llega el resto del buscador, la respuesta se rehace sola y quien estaba en un enlace no pierde su lugar", async ({ page }) => {
    let suelta = () => {}; const espera = new Promise<void>((listo) => { suelta = listo; }); await page.route("**/emergencia/pesos.json*", async (r) => { await espera; await r.continue(); });
    await page.goto("/manual"); const q = page.getByRole("searchbox"), primero = page.locator("#salida a").first(); await q.fill("no respira"); await q.press("Enter"); await expect(primero).toBeFocused(); await expect(page.locator("#entradas")).toBeVisible();
    suelta(); await expect(page.locator("#entradas")).toBeHidden(); await expect(primero).toBeFocused(); await expect(primero).toHaveAttribute("href", "tel:131");
});
test("lo escrito no queda en la dirección, ni si se envía antes de que el programa cargue", async ({ page }) => {
    await page.route("**/emergencia/manual.js*", (r) => r.abort()); await page.goto("/manual"); const q = page.getByRole("searchbox"); await q.fill("me quiero morir"); await q.press("Enter"); await page.waitForTimeout(500); expect(page.url()).not.toMatch(/morir|q=/);
    await page.unroute("**/emergencia/manual.js*"); await page.goto("/manual"); await q.fill("me quiero morir"); await q.press("Enter"); await expect(page.locator("#salida a").first()).toHaveAttribute("href", "tel:*4141"); expect(new URL(page.url()).search).toBe("");
});
test("con una visita queda entero en el equipo: sin red abre cualquier ficha", async ({ page, baseURL }) => {
    test.skip(!baseURL?.startsWith("http://"), "Necesita un servidor local."); const { origen, cortar } = await conCorte(baseURL!);
    await page.goto(`${origen}/manual`); await expect(page.locator("#guardado")).toContainText("abre sin internet", { timeout: 30_000 }); const rutas = await rutasDe(page);
    cortar(); for (const r of [...rutas, "/manual/completo", "/manual"]) { await page.goto(origen + r); await expect(page.getByRole("heading", { level: 1 }), r).toBeVisible(); }
    await page.getByRole("searchbox").fill("agua"); await expect(page.locator("#salida")).not.toBeEmpty();
    await page.goto(`${origen}/manual/nudos`); await page.getByRole("link", { name: "Unir dos cuerdas" }).click(); await expect(page.locator("button.nudo:visible").first(), "también quedó lo que mueve los dibujos").toBeVisible();
});
test("los nudos: se elige por lo que hay que hacer, y cada paso trae su dibujo sin JavaScript", async ({ browser, baseURL }) => {
    const c = await browser.newContext({ javaScriptEnabled: false, baseURL, viewport: { width: 390, height: 844 } }), page = await c.newPage(); await page.goto("/manual/nudos"); const l = page.getByRole("navigation", { name: "¿Qué necesitas hacer?" }).getByRole("link"); await expect(l).toHaveCount(10); await expect(page.locator(".guia:visible")).toHaveCount(0);
    for (let i = 0; i < 10; i++) { await l.nth(i).click(); const g = page.locator(".guia:visible"); await expect(g).toHaveCount(1); await expect(l.first()).toBeHidden(); const n = await g.locator(".pasos > li").count(); expect(n).toBeGreaterThanOrEqual(2); await expect(g.locator(".pasos .nudo svg:visible, .pasos img:visible")).toHaveCount(n); expect(await desborde(page)).toBeLessThanOrEqual(0); await g.getByRole("link", { name: "Todos los nudos" }).click(); await expect(l.first()).toBeVisible(); }
    await expect(page.locator("button.nudo")).toHaveCount(0); await c.close();
});
test("al tocar un paso la cuerda se mueve y termina en ese mismo dibujo; arrastrada se ve de lado", async ({ page, browser, baseURL }) => {
    const lazo = "/manual/nudos#para-hacer-un-lazo-que-no-corre-as-de-gu", alto = (p: Page) => p.evaluate(() => document.documentElement.scrollHeight), c = await browser.newContext({ javaScriptEnabled: false, baseURL }), sin = await c.newPage(); await sin.goto(lazo); await expect(sin.locator(".guia:visible")).toHaveCount(1);
    await page.goto(lazo); const b = page.getByRole("button", { name: "Ver el paso 4 en movimiento" }), dibujo = () => b.locator("svg").innerHTML(); await expect(b).toBeVisible();
    expect(await alto(page), "poner los botones no mueve la página").toBe(await alto(sin)); await c.close();
    const quieto = await dibujo(); await b.click(); await expect.poll(dibujo).not.toBe(quieto); await expect.poll(dibujo, { timeout: 9_000 }).toBe(quieto);
    // Arrastrado se ve de lado. Al soltarlo vuelve al frente, y soltar no cuenta como tocar.
    const r = (await b.boundingBox())!, x = r.x + r.width / 2, y = r.y + r.height / 2; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 60, y, { steps: 6 }); expect(await dibujo()).not.toBe(quieto);
    await page.mouse.up(); await expect.poll(dibujo).toBe(quieto); await page.waitForTimeout(300); expect(await dibujo()).toBe(quieto);
    await b.press("ArrowRight"); expect(await dibujo()).not.toBe(quieto); await b.blur(); await expect.poll(dibujo).toBe(quieto);
});
test("una ficha vencida lo avisa, también desde la copia guardada", async ({ page }) => {
    await page.goto("/manual"); const [[ruta]] = (await fichas(page)) as [[string, string]]; await page.goto(ruta); await expect(page.locator("[data-vence]")).toBeHidden();
    await page.clock.setFixedTime(new Date("2031-01-01T12:00:00Z")); await page.reload(); await expect(page.locator("[data-vence]")).toContainText("Esta ficha venció el"); await expect(page.locator("[data-vence]")).toBeVisible();
});
test("una ficha que no existe responde 404", async ({ request }) => { expect((await request.get("/manual/no-existe-esta")).status()).toBe(404); expect((await request.get("/manual/..%2fadmin")).status()).toBeGreaterThanOrEqual(400); });
for (const ancho of [320, 390, 1280]) test(`nada se desborda ni queda chico al dedo a ${ancho} px`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 800 }); await page.goto("/manual"); expect(await desborde(page)).toBeLessThanOrEqual(0); const rutas = await rutasDe(page);
    for (const r of rutas) { await page.goto(r); await page.evaluate(() => document.querySelectorAll("details").forEach((d) => { d.open = true; })); expect(await desborde(page), r).toBeLessThanOrEqual(0); }
    await page.goto("/manual"); for (const s of ["summary", ".lleva a", ".llama a", ".que a"]) for (const b of await page.locator(s).evaluateAll((l) => l.filter((x) => (x as HTMLElement).checkVisibility()).map((x) => x.getBoundingClientRect().height))) expect(b, s).toBeGreaterThanOrEqual(44);
});
test("se entra por lo que falta: el dibujo abre solo lo suyo y volver atrás muestra todo de nuevo", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 }); await page.goto("/manual"); await expect(page.locator(".que a")).toHaveCount(9); await expect(page.locator(".guia:visible")).toHaveCount(0);
    await page.getByRole("link", { name: "Hace frío, sin techo" }).click(); await expect(page.locator(".guia:visible")).toHaveCount(1); await expect(page.locator("#frio").getByRole("link", { name: "Prender y apagar una fogata" })).toBeVisible(); await expect(page.locator(".que")).toBeHidden(); expect(await desborde(page)).toBeLessThanOrEqual(0);
    await page.goBack(); await expect(page.locator(".que")).toBeVisible(); await expect(page.locator(".guia:visible")).toHaveCount(0);
});
test("lo que se hace con las manos muestra cada paso, y sus dibujos también quedan sin red", async ({ page, baseURL }) => {
    test.skip(!baseURL?.startsWith("http://"), "Necesita un servidor local."); const { origen, cortar } = await conCorte(baseURL!); await page.goto(`${origen}/manual`); await expect(page.locator("#guardado")).toContainText("abre sin internet", { timeout: 30_000 });
    await expect.poll(() => page.evaluate(async () => (await (await caches.open("emergencia")).keys()).filter((k) => /escenas\/(fogata|techo|senales|bano|luz|avisar)-\d/.test(k.url)).length), { timeout: 30_000 }).toBe(35); cortar();
    for (const id of ["fogata", "techo", "senales", "bano-sin-agua", "comida-sin-luz", "avisar-sin-red"]) { await page.goto(`${origen}/manual/${id}`); const fotos = page.locator(".vistos img"); expect(await fotos.count(), id).toBe(await page.locator(".pasos > li").count()); await expect.poll(() => fotos.evaluateAll((l) => l.every((x) => (x as HTMLImageElement).naturalWidth === 480)), id).toBe(true); }
});
test("las fichas que salieron llevan a la que sirve sin luz", async ({ request }) => { for (const [de, a] of Object.entries(SALIERON)) { const r = await request.get(`/manual/${de}`, { maxRedirects: 0 }); expect(r.status(), de).toBe(308); expect(r.headers().location).toContain(`/manual/${a}`); } });
