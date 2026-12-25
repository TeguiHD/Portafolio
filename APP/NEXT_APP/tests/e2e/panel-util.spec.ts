import { expect, test, type Browser, type Page } from "@playwright/test";
import { HAY_ADMIN, sesionDelPanel } from "./panel-entrada";

/**
 * Lo que hace útil al panel cada día: buscar en todo, anotar, el menú que cabe, las acciones de una propuesta y la
 * confirmación de identidad. Crea y borra sus propios apuntes. Solo con el admin y los datos de prueba: nunca contra producción.
 */
test.skip(!HAY_ADMIN, "necesita el admin de prueba");

async function abrir(browser: Browser, ancho = 1440, alto = 900): Promise<Page> {
    const ctx = await browser.newContext({ storageState: await sesionDelPanel(browser), viewport: { width: ancho, height: alto } });
    return ctx.newPage();
}
const desborde = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test("buscar: junta todos los tipos, filtra por uno y entiende un monto", async ({ browser }) => {
    const page = await abrir(browser);
    await page.goto("/admin/buscar?q=peluqueria");
    await expect(page.getByRole("status").first()).toHaveText(/^\d+ resultados?/);
    await expect(page.getByRole("link", { name: /Peluquería: lo que hablamos/ })).toBeVisible();
    await page.goto("/admin/buscar?q=" + encodeURIComponent("peluqueria webpay"));
    await expect(page.getByText("Nada con todo eso junto. Esto tiene una parte:")).toBeVisible();
    await expect(page.locator(".bu-lista li")).not.toHaveCount(0);
    await page.goto("/admin/buscar?q=" + encodeURIComponent("gastos de menos de 10 mil"));
    await expect(page.getByText(/Se entendió:/)).toBeVisible();
    await expect(page.getByRole("link", { name: /Dominio \.cl por un año/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /^Servidor/ }).filter({ hasText: "$15.000" })).toHaveCount(0);
});

test("buscar: lleva a la fila exacta y la marca", async ({ browser }) => {
    const page = await abrir(browser);
    for (const [q, nombre] of [["webpay oportunidades", /Tienda en línea con Webpay/], ["mantención mensual", /Mantención mensual del sitio/], ["dominio gastos", /Dominio \.cl por un año/]] as const) {
        await page.goto("/admin/buscar?q=" + encodeURIComponent(q));
        await page.locator(".bu-lista").getByRole("link", { name: nombre }).first().click();
        const fila = page.locator("[data-fila][data-mostrada]");
        await expect(fila, q).toHaveCount(1); await expect(fila).toBeInViewport(); await expect(fila).toContainText(nombre);
    }
});

test("Ctrl K: encuentra en todo el panel y deja anotar lo que se escribió", async ({ browser }) => {
    const page = await abrir(browser);
    await page.goto("/admin");
    await page.keyboard.press("Control+k");
    const caja = page.getByRole("dialog").getByRole("combobox");
    await caja.fill("disco");
    await expect(page.getByRole("option", { name: /Ver qué ocupa más disco/ })).toBeVisible();
    await caja.fill("idea suelta de prueba");
    await page.getByRole("option", { name: /Anotar/ }).last().click();
    await expect(page.getByRole("dialog", { name: "Anotar" }).getByRole("textbox")).toHaveValue(/idea suelta de prueba/);
});

