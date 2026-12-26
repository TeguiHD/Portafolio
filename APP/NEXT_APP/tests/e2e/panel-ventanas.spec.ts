import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { HAY_ADMIN, sesionDelPanel } from "./panel-entrada";

/** Reglas de diseño del panel que se ven solo en pantalla: nunca una ventana sobre otra, y la fila entera se toca. */
test.describe.configure({ mode: "serial" });
let ctx: BrowserContext, page: Page;
test.beforeAll(async ({ browser }) => { if (!HAY_ADMIN) return; ctx = await browser.newContext({ storageState: await sesionDelPanel(browser), viewport: { width: 1280, height: 900 } }); page = await ctx.newPage(); });
test.beforeEach(() => test.skip(!HAY_ADMIN, "necesita el admin de prueba"));
test.afterAll(async () => { await ctx?.close(); });
const abiertas = () => page.locator("dialog:modal").count();

test("una pregunta se hace dentro de la ventana abierta, y Escape cierra solo la pregunta", async () => {
    await page.goto("/admin/clientes"); await page.getByRole("button", { name: /^Editar contacto de/ }).first().click();
    const ventana = page.getByRole("dialog", { name: "Datos de contacto" }), direccion = ventana.getByLabel("Dirección"); await direccion.fill("Calle de prueba 12");
    await ventana.getByRole("button", { name: /Eliminar/ }).click();
    const pregunta = page.getByRole("alertdialog", { name: /^¿Eliminar a/ }); await expect(pregunta).toBeVisible();
    expect(await abiertas()).toBe(1); await expect(direccion).toBeHidden(); await expect(pregunta.getByRole("button", { name: "Cancelar" })).toBeFocused();
    await page.keyboard.press("Escape"); await expect(pregunta).toHaveCount(0);
    await expect(direccion).toHaveValue("Calle de prueba 12"); await expect(ventana.getByRole("button", { name: /Eliminar/ })).toBeFocused();
    await ventana.getByRole("button", { name: /Eliminar/ }).click(); await pregunta.getByRole("button", { name: "Cancelar" }).click();
    await expect(pregunta).toHaveCount(0); await expect(ventana).toBeVisible();
    await page.keyboard.press("Escape"); await expect(ventana).toHaveCount(0);
});

test("sin nada abierto, la pregunta sale en su propia ventana", async () => {
    await page.goto("/admin/clientes"); await page.getByRole("button", { name: /^Eliminar/ }).first().click();
    const pregunta = page.getByRole("dialog", { name: /^¿Eliminar/ }); await expect(pregunta).toBeVisible(); expect(await abiertas()).toBe(1);
    await pregunta.getByRole("button", { name: "Cancelar" }).click(); await expect(pregunta).toHaveCount(0);
});

test("la fila entera lleva a la ficha, sin tapar sus botones", async () => {
    for (const [ruta, destino] of [["/admin/clientes", /\/admin\/clientes\/.+/], ["/admin/herramientas", /\/admin\/herramientas\/.+/], ["/admin/jobs/search", /\/admin\/jobs\/analysis\?vacancyId=/]] as const) {
        await page.goto(ruta); const fila = page.locator(".ad-toca").first(); await expect(fila).toBeVisible();
        expect(await fila.evaluate((e) => getComputedStyle(e).display), `${ruta}: la fila perdió su distribución`).toBe(await fila.evaluate((e) => e.classList.contains("grid") ? "grid" : "flex"));
        for (const b of await fila.locator("button:visible, a:visible:not(.ad-ir), select:visible").all()) expect(await b.evaluate((e) => { const r = e.getBoundingClientRect(), x = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!x && (e === x || e.contains(x)); }), `${ruta}: un botón quedó tapado`).toBe(true);
        const c = (await fila.boundingBox())!; await page.mouse.click(c.x + c.width * .45, c.y + c.height - 6); await expect(page).toHaveURL(destino);
    }
});

test("escanear una boleta toma el lugar del formulario y conserva lo escrito", async () => {
    await page.goto("/admin/finance/transactions"); await page.getByRole("button", { name: /Nueva|Registrar|Agregar/ }).first().click();
    const ventana = page.getByRole("dialog"), monto = ventana.getByLabel("Monto *"); await monto.fill("15990"); const escrito = await monto.inputValue();
    await ventana.getByRole("button", { name: /Completar con IA/ }).click();
    await expect(ventana.getByRole("heading", { name: "Escanear boleta" })).toBeFocused(); expect(await abiertas()).toBe(1); await expect(monto).toBeHidden();
    await ventana.getByRole("button", { name: "Volver" }).click(); await expect(monto).toHaveValue(escrito); await expect(ventana.getByRole("button", { name: /Completar con IA/ })).toBeFocused();
});

test("la plantilla de una propuesta carga desde el servidor y no trae datos sin completar a escondidas", async () => {
    await page.goto("/admin/cotizaciones"); await page.getByRole("button", { name: /Nueva propuesta|Crear propuesta/ }).first().click();
    const ventana = page.getByRole("dialog").first(); await expect(ventana).toBeVisible();
    await ventana.getByRole("button", { name: /Empresa Ficticia/ }).first().click(); await ventana.getByRole("button", { name: /Pegar HTML/ }).click();
    const respuesta = page.waitForResponse("**/api/quotations/plantilla"); await ventana.getByRole("button", { name: "Usar plantilla" }).click();
    const r = await respuesta; expect(r.status()).toBe(200); expect(r.headers()["cache-control"]).toContain("no-store");
    await expect(ventana.getByLabel("HTML de la propuesta", { exact: true })).toHaveValue(/<!DOCTYPE html>/i);
});
