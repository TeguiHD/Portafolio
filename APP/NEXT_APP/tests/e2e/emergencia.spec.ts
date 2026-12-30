import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { PROHIBIDAS } from "../../src/modules/emergencia/ordenes";

/** /emergencia: la orden se lee pase lo que pase con la red, los programas o el permiso, y la ubicación no sale del equipo. */
const DENTRO = { latitude: -33.0395, longitude: -71.6285, accuracy: 15 }, titulo = (page: Page) => page.locator(".res h3").first(), boton = (page: Page) => page.getByRole("button", { name: /mi ubicación/ });
const conPunto = async (c: BrowserContext, g: typeof DENTRO) => { await c.grantPermissions(["geolocation"]); await c.setGeolocation(g); };
/** Reemplaza la ubicación del navegador por una que termina como se le pida. */
const finge = (page: Page, final: { codigo?: number; tarda?: number; permiso: string; edad?: number }) => page.addInitScript((f) => {
    const pide = (bien: PositionCallback, mal?: PositionErrorCallback | null) => { setTimeout(() => (f.codigo ? mal?.({ code: f.codigo, message: "", PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 } as GeolocationPositionError) : bien({ timestamp: Date.now() - (f.edad ?? 0), coords: { latitude: -33.0395, longitude: -71.6285, accuracy: 15 } } as GeolocationPosition)), f.tarda ?? 400); return 1; };
    Object.defineProperty(navigator, "geolocation", { value: { watchPosition: pide, getCurrentPosition: pide, clearWatch() {} } });
    Object.defineProperty(navigator, "permissions", { value: { query: async () => Object.assign(new EventTarget(), { state: f.permiso }) } });
}, final);

const guia = (page: Page) => page.locator(".guia:target"), cuadro = (page: Page, n: string) => page.getByRole("navigation", { name: "Qué está pasando" }).getByRole("link", { name: n, exact: true });

test("sin JavaScript se elige qué pasa y salen todos los pasos, uno bajo el otro", async ({ browser, baseURL }) => {
    const c = await browser.newContext({ javaScriptEnabled: false, baseURL, reducedMotion: "reduce", viewport: { width: 390, height: 844 } }), page = await c.newPage(); await page.goto("/emergencia");
    await expect(page.locator(".que a")).toHaveCount(12); await expect(page.locator(".guia:visible")).toHaveCount(0); for (const n of ["131", "132", "133", "130", "137"]) await expect(page.locator(`.tel a[href="tel:${n}"]`).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "el Geoportal de Chile" })).toBeVisible(); await cuadro(page, "Río o quebrada").click();
    await expect(guia(page).getByRole("heading")).toHaveText("La quebrada suena o el río cambia de golpe"); await expect(page.locator(".que")).toBeHidden(); await expect(guia(page).locator("li p:visible")).toHaveCount(5); await expect(guia(page).locator("li p").first()).toHaveText("Sal de la quebrada ahora.");
    await guia(page).getByRole("link", { name: "Volver" }).click(); await expect(page.locator(".que")).toBeVisible(); await c.close();
});