test("apuntes: anotar con la tecla N, editar, volver a encontrarlo y borrarlo", async ({ browser }) => {
    const page = await abrir(browser), marca = `prueba-${Date.now().toString(36)}`;
    await page.goto("/admin/clientes");
    await page.keyboard.press("n");
    const ventana = page.getByRole("dialog", { name: "Anotar" });
    await ventana.getByRole("textbox").fill(`Acuerdo ${marca}\n- [ ] Mandar el borrador\n- [ ] Cobrar\n#acuerdos`);
    await expect(ventana.getByText(/Se guarda como nota/)).toBeVisible();
    await ventana.getByRole("button", { name: "Guardar" }).click();
    await page.getByRole("button", { name: "Abrir" }).click();
    await expect(page).toHaveURL(/\/admin\/apuntes\?ver=/);
    await expect(page.getByRole("textbox", { name: "Título" })).toHaveValue(`Acuerdo ${marca}`);
    // Una tarea se marca con un toque y queda guardada.
    await page.getByRole("checkbox", { name: "Mandar el borrador" }).check();
    await expect(page.locator(".ap-estado")).toHaveText("Guardado");
    await page.reload();
    await expect(page.getByRole("checkbox", { name: "Mandar el borrador" })).toBeChecked();
    await expect(page.getByRole("checkbox", { name: "Cobrar" })).not.toBeChecked();
    // Fijado, aparece en «Hoy» con lo que falta.
    await page.getByRole("button", { name: "Fijar" }).click();
    await expect(page.locator(".ap-estado")).toHaveText("Guardado");
    await page.goto("/admin");
    await expect(page.getByRole("region", { name: "Apuntes fijados" }).getByRole("link", { name: new RegExp(marca) })).toContainText("1 tarea por hacer");
    await page.goto(`/admin/buscar?q=${marca}`);
    await page.locator(".bu-lista").getByRole("link").first().click();
    await page.getByRole("button", { name: "Borrar" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Borrar" }).click();
    await expect(page.getByText(`Acuerdo ${marca}`)).toHaveCount(0);
});

test("apuntes: lo que se comparte desde el teléfono llega a la caja, sin guardarse solo", async ({ browser }) => {
    const page = await abrir(browser, 390, 844);
    await page.goto("/admin/apuntes?titulo=Una%20guía&enlace=https%3A%2F%2Fdevnico.cl%2Fblog");
    await expect(page.getByLabel("Anota algo, pega un enlace o un comando")).toHaveValue(/https:\/\/devnico\.cl\/blog/);
    await expect(page.locator(".ap-lista").getByText("Una guía")).toHaveCount(0);
});

test("ficha del cliente: anotar desde ahí deja el apunte en su ficha", async ({ browser }) => {
    const page = await abrir(browser);
    await page.goto("/admin/clientes");
    await page.locator('a[href^="/admin/clientes/"]').first().click();
    const zona = page.getByRole("region", { name: "Apuntes" });
    await zona.getByRole("button", { name: "Anotar" }).click();
    const texto = `Llamada ${Date.now().toString(36)}`;
    await page.getByRole("dialog", { name: /^Anotar en / }).getByRole("textbox").fill(texto);
    await page.getByRole("dialog", { name: /^Anotar en / }).getByRole("button", { name: "Guardar" }).click();
    await zona.getByRole("link", { name: texto }).click();
    await page.getByRole("button", { name: "Borrar" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Borrar" }).click();
    await expect(page.getByText(texto)).toHaveCount(0);
});

test("menú: cabe entero en un portátil y recuerda los grupos plegados", async ({ browser }) => {
    const page = await abrir(browser, 1366, 768);
    await page.goto("/admin");
    const riel = page.getByRole("complementary", { name: "Secciones del panel" }), nav = riel.getByRole("navigation", { name: "Secciones" });
    expect(await nav.evaluate((n) => n.scrollHeight - n.clientHeight), "el menú no se desplaza").toBeLessThanOrEqual(0);
    const grupo = riel.getByRole("button", { name: "Administración" });
    await expect(grupo).toHaveAttribute("aria-expanded", "false");
    await expect(riel.getByRole("link", { name: "Seguridad" })).toHaveCount(0);
    await grupo.click();
    await expect(riel.getByRole("link", { name: "Seguridad" })).toBeVisible();
    await page.reload();
    await expect(riel.getByRole("button", { name: "Administración" })).toHaveAttribute("aria-expanded", "true");
    await grupo.click();
    // Plegado, sigue diciendo en qué sección se está.
    await page.goto("/admin/audit");
    await expect(riel.getByRole("link", { name: "Auditoría" })).toHaveAttribute("aria-current", "page");
    await expect(riel.getByRole("link", { name: "Seguridad" })).toHaveCount(0);
});

test("propuesta: lo que borra queda en el menú, aparte, y el menú se cierra con Escape", async ({ browser }) => {
    for (const ancho of [1440, 360]) {
        const page = await abrir(browser, ancho, 844);
        await page.goto("/admin/buscar?q=propuestas&en=propuesta");
        await page.locator('.bu-lista a[href*="?ver="]').first().click();
        const fila = page.locator("[data-fila][data-mostrada]");
        await expect(fila).toHaveCount(1);
        await expect(fila.getByRole("button", { name: "Eliminar" })).toHaveCount(0);
        const boton = fila.getByRole("button", { name: /^Más acciones de/ }), menu = page.locator(".ad-menu:popover-open");
        await boton.click();
        await expect(menu.getByRole("button").last()).toHaveText("Eliminar");
        const [m, b] = [await menu.boundingBox(), await boton.boundingBox()];
        expect(m!.x).toBeGreaterThanOrEqual(0); expect(m!.x + m!.width).toBeLessThanOrEqual(ancho);
        expect(Math.min(Math.abs(m!.y - (b!.y + b!.height)), Math.abs(b!.y - (m!.y + m!.height))), "queda junto al botón").toBeLessThan(12);
        await page.keyboard.press("Escape");
        await expect(menu).toHaveCount(0); await expect(boton).toBeFocused();
        expect(await desborde(page)).toBeLessThanOrEqual(0);
        await page.context().close();
    }
});

test("herramientas: se buscan, se filtran y se ordenan", async ({ browser }) => {
    const page = await abrir(browser);
    await page.goto("/admin/herramientas");
    const filas = page.locator("section[aria-labelledby=herramientas-lista] li h3"), todas = await filas.count();
    expect(todas).toBeGreaterThan(20);
    await page.getByRole("searchbox", { name: "Buscar una herramienta" }).fill("contrasena");
    await expect.poll(() => filas.count()).toBeLessThan(todas);
    await expect(filas.first()).toContainText(/contraseñ/i);
    await page.getByRole("searchbox", { name: "Buscar una herramienta" }).fill("zzz nada");
    await expect(page.getByText("Ninguna herramienta calza con eso.")).toBeVisible();
    await page.getByRole("searchbox", { name: "Buscar una herramienta" }).fill("");
    await page.getByRole("combobox", { name: "Orden", exact: true }).selectOption("nombre");
    const nombres = await filas.allTextContents();
    expect(nombres).toEqual([...nombres].sort((a, b) => a.localeCompare(b, "es")));
});

test("un cambio delicado pide confirmar quién eres y después sigue solo", async ({ browser }) => {
    const page = await abrir(browser);
    let confirmada = false, exportado = 0;
    await page.route("**/api/admin/identidad", (r) => {
        if (r.request().method() === "GET") return r.fulfill({ json: { hasta: null, llave: false } });
        const bien = r.request().postDataJSON().codigo === "123456"; confirmada ||= bien;
        return r.fulfill(bien ? { json: { hasta: new Date(Date.now() + 6e5).toISOString() } } : { status: 401, json: { error: "Ese código no coincide." } });
    });
    await page.route("**/api/admin/apuntes/bajar", (r) => { exportado++; return r.fulfill({ status: confirmada ? 200 : 428, body: "# Apuntes", headers: { "Content-Disposition": 'attachment; filename="apuntes.md"' } }); });
    await page.goto("/admin/apuntes");
    await page.getByRole("button", { name: "Bajar todos" }).click();
    const ventana = page.getByRole("dialog", { name: "Confirma que eres tú" });
    await ventana.getByLabel("Código de 6 dígitos").fill("000000");
    await expect(ventana.getByRole("alert")).toHaveText("Ese código no coincide.");
    expect(exportado, "sin confirmar no se pide nada").toBe(0);
    const baja = page.waitForEvent("download");
    await ventana.getByLabel("Código de 6 dígitos").fill("123456");
    expect((await baja).suggestedFilename()).toBe("apuntes.md");
    await expect(ventana).toHaveCount(0);
});

test("seguridad y auditoría: los sondeos van aparte y los registros se comprueban", async ({ browser }) => {
    const page = await abrir(browser);
    await page.goto("/admin/security");
    await expect(page.getByRole("heading", { name: "Sondeos de robots" })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Tu cuenta|Revisión/ })).toBeVisible();
    await page.goto("/admin/audit");
    await page.getByRole("button", { name: "Comprobar" }).click();
    await expect(page.getByText(/registros? (sellados?|en orden)|sin cambios|intactos?/i).first()).toBeVisible({ timeout: 20_000 });
});

for (const ancho of [320, 390, 768]) test(`a ${ancho} px nada se sale de lado`, async ({ browser }) => {
    test.setTimeout(90_000);
    const page = await abrir(browser, ancho, 844);
    for (const ruta of ["/admin", "/admin/buscar", "/admin/buscar?q=empresa", "/admin/apuntes", "/admin/herramientas", "/admin/security", "/admin/audit", "/admin/users", "/admin/contact", "/admin/cotizaciones", "/admin/clientes"]) {
        await page.goto(ruta); await page.locator("h1").first().waitFor();
        expect(await desborde(page), `${ruta} a ${ancho}`).toBeLessThanOrEqual(0);
    }
});
