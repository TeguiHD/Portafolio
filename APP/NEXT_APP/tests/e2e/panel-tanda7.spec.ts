import { expect, test, type Page } from "@playwright/test";
import { HAY_ADMIN, sesionDelPanel } from "./panel-entrada";

/**
 * Cuando una carga falla, el panel lo dice y deja reintentar: nunca muestra ceros ni «no hay nada» como si fuera la
 * respuesta (23-12-2026: Seguridad decía «0 incidentes, 100 % frenados» con el servidor caído). Solo lee.
 */
test.beforeEach(() => test.skip(!HAY_ADMIN, "necesita el admin de prueba"));
const CASOS = [
    { que: "Seguridad", ruta: "/admin/security", api: "**/api/admin/security/**", mentiras: ["100%", "Sin incidentes pendientes", "Nada espera tu aprobación", "Sin incidentes en este periodo."] },
    { que: "Mensajes", ruta: "/admin/contact", api: "**/api/admin/contact?*", mentiras: ["No hay mensajes"] },
    { que: "Usuarios", ruta: "/admin/users", api: "**/api/admin/users", mentiras: ["No se encontraron usuarios"] },
    { que: "Notificaciones", ruta: "/admin/notifications", api: "**/api/admin/notifications?*", mentiras: ["No hay notificaciones"] },
];
for (const c of CASOS) for (const estado of [500, 429]) test(`${c.que}: con un ${estado} avisa y al reintentar carga`, async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: await sesionDelPanel(browser) }), page: Page = await ctx.newPage();
    let corta = true; await page.route(c.api, (r) => (corta ? r.fulfill({ status: estado, json: { error: "x" } }) : r.continue()));
    await page.goto(c.ruta);
    const aviso = page.getByRole("alert").filter({ hasText: /No se pud|muchas consultas/ }).first();
    await expect(aviso).toBeVisible();
    for (const m of c.mentiras) await expect(page.getByText(m, { exact: true }), m).toHaveCount(0);
    corta = false; await page.getByRole("button", { name: "Reintentar" }).first().click();
    await expect(aviso).toHaveCount(0); await ctx.close();
});

test("Seguridad: aprobar una acción que el servidor rechaza no la saca de la lista", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: await sesionDelPanel(browser) }), page = await ctx.newPage();
    const accion = { id: "prueba", actionType: "BLOQUEO DE PRUEBA", ipHash: "abcdef0123", userId: null, score: 91, context: null, createdAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 9e5).toISOString() };
    await page.route("**/api/admin/security/autonomous-defense**", (r) => r.request().method() === "PATCH" ? r.fulfill({ status: 500, json: {} }) : r.fulfill({ json: r.request().url().includes("pending") ? { pending: [accion] } : { today: { blocks: 0, mfaStepups: 0, cooldowns: 0 } } }));
    await page.goto("/admin/security"); await page.getByRole("button", { name: "Aprobar" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "No se pudo guardar" })).toBeVisible(); await expect(page.getByText("BLOQUEO DE PRUEBA")).toBeVisible(); await ctx.close();
});

test("Categorías: las del sistema no se repiten", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: await sesionDelPanel(browser) }), page = await ctx.newPage();
    const r = await page.request.get("/api/finance/categories"), { data } = await r.json() as { data: { name: string; type: string; userId: string | null }[] };
    const claves = data.filter((c) => !c.userId).map((c) => `${c.type} ${c.name}`); expect(claves.length).toBeGreaterThan(10); expect(new Set(claves).size).toBe(claves.length); await ctx.close();
});
