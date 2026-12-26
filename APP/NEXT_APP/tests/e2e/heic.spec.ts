import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { leerFoto } from "../../src/lib/tools/metadatos-foto";

/** Fotos HEIC de iPhone y «Probar con un ejemplo» en las herramientas de imagen (src/components/tools/ImageDropzone.tsx). */
test.setTimeout(90_000);
const HEIC = "tests/fixtures/foto-celular.heic";
const elegir = (page: Page) => page.getByLabel("Seleccionar imagen", { exact: true }).first();
/** Medidas y color de las cuatro esquinas de una imagen descargada, leídas en el navegador. */
const mirar = (page: Page, ruta: string, tipo = "image/jpeg") => page.evaluate(async ([b64, t]) => {
    const m = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: t })), c = new OffscreenCanvas(m.width, m.height), g = c.getContext("2d")!; g.drawImage(m, 0, 0);
    const en = (x: number, y: number) => { const [r, v, a] = g.getImageData(x, y, 1, 1).data; return r! > 180 && v! > 150 ? "amarillo" : r! > v! && r! > a! ? "rojo" : v! > a! ? "verde" : "azul"; };
    return { ancho: m.width, alto: m.height, esquinas: [en(20, 20), en(m.width - 20, 20), en(20, m.height - 20), en(m.width - 20, m.height - 20)] };
}, [readFileSync(ruta).toString("base64"), tipo] as const);

test("convertir: una foto HEIC sale en JPG, derecha y con sus colores", async ({ page }) => {
    const violaciones: string[] = []; page.on("console", (m) => { if (/Content Security Policy/i.test(m.text())) violaciones.push(m.text()); });
    await page.goto("/herramientas/convertir-imagen"); await elegir(page).setInputFiles(HEIC);
    await expect(page.getByText("foto-celular.jpg").first()).toBeVisible({ timeout: 40_000 });
    const jpg = page.getByRole("button", { name: /^JPE?G$/ }).first(); if (await jpg.isVisible()) await jpg.click();
    const baja = page.waitForEvent("download"); await page.getByRole("button", { name: /^Descargar/ }).first().click(); const d = await baja;
    expect(await mirar(page, await d.path(), d.suggestedFilename().endsWith("webp") ? "image/webp" : "image/jpeg")).toEqual({ ancho: 240, alto: 320, esquinas: ["verde", "amarillo", "rojo", "azul"] });
    expect(violaciones).toEqual([]);
});

test("un HEIC dañado se avisa con palabras y se puede elegir otro", async ({ page }) => {
    await page.goto("/herramientas/recortar-imagen"); const malo = readFileSync(HEIC).subarray(0, 700);
    await elegir(page).setInputFiles({ name: "rota.heic", mimeType: "image/heic", buffer: malo });
    await expect(page.getByRole("alert").filter({ hasText: /HEIC/ })).toBeVisible({ timeout: 40_000 });
    await elegir(page).setInputFiles(HEIC); await expect(page.getByText("foto-celular.jpg").first()).toBeVisible({ timeout: 40_000 });
});

test("metadatos: muestra dónde se tomó un HEIC y la copia limpia sale en JPG sin nada", async ({ page }) => {
    await page.goto("/herramientas/metadatos"); await page.locator('input[type="file"]').first().setInputFiles(HEIC);
    await expect(page.locator("main")).toContainText("-33.43", { timeout: 40_000 }); await expect(page.locator("main")).toContainText("Celular X");
    const baja = page.waitForEvent("download"); await page.getByRole("button", { name: "Descargar copia limpia" }).click(); const d = await baja; expect(d.suggestedFilename()).toMatch(/\.jpg$/);
    const b = readFileSync(await d.path()); expect([b[0], b[1]]).toEqual([0xFF, 0xD8]); const l = leerFoto(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer); expect(l.gps).toBeNull(); expect(l.datos).toEqual([]);
});

test("imágenes a PDF acepta HEIC", async ({ page }) => {
    await page.goto("/herramientas/imagenes-a-pdf"); await page.locator('input[type="file"]').first().setInputFiles(HEIC);
    const baja = page.waitForEvent("download", { timeout: 60_000 }); await page.getByRole("button", { name: /PDF/ }).last().click(); expect((await baja).suggestedFilename()).toMatch(/\.pdf$/);
});

for (const [slug, algo] of [["convertir-imagen", /reparto/], ["comprimir-imagen", /reparto/], ["redimensionar", /reparto/], ["recortar-imagen", /reparto/], ["quitar-fondo", /mirador/], ["marca-agua", /reparto/], ["paleta-colores", /#[0-9a-f]{6}/i], ["favicon", /logo/], ["convertir-ico", /logo/]] as const) {
    test(`probar con un ejemplo: ${slug}`, async ({ page, context }) => {
        await context.route("**/ia/relieve/fondo-1.7.0/**", (r) => r.abort("failed"));
        await page.goto(`/herramientas/${slug}`); await page.getByRole("button", { name: "Probar con un ejemplo" }).first().click();
        await expect(page.locator("main")).toContainText(algo, { timeout: 30_000 });
    });
}

test("el recuadro con su botón de ejemplo cabe en un teléfono angosto", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    for (const slug of ["convertir-imagen", "censurar-imagen", "favicon"]) { await page.goto(`/herramientas/${slug}`); const b = (await page.getByRole("button", { name: "Probar con un ejemplo" }).first().boundingBox())!; expect(b.height).toBeGreaterThanOrEqual(44); expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(320); expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0); }
});
