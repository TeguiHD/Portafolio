import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

/** /ia/boleta: PP-OCRv6 en un Worker. La boleta de ejemplo (inventada) pasa a una tabla que cuadra, se corrige y se baja. */
test.use({ serviceWorkers: "block" });
const estado = (page: Page) => page.locator(".ia-boleta .ia-estado"), linea = (page: Page, n: number) => page.getByRole("textbox", { name: `Monto de la línea ${n}`, exact: true });

test.describe("/ia/boleta", () => {
    test("la página: créditos, cabeceras y nada que bajar al abrirla", async ({ page, request }) => {
        const pedidos: string[] = []; page.on("request", (r) => { const p = new URL(r.url()).pathname; if (/^\/ia\/(boleta\.worker|boleta-ejemplo|documentos|tararea\/ort)/.test(p)) pedidos.push(p); });
        const cab = (await page.goto("/ia/boleta"))!.headers();
        await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://devnico.cl/ia/boleta"); await expect(page.locator("#creditos")).toContainText("PP-OCRv6"); await expect(page.getByRole("button", { name: "Elegir una o más fotos" })).toBeVisible();
        await page.waitForTimeout(1000); expect(pedidos).toEqual([]); expect(cab["permissions-policy"]).toContain("camera=()"); expect(cab["content-security-policy"]).not.toContain("'wasm-unsafe-eval'");
        expect((await request.get("/ia/boleta.worker.js")).headers()["content-security-policy"]).toContain("script-src 'self' 'wasm-unsafe-eval'");
        for (const a of ["busca.onnx", "lee.onnx", "letras.txt"]) { const m = await request.get(`/ia/documentos/ppocr-v6-tiny/${a}`); expect(m.status()).toBe(200); expect(m.headers()["cache-control"]).toBe("public, max-age=31536000, immutable"); }
    });

    test("lee la de ejemplo, cuadra, avisa cuando algo no calza y baja la tabla", async ({ page }) => {
        test.setTimeout(120_000); const errores: string[] = [], fuera: string[] = []; page.on("pageerror", (e) => errores.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errores.push(m.text()); });
        await page.goto("/ia/boleta"); page.on("request", (r) => { if (/^https?:/.test(r.url()) && new URL(r.url()).host !== new URL(page.url()).host) fuera.push(r.url()); });
        await page.getByRole("button", { name: "Probar con una boleta de ejemplo" }).click();
        await expect(page.locator(".bo-revision li")).toHaveCount(3, { timeout: 90_000 }); await expect(page.locator(".bo-revision li[data-bien]")).toHaveCount(3);
        await expect(page.getByLabel("Comercio")).toHaveValue("ALMACÉN LA ESQUINA"); await expect(page.getByLabel("RUT", { exact: true })).toHaveValue("11.111.111-1"); await expect(page.getByLabel("Fecha")).toHaveValue("2026-12-18"); await expect(page.getByLabel(/folio/)).toHaveValue("4518");
        await expect(page.locator(".bo-detalle li")).toHaveCount(8); await expect(page.getByLabel("Total", { exact: true })).toHaveValue("22.360"); await expect(page.locator(".bo-foto rect[data-leido]")).toHaveCount(await page.locator(".bo-foto rect").count());
        // Pasar por una línea marca en la foto de dónde salió.
        await page.locator(".bo-detalle li").nth(2).hover(); await expect(page.locator(".bo-foto rect[data-marca]")).toHaveCount(2);
        // Un monto cambiado rompe la suma y lo dice; al corregirlo vuelve a cuadrar.
        await linea(page, 1).fill("3430"); await expect(page.locator(".bo-revision")).toContainText("faltan $50"); await linea(page, 1).fill("3480"); await linea(page, 1).blur(); await expect(linea(page, 1)).toHaveValue("3.480"); await expect(page.locator(".bo-revision li[data-bien]")).toHaveCount(3);
        await page.getByRole("button", { name: "Agregar una línea" }).click(); await page.getByRole("textbox", { name: "Nombre de la línea 9" }).fill("Fósforos"); await linea(page, 9).fill("300"); await expect(page.locator(".bo-revision")).toContainText("sobran $300");
        await page.getByRole("button", { name: "Quitar Fósforos" }).click(); await expect(page.locator(".bo-detalle li")).toHaveCount(8);
        const d = page.waitForEvent("download"); await page.getByRole("button", { name: "Bajar en CSV" }).click(); const f = await d; expect(f.suggestedFilename()).toBe("boleta.csv");
        const filas = readFileSync((await f.path())!, "utf8").trimEnd().split("\r\n"); expect(filas).toHaveLength(9); expect(filas[1]).toBe("2026-12-18;ALMACÉN LA ESQUINA;11.111.111-1;Boleta electrónica;4518;Pan amasado 1,2 kg;3480;22360");
        expect(errores).toEqual([]); expect(fuera).toEqual([]);
    });

    test("varias fotos quedan juntas, y la que no tiene texto lo dice sin trabar a las otras", async ({ page }) => {
        test.setTimeout(120_000); await page.goto("/ia/boleta");
        const foto = readFileSync("public/ia/boleta-ejemplo.jpg"), lisa = await page.evaluate(async () => { const c = Object.assign(document.createElement("canvas"), { width: 400, height: 300 }), x = c.getContext("2d")!; x.fillStyle = "#cbd5e1"; x.fillRect(0, 0, 400, 300); return c.toDataURL("image/png").split(",")[1]!; });
        await page.locator('.ia-boleta input[type="file"]').setInputFiles([{ name: "uno.jpg", mimeType: "image/jpeg", buffer: foto }, { name: "lisa.png", mimeType: "image/png", buffer: Buffer.from(lisa, "base64") }, { name: "rota.png", mimeType: "image/png", buffer: Buffer.from("no es una imagen") }, { name: "dos.jpg", mimeType: "image/jpeg", buffer: foto }]);
        await expect(page.locator(".bo-hojas legend")).toHaveText("2 de 4 boletas leídas", { timeout: 90_000 });
        await page.locator(".bo-hojas label").nth(1).click(); await expect(page.locator(".bo-datos")).toContainText("No se ve texto en esta foto"); await page.getByRole("button", { name: "Quitar esta foto" }).click();
        await page.locator(".bo-hojas label").nth(1).click(); await expect(page.locator(".bo-datos")).toContainText("No se pudo abrir esa imagen"); await page.getByRole("button", { name: "Quitar esta foto" }).click();
        await expect(page.locator(".bo-hojas legend")).toHaveText("2 boletas, $44.720 en total");
        const d = page.waitForEvent("download"); await page.getByRole("button", { name: "Bajar en CSV" }).click(); const f = await d; expect(f.suggestedFilename()).toBe("boletas.csv"); expect(readFileSync((await f.path())!, "utf8").trimEnd().split("\r\n")).toHaveLength(17); await expect(estado(page)).toContainText("Bajaste 2 boletas");
    });
});
