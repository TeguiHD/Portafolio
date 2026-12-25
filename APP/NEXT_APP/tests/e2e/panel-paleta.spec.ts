import { expect, test, type Browser, type Page } from "@playwright/test";
import { HAY_ADMIN, sesionDelPanel } from "./panel-entrada";

/**
 * El buscador del panel como lugar de hacer cosas: acciones que abren su formulario, datos propios, recientes y los
 * atajos de una tecla, que se pueden apagar. Solo abre y cierra ventanas: no crea nada.
 */
test.skip(!HAY_ADMIN, "necesita el admin de prueba sembrado");
test.describe.configure({ mode: "serial" });

let estado = "";
test.beforeAll(async ({ browser }) => { estado = await sesionDelPanel(browser); });

async function abrir(browser: Browser, ruta = "/admin", ancho = 1440): Promise<Page> {
    const ctx = await browser.newContext({ storageState: estado, viewport: { width: ancho, height: ancho > 900 ? 900 : 844 } });
    const page = await ctx.newPage();
    await page.goto(ruta);
    await page.getByRole("heading", { level: 1 }).waitFor();
    return page;
}
const buscador = (page: Page) => page.getByRole("dialog", { name: "Buscar en el panel" });

for (const [escrito, formulario, limpia] of [
    ["nueva prop", "Nueva propuesta", "/admin/cotizaciones"],
    ["registrar gasto", "Registrar gasto", "/admin/gestion-comercial/gastos"],
    ["nueva oport", "Nueva oportunidad", "/admin/gestion-comercial/pipeline"],
    ["registrar pago", "Registrar pago", "/admin/gestion-comercial/pagos"],
    ["nuevo cliente", "Nuevo cliente", "/admin/clientes"],
] as const) {
    test(`«${escrito}» y Enter abre el formulario, y al recargar no se abre solo`, async ({ browser }) => {
        const page = await abrir(browser);
        await page.keyboard.press("Control+k");
        await buscador(page).getByRole("combobox").fill(escrito);
        await page.keyboard.press("Enter");
        await expect(page.getByRole("dialog", { name: formulario })).toBeVisible({ timeout: 15_000 });
        await expect(page).toHaveURL(new RegExp(`${limpia}$`));
        await page.reload();
        await page.getByRole("heading", { level: 1 }).waitFor();
        await expect(page.getByRole("dialog", { name: formulario })).toHaveCount(0);
        await page.context().close();
    });
}

test("vacío ofrece lo último que se visitó; con texto encuentra los datos propios", async ({ browser }) => {
    const page = await abrir(browser, "/admin/clientes");
    await page.goto("/admin/servidor");
    await page.getByRole("heading", { level: 1 }).waitFor();
    await page.goto("/admin");
    await page.getByRole("heading", { level: 1 }).waitFor();
    await page.keyboard.press("/");
    const d = buscador(page);
    await expect(d.getByRole("group", { name: "Recientes" }).getByRole("option")).toContainText(["Servidor", "Clientes"]);
    await d.getByRole("combobox").fill("empresa fic");
    await expect(d.getByRole("group", { name: "Clientes" }).getByRole("option", { name: /Empresa Ficticia/ })).toBeVisible();
    await d.getByRole("combobox").fill("zzqx");
    await expect(d.getByRole("status")).toContainText("Nada en tus datos con eso");
    await page.context().close();
});

test("G y una letra lleva a su sección; escribiendo en un campo no hace nada; apagados, tampoco", async ({ browser }) => {
    const page = await abrir(browser);
    await page.keyboard.press("g"); await page.keyboard.press("c");
    await expect(page).toHaveURL(/\/admin\/clientes$/);
    const campo = page.getByRole("searchbox").first();
    await campo.fill(""); await campo.pressSequentially("gm/?");
    await expect(campo).toHaveValue("gm/?");
    await expect(buscador(page)).toBeHidden();
    // La lista de clientes guarda su búsqueda en la dirección: se deja limpia para mirar solo la sección.
    await campo.fill(""); await campo.blur();
    await expect(page).toHaveURL(/\/admin\/clientes$/);

    await page.keyboard.press("?");
    const hoja = page.getByRole("dialog", { name: "Atajos de teclado" });
    await expect(hoja).toBeVisible();
    await hoja.getByRole("checkbox", { name: "Usar atajos de una sola tecla" }).uncheck();
    await page.keyboard.press("Escape");
    await expect(hoja).toBeHidden();
    await page.keyboard.press("/");
    await page.keyboard.press("g"); await page.keyboard.press("h");
    await page.waitForTimeout(400);
    await expect(buscador(page)).toBeHidden();
    await expect(page).toHaveURL(/\/admin\/clientes$/);
    // Ctrl K no es de una sola tecla: sigue sirviendo, y desde ahí se vuelve a la hoja para encenderlos.
    await page.keyboard.press("Control+k");
    await expect(buscador(page)).toBeVisible();
    await page.context().close();
});

test("la búsqueda pide sesión y no mezcla lo escrito con la consulta", async ({ browser, request }) => {
    expect((await request.get("/api/admin/buscar?q=empresa")).status()).toBe(401);
    const ctx = await browser.newContext({ storageState: estado });
    for (const q of ["%", "_", "' OR 1=1 --", "a".repeat(500)]) {
        const r = await ctx.request.get(`/api/admin/buscar?q=${encodeURIComponent(q)}`);
        expect(r.status(), q.slice(0, 12)).toBe(200);
        expect((await r.json() as { resultados: unknown[] }).resultados, q.slice(0, 12)).toEqual([]);
    }
    await ctx.close();
});

test("las secciones de un módulo dejan a la vista la actual, sin correr la página", async ({ browser }) => {
    const page = await abrir(browser, "/admin/finance/ai", 390);
    const actual = page.getByRole("navigation", { name: "Secciones de Finanzas" }).getByRole("link", { name: "Asistente" });
    await expect(actual).toHaveAttribute("aria-current", "page");
    await expect.poll(async () => { const b = (await actual.boundingBox())!; return b.x >= 0 && b.x + b.width <= 390; }).toBe(true);
    expect(await page.evaluate(() => [scrollX, scrollY])).toEqual([0, 0]);
    await page.context().close();
});

test("visitas: cada día cae bajo su punto y se recorre con las flechas", async ({ browser }) => {
    for (const ancho of [390, 1440]) {
        const page = await abrir(browser, "/admin/analytics", ancho);
        const curva = page.getByRole("slider", { name: /^Visitas por día/ });
        await expect(curva).toHaveAttribute("aria-valuemax", "7");
        await page.waitForTimeout(800);
        const corridos = await curva.evaluate((c) => {
            const medio = (e: Element) => { const r = e.getBoundingClientRect(); return r.left + r.width / 2; };
            const dias = [...c.parentElement!.querySelectorAll(".ad-curva-x span")];
            return [...c.querySelectorAll("i")].map((p, i) => Math.abs(medio(p) - medio(dias[i]!)));
        });
        expect(corridos).toHaveLength(7);
        expect(Math.max(...corridos), `${ancho} px`).toBeLessThan(1.5);
        await curva.focus();
        await page.keyboard.press("Home");
        const primero = await curva.getAttribute("aria-valuetext");
        expect(primero).toMatch(/: \d+ visitas?$/);
        await page.keyboard.press("ArrowRight");
        await expect(curva).toHaveAttribute("aria-valuenow", "2");
        await page.context().close();
    }
});