test("en el teléfono va un paso por pantalla, y los doce cuadros caben sin bajar", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 }); await page.goto("/emergencia"); const barra = (await page.locator(".llama").boundingBox())!.y;
    for (const a of await page.locator(".que a").all()) { const b = (await a.boundingBox())!; expect(b.y + b.height, (await a.textContent())!).toBeLessThanOrEqual(barra); }
    await cuadro(page, "Tembló").click(); const g = guia(page), li = g.locator(".pasos > li"), sigue = g.getByRole("button", { name: "Siguiente" }), atras = g.getByRole("button", { name: "Anterior" });
    await expect(li.nth(0)).toBeInViewport({ ratio: 0.9 }); await expect(li.nth(1)).not.toBeInViewport({ ratio: 0.2 }); await expect(sigue).toBeInViewport({ ratio: 1 }); await expect(atras).toHaveAttribute("aria-disabled", "true");
    await sigue.click(); await expect(li.nth(1)).toBeInViewport({ ratio: 0.9 }); await expect(g.getByRole("status")).toHaveText("Paso 2 de 5"); await expect(g.locator(".tramos [aria-current]")).toHaveAccessibleName("Paso 2 de 5");
    await g.getByRole("button", { name: "Paso 5 de 5" }).click(); await expect(li.nth(4)).toBeInViewport({ ratio: 0.9 }); await expect(sigue).toHaveAttribute("aria-disabled", "true"); await sigue.press("Enter"); await expect(li.nth(4)).toBeInViewport({ ratio: 0.9 });
    await g.getByRole("button", { name: "Ver todos los pasos juntos" }).click(); await expect(sigue).toBeHidden(); const y = await li.evaluateAll((l) => l.map((x) => x.getBoundingClientRect().top)); expect([...y].sort((a, b) => a - b)).toEqual(y); expect(new Set(y).size).toBe(5);
    await g.getByRole("link", { name: "Estoy en la costa" }).click(); await expect(guia(page).locator("li p").first()).toHaveText("Sube ahora, a pie. No esperes un aviso."); await expect(guia(page).locator("li").first()).toBeInViewport({ ratio: 0.9 });
});

test("en pantalla ancha se ven todos los pasos y no hay mando", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 }); await page.goto("/emergencia#incendio"); await expect(guia(page).locator("li p:visible")).toHaveCount(7); await expect(page.locator(".mando:visible, .texto:visible")).toHaveCount(0);
    for (const x of await guia(page).locator("img").all()) { await x.scrollIntoViewIfNeeded(); await expect.poll(() => x.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(480); }
});

test.describe("lo que pasa cerca", () => {
// Sin esto, el programa que guarda copias contesta antes que las respuestas de la prueba.
test.use({ serviceWorkers: "block" });
test("con la ubicación dice el último sismo y el fuego más cercano, con su hora; si no se pudo leer, lo dice", async ({ page, context }) => {
    const m = Math.round(Date.now() / 60_000), fuente = { visto: m - 60, revisado: m - 5, falla: false }; let va = true;
    await page.route("**/api/mapa/*", (r) => { const que = r.request().url().split("/").pop()!; return !va ? r.fulfill({ status: 503 }) : r.fulfill({ json: que === "sismos" ? { hecho: m, fuente, sismos: [{ t: m - 120, m: 4.2, k: 40, la: -33.5, lo: -71.6, n: "", d: 0, s: "CSN" }] } : que === "hoy" ? { hecho: m, fijas: 0, fuentes: { focos: fuente, viento: fuente }, lugares: [] } : { hecho: m, fuente, alertas: [] } }); });
    await conPunto(context, DENTRO); await page.goto("/emergencia"); await boton(page).click(); const l = page.locator(".cercano li"); await expect(l).toHaveCount(3); await expect(l.nth(0)).toContainText("Último sismo: 4,2 a 51 km, hace 2 h"); await expect(l.nth(1)).toContainText("puede no aparecer");
    va = false; await boton(page).click(); await expect(l.first()).toContainText("no se pudo leer lo que pasa ahora"); await expect(page.locator(".plano")).toBeVisible();
    await page.getByRole("button", { name: "Necesito ayuda" }).click(); await expect(page.getByRole("link", { name: "Mensaje de texto" })).toHaveAttribute("href", /^sms:\?&body=Necesito%20ayuda\.%20Estoy%20en%20-33\.03950/);
});
});

