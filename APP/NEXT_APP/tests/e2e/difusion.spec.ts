import { expect, test, type Page } from "@playwright/test";
import { DESTINOS } from "../../src/lib/destinos";

/** Lo que ayuda a que alguien llegue, cite o comparta: la página para la prensa, el estudio en inglés, la fuente de novedades y «Compartir». */
const sinDesborde = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
const permitirCopiar = (page: Page) => page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
const copiado = (page: Page) => page.evaluate(() => navigator.clipboard.readText());

test("la página para la prensa trae titulares que se copian con su fuente y las 16 regiones", async ({ page }) => {
    await permitirCopiar(page);
    await page.goto("/indice-web-chilena/prensa");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Para la prensa");
    await expect(page.locator(".ix-titulares li")).toHaveCount(4);
    await expect(page.getByRole("region", { name: /Instituciones con sede/ }).locator("tbody tr")).toHaveCount(16);
    const boton = page.getByRole("button", { name: "Copiar con la fuente" }).first(), titular = (await page.locator(".ix-titulares h3").first().textContent())!;
    await expect(boton).toHaveAccessibleDescription(titular);
    await boton.click(); await expect(page.locator(".ix-titulares li").first().getByRole("status")).toHaveText("Copiado");
    expect(await copiado(page)).toContain(titular); expect(await copiado(page)).toContain("Fuente: Índice de la Web Chilena");
    for (const ancho of [320, 390, 768, 1440]) { await page.setViewportSize({ width: ancho, height: 800 }); await sinDesborde(page); }
});

test("el estudio en inglés está en inglés, se enlaza con el otro y su demostración funciona", async ({ page }) => {
    await page.goto("/en/poisoning");
    await expect(page.locator("main")).toHaveAttribute("lang", "en");
    await expect(page.locator('link[rel="alternate"][hreflang="es"]')).toHaveAttribute("href", /\/investigacion\/veneno$/);
    await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute("content", "en_US");
    await page.getByRole("button", { name: /Load the models/ }).click();
    // Escribe al azar: a veces las letras quedan apenas bajo el corte. En tres intentos tiene que caer.
    const roto = page.locator(".ve-salidas li[data-roto]").first(); let intentos = 0;
    await expect(async () => {
        expect(intentos++).toBeLessThan(3);
        await page.getByRole("button", { name: /Let (all three|them) write/ }).click(); await expect(page.locator(".ve-salidas[aria-busy=false] li")).toHaveCount(3, { timeout: 8_000 });
        await expect(roto).toContainText("random letters", { timeout: 500 });
    }).toPass({ timeout: 28_000 });
    expect((await page.locator("#inicio h1").boundingBox())!.y, "el título no queda bajo la barra").toBeGreaterThan(70);
    for (const ancho of [320, 1440]) { await page.setViewportSize({ width: ancho, height: 800 }); await sinDesborde(page); }
    await page.goto("/investigacion/veneno");
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute("href", /\/en\/poisoning$/);
    await page.getByRole("link", { name: "Read it in English" }).click(); await expect(page).toHaveURL(/\/en\/poisoning$/);
});

test("compartir copia la dirección limpia en un caso de IA, un estudio y una herramienta", async ({ page }) => {
    await permitirCopiar(page);
    for (const ruta of ["/ia/trino", "/investigacion/subliminal", "/herramientas/qr"]) {
        await page.goto(`${ruta}?utm_source=x`);
        const c = page.locator(".compartir"); await expect(c, ruta).toHaveCount(1);
        await c.getByRole("button", { name: "Compartir" }).click(); await c.getByRole("button", { name: "Copiar enlace" }).click(); await expect(c.getByRole("status")).toHaveText("Enlace copiado");
        expect(await copiado(page)).toBe(`https://devnico.cl${ruta}`);
    }
});

test("en el computador, compartir ofrece WhatsApp, correo y redes con el texto escrito, y se cierra con Escape", async ({ page }) => {
    for (const [ancho, ruta] of [[1280, "/decisiones"], [1280, "/herramientas/rut"], [1024, "/mapa"], [1280, "/fallas"], [1280, "/indice-web-chilena/dmarc"]] as const) {
        await page.setViewportSize({ width: ancho, height: 800 }); await page.goto(ruta); const c = page.locator(".compartir"), abre = c.getByRole("button", { name: "Compartir" }), menu = page.locator(".compartir-menu");
        await expect(menu.locator("a"), "cerrado no pesa nada").toHaveCount(0); await abre.scrollIntoViewIfNeeded(); await abre.click(); await expect(menu.getByRole("link")).toHaveCount(DESTINOS.length);
        const caja = (await menu.boundingBox())!, b = (await abre.boundingBox())!; expect(caja.x).toBeGreaterThanOrEqual(8); expect(caja.x + caja.width).toBeLessThanOrEqual(ancho - 7); expect(caja.y).toBeGreaterThanOrEqual(0);
        expect(Math.min(Math.abs(caja.y - b.y - b.height), Math.abs(b.y - caja.y - caja.height)), "va pegado al botón").toBeLessThan(12);
        for (const f of await menu.locator("a, button").all()) expect((await f.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        expect(await menu.locator("a, button").evaluateAll((e) => e.map((x) => getComputedStyle(x).textDecorationLine).filter((x) => x !== "none")), `${ruta}: los nombres no van subrayados`).toEqual([]);
        const mando = await menu.getByRole("link", { name: "WhatsApp" }).getAttribute("href"); expect(new URL(mando!).searchParams.get("text")).toMatch(new RegExp(` https://devnico\\.cl${ruta}`));
        await page.keyboard.press("Tab"); await expect(menu.getByRole("link", { name: "WhatsApp" })).toBeFocused(); await page.keyboard.press("Escape"); await expect(menu).toBeHidden(); await expect(abre).toBeFocused();
    }
});

test("en un teléfono, compartir abre el menú del equipo; si la persona lo cierra, no pasa nada", async ({ browser }) => {
    const c = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } }), page = await c.newPage();
    await page.addInitScript(() => { Object.defineProperty(navigator, "share", { value: async (d: ShareData) => { (window as unknown as { dado: ShareData }).dado = d; throw new DOMException("", "AbortError"); } }); });
    await page.goto("/investigacion/adivinar"); await page.locator(".compartir button").click();
    expect(await page.evaluate(() => (window as unknown as { dado: ShareData }).dado)).toEqual({ title: "¿Conviene decir «no sé»?", url: "https://devnico.cl/investigacion/adivinar" });
    await expect(page.locator(".compartir [role=status]")).toHaveText(""); await c.close();
});

test("la fuente de novedades se descubre, es XML válido y todo lo que anuncia existe", async ({ page, request }) => {
    await page.goto("/blog");
    await expect(page.locator('link[rel="alternate"][type="application/atom+xml"]')).toHaveAttribute("href", "/novedades.xml");
    await expect(page.getByRole("link", { name: "Seguir por RSS" })).toBeVisible();
    const r = await request.get("/novedades.xml"); expect(r.headers()["content-type"]).toContain("application/atom+xml");
    const rutas = await page.evaluate((x) => { const d = new DOMParser().parseFromString(x, "application/xml"); if (d.querySelector("parsererror")) throw new Error("XML mal formado"); return [...d.querySelectorAll("entry > link")].map((l) => new URL(l.getAttribute("href")!).pathname); }, await r.text());
    expect(rutas.length).toBeGreaterThan(20);
    const mapa = await (await request.get("/sitemap.xml")).text();
    for (const x of rutas) expect(mapa, x).toContain(`<loc>https://devnico.cl${x}</loc>`);
});
