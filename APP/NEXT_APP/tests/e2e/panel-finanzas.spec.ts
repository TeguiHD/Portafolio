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

test("reportes, tendencias, resumen e IA cuentan lo mismo: ni lo borrado ni lo que se mueve entre cuentas propias", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: await sesionDelPanel(browser) }), page = await ctx.newPage(); await page.goto("/admin/finance");
    type Json = Record<string, never> & { [k: string]: unknown };
    const pedir = <T = Json>(ruta: string, metodo = "GET", cuerpo?: unknown) => page.evaluate(async ([r, m, c]) => { const q = await fetch(`/api/finance/${r}`, { method: m as string, headers: { "Content-Type": "application/json" }, body: c ? JSON.stringify(c) : undefined }); return { estado: q.status, ...(await q.json()) }; }, [ruta, metodo, cuerpo] as const) as Promise<T & { estado: number }>;
    const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago" }).format(new Date()), [anio, mes] = hoy.split("-").map(Number);
    const cifras = async () => {
        const [r, t, d, ia] = await Promise.all([pedir<{ data: { summary: { income: number; expenses: number }; dailyData: { expense: number }[] } }>(`reports?year=${anio}&month=${mes}`), pedir<{ data: { trendData: { key: string; income: number; expenses: number }[] } }>("reports/trends?months=3"), pedir<{ data: { monthProgress: { spent: number }; balance: { change: number } } }>("dashboard/v2"), pedir<{ data: { totals: { income: number; expenses: number } } }>("ai/analyze", "POST", {})]);
        const ultimo = t.data.trendData.at(-1)!; expect(t.data.trendData).toHaveLength(3); expect(ultimo.key).toBe(hoy.slice(0, 7));
        return { gastos: [r.data.summary.expenses, r.data.dailyData.reduce((a, x) => a + x.expense, 0), ultimo.expenses, d.data.monthProgress.spent, ia.data.totals.expenses], ingresos: [r.data.summary.income, ultimo.income, ia.data.totals.income, d.data.balance.change + d.data.monthProgress.spent] };
    };
    const antes = await cifras(); for (const l of [antes.gastos, antes.ingresos]) expect(new Set(l.map(Math.round)).size, JSON.stringify(antes)).toBe(1);
    const cuenta = async (n: string) => (await pedir<{ data: { id: string; currencyId: string } }>("accounts", "POST", { name: `${n} ${Date.now()}`, type: "CASH", currency: "CLP" })).data, a = await cuenta("Una"), b = await cuenta("Otra");
    const mover = (type: string, amount: number, mas = {}) => pedir<{ data: { id: string } }>("transactions", "POST", { type, amount, accountId: a.id, currencyId: a.currencyId, transactionDate: `${hoy}T00:00:00.000Z`, ...mas });
    expect((await mover("INCOME", 100_000)).estado).toBe(201); expect((await mover("EXPENSE", 12_000)).estado).toBe(201); expect((await mover("TRANSFER", 50_000, { toAccountId: b.id })).estado).toBe(201);
    const borrado = await mover("EXPENSE", 7_000); await pedir(`transactions/${borrado.data.id}`, "DELETE");
    const luego = await cifras(); expect(luego.gastos.map((x, i) => Math.round(x - antes.gastos[i]!))).toEqual([12_000, 12_000, 12_000, 12_000, 12_000]); expect(luego.ingresos.map((x, i) => Math.round(x - antes.ingresos[i]!))).toEqual([100_000, 100_000, 100_000, 100_000]);
    // Una dirección mal escrita se rechaza en vez de caerse.
    expect((await pedir("reports?year=2026&month=13")).estado).toBe(400); expect((await pedir("reports?year=hola")).estado).toBe(400); expect((await pedir("reports/trends?months=100000")).estado).toBe(200);
    await page.goto("/admin/finance"); await expect(page.getByText(/en lo que va del mes/)).toBeVisible();
    await ctx.close();
});
