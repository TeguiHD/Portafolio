import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

const RUTA = "/herramientas/repasar-apuntes";
const lado = (page: Page, cual: "entrada" | "resultado") => page.locator(`.md-${cual}`);
async function conEjemplo(page: Page) {
    await page.goto(RUTA); await page.getByRole("button", { name: "Probar con un ejemplo" }).click();
    await expect(page.getByRole("heading", { name: "9 preguntas" })).toBeVisible();
}
async function guardado(page: Page) { await conEjemplo(page); await page.getByRole("button", { name: "Guardar y repasar" }).click(); await expect(page.getByRole("button", { name: "Ver la respuesta" })).toBeVisible(); }
const bajar = async (page: Page, nombre: string) => { const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: nombre }).click()]); return { nombre: d.suggestedFilename(), texto: readFileSync(await d.path(), "utf8") }; };

test.describe("Repasar apuntes", () => {
    test("de los apuntes salen preguntas: se quitan, se tapa otra cosa y se marca lo que uno quiera", async ({ page }) => {
        await conEjemplo(page); const r = lado(page, "resultado");
        await r.getByRole("button", { name: "Quitar la pregunta sobre Aurículas" }).click(); await expect(page.getByRole("heading", { name: "8 preguntas" })).toBeVisible();
        const aorta = r.getByRole("listitem").filter({ hasText: "La arteria más grande" }); await aorta.getByRole("button", { name: "Tapar otra cosa" }).click();
        await aorta.getByRole("button", { name: "izquierdo", exact: true }).click(); await aorta.getByRole("button", { name: "ventrículo", exact: true }).click(); await aorta.getByRole("button", { name: "Listo" }).click();
        await expect(aorta.locator("mark")).toHaveText("ventrículo izquierdo");
        const area = page.getByLabel("O pega el texto"), marcar = page.getByRole("button", { name: "Preguntar por lo que marqué" }); await marcar.click(); await expect(page.getByRole("alert").filter({ hasText: "Primero marca" })).toBeVisible();
        await area.evaluate((e: HTMLTextAreaElement) => { const i = e.value.indexOf("médula ósea"); e.focus(); e.setSelectionRange(i, i + 11); }); await marcar.click();
        await expect(page.getByRole("heading", { name: "9 preguntas" })).toBeVisible(); await expect(r.getByRole("listitem").first().locator("mark")).toHaveText("médula ósea");
    });
    test("se repasa con el teclado, se deshace y al volver sigue donde quedó", async ({ page }) => {
        await guardado(page); const carta = page.locator(".re-carta");
        await expect(page.getByLabel("Nombre")).toHaveCount(0); await expect(page.getByRole("heading", { name: "El corazón y la sangre" })).toBeVisible();
        await expect(carta).not.toContainText("Corazón"); await expect(page.getByText("Quedan 9")).toBeVisible();
        await page.getByRole("button", { name: "Ver la respuesta" }).click(); await expect(carta.locator("mark")).toHaveText("Corazón");
        await expect(page.getByRole("button", { name: /^Olvidé/ })).toContainText("min"); await expect(page.getByRole("button", { name: /^Bien/ })).toContainText(/días?/);
        await page.keyboard.press("3"); await expect(page.getByText("Quedan 8")).toBeVisible();
        // El foco quedó en «Ver la respuesta»: basta Enter y otro número.
        await page.keyboard.press("Enter"); await expect(carta.locator("mark")).toHaveText("Aurículas"); await page.keyboard.press("4"); await expect(page.getByText("Quedan 7")).toBeVisible();
        await page.getByRole("button", { name: "Deshacer la última" }).click(); await expect(page.getByText("Quedan 8")).toBeVisible();
        await page.reload(); await expect(page.getByText("Quedan 8")).toBeVisible(); await expect(page.getByRole("button", { name: /El corazón y la sangre/ })).toContainText("8 para hoy");
    });
    test("al terminar dice cuándo volver", async ({ page }) => {
        await guardado(page);
        for (let i = 0; i < 9; i++) { await page.getByRole("button", { name: "Ver la respuesta" }).click(); await page.getByRole("button", { name: /^Bien/ }).click(); }
        await expect(page.getByText("Listo por ahora")).toBeVisible(); await expect(page.getByText(/Lo próximo vuelve en \d+ días?\./)).toBeVisible(); await expect(page.getByRole("button", { name: /El corazón y la sangre/ })).toContainText("Al día");
    });
    test("la copia guarda todo, borrar pide confirmar y al abrirla vuelve igual; Anki recibe los huecos", async ({ page }) => {
        await guardado(page); await page.getByRole("button", { name: "Ver la respuesta" }).click(); await page.getByRole("button", { name: /^Bien/ }).click(); await expect(page.getByText("Quedan 8")).toBeVisible();
        const copia = await bajar(page, "Guardar una copia"); expect(copia.nombre).toMatch(/^mis-mazos-\d{4}-\d\d-\d\d\.json$/); expect(JSON.parse(copia.texto).tarjetas).toHaveLength(9);
        const anki = await bajar(page, "Llevar a Anki"); expect(anki.nombre).toBe("el-corazon-y-la-sangre-anki.txt"); expect(anki.texto).toContain("#notetype:Cloze"); expect(anki.texto).toContain("{{c1::hemoglobina}}");
        await lado(page, "resultado").getByRole("button", { name: "Borrar" }).click(); await page.getByRole("button", { name: "Sí, borrar el mazo" }).click(); await expect(page.getByRole("heading", { name: "Tus apuntes" })).toBeVisible();
        await page.locator('input[type="file"][accept*="json"]').setInputFiles({ name: "copia.json", mimeType: "application/json", buffer: Buffer.from("{}") }); await expect(page.getByText("Ese archivo no es una copia de tus mazos.")).toBeVisible();
        await page.locator('input[type="file"][accept*="json"]').setInputFiles({ name: "copia.json", mimeType: "application/json", buffer: Buffer.from(copia.texto) }); await expect(page.getByText("Quedan 8")).toBeVisible();
    });
    test("nada de los apuntes sale del equipo", async ({ page }) => {
        const fuera: string[] = []; page.on("request", (r) => { if (/coraz|hemoglob/i.test(decodeURIComponent(r.url()) + (r.postData() ?? ""))) fuera.push(r.url()); });
        await guardado(page); await page.getByRole("button", { name: "Ver la respuesta" }).click(); await page.getByRole("button", { name: /^Bien/ }).click(); await expect(page.getByText("Quedan 8")).toBeVisible(); expect(fuera).toEqual([]);
    });
    test("en el teléfono cabe todo y los botones se tocan bien", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 640 }); await conEjemplo(page);
        const sobra = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); expect(await sobra()).toBeLessThanOrEqual(0);
        await page.getByRole("button", { name: "Guardar y repasar" }).click();
        // Al guardar, la pregunta queda a la vista y debajo de la barra, no escondida más arriba.
        await expect.poll(async () => { const c = await page.locator(".re-carta").boundingBox(), b = await page.getByRole("button", { name: "Ver la respuesta" }).boundingBox(); return !!c && !!b && c.y > 64 && b.y + b.height <= 640; }).toBe(true);
        await page.getByRole("button", { name: "Ver la respuesta" }).click(); expect(await sobra()).toBeLessThanOrEqual(0);
        for (const b of await page.locator(".re-nota").all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        // Quien vuelve a repasar ve primero la pregunta, no la lista de mazos.
        await page.reload(); await expect(page.getByRole("button", { name: "Ver la respuesta" })).toBeVisible(); const [q, m] = [await page.locator(".re-carta").boundingBox(), await page.locator(".re-mazos").boundingBox()]; expect(q!.y).toBeLessThan(m!.y);
    });
});