test("desde la segunda visita abre sin internet; guardada, también calcula y trae sus dibujos", async ({ page, context }) => {
    await conPunto(context, DENTRO); await page.goto("/emergencia"); await page.evaluate(async () => { await navigator.serviceWorker.ready; }); await page.reload();
    await expect.poll(() => page.evaluate(async () => !!(await caches.match("/emergencia")))).toBe(true);
    await page.getByRole("button", { name: "Guardar para usar sin internet" }).click(); await expect(page.getByText("abren sin internet")).toBeVisible({ timeout: 20_000 });
    await context.setOffline(true); await page.goto("/emergencia"); await cuadro(page, "Fuego cerca").click(); await expect(guia(page).locator("li p").first()).toHaveText("Sal ahora, aunque no te llegue un mensaje.");
    await expect.poll(() => guia(page).locator("img").first().evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(480); await guia(page).getByRole("link", { name: "Volver" }).click();
    await boton(page).click(); await expect(titulo(page)).toHaveText("Estás dentro del área que SENAPRED pide evacuar por tsunami."); await expect(page.locator(".pts li")).toHaveCount(3);
    await page.getByLabel("O mira el plano de una comuna de la costa").selectOption({ label: "Viña del Mar" }); await expect(page.locator(".res h3")).toHaveText(["Área de evacuación por tsunami de Viña del Mar"]); await context.setOffline(false);
});

for (const [n, final, dice, otra] of [
    ["dice que no", { codigo: 1, permiso: "prompt" }, "Sin tu permiso", true], ["la tenía bloqueada", { codigo: 1, permiso: "denied" }, "está bloqueada para este sitio", true], ["Safari, bloqueada sin decirlo", { codigo: 1, tarda: 5, permiso: "prompt" }, "está bloqueada para este sitio", true],
    ["apagada en el equipo", { codigo: 1, permiso: "granted" }, "El equipo no entrega la ubicación", true], ["no contesta", { codigo: 3, permiso: "granted" }, "no alcanzó a ubicarse", true], ["no ve el aviso", { tarda: 60_000, permiso: "prompt" }, "Si no aparece, elige tu comuna abajo", false],
    ["llega una lectura vieja", { permiso: "granted", edad: 600_000 }, "Es de hace 10 min", false],
] as const) test(`permiso: ${n}`, async ({ page }) => {
    await finge(page, final); await page.goto("/emergencia"); await boton(page).click(); await expect(page.locator("#cerca")).toContainText(dice, { timeout: 8000 });
    await expect(page.getByRole("button", { name: "Volver a intentar" })).toHaveCount(otra ? 1 : 0); await expect(page.getByLabel("O mira el plano de una comuna de la costa")).toBeEnabled();
});

test("un navegador sin ubicación lo dice, no ofrece volver a intentar y deja elegir la comuna", async ({ page }) => {
    await page.addInitScript(() => { Object.defineProperty(Object.getPrototypeOf(navigator), "geolocation", { value: undefined }); });
    await page.goto("/emergencia"); await boton(page).click(); await expect(page.locator("#cerca")).toContainText("Elige tu comuna abajo."); await expect(page.locator("#cerca")).not.toContainText(/false|undefined/);
    await expect(page.getByRole("button", { name: "Volver a intentar" })).toHaveCount(0); await expect(page.getByLabel("O mira el plano de una comuna de la costa")).toBeEnabled();
});

test("con mucho error no calcula, y dice qué hacer igual", async ({ page, context }) => {
    await conPunto(context, { ...DENTRO, accuracy: 3000 }); await page.goto("/emergencia"); await boton(page).click(); await expect(titulo(page)).toContainText("no se puede saber"); await expect(page.locator(".res")).toContainText(["sube a más de 30 metros"]); await expect(page.locator(".plano")).toHaveCount(0);
});

test("ningún pedido de red lleva la ubicación, y la página no promete de más", async ({ page, context }) => {
    const pedidos: string[] = []; context.on("request", (r) => pedidos.push(`${r.url()} ${r.postData() ?? ""} ${JSON.stringify(r.headers())}`));
    await conPunto(context, DENTRO); await page.goto("/emergencia"); await boton(page).click(); await expect(page.locator(".plano")).toBeVisible(); await page.getByRole("button", { name: "Copiar" }).click(); await cuadro(page, "Huele a gas").click(); await expect(guia(page)).toBeVisible(); await page.waitForTimeout(500);
    expect(pedidos.length).toBeGreaterThan(3); for (const p of pedidos) expect(p).not.toMatch(/33[.,]0|71[.,]6/); expect(await page.locator("body").innerText()).not.toMatch(PROHIBIDAS);
});

test("con teclado se llega a todo, y con la letra al doble nada se corta", async ({ page, context }) => {
    await conPunto(context, DENTRO); await page.setViewportSize({ width: 390, height: 844 }); await page.goto("/emergencia"); await expect(boton(page)).toBeVisible(); await page.keyboard.press("Tab"); await page.keyboard.press("Tab"); await page.keyboard.press("Enter"); await expect(guia(page)).toHaveAttribute("id", "temblor"); await page.keyboard.press("Tab"); await page.keyboard.press("Enter"); await expect(page.locator(".que")).toBeVisible();
    await boton(page).focus(); await page.keyboard.press("Enter"); await expect(page.locator(".pts li")).toHaveCount(3); await expect(page.locator("#cerca [role=status]").first()).toContainText("Estás dentro");
    await page.addStyleTag({ content: "html{font-size:200%}" }); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(await page.locator("a, button, summary, h1, h2, h3").evaluateAll((l) => l.filter((x) => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).display !== "inline").map((x) => x.textContent))).toEqual([]);
    await page.goto("/emergencia#tsunami"); await page.addStyleTag({ content: "html{font-size:200%}" }); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    // Los tres teléfonos quedan enteros en la pantalla: es lo último que puede cortarse.
    expect(await page.locator(".llama a").evaluateAll((l) => l.filter((x) => { const r = x.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth + 0.5 || x.scrollWidth > x.clientWidth + 1; }).map((x) => x.textContent))).toEqual([]);
});

