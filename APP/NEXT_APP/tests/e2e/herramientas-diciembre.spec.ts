import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

/** Horas extra, dividir gastos y código de barras en la página. */
const sinDesborde = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const leido = (page: Page) => page.evaluate(() => navigator.clipboard.readText());

test("la migración registra las tres como públicas, sin pisar las que ya existan", () => {
    const sql = readFileSync("prisma/migrations/20261223120000_herramientas_horas_gastos_barras/migration.sql", "utf8");
    for (const s of ["horas-extra", "dividir-gastos", "codigo-barras"]) expect(sql).toMatch(new RegExp(`'${s}', '[^']+', '[^']+', '${s}', '\\w+', true, true, (49|50|51),`));
    expect(sql).toContain('ON CONFLICT ("slug") DO NOTHING');
});

test.describe("horas extra", () => {
    test("con las horas del mes: el monto, la fórmula y el detalle para copiar", async ({ page, context, baseURL }) => {
        await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: baseURL });
        await page.goto("/herramientas/horas-extra");
        const res = page.locator(".md-resultado"), grande = res.locator(".md-grande");
        await expect(grande).toHaveText("$66.667");
        await expect(res).toContainText("$800.000 ÷ 30 × 28 ÷ 168 = $4.444");
        await page.getByLabel("Sueldo base mensual").fill("1200000");
        await page.getByLabel("Horas extra del mes").fill("7,5");
        await expect(grande).toHaveText("$75.000");
        await page.getByRole("switch", { name: /comercio/ }).click();
        await page.getByLabel("De domingo, aparte de las anteriores").fill("2");
        await expect(grande).toHaveText("$101.000");
        await res.getByRole("button", { name: "Copiar detalle" }).click();
        await expect(res.getByRole("button", { name: "Copiado" })).toBeVisible();
        expect(await leido(page)).toContain("Horas extra: $101.000 brutos por 9,5 horas");
    });
    test("con el horario: cuenta la semana, la guarda y suma otra", async ({ page }) => {
        await page.goto("/herramientas/horas-extra");
        const grande = page.locator(".md-resultado .md-grande");
        await page.getByRole("button", { name: "Contarlas con mi horario" }).click();
        await expect(page.getByText("Esta semana: 45 h, 3 h extra.")).toBeVisible();
        await expect(grande).toHaveText("$20.000");
        await page.getByLabel("Salida del viernes").fill("20:00");
        await expect(page.getByText("Esta semana: 46 h 30 min, 4 h 30 min extra.")).toBeVisible();
        await page.getByRole("button", { name: "Guardar y anotar otra semana" }).click();
        await expect(page.getByRole("list", { name: "Semanas guardadas" }).getByRole("listitem")).toHaveText([/Semana 1: 4 h 30 min/]);
        await expect(grande).toHaveText("$60.000");
        await page.getByRole("checkbox", { name: "Viernes" }).uncheck();
        await expect(page.getByText("Esta semana: 36 h, 0 h extra.")).toBeVisible();
        await expect(grande).toHaveText("$30.000");
        await page.getByRole("button", { name: "Quitar la semana 1" }).click();
        await expect(grande).toHaveText("$0");
    });
    test("avisa cuando el contrato pasa del máximo, el sueldo no llega al mínimo o falta un dato", async ({ page }) => {
        await page.goto("/herramientas/horas-extra");
        const res = page.locator(".md-resultado");
        await page.getByLabel("Horas a la semana").fill("45");
        await expect(res).toContainText("se calculó con 42");
        await page.getByLabel("Sueldo base mensual").fill("300000");
        await expect(res).toContainText("menor que el ingreso mínimo");
        await page.getByLabel("Cuándo las trabajaste").selectOption({ index: 1 });
        await expect(res).toContainText("se calculó con 44");
        await expect(res).not.toContainText("menor que el ingreso mínimo");
        await page.getByLabel("Sueldo base mensual").fill("");
        await expect(res.getByRole("status").first()).toHaveText("Escribe tu sueldo base mensual.");
    });
});

