import { execFileSync } from "node:child_process";
import { expect, test, type Browser } from "@playwright/test";
import { ESTADO, HAY_ADMIN, sesionDelPanel } from "./panel-entrada";

/** Una sesión olvidada en otro equipo no queda abierta, y «Cerrar las demás» nunca cierra la que uno está usando. */
test.skip(!HAY_ADMIN, "necesita el admin de prueba sembrado");
test.describe.configure({ mode: "serial" });

const sql = (consulta: string) => execFileSync("podman", ["exec", "pg-prueba", "psql", "-U", "postgres", "-d", "prueba", "-Atc", consulta], { encoding: "utf8" }).trim();
const abrir = async (browser: Browser) => { const ctx = await browser.newContext({ storageState: await sesionDelPanel(browser) }); return { ctx, page: await ctx.newPage() }; };
const OTRA = "sesion-de-prueba-otra";
/** Una segunda sesión de la misma persona, como si hubiera entrado desde otro equipo. */
const abrirOtra = () => sql(`INSERT INTO "UserSession" (id, "userId", "tokenId", browser, os, device, "lastActivity", "createdAt", "expiresAt", "isActive")
    SELECT '${OTRA}', "userId", '${OTRA}', 'Firefox', 'Android', 'mobile', now() at time zone 'utc', now() at time zone 'utc', (now() at time zone 'utc') + interval '6 days', true
    FROM "UserSession" WHERE "isActive" ORDER BY "createdAt" DESC LIMIT 1`);
test.afterAll(() => { if (HAY_ADMIN) sql(`DELETE FROM "UserSession" WHERE id = '${OTRA}'`); });

test("la lista marca la sesión que se está usando aunque haya otra más nueva", async ({ browser }) => {
    const { ctx, page } = await abrir(browser);
    abrirOtra();
    await page.goto("/admin/profile");
    const filas = page.getByRole("region", { name: /Sesiones activas/ }).getByRole("listitem");
    await expect(filas).toHaveCount(2);
    await expect(filas.filter({ hasText: "Esta sesión" })).toHaveCount(1);
    await expect(filas.filter({ hasText: "Firefox" })).not.toContainText("Esta sesión");
    await ctx.close();
});

test("«Cerrar las demás» deja viva la propia y corta la otra", async ({ browser }) => {
    const { ctx, page } = await abrir(browser);
    await page.goto("/admin/profile");
    await page.getByRole("button", { name: "Cerrar las demás" }).click();
    const confirma = page.getByRole("dialog").getByRole("button", { name: /Cerrar/ }).last();
    if (await confirma.isVisible().catch(() => false)) await confirma.click();
    await expect(page.getByRole("region", { name: /Sesiones activas/ }).getByRole("listitem")).toHaveCount(1);
    expect(sql(`SELECT "isActive" FROM "UserSession" WHERE id = '${OTRA}'`)).toBe("f");
    await page.goto("/admin");
    await expect(page.getByRole("heading", { level: 1, name: "Hoy." })).toBeVisible();
    await ctx.close();
});

test("la lista de sesiones por la API no entrega los identificadores que abren la sesión", async ({ browser }) => {
    const { ctx } = await abrir(browser);
    const cuerpo = await (await ctx.request.get("/api/admin/sessions")).text();
    expect(cuerpo).toContain("lastActivity");
    expect(cuerpo).not.toContain("tokenId");
    await ctx.close();
});

test("tras 24 horas sin uso, la sesión vuelve a pedir el ingreso", async ({ browser }) => {
    await sesionDelPanel(browser);
    const propia = sql(`SELECT id FROM "UserSession" WHERE "isActive" ORDER BY "createdAt" DESC LIMIT 1`);
    const ultima = (h: number) => sql(`UPDATE "UserSession" SET "lastActivity" = (now() at time zone 'utc') - interval '${h} hours' WHERE id = '${propia}'`);
    const ctx = await browser.newContext({ storageState: ESTADO }), page = await ctx.newPage();
    try {
        ultima(23);
        await page.goto("/admin");
        await expect(page).toHaveURL(/\/admin$/);
        ultima(25);
        expect((await ctx.request.get("/api/admin/buscar?q=empresa")).status()).toBe(401);
        await page.goto("/admin");
        await expect(page).toHaveURL(/\/acceso/);
    } finally { ultima(0); await ctx.close(); }
});
