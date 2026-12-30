import { expect, test, type Page } from "@playwright/test";

/**
 * Los permisos del navegador los fija la cabecera del primer documento que se abre. Llegar navegando por dentro del sitio
 * dejaba sin cámara, micrófono o ubicación a las páginas que los usan; y prohibía la hoja de compartir en todas.
 */
const permite = (page: Page, que: string) => page.evaluate((q) => (document as Document & { featurePolicy?: { allowsFeature(f: string): boolean } }).featurePolicy?.allowsFeature(q), que);

test("cada página da solo lo que usa", async ({ request }) => {
    const politica = async (ruta: string) => (await request.get(ruta)).headers()["permissions-policy"] ?? "";
    const [portada, blog, juego] = await Promise.all(["/", "/blog", "/juegos/pool"].map(politica));
    expect(portada).toContain("web-share=(self)"); expect(juego).toContain("web-share=(self)");
    expect(blog).toContain("geolocation=(self)"); expect(portada).toContain("geolocation=()"); expect(blog).toContain("camera=()");
});

test("lo que se deja escuchando o mirando puede mantener la pantalla encendida, y el resto no", async ({ page, request }) => {
    for (const r of ["/ia/oido", "/ia/subtitula", "/ia/cuenta", "/ia/angulo"]) expect((await request.get(r)).headers()["permissions-policy"], r).toContain("screen-wake-lock=(self)");
    expect((await request.get("/ia/voz")).headers()["permissions-policy"]).toContain("screen-wake-lock=()");
    // El navegador de prueba también lo niega si no se le concede: con eso resuelto, lo único que decide es la cabecera (en Voz tiene que fallar).
    const { targetInfo } = await (await page.context().newCDPSession(page)).send("Target.getTargetInfo");
    await (await page.context().browser()!.newBrowserCDPSession()).send("Browser.grantPermissions", { permissions: ["wakeLockScreen"], browserContextId: targetInfo.browserContextId });
    const pedir = () => page.evaluate(() => navigator.wakeLock.request("screen").then(async (c) => { await c.release(); return "sí"; }, (e: Error) => e.message));
    await page.goto("/ia/oido"); expect(await pedir()).toBe("sí");
    await page.goto("/ia/voz"); expect(await pedir()).toContain("permissions policy");
});

for (const [de, a, que] of [["/herramientas", "/herramientas/qr", "geolocation"], ["/herramientas", "/herramientas/ascii", "camera"], ["/herramientas", "/herramientas/grabar-pantalla", "display-capture"]] as const) test(`${a} tiene su permiso aunque se llegue desde ${de}`, async ({ page }) => {
    await page.goto(de); await page.locator(`main a[href="${a}"]`).first().click(); await page.waitForURL(`**${a}`);
    await expect.poll(() => permite(page, que)).toBe(true);
});

test("también si se llega por el buscador", async ({ page }) => {
    await page.goto("/sobre-mi"); await page.getByRole("button", { name: "Buscar en el sitio" }).click();
    await page.getByRole("combobox", { name: "Buscar en el sitio" }).fill("grabar pantalla");
    await expect(page.getByRole("option").first()).toContainText("Grabar"); await page.keyboard.press("Enter");
    await page.waitForURL("**/herramientas/grabar-pantalla"); await expect.poll(() => permite(page, "display-capture")).toBe(true);
});

test("«¿Cuánto cambió tu lugar?» puede usar la ubicación aunque se llegue desde otra página", async ({ page }) => {
    await page.goto("/laboratorio"); await page.locator('main a[href="/planeta"]').click(); await page.waitForURL("**/planeta"); await expect.poll(() => permite(page, "geolocation")).toBe(true);
});

test("el eclipse también puede usar la ubicación llegando por el pie", async ({ page }) => {
    await page.goto("/sobre-mi"); await page.locator('footer a[href="/eclipse"]').click(); await page.waitForURL("**/eclipse"); await expect.poll(() => permite(page, "geolocation")).toBe(true);
});

test("el tiempo del blog usa mi ubicación aunque llegue desde la portada", async ({ browser }) => {
    const ctx = await browser.newContext({ geolocation: { latitude: -53.1638, longitude: -70.9171 }, permissions: ["geolocation"] }), page = await ctx.newPage(), pedidos: string[] = [];
    await ctx.route("**/api/pulse/context?*", (r) => { pedidos.push(new URL(r.request().url()).search); return r.fulfill({ json: { success: true, data: null } }); });
    await page.goto("/sobre-mi"); await page.locator('footer a[href="/blog"]').click(); await page.waitForURL("**/blog");
    await page.locator(".cp-pildora, .cp button[aria-expanded]").first().click(); await page.getByRole("button", { name: "Usar mi ubicación" }).click();
    // La ubicación viaja redondeada a cerca de un kilómetro: para el tiempo alcanza.
    await expect.poll(() => pedidos.some((p) => p.includes("lat=-53.16&lon=-70.92"))).toBe(true);
    await expect(page).toHaveURL(/\/blog$/); await ctx.close();
});