test.describe("dividir gastos", () => {
    test("dice quién le paga a quién, y al cambiar un gasto se corrige", async ({ page }) => {
        await page.goto("/herramientas/dividir-gastos");
        const pagos = page.locator(".dg-pagos li");
        await expect(pagos).toHaveCount(3);
        await page.getByRole("button", { name: "Empezar de cero" }).click();
        await expect(page.getByLabel("Nombre de la persona 1")).toBeFocused();
        await page.keyboard.type("Rosa");
        await page.getByLabel("Nombre de la persona 2").fill("Íker");
        await page.keyboard.press("Enter");
        await expect(page.getByLabel("Nombre de la persona 3")).toBeFocused();
        await page.keyboard.type("Paz");
        await page.getByLabel("Qué fue el gasto 1").fill("Pizza");
        await page.getByLabel("Cuánto costó Pizza").fill("30000");
        await expect(pagos).toHaveText([/Íker le paga a Rosa\$10\.000/, /Paz le paga a Rosa\$10\.000/]);
        await page.locator("summary", { hasText: "Se divide entre todos" }).click();
        await page.getByRole("group", { name: "Entre quiénes se divide Pizza" }).getByRole("checkbox", { name: "Paz" }).uncheck();
        await expect(pagos).toHaveText([/Íker le paga a Rosa\$15\.000/]);
        await page.getByRole("button", { name: "Sumar 10 % de propina" }).click();
        await expect(pagos).toHaveText([/\$16\.500/]);
        await page.getByLabel("Por cuántas personas cuenta Íker").selectOption("2");
        await expect(pagos).toHaveText([/\$22\.000/]);
    });
    test("queda guardada al recargar, y el enlace la abre en otro navegador sin mandarla al servidor", async ({ page, context, browser, baseURL }) => {
        await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: baseURL });
        await page.goto("/herramientas/dividir-gastos");
        await page.getByLabel("Cuánto costó Cabaña").fill("200000");
        const texto = (await page.locator(".dg-pagos").innerText()).trim();
        await page.reload();
        await expect(page.getByLabel("Cuánto costó Cabaña")).toHaveValue("200.000");
        await page.getByRole("button", { name: "Copiar enlace" }).click();
        await expect(page.getByRole("button", { name: "Enlace copiado" })).toBeVisible();
        const enlace = await leido(page); expect(enlace).toContain("/herramientas/dividir-gastos#c=");
        const otro = await browser.newContext(), p2 = await otro.newPage(), pedidos: string[] = []; p2.on("request", (r) => pedidos.push(r.url()));
        await p2.goto(enlace);
        await expect(p2.getByText("Abriste la cuenta que te compartieron.")).toBeVisible();
        expect((await p2.locator(".dg-pagos").innerText()).trim()).toBe(texto);
        expect(new URL(p2.url()).hash).toBe("");
        expect(pedidos.filter((u) => !u.includes("#") && u.includes(enlace.split("#c=")[1]!))).toEqual([]);
        await otro.close();
    });
    test("un enlace alterado no rompe la página ni borra lo guardado", async ({ page }) => {
        await page.goto("/herramientas/dividir-gastos");
        await page.getByLabel("Cuánto costó Asado").fill("99000");
        await page.goto("/"); await page.goto("/herramientas/dividir-gastos#c=WzEsWyJBIl0sW1sieCIsLTUsMCwwXV1d");
        await expect(page.locator(".dg-pagos li")).toHaveCount(3);
        await page.reload();
        await expect(page.getByLabel("Cuánto costó Asado")).toHaveValue("99.000");
    });
});

test.describe("código de barras", () => {
    test("completa el dígito verificador, avisa si está mal y descarga PNG y SVG", async ({ page }) => {
        await page.goto("/herramientas/codigo-barras");
        const res = page.locator(".md-resultado"), campo = page.getByRole("textbox", { name: /^Número/ });
        await expect(res).toContainText("el código completo es 7801234567894");
        await campo.fill("7801234567893");
        await expect(page.locator("#cb-falla")).toContainText("tiene que ser 4");
        await expect(res.getByRole("button", { name: "Descargar PNG" })).toHaveCount(0);
        await campo.fill("5901234123457");
        const [png] = await Promise.all([page.waitForEvent("download"), res.getByRole("button", { name: "Descargar PNG" }).click()]);
        expect(png.suggestedFilename()).toBe("codigo-5901234123457.png");
        const b = readFileSync((await png.path())!); expect(b.subarray(1, 4).toString()).toBe("PNG");
        // 113 módulos (95 y la zona vacía) de 6 puntos justos.
        expect(b.readUInt32BE(16)).toBe(113 * 6);
        const [svg] = await Promise.all([page.waitForEvent("download"), res.getByRole("button", { name: "Descargar SVG" }).click()]);
        expect(readFileSync((await svg.path())!, "utf8")).toContain('width="37.29mm"');
        await page.getByRole("button", { name: "Code 128" }).click();
        await page.getByRole("textbox", { name: /^Texto o número/ }).fill("ñandú");
        await expect(page.locator("#cb-falla")).toContainText("no admite tildes");
    });
    test("la lista sale en una hoja carta en PDF y dice qué línea está mala", async ({ page }) => {
        await page.goto("/herramientas/codigo-barras");
        await page.getByRole("button", { name: "Hoja de etiquetas" }).click();
        const hoja = page.getByRole("list", { name: "Vista previa de la hoja" });
        await expect(hoja.getByRole("listitem")).toHaveCount(3);
        await page.getByRole("textbox", { name: /^Una etiqueta por línea/ }).fill(Array.from({ length: 30 }, (_, i) => `CAJA-${i}\tCaja número ${i}\t$${i}00`).join("\n") + "\npiñón; malo; ");
        await expect(page.locator(".md-resultado")).toContainText("Línea 31: Code 128 no admite tildes");
        await expect(page.locator(".md-estado")).toContainText("30 etiquetas");
        const [pdf] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Descargar PDF" }).click()]);
        expect(pdf.suggestedFilename()).toBe("etiquetas.pdf");
        const { PDFDocument } = await import("@cantoo/pdf-lib"), doc = await PDFDocument.load(readFileSync((await pdf.path())!));
        expect(doc.getPageCount()).toBe(2); expect(Math.round(doc.getPage(0).getWidth())).toBe(612);
    });
});

for (const ancho of [280, 390, 820, 1440]) test(`las tres caben a ${ancho} px`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 800 });
    await page.goto("/herramientas/horas-extra"); await page.getByRole("button", { name: "Contarlas con mi horario" }).click(); expect(await sinDesborde(page)).toBeLessThanOrEqual(0);
    await page.goto("/herramientas/dividir-gastos"); await page.getByText("Se divide entre todos").first().click(); expect(await sinDesborde(page)).toBeLessThanOrEqual(0);
    await page.goto("/herramientas/codigo-barras"); expect(await sinDesborde(page)).toBeLessThanOrEqual(0);
    await page.getByRole("button", { name: "Hoja de etiquetas" }).click(); expect(await sinDesborde(page)).toBeLessThanOrEqual(0);
});
