import { expect, test } from "@playwright/test";
import { HAY_ADMIN, sesionDelPanel } from "./panel-entrada";

/**
 * Una caída que el servidor levantó solo queda abierta en «Servidor» hasta anotar la causa. Necesita al admin de prueba y que el servidor
 * local parta con ESTADO_REINICIOS apuntando a un registro con reinicios recientes.
 */
test.describe("Caídas en el panel", () => {
    test.skip(!HAY_ADMIN, "Falta el admin de prueba");
    test("sigue abierta hasta escribir la causa y qué cambió, y entonces deja de avisar", async ({ browser }) => {
        const ctx = await browser.newContext({ storageState: await sesionDelPanel(browser), viewport: { width: 390, height: 844 } }), page = await ctx.newPage();
        await page.goto("/admin/servidor");
        const caidas = page.locator("#caidas"), abiertas = caidas.locator("li:has(form)"), quedan = await abiertas.count();
        test.skip(!quedan, "Falta una caída de prueba (ESTADO_REINICIOS)");
        await expect(page.locator('a[href="#caidas"]')).toContainText(quedan === 1 ? "falta anotar la causa" : `${quedan} caídas sin causa anotada`);
        const cambio = `Las portadas se generan de a una y una prueba mide la memoria (${Date.now()}).`;
        // La más nueva viene desplegada; con una nota a medias no se cierra ni se pierde lo escrito.
        const fila = abiertas.first(), id = (await fila.locator("textarea").first().getAttribute("id"))!;
        await fila.getByLabel("Por qué pasó").fill("Se llenó la memoria del sitio al generar las portadas.");
        await fila.getByLabel("Qué cambiaste para que no se repita").fill("nada");
        await fila.getByRole("button", { name: "Cerrar el caso" }).click();
        await expect(fila.getByRole("alert")).toContainText("Escribe qué cambiaste");
        await expect(fila.getByLabel("Por qué pasó")).toHaveValue(/Se llenó la memoria/);
        await fila.getByLabel("Qué cambiaste para que no se repita").fill(cambio);
        await fila.getByRole("button", { name: "Cerrar el caso" }).click();
        await expect(page.locator(`#${id}`)).toHaveCount(0);
        await expect(abiertas).toHaveCount(quedan - 1);
        await expect(caidas.getByText(cambio)).toHaveCount(1);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
        await page.reload(); await expect(abiertas).toHaveCount(quedan - 1);
        await ctx.close();
    });
});
