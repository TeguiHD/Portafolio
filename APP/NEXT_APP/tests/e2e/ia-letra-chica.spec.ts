import { expect, test, type Page } from "@playwright/test";
import { abrir, elegir } from "./archivo-utils";

/** /ia/letra-chica: abrir un contrato, ver lo que no calza con su artículo y su hoja, y seguir desde lo guardado. Las reglas se prueban en ia-letra-chica-logica. */
test.use({ serviceWorkers: "block" });
const grupo = (p: Page, nombre: string) => p.getByRole("region", { name: nombre });
const pegar = async (p: Page, texto: string) => { const d = p.locator(".lc-pegar"); if (!(await d.getAttribute("open").then((x) => x !== null))) await d.locator("summary").click(); await p.getByLabel("Texto del contrato").fill(texto); await p.getByRole("button", { name: "Leer este texto" }).click(); };

test("el contrato inventado: cada marca con su cláusula, su número, su artículo y su hoja", async ({ page }) => {
    test.setTimeout(90_000); const mal: string[] = [], envios: string[] = []; page.on("pageerror", (e) => mal.push(e.message)); page.on("console", (m) => { if (m.type() === "error") mal.push(m.text()); });
    await abrir(page, "/ia/letra-chica");
    // Lo único que sale es la medición de visitas del sitio, y sin nada del contrato.
    page.on("request", (r) => { if (/^https?:/.test(r.url()) && (new URL(r.url()).host !== new URL(test.info().project.use.baseURL!).host || (r.method() !== "GET" && (!/\/api\/(analytics|vitals)$/.test(r.url()) || /jornada|cl[aá]usula|trabajador|boldos/i.test(r.postData() ?? ""))))) envios.push(`${r.method()} ${r.url()}`); });
    await page.getByRole("button", { name: "Probar con uno inventado" }).click();
    const choca = grupo(page, "No calza con la ley"); await expect(choca.locator("li").first()).toBeVisible({ timeout: 30_000 }); await expect(page.locator(".lc-titulo")).toBeFocused();
    const jornada = choca.locator("li").filter({ hasText: "cuarenta y cinco horas" }); await expect(jornada).toContainText("Dice 45 horas a la semana. El máximo hoy es 42."); await expect(jornada.getByRole("link", { name: /Código del Trabajo, artículo 22/ })).toHaveAttribute("href", /bcn\.cl\/leychile/);
    await expect(choca).toContainText("cualquier hora"); await expect(grupo(page, "Léelo con calma")).toContainText("Pide 60 días de aviso. La ley pide avisar con 30"); await expect(page.getByRole("radio", { name: "Contrato de trabajo" })).toBeChecked();
    // La hoja del PDF, con la frase marcada encima.
    await jornada.getByRole("button", { name: "Verlo en la hoja 1" }).click(); await expect(jornada.locator(".su-papel canvas")).toBeVisible(); await expect(jornada.locator(".su-papel span").first()).toBeVisible({ timeout: 20_000 }); await jornada.getByRole("button", { name: "Cerrar la hoja" }).click(); await expect(page.locator(".su-hoja")).toHaveCount(0);
    // Lo que solo se compara va plegado.
    const compara = grupo(page, "Compáralo con la ley").locator("details").first(); await expect(compara.locator("q")).toBeHidden(); await compara.locator("summary").click(); await expect(compara.locator("q")).toBeVisible();
    // Guardarlo y volver a abrirlo desde lo guardado.
    await page.getByRole("button", { name: "Guardar en este equipo" }).click(); await expect(page.getByRole("button", { name: "Guardado en este equipo" })).toBeVisible();
    await page.goto("/ia/guardado"); await page.getByRole("button", { name: "Abrir en Letra chica" }).click(); await page.waitForURL("**/ia/letra-chica"); await expect(grupo(page, "No calza con la ley")).toContainText("cuarenta y cinco horas", { timeout: 30_000 }); await expect(page.getByRole("button", { name: "Guardado en este equipo" })).toBeVisible();
    expect(mal).toEqual([]); expect(envios).toEqual([]);
});

test("un texto pegado: el tipo se reconoce y se puede cambiar, y los espacios sin llenar se avisan", async ({ page }) => {
    await abrir(page, "/ia/letra-chica");
    await pegar(page, "CONTRATO DE ARRENDAMIENTO DE VIVIENDA\n\nPRIMERO: El arrendador da en arriendo al arrendatario el departamento de calle Los Boldos 45, para vivienda.\n\nSEGUNDO: La renta mensual será de $__________ y se pagará dentro de los primeros cinco días de cada mes.\n\nTERCERO: Si el arrendatario se atrasa en el pago, el arrendador podrá cambiar la chapa y retirar sus pertenencias sin necesidad de juicio.\n\nCUARTO: El arrendatario entrega un mes de garantía.");
    await expect(page.getByRole("radio", { name: "Arriendo" })).toBeChecked(); await expect(page.locator(".lc-resultado")).toContainText("cambiar la chapa"); await expect(grupo(page, "Antes de firmar")).toContainText("un espacio sin llenar");
    await page.getByRole("radio", { name: "Contrato de trabajo" }).check(); await expect(grupo(page, "Antes de firmar")).toContainText("artículo 10");
});

test("lo que no es un contrato se dice, y un archivo que no sirve también", async ({ page }) => {
    await abrir(page, "/ia/letra-chica"); await pegar(page, "Hola, te confirmo la reunión del martes a las diez."); await expect(page.locator(".ia-error")).toContainText("Es muy corto para ser un contrato");
    await elegir(page, { name: "foto.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.7\nroto") }); await expect(page.locator(".ia-error")).toContainText("foto.pdf"); await expect(page.locator(".lc-resultado")).toHaveCount(0);
});

for (const ancho of [320, 390, 1280]) test(`a ${ancho} px nada se sale del ancho`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 800 }); await abrir(page, "/ia/letra-chica"); await page.getByRole("button", { name: "Probar con uno inventado" }).click(); await expect(page.locator(".lc-resultado")).toBeVisible({ timeout: 30_000 }); await page.getByRole("button", { name: /^Verlo en la hoja/ }).first().click(); await expect(page.locator(".su-papel canvas")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});
