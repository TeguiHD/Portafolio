import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { HAY_ADMIN, sesionDelPanel } from "./panel-entrada";

/** Exportar e importar en Finanzas, de punta a punta (23-12-2026: exportar daba 404 porque la ruta calzaba con una trampa). */
test.beforeEach(() => test.skip(!HAY_ADMIN, "necesita el admin de prueba"));

test("una cartola a la chilena entra bien, no se duplica y vuelve a salir en CSV y JSON", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: await sesionDelPanel(browser) }), page = await ctx.newPage(), marca = `prueba ${Date.now()}`;
    await page.goto("/admin/finance/settings");
    const subir = async (nombre: string, texto: string) => {
        await page.locator('input[type="file"]').setInputFiles({ name: nombre, mimeType: nombre.endsWith("csv") ? "text/csv" : "application/json", buffer: Buffer.from(texto) });
        await expect(page.getByText(/registros? importados?/)).toBeVisible();
    };
    await page.getByRole("button", { name: "Importar", exact: true }).click();
    await subir("cuenta.json", JSON.stringify({ accounts: [{ name: marca, type: "CASH" }] })); await expect(page.getByText(/^1 registro importado,/)).toBeVisible();
    const cartola = `Fecha;Glosa;Monto;Cuenta\r\n23/12/2026;Super ${marca};-15.990;${marca}\r\n24/12/2026;"=1+1; ${marca}";1.250.000;${marca}\r\n31/02/2026;mala;5;${marca}\r\n`;
    await subir("cartola.csv", cartola); await expect(page.getByText(/^2 registros importados, 1 omitido$/)).toBeVisible(); await expect(page.getByText(/no se entiende la fecha «31\/02\/2026»/)).toBeVisible();
    await subir("cartola.csv", cartola); await expect(page.getByText(/^0 registros importados, 3 omitidos/)).toBeVisible(); await expect(page.getByText(/2 ya estaban/)).toBeVisible();
    await page.getByRole("button", { name: "Exportar", exact: true }).click();
    const bajar = async (que: string) => { const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: `Descargar ${que}` }).click()]); return readFileSync((await d.path())!, "utf8"); };
    const json = JSON.parse(await bajar("JSON")) as { transactions: { date: string; amount: number; type: string; account: string }[] };
    expect(json.transactions.filter((t) => t.account === marca).map((t) => [t.date, t.type, t.amount]).sort()).toEqual([["2026-12-23", "EXPENSE", 15990], ["2026-12-24", "INCOME", 1250000]]);
    await page.getByRole("radio", { name: /CSV/ }).check({ force: true });
    const csv = await bajar("CSV"); expect(csv).toContain(`2026-12-23;Gasto;15990;Super ${marca};`); expect(csv).toContain(`"'=1+1; ${marca}"`);
    await ctx.close();
});
