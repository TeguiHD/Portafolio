import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

/** Finiquito, días hábiles, reajuste por IPC y feriados en la página: lo que se escribe a un lado y lo que sale al otro. */
const NUEVAS = ["finiquito", "dias-habiles", "reajuste-ipc", "feriados"];

test("la migración registra las cuatro como públicas, sin pisar las que ya existan", () => {
    const sql = readFileSync("prisma/migrations/20261222120000_herramientas_laborales/migration.sql", "utf8");
    for (const s of NUEVAS) expect(sql).toMatch(new RegExp(`'${s}', '[^']+', '[^']+', '${s}', 'chile', true, true, 3[5-8],`));
    expect(sql).toContain('ON CONFLICT ("slug") DO NOTHING');
});

test.describe("finiquito", () => {
    test("abre con un ejemplo, calcula cada pago y el detalle se copia", async ({ page, context, baseURL }) => {
        await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: baseURL });
        await page.goto("/herramientas/finiquito");
        const res = page.locator(".md-resultado");
        await expect(res.locator(".md-grande")).toHaveText(/^\$[\d.]{7,}$/);
        await page.getByLabel("Primer día").fill("2023-03-01");
        await page.getByLabel("Último día trabajado").fill("2026-12-31");
        await page.getByLabel("Sueldo base mensual").fill("1000000");
        await page.getByLabel("Gratificación mensual").fill("200000");
        await page.getByLabel("Colación y movilización").fill("100000");
        // 4 años de 1.300.000, un mes de aviso, 19,5 días corridos de vacaciones de 1.000.000 y el mes de diciembre.
        await expect(res.locator(".md-grande")).toHaveText("$8.450.000");
        await expect(res).toContainText("3 años y 10 meses");
        await expect(res).toContainText("recargo del 30 %");
        await page.getByRole("switch", { name: /treinta días/ }).click();
        await expect(res.locator(".md-grande")).toHaveText("$7.150.000");
        await res.getByRole("button", { name: "Copiar detalle" }).click();
        await expect(res.getByRole("button", { name: "Copiado" })).toBeVisible();
        const texto = await page.evaluate(() => navigator.clipboard.readText());
        expect(texto).toContain("Finiquito estimado: $7.150.000");
        expect(texto).toContain("Vacaciones que no tomaste: $650.000");
    });
    test("al renunciar desaparecen los años y el aviso; las fechas al revés se explican", async ({ page }) => {
        await page.goto("/herramientas/finiquito");
        const res = page.locator(".md-resultado");
        await expect(res).toContainText("Años de servicio");
        await page.getByLabel("Por qué termina").selectOption("renuncia");
        await expect(res).not.toContainText("Años de servicio");
        await expect(res).not.toContainText("60 días hábiles para demandar");
        await expect(page.getByRole("switch", { name: /treinta días/ })).toHaveCount(0);
        await page.getByLabel("Último día trabajado").fill("2021-01-05");
        await expect(res.getByRole("status").first()).toContainText("no puede ser anterior");
        await page.getByRole("button", { name: "Volver al ejemplo" }).click();
        await expect(res).toContainText("Años de servicio");
    });
});

test.describe("días hábiles", () => {
    test("suma hacia adelante y hacia atrás, con el sábado o sin él, y cuenta entre dos fechas", async ({ page }) => {
        await page.goto("/herramientas/dias-habiles");
        const grande = page.locator(".md-resultado .md-grande");
        await page.getByLabel("Desde el").fill("2026-12-23");
        await page.getByRole("textbox", { name: "Días hábiles" }).fill("3");
        await expect(grande).toHaveText("martes 29 de diciembre de 2026");
        await expect(page.locator(".md-resultado")).toContainText("Navidad (25-12)");
        await page.getByRole("button", { name: "Lunes a sábado" }).click();
        await expect(grande).toHaveText("lunes 28 de diciembre de 2026");
        await page.getByRole("button", { name: "Lunes a viernes" }).click();
        await page.getByRole("button", { name: "Hacia atrás" }).click();
        await expect(grande).toHaveText("viernes 18 de diciembre de 2026");
        await page.getByRole("button", { name: "Cuántos días hay" }).click();
        await page.getByLabel("Hasta el").fill("2026-12-29");
        await expect(grande).toHaveText("3 días hábiles");
        await page.getByLabel("Desde el").fill("");
        await expect(page.locator(".md-resultado").getByRole("status").first()).toContainText("Elige una fecha");
    });
});

