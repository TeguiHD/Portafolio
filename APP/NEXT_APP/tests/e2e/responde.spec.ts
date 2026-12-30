import { expect, test, type Page } from "@playwright/test";
import { FALLAS } from "../../src/lib/fallas";

/** El registro de fallas y la portada en inglés: lo que se puede comprobar, a la vista y en los dos idiomas. */
const ANCHOS = [320, 390, 820, 1440];
const sinDesborde = async (page: Page, ruta: string) => {
    for (const ancho of ANCHOS) {
        await page.setViewportSize({ width: ancho, height: 860 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${ruta} a ${ancho}`).toBeLessThanOrEqual(0);
    }
};

for (const [ruta, h1, otra, idioma] of [["/fallas", "Lo que ha fallado", "/en/incidents", "es"], ["/en/incidents", "What broke", "/fallas", "en"]] as const) {
    test(`${ruta}: una ficha por falla, con su enlace propio y su versión en el otro idioma`, async ({ page }) => {
        await page.goto(ruta);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(h1);
        await expect(page.locator("main")).toHaveAttribute("lang", idioma);
        await expect(page.locator("main article")).toHaveCount(FALLAS.length);
        await expect(page.locator(`main a[href="${otra}"]`)).toHaveCount(1);
        await expect(page.locator(`link[rel="alternate"][hreflang="${idioma === "es" ? "en" : "es"}"]`)).toHaveAttribute("href", new RegExp(`${otra}$`));
        await expect(page.locator('main a[href*="/commit/"]')).toHaveCount(FALLAS.filter((f) => f.commit).length);
        await expect(page.locator('main a[href*="/blob/main/"]')).toHaveCount(FALLAS.length);
        await sinDesborde(page, ruta);
        await page.goto(`${ruta}#${FALLAS[4]!.id}`); await expect(page.locator(`#${FALLAS[4]!.id} h2`)).toBeInViewport();
        await expect(page.locator(`#${FALLAS[4]!.id} .fl-cuerpo p`).first()).toBeVisible(); await expect(page.locator(`#${FALLAS[5]!.id} .fl-cuerpo p`).first()).toBeHidden();
    });
}

test("/en: qué hago, cómo comprobarlo y lo último que falló", async ({ page }) => {
    const errores: string[] = []; page.on("pageerror", (e) => errores.push(e.message));
    await page.goto("/en");
    await expect(page).toHaveTitle("Nicoholas Lopetegui, full-stack developer in Chile");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("I build web systems and answer for them");
    expect(await page.locator("main h2").allTextContents()).toEqual(["Work", "Check it yourself", "What broke", "Measured here"]);
    await expect(page.locator("main pre")).toHaveCount(3);
    await sinDesborde(page, "/en");
    await page.setViewportSize({ width: 1280, height: 860 });
    // La fila entera del trabajo es el enlace: se toca la foto y no solo el título.
    const foto = page.locator(".en-trabajo li").nth(1).locator("img"); await foto.scrollIntoViewIfNeeded();
    await foto.click({ force: true }); await expect(page).toHaveURL(/\/servicios\/sistemas-internos(#sv-caso)?$/);
    expect(errores).toEqual([]);
});

test("las órdenes para comprobar dan lo que la página promete", async ({ request, baseURL }) => {
    const r = await request.get("/en"), csp = r.headers()["content-security-policy"] ?? "";
    expect(csp).toContain("script-src");
    // En este equipo la política es más abierta (la compilación local acepta «unsafe-inline»): el código de un solo uso se mira en el sitio.
    if (!/\/\/(localhost|127\.0\.0\.1)\b/.test(baseURL!)) { expect(csp).toContain("'nonce-"); expect(/script-src [^;]*/.exec(csp)![0]).not.toContain("unsafe-inline"); }
    const s = await request.get("/.well-known/security.txt"); expect(s.status()).toBe(200); expect(await s.text()).toContain("Contact:");
});

test("la segunda medición del correo se descarga completa", async ({ page, request }) => {
    await page.goto("/indice-web-chilena/prensa");
    const enlace = page.getByRole("link", { name: /Descargar los \d+ dominios/ }), total = Number(/\d+/.exec((await enlace.textContent())!)![0]);
    const r = await request.get((await enlace.getAttribute("href"))!); expect(r.status()).toBe(200); expect(r.headers()["content-type"]).toContain("text/csv");
    expect((await r.text()).trim().split("\r\n")).toHaveLength(total + 1);
});

test("el enlace a «Un mes después» deja su título a la vista, debajo de la barra", async ({ page }) => {
    await page.goto("/indice-web-chilena/prensa#ix-correo");
    await expect.poll(async () => (await page.locator("#ix-correo").boundingBox())!.y).toBeGreaterThan(70);
    await expect(page.locator("#ix-correo")).toBeInViewport();
});

for (const width of [390, 1366]) test(`a ${width} px, el taxi del recorrido parte debajo de los enlaces de la historia`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 }); await page.goto("/");
    const via = page.locator(".rec-via"), enlace = page.getByRole("link", { name: "Contacto", exact: true }).and(page.locator(":not(footer *):not(header *)")).first();
    await enlace.scrollIntoViewIfNeeded();
    const [v, e] = [(await via.boundingBox())!, (await enlace.boundingBox())!];
    expect(v.y).toBeGreaterThanOrEqual(e.y + e.height - 1);
});
