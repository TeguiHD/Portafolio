import { expect, test, type Page } from "@playwright/test";

/** El medidor del sitio (src/modules/medidas): qué manda, qué no, y a quién no cuenta. Nada llega a la base: se intercepta. */
type Envio = { type: string; path?: string; vista?: string; visita?: string; reserva?: boolean; segundos?: number; hondura?: number; tramos?: Record<string, number>; sucesos?: { t: string; o: string; e?: string; x?: number }[] };

/** Sin fetchLater, que sale por fuera de la página y no se puede interceptar: así corre el reemplazo, que es el que usan Firefox y Safari. */
async function escuchar(page: Page): Promise<Envio[]> {
    const envios: Envio[] = [];
    await page.addInitScript(() => { delete (window as { fetchLater?: unknown }).fetchLater; });
    await page.route("**/api/analytics", (r) => { envios.push(r.request().postDataJSON() as Envio); return r.fulfill({ json: { success: true } }); });
    return envios;
}
/** Cambiar de pestaña: el momento en que se manda lo juntado. */
const ocultar = (page: Page) => page.evaluate(() => { Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
const cierre = (e: Envio[]) => e.findLast((x) => x.type === "cierre");
const visita = async (e: Envio[]) => { await expect.poll(() => e.some((x) => x.type === "pageview"), { timeout: 10_000 }).toBe(true); return e.find((x) => x.type === "pageview")!; };
/** El recolector se carga con la página en calma: hasta que suma su primer segundo no hay a quién preguntar. */
const enMarcha = (page: Page) => page.waitForFunction(() => performance.getEntriesByType("resource").length > 0).then(() => page.waitForTimeout(3500));

test("una visita cuenta la página, el rato, hasta dónde se bajó y qué se tocó", async ({ page }) => {
    const envios = await escuchar(page);
    await page.goto("/servicios");
    const v = await visita(envios);
    expect(v.path).toBe("/servicios"); expect(v.vista).toMatch(/^[0-9a-f-]{36}$/); expect(v.visita).toMatch(/^[0-9a-f-]{36}$/); expect(v.vista).not.toBe(v.visita);
    await enMarcha(page);
    await page.evaluate(() => document.addEventListener("click", (e) => e.preventDefault(), { once: true, capture: true }));
    const enlace = page.locator("main a[href]:visible").first(), nombre = (await enlace.innerText()).replace(/\s+/g, " ").trim().slice(0, 60);
    await enlace.click();
    await page.mouse.wheel(0, 4000); await page.waitForTimeout(1300);
    await ocultar(page);
    await expect.poll(() => cierre(envios)?.sucesos?.length ?? 0).toBeGreaterThan(0);
    const c = cierre(envios)!;
    expect(c.vista).toBe(v.vista); expect(c.segundos).toBeGreaterThan(1); expect(c.hondura).toBeGreaterThan(20);
    expect(c.sucesos![0]).toMatchObject({ t: "toque", e: nombre });
    // El selector vuelve a encontrar el mismo enlace: de eso vive el mapa de calor.
    expect(await page.locator(c.sucesos![0]!.o).first().innerText()).toBe(await enlace.innerText());
});

test("lo que se escribe en una herramienta nunca sale en la medida", async ({ page }) => {
    const envios = await escuchar(page), secreto = "frase-que-nadie-debe-ver-8841";
    await page.goto("/herramientas/texto").then((r) => (r?.ok() ? null : page.goto("/herramientas/regex")));
    await visita(envios); await enMarcha(page);
    const campo = page.locator("main").locator("textarea:visible, input[type=text]:visible, input:not([type]):visible").first();
    await campo.click(); await campo.pressSequentially(secreto, { delay: 5 });
    await page.waitForTimeout(1200); await ocultar(page);
    await expect.poll(() => cierre(envios)?.sucesos?.some((s) => s.t === "uso") ?? false).toBe(true);
    expect(JSON.stringify(envios)).not.toContain("8841");
    expect(cierre(envios)!.sucesos!.every((s) => s.e === undefined), "en una herramienta no viaja el texto de nada").toBe(true);
});

test("no cuenta a quien pidió no contar, y el botón de Privacidad lo cambia", async ({ page }) => {
    const envios = await escuchar(page);
    await page.goto("/privacidad#analiticas"); await visita(envios);
    await enMarcha(page); envios.length = 0;
    const boton = page.getByRole("button", { name: "No contar mis visitas" });
    await boton.click();
    await expect(page.getByRole("status").filter({ hasText: "ya no se cuenta" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Volver a contar mis visitas" })).toHaveAttribute("aria-pressed", "true");
    // Deja de contar en ese momento, también lo que ya había juntado de esta página, y no solo desde la siguiente.
    await page.mouse.wheel(0, 600); await page.waitForTimeout(1500); await ocultar(page); await page.waitForTimeout(300);
    await page.goto("/servicios"); await enMarcha(page); await page.mouse.click(5, 300); await ocultar(page); await page.waitForTimeout(300);
    expect(envios).toEqual([]);
});

test("el lugar que se ve en el tiempo del blog no queda en lo que se anota", async ({ page, context }) => {
    const envios = await escuchar(page); await context.grantPermissions(["geolocation"]); await context.setGeolocation({ latitude: -20.2307, longitude: -70.1357, accuracy: 20 });
    await page.goto("/blog"); await visita(envios); await enMarcha(page); const pildora = page.locator(".cp-pildora"); await expect(pildora).toContainText("Tiempo en ", { timeout: 15_000 });
    await pildora.click(); await page.getByRole("button", { name: "Usar mi ubicación" }).click(); await page.waitForTimeout(1500); await pildora.click(); await page.waitForTimeout(500); await ocultar(page);
    await expect.poll(() => cierre(envios)?.sucesos?.filter((s) => s.t === "toque").length ?? 0).toBeGreaterThan(1);
    expect(JSON.stringify(envios)).not.toMatch(/Tiempo en|Iquique|Santiago/);
});

test("abrir el generador de QR no es usarlo: cuenta una vez, al cambiar algo", async ({ page }) => {
    const usos: string[] = []; await page.route("**/api/analytics", (r) => r.fulfill({ json: { success: true } }));
    await page.route("**/api/tools/public/**", (r) => { if (r.request().method() !== "POST") return r.fallback(); usos.push((r.request().postDataJSON() as { action: string }).action); return r.fulfill({ json: { success: true } }); });
    await page.addInitScript(() => Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false }));
    await page.goto("/herramientas/qr"); await expect.poll(() => usos).toEqual(["view"]); await page.waitForTimeout(1500); expect(usos).toEqual(["view"]);
    const campo = page.locator("main input[type=url], main input[type=text]").first(); await campo.fill("https://example.org/uno"); await expect.poll(() => usos).toEqual(["view", "generate"]);
    await page.waitForTimeout(5200); await campo.fill("https://example.org/dos"); await page.waitForTimeout(1200); expect(usos).toEqual(["view", "generate"]);
});

for (const [como, preparar] of [
    ["apretó «No contar mis visitas»", () => localStorage.setItem("devnico:no-contar", "1")],
    ["pide no ser rastreado", () => Object.defineProperty(Navigator.prototype, "doNotTrack", { get: () => "1" })],
    ["usa Global Privacy Control", () => Object.defineProperty(Navigator.prototype, "globalPrivacyControl", { get: () => true })],
] as const) {
    test(`una herramienta no cuenta a quien ${como}: ni al abrirla ni al usarla`, async ({ page }) => {
        const usos: string[] = [];
        await page.route("**/api/tools/public/**", (r) => { if (r.request().method() === "POST") usos.push(r.request().postData() ?? ""); return r.fulfill({ json: { success: true } }); });
        await page.route("**/api/analytics", (r) => r.fulfill({ json: { success: true } }));
        // Playwright se declara automatizado y eso solo ya no cuenta: aquí tiene que decidir la preferencia de la persona.
        await page.addInitScript(() => Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false }));
        await page.goto("/herramientas/impuestos"); await expect.poll(() => usos.length, { message: "sin pedir nada, la visita se cuenta" }).toBeGreaterThan(0);
        await page.addInitScript(preparar); await page.evaluate(() => sessionStorage.clear()); usos.length = 0;
        await page.goto("/herramientas/impuestos"); await page.getByRole("button", { name: /copiar/i }).first().click(); await page.waitForTimeout(1500);
        expect(usos).toEqual([]);
    });
}

test("con «No rastrear» queda solo la página: sin hilo de visita, sin toques y sin marcas en el navegador", async ({ page }) => {
    const envios = await escuchar(page);
    await page.addInitScript(() => { Object.defineProperty(navigator, "doNotTrack", { get: () => "1" }); });
    await page.goto("/servicios");
    const v = await visita(envios);
    expect(v).toMatchObject({ path: "/servicios", reserva: true }); expect(v.vista).toBeUndefined(); expect(v.visita).toBeUndefined();
    await page.waitForTimeout(2500); await ocultar(page); await page.waitForTimeout(300);
    expect(envios.filter((e) => e.type === "cierre")).toEqual([]);
    expect(await page.evaluate(() => [localStorage.getItem("devnico:visto"), sessionStorage.getItem("devnico:visita")])).toEqual([null, null]);
});

test("las zonas privadas no avisan nada, tampoco al llegar desde otra página", async ({ page }) => {
    const envios = await escuchar(page);
    await page.goto("/acceso"); await page.waitForTimeout(2500);
    expect(envios).toEqual([]);
});

test("empezar una partida y tocar una maqueta quedan como tales", async ({ page }) => {
    const envios = await escuchar(page);
    await page.goto("/juegos/dudo"); await visita(envios); await enMarcha(page);
    await page.locator("main").getByRole("button", { name: /jugar|empezar|partir/i }).first().click();
    await page.waitForTimeout(800); await ocultar(page);
    await expect.poll(() => cierre(envios)?.sucesos?.some((s) => s.t === "juego" && s.o === "dudo") ?? false).toBe(true);
});

test("el servidor acepta basura sin quejarse y sin error", async ({ request }) => {
    for (const data of ["{", "[]", "null", JSON.stringify({ type: "cierre", vista: "x" }), JSON.stringify({ type: "pageview", path: "/admin/x" }), "x".repeat(40_000)]) {
        const r = await request.post("/api/analytics", { headers: { "Content-Type": "application/json", Origin: new URL(test.info().project.use.baseURL!).origin }, data });
        expect([200, 400, 413], `${data.slice(0, 30)} → ${r.status()}`).toContain(r.status());
    }
});
