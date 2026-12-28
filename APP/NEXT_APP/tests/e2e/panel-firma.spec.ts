import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { HAY_ADMIN, sesionDelPanel } from "./panel-entrada";

/**
 * Lo que un cliente firma queda guardado tal cual, aunque después la propuesta cambie. Necesita el admin y la base de prueba
 * sembrada con sembrar-portal.ts (PORTAL_PRUEBA=1): nunca corre contra producción.
 */
test.describe.configure({ mode: "serial" });
const LISTO = HAY_ADMIN && process.env.PORTAL_PRUEBA === "1";
const sql = (consulta: string) => execFileSync("podman", ["exec", "pg-prueba", "psql", "-U", "postgres", "-d", "prueba", "-v", "ON_ERROR_STOP=1", "-Atqc", consulta], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const marca = randomBytes(4).toString("hex"), id = `firma-${marca}`, folio = `2026-F${marca}`, slug = `firma-${marca}`;
const huellaDe = (texto: string) => createHash("sha256").update(texto, "utf8").digest("hex");
const htmlActual = () => sql(`SELECT "htmlContent" FROM "Quotation" WHERE id = '${id}'`);
let ctx: BrowserContext, page: Page, original = "", clienteId = "";

test.beforeAll(async ({ browser }) => {
    if (!LISTO) return;
    clienteId = sql(`SELECT id FROM "QuotationClient" WHERE slug = 'cliente-prueba'`);
    sql(`INSERT INTO "Quotation" (id, folio, slug, "clientName", "projectName", items, subtotal, total, "userId", "clientId", status, "accessMode", "accessCode", "htmlContent", "updatedAt")
         SELECT '${id}', '${folio}', '${slug}', "clientName", 'Propuesta por firmar', items, subtotal, 0, "userId", "clientId", 'PENDING', 'code', "accessCode", "htmlContent", now() FROM "Quotation" WHERE folio = '2026-901'`);
    original = htmlActual();
    ctx = await browser.newContext({ storageState: await sesionDelPanel(browser), viewport: { width: 1280, height: 900 } });
    page = await ctx.newPage();
});
test.beforeEach(() => test.skip(!LISTO, "necesita el admin de prueba y PORTAL_PRUEBA=1"));
test.afterAll(async () => { await ctx?.close(); });

const tarjeta = () => page.locator(`[data-fila="${id}"]`);
async function abrirEditor() {
    await page.goto(`/admin/cotizaciones/${clienteId}`);
    await tarjeta().getByRole("button", { name: "Editar" }).click();
    const ventana = page.getByRole("dialog", { name: /Editar propuesta/ });
    await expect(ventana.getByLabel("Total (CLP)")).toBeVisible();
    return ventana;
}

test("al firmar se guarda el documento exacto, con su huella", async ({ browser }) => {
    const c = await browser.newContext(), p = await c.newPage();
    await p.goto(`/cotizacion/cliente-prueba/${slug}`);
    await p.getByLabel("Código de acceso").fill("ABC123");
    await p.getByRole("button", { name: "Abrir la propuesta" }).click();
    await p.getByRole("button", { name: /^Firmar/ }).click();
    const panel = p.getByRole("dialog", { name: /Firmar propuesta/ });
    await panel.getByLabel("Nombre completo").fill("Persona de Prueba");
    await panel.getByLabel("RUT").fill("11.111.111-1");
    const lienzo = panel.getByLabel("Espacio para dibujar tu firma"); await lienzo.scrollIntoViewIfNeeded();
    const r = (await lienzo.boundingBox())!;
    await p.mouse.move(r.x + 40, r.y + r.height / 2); await p.mouse.down();
    for (let i = 1; i <= 12; i++) await p.mouse.move(r.x + 40 + i * 14, r.y + r.height / 2 + (i % 2 ? 22 : -22));
    await p.mouse.up();
    await panel.getByRole("checkbox").check();
    await panel.getByRole("button", { name: "Firmar y aceptar" }).click();
    await expect(p.getByRole("status").filter({ hasText: "Firmada por" })).toBeVisible({ timeout: 15_000 });
    await c.close();

    expect(sql(`SELECT count(*) FROM "DocumentoFirmado" WHERE "quotationId" = '${id}'`)).toBe("1");
    expect(sql(`SELECT html FROM "DocumentoFirmado" WHERE "quotationId" = '${id}'`)).toBe(original);
    const aprobada = sql(`SELECT "signedDocumentHash" FROM "ClientApproval" WHERE "quotationId" = '${id}'`);
    expect(sql(`SELECT huella FROM "DocumentoFirmado" WHERE "quotationId" = '${id}'`)).toBe(aprobada);
    expect(aprobada).toBe(huellaDe(original));
});

test("la copia no se cambia ni se borra, ni con la cuenta dueña de la base", async () => {
    for (const orden of [`UPDATE "DocumentoFirmado" SET html = 'otro'`, `DELETE FROM "DocumentoFirmado"`, `TRUNCATE "DocumentoFirmado"`])
        expect(() => sql(orden), orden).toThrow(/no se modifica ni se borra/);
    // Tampoco entra una copia cuya huella no sea la de su texto.
    expect(() => sql(`INSERT INTO "DocumentoFirmado" (id, "aprobacionId", "quotationId", folio, huella, html, "firmadoEn") VALUES ('x', 'x', 'x', 'x', repeat('0', 64), 'texto', now())`)).toThrow(/DocumentoFirmado_huella/);
});

test("con la firma vigente el documento no se edita, pero el total sí", async () => {
    let ventana = await abrirEditor();
    await expect(ventana.getByText("Persona de Prueba firmó este documento")).toBeVisible();
    await expect(ventana.getByLabel("Contenido HTML")).toHaveCount(0);
    await ventana.getByLabel("Total (CLP)").fill("400000");
    await ventana.getByRole("button", { name: "Guardar" }).click();
    await expect(ventana).toHaveCount(0);
    expect(sql(`SELECT total FROM "Quotation" WHERE id = '${id}'`)).toBe("400000");
    expect(htmlActual()).toBe(original);

    // Un editor abierto desde antes de la firma: el servidor lo rechaza igual.
    sql(`UPDATE "ClientApproval" SET status = 'REVOKED' WHERE "quotationId" = '${id}'`);
    ventana = await abrirEditor();
    sql(`UPDATE "ClientApproval" SET status = 'SIGNED' WHERE "quotationId" = '${id}'`);
    await ventana.getByLabel("Contenido HTML").fill("<p>Otro documento</p>");
    await ventana.getByRole("button", { name: "Guardar" }).click();
    await expect(ventana.getByRole("alert")).toContainText("Anula la firma");
    expect(htmlActual()).toBe(original);
});

test("anulada la firma se puede editar, y lo que se firmó se sigue pudiendo bajar", async () => {
    await page.goto(`/admin/cotizaciones/${clienteId}`);
    await tarjeta().getByRole("button", { name: /^Más acciones/ }).click();
    await tarjeta().getByRole("button", { name: "Anular la firma" }).click();
    await page.getByRole("dialog", { name: /¿Anular la firma/ }).getByRole("button", { name: "Anular firma" }).click();
    await expect(tarjeta().getByText("Firmada por")).toHaveCount(0);

    const ventana = await abrirEditor();
    await ventana.getByLabel("Contenido HTML").fill("<p>Otro documento</p>");
    await ventana.getByRole("button", { name: "Guardar" }).click();
    await expect(ventana).toHaveCount(0);
    expect(htmlActual()).toContain("Otro documento");

    await tarjeta().getByRole("button", { name: /^Más acciones/ }).click();
    const bajada = page.waitForEvent("download");
    await tarjeta().getByRole("button", { name: "Descargar lo firmado" }).click();
    const archivo = await bajada; expect(archivo.suggestedFilename()).toBe(`${folio}-firmada.html`);
    const texto = await new Response((await archivo.createReadStream()) as unknown as ReadableStream).text();
    expect(texto).toContain("Sitio web y tienda"); expect(texto).toContain("Persona de Prueba"); expect(texto).not.toContain("Otro documento");
});

test("sin sesión del panel, lo firmado no se entrega", async ({ browser }) => {
    const aprobacion = sql(`SELECT "aprobacionId" FROM "DocumentoFirmado" WHERE "quotationId" = '${id}'`);
    const c = await browser.newContext();
    const r = await c.request.get(`/api/quotations/firmada?id=${aprobacion}`, { maxRedirects: 0 });
    expect([401, 403, 307]).toContain(r.status()); expect(await r.text()).not.toContain("Sitio web y tienda");
    await c.close();
});
