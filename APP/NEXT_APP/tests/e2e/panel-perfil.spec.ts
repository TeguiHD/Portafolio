import { expect, test, type Browser, type Page } from "@playwright/test";
import { HAY_ADMIN, sesionDelPanel } from "./panel-entrada";

/**
 * Panel: «Mi perfil» como la página de cuenta de un producto serio. Una sola página (sin pestañas), solo lo de la cuenta
 * (sin cifras del negocio ni accesos que repiten el menú), estados reales (sin insignias fijas ni citas de normas) y la
 * verificación en dos pasos con «cambiar de app» aparte de «desactivar». Necesita el admin de prueba (ver panel-etapa1.spec.ts); nunca en producción.
 */
test.skip(!HAY_ADMIN, "necesita el admin de prueba sembrado");
test.describe.configure({ mode: "serial" });

let estado = "";
test.beforeAll(async ({ browser }) => { estado = await sesionDelPanel(browser); });

async function perfil(browser: Browser, ancho = 1440): Promise<Page> {
    const ctx = await browser.newContext({ storageState: estado, viewport: { width: ancho, height: ancho > 900 ? 900 : 844 } });
    const page = await ctx.newPage();
    await page.goto("/admin/profile");
    await page.getByRole("heading", { level: 1 }).waitFor();
    return page;
}

test("una sola página con las secciones de la cuenta, sin pestañas", async ({ browser }) => {
    const page = await perfil(browser);
    await expect(page.getByRole("tab")).toHaveCount(0);
    for (const titulo of ["Contraseña", "Verificación en dos pasos", "Sesiones activas", "Actividad reciente", "Tus datos"]) {
        // Algunos títulos llevan su número al lado («Sesiones activas 1»).
        await expect(page.getByRole("heading", { level: 2, name: new RegExp(`^${titulo}( \\d+)?$`) }), titulo).toBeVisible();
    }
    // El índice lleva a cada sección.
    await page.getByRole("navigation", { name: "Secciones del perfil" }).getByRole("link", { name: "Actividad" }).click();
    await expect(page).toHaveURL(/#actividad$/);
});

test("solo lo de la cuenta: sin cifras del negocio ni accesos que repiten el menú", async ({ browser }) => {
    const page = await perfil(browser);
    const texto = await page.locator("main").innerText();
    for (const ajeno of ["Accesos directos", "Conexiones", "Propuestas\n", "Contratos\n"]) expect(texto, ajeno).not.toContain(ajeno);
});

test("estados reales, sin insignias fijas ni citas de normas", async ({ browser }) => {
    const page = await perfil(browser);
    const texto = await page.locator("main").innerText();
    for (const relleno of ["NIST", "OWASP", "RGPD", "Registrando", "Estado de seguridad", "Sesiones vigiladas"]) expect(texto, relleno).not.toContain(relleno);
    // Lo que sí es cierto, dicho una vez y en simple (auth.ts: 7 días; 5 intentos cada 15 minutos; aviso en Notificaciones).
    await expect(page.locator("main")).toContainText("7 días");
    await expect(page.locator("main")).toContainText("5 intentos");
});

test("la actividad se lee en palabras: sin JSON crudo", async ({ browser }) => {
    const page = await perfil(browser);
    const actividad = await page.locator("#actividad").innerText();
    expect(actividad).not.toMatch(/[{}"]/);
});

test("con los dos pasos activos se puede cambiar de app o desactivarlos, por separado", async ({ browser }) => {
    const page = await perfil(browser);
    await expect(page.getByRole("button", { name: "Cambiar de app" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Desactivar" })).toBeVisible();
});

test("celular: sin desborde y la cuenta empieza arriba (sin una pantalla de cifras antes)", async ({ browser }) => {
    const page = await perfil(browser, 390);
    const fuera = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("main *")].filter((e) => {
        const r = e.getBoundingClientRect();
        if (!r.width || r.right <= innerWidth + 0.5) return false;
        for (let a = e.parentElement; a; a = a.parentElement) if (getComputedStyle(a).overflowX !== "visible" && a.tagName !== "HTML" && a.tagName !== "BODY") return false;
        return true;
    }).map((e) => e.tagName));
    expect(fuera).toEqual([]);
    const contrasena = page.getByRole("heading", { level: 2, name: /^Contraseña/ });
    await expect(contrasena).toBeVisible();
    const y = (await contrasena.boundingBox())!.y;
    // El índice cabe entero (antes «Tus datos» quedaba cortado).
    const indice = page.getByRole("navigation", { name: "Secciones del perfil" });
    for (const enlace of await indice.getByRole("link").all()) { const r = (await enlace.boundingBox())!; expect(r.x + r.width, await enlace.innerText()).toBeLessThanOrEqual(390); }
    expect(y).toBeLessThan(844 * 1.2);
});