for (const ancho of [320, 390, 768, 1280]) test(`a ${ancho} px cabe, y lo que se toca mide al menos 44`, async ({ page, context }) => {
    // Medir a media entrada da otra cifra: aquí importa cómo queda.
    await page.emulateMedia({ reducedMotion: "reduce" }); await conPunto(context, DENTRO); await page.setViewportSize({ width: ancho, height: 800 }); await page.goto("/emergencia"); await boton(page).click(); await expect(page.locator(".pts li")).toHaveCount(3); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(await page.locator("button:visible, .boton:visible, .que a, .tel a:visible, .llama a:visible, select").evaluateAll((l) => l.filter((x) => x.getBoundingClientRect().height < 44).map((x) => x.textContent))).toEqual([]);
    for (const o of ["temblor", "tsunami", "incendio", "aluvion", "volcan", "humo", "gas", "herido", "sin-luz"]) { await page.goto(`/emergencia#${o}`); await expect(guia(page)).toBeVisible(); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), o).toBeLessThanOrEqual(0); expect(await guia(page).locator("a:visible, button:visible").evaluateAll((l) => l.filter((x) => getComputedStyle(x).display !== "inline" && x.getBoundingClientRect().height < 44).map((x) => x.textContent)), o).toEqual([]); }
});

test("un enlace a una orden la muestra abierta, y atrás vuelve a la portada", async ({ page }) => {
    await page.goto("/emergencia"); await page.evaluate(() => { location.hash = "#humo"; }); await expect(guia(page)).toHaveAttribute("id", "humo"); await expect(page.locator(".guia:visible"), "una abierta a la vez").toHaveCount(1); await expect(guia(page).getByRole("link", { name: "Volver" })).toBeInViewport();
    await page.evaluate(() => { location.hash = "#gas"; }); await expect(page.locator(".guia:visible")).toHaveCount(1); await page.goBack(); await page.goBack(); await expect(page.locator(".que")).toBeVisible();
});