test.describe("feriados y vacaciones", () => {
    test("la tabla del año dice cuáles hacen fin de semana largo y se lleva al calendario", async ({ page }) => {
        await page.goto("/herramientas/feriados");
        await page.getByRole("group", { name: "Año" }).getByRole("button", { name: "2027" }).click();
        await expect(page.getByRole("heading", { name: "Feriados de 2027 en Chile" })).toBeVisible();
        const filas = page.getByRole("table").getByRole("row");
        await expect(filas).toHaveCount(18);
        await expect(page.getByText("Son 17 feriados y 9 fines de semana largos.")).toBeVisible();
        await expect(page.getByText("No hay días sándwich")).toBeVisible();
        await expect(filas.filter({ hasText: "San Pedro y San Pablo" })).toContainText("fin de semana largo");
        await expect(filas.filter({ hasText: "irrenunciable" })).toHaveCount(5);
        const descarga = page.waitForEvent("download");
        await page.getByRole("button", { name: "Agregar los feriados de 2027 a mi calendario" }).click();
        const archivo = await descarga;
        expect(archivo.suggestedFilename()).toBe("feriados-chile-2027.ics");
        const ics = readFileSync((await archivo.path())!, "utf8");
        expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(17);
        expect(ics).toContain("DTSTART;VALUE=DATE:20270917\r\nDTEND;VALUE=DATE:20270918\r\nSUMMARY:Feriado adicional de Fiestas Patrias");
    });
    test("el planificador: cuatro días en junio dan diez, se copia la solicitud y se baja al calendario", async ({ page, context, baseURL }) => {
        await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: baseURL });
        await page.goto("/herramientas/feriados");
        await page.getByRole("group", { name: "Año" }).getByRole("button", { name: "2027" }).click();
        const res = page.locator(".md-resultado");
        await page.getByLabel("Días hábiles que vas a pedir").fill("4");
        await expect(page.getByRole("switch")).toHaveCount(0);
        await page.getByRole("group", { name: "En cuántas partes" }).getByRole("button", { name: "Una" }).click();
        await expect(res.locator(".md-grande")).toHaveText("10 días");
        await expect(res.locator(".fe-tramos li")).toHaveCount(1);
        await expect(res.locator(".fe-tramos")).toContainText("del sábado 19 al lunes 28 de junio");
        await expect(res.locator(".fe-tramos")).toContainText("Pide del martes 22 al viernes 25 de junio: 4 días hábiles.");
        await expect(page.locator('.fe-dias span[data-t="pedido"]')).toHaveCount(4);
        await res.getByRole("button", { name: "Copiar solicitud" }).click();
        await expect(res.getByRole("button", { name: "Copiada" })).toBeVisible();
        expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("Hola. Quiero pedir 4 días hábiles de vacaciones en 2027: del martes 22 al viernes 25 de junio (4 días). ¿Me confirmas si se puede?");
        const descarga = page.waitForEvent("download");
        await res.getByRole("button", { name: "Agregar a mi calendario" }).click();
        expect(readFileSync((await (await descarga).path())!, "utf8")).toContain("DTSTART;VALUE=DATE:20270619\r\nDTEND;VALUE=DATE:20270629\r\nSUMMARY:Vacaciones");
        // Lo que no calza se explica; el feriado regional y los meses cambian la propuesta.
        await page.getByRole("group", { name: "En cuántas partes" }).getByRole("button", { name: "4" }).click();
        await page.getByLabel("Días hábiles que vas a pedir").fill("3");
        await expect(res.getByRole("status").first()).toContainText("no alcanza para 4 partes");
        await page.getByRole("group", { name: "En cuántas partes" }).getByRole("button", { name: "Una" }).click();
        await page.getByLabel("Desde", { exact: true }).selectOption("agosto");
        await page.getByLabel("Hasta", { exact: true }).selectOption("agosto");
        await expect(res.locator(".fe-tramos")).toContainText("de agosto");
        await page.getByLabel("Feriados de tu región").selectOption("chillan");
        await expect(page.getByRole("table").getByRole("row")).toHaveCount(19);
        await page.getByLabel("Hasta", { exact: true }).selectOption("julio");
        await expect(res.getByRole("status").first()).toContainText("no puede ser anterior");
    });
    test("los feriados y el próximo van en el HTML, para los buscadores", async ({ request }) => {
        const html = (await (await request.get("/herramientas/feriados")).text()).replaceAll("<!-- -->", "");
        expect(html).toContain("Virgen del Carmen");
        expect(html).toMatch(/Feriados de 20\d\d en Chile/);
        expect(html).toMatch(/Próximo feriado: |Hoy es feriado: /);
    });
});

