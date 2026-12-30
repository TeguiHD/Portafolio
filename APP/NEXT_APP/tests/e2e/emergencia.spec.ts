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

test("sin JavaScript dice las cinco órdenes, con su detalle y sus teléfonos", async ({ browser, baseURL }) => {
    const c = await browser.newContext({ javaScriptEnabled: false, baseURL }), page = await c.newPage(); await page.goto("/emergencia");
    await expect(page.locator("summary b")).toHaveText(["Sube ahora, a pie. No esperes un aviso.", "Sal ahora, aunque no te llegue un mensaje.", "Sal de la quebrada ahora.", "Con orden de evacuar, sal al punto que te indiquen.", "Quédate adentro y cierra todo."]);
    await page.locator("summary").first().click(); await expect(page.getByText("no cruces ríos ni esteros")).toBeVisible();
    for (const n of ["131", "132", "133", "130", "137"]) await expect(page.locator(`a[href="tel:${n}"]`).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "el Geoportal de Chile" })).toBeVisible(); await c.close();
});

test("desde la segunda visita abre sin internet; guardada, también calcula", async ({ page, context }) => {
    await conPunto(context, DENTRO); await page.goto("/emergencia"); await page.evaluate(async () => { await navigator.serviceWorker.ready; }); await page.reload();
    await expect.poll(() => page.evaluate(async () => !!(await caches.match("/emergencia")))).toBe(true);
    await page.getByRole("button", { name: "Guardar para usar sin internet" }).click(); await expect(page.getByText("abren sin internet")).toBeVisible({ timeout: 20_000 });
    await context.setOffline(true); await page.goto("/emergencia"); await expect(page.locator("summary b").first()).toBeVisible();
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
    await conPunto(context, DENTRO); await page.goto("/emergencia"); await boton(page).click(); await expect(page.locator(".plano")).toBeVisible(); await page.locator("summary").nth(1).click(); await page.getByRole("button", { name: "Copiar" }).click(); await page.waitForTimeout(500);
    expect(pedidos.length).toBeGreaterThan(3); for (const p of pedidos) expect(p).not.toMatch(/33[.,]0|71[.,]6/); expect(await page.locator("body").innerText()).not.toMatch(PROHIBIDAS);
});

test("con teclado se llega a todo, y con la letra al doble nada se corta", async ({ page, context }) => {
    await conPunto(context, DENTRO); await page.setViewportSize({ width: 390, height: 844 }); await page.goto("/emergencia"); await expect(boton(page)).toBeVisible(); await page.keyboard.press("Tab"); await page.keyboard.press("Tab"); await page.keyboard.press("Enter"); await expect(page.locator("details[open]")).toHaveCount(1);
    await boton(page).focus(); await page.keyboard.press("Enter"); await expect(page.locator(".pts li")).toHaveCount(3); await expect(page.locator("#cerca [role=status]").first()).toContainText("Estás dentro");
    await page.addStyleTag({ content: "html{font-size:200%}" }); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(await page.locator("a, button, summary, h1, h2, h3").evaluateAll((l) => l.filter((x) => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).display !== "inline").map((x) => x.textContent))).toEqual([]);
});

for (const ancho of [320, 390, 768, 1280]) test(`a ${ancho} px cabe, y lo que se toca mide al menos 44`, async ({ page, context }) => {
    await conPunto(context, DENTRO); await page.setViewportSize({ width: ancho, height: 800 }); await page.goto("/emergencia"); await boton(page).click(); await expect(page.locator(".pts li")).toHaveCount(3); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(await page.locator("button:visible, .boton:visible, summary, .tel a, .llama a:visible, select").evaluateAll((l) => l.filter((x) => x.getBoundingClientRect().height < 44).map((x) => x.textContent))).toEqual([]);
});

test("un enlace a una orden la muestra abierta", async ({ page }) => {
    await page.goto("/emergencia#incendio"); await expect(page.locator("#incendio")).toHaveAttribute("open", ""); await expect(page.locator("#incendio ul")).toBeInViewport(); await expect(page.locator("details[open]")).toHaveCount(1);
    await page.evaluate(() => { location.hash = "#humo"; }); await expect(page.locator("#humo")).toHaveAttribute("open", ""); await expect(page.locator("details[open]"), "una abierta a la vez").toHaveCount(1);
});