test.describe("reajuste por IPC", () => {
    test("un arriendo entre dos meses, con la cifra oficial y el aviso para copiar", async ({ page }) => {
        await page.goto("/herramientas/reajuste-ipc");
        const res = page.locator(".md-resultado");
        await page.getByLabel("Desde el IPC de").selectOption("2024-12");
        await page.getByLabel("Hasta el IPC de").selectOption("2025-12");
        await page.getByLabel("Arriendo actual").fill("450000");
        await expect(res.locator(".md-grande")).toHaveText("$465.750");
        await expect(res.locator(".ri-aviso")).toContainText("3,5 % según el INE. El valor pasa de $450.000 a $465.750 al mes");
        await res.getByText("Ver mes a mes").click();
        await expect(res.locator("details .cl-fila")).toHaveCount(12);
        await page.getByRole("button", { name: "Pensión" }).click();
        await expect(page.getByLabel("Pensión actual")).toHaveValue("450.000");
        await page.getByLabel("Desde el IPC de").selectOption("2026-01");
        await expect(res.getByRole("status").first()).toContainText("tiene que ser anterior");
        await page.getByRole("button", { name: "Últimos 12 meses" }).click();
        await expect(res.locator(".md-grande")).toHaveText(/^\$[\d.]+$/);
        await expect(res.locator("details .cl-fila")).toHaveCount(12);
    });
});

test.describe("las cuatro", () => {
    for (const ancho of [320, 1280]) {
        test(`a ${ancho} px nada se sale por el lado`, async ({ browser }) => {
            const ctx = await browser.newContext({ viewport: { width: ancho, height: 800 } }), page = await ctx.newPage();
            for (const s of NUEVAS) {
                await page.goto(`/herramientas/${s}`);
                await expect(page.locator(".md-resultado .md-grande")).toBeVisible();
                expect(await page.evaluate(() => document.documentElement.scrollWidth), s).toBeLessThanOrEqual(ancho);
            }
            await ctx.close();
        });
    }
    test("los campos en pareja miden lo mismo, también en la calculadora de sueldo y en el JSON", async ({ page }) => {
        for (const s of ["finiquito", "sueldo-liquido", "json"]) {
            await page.goto(`/herramientas/${s}`);
            const [a, b] = await page.locator(".md-pareja").first().locator("> *").evaluateAll((hijos) => hijos.map((h) => h.getBoundingClientRect().width));
            expect(Math.abs(a! - b!), s).toBeLessThan(1);
        }
    });
    test("se insertan en otro sitio y se abren como app del escritorio, sin errores en la consola", async ({ page }) => {
        const errores: string[] = [];
        page.on("console", (m) => { if (m.type() === "error") errores.push(m.text()); });
        page.on("pageerror", (e) => errores.push(e.message));
        for (const s of NUEVAS) {
            await page.goto(`/insertar/${s}`);
            await expect(page.locator(".md-grande"), s).toBeVisible();
            await page.goto(`/herramientas/${s}`);
            await expect(page.getByText("Insertar en tu sitio")).toBeVisible();
        }
        expect(errores).toEqual([]);
    });
});
