import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { leerFoto } from "../../src/lib/tools/metadatos-foto";

/** Censurar una imagen en la página: buscar, marcar a mano, ajustar y descargar una copia de verdad tapada. */
test.setTimeout(120_000);
const zonas = (page: Page) => page.locator(".cz-zona"), estado = (page: Page) => page.locator('.cz p[role="status"]').last();
const abrir = async (page: Page, archivo?: string) => {
    await page.goto("/herramientas/censurar-imagen");
    if (archivo) await page.getByLabel("Seleccionar imagen", { exact: true }).setInputFiles(archivo); else await page.getByRole("button", { name: "Probar con un ejemplo" }).click();
    await expect(page.locator(".cz-escena canvas")).toBeVisible({ timeout: 20_000 });
    // El puntero de la prueba solo llega a lo que se ve: la foto entera, dentro de la ventana.
    await page.locator(".cz-escena").evaluate((e) => scrollTo({ top: e.getBoundingClientRect().top + scrollY - 160, behavior: "instant" }));
};
/** Baja la copia y dice qué parte de una caja (en px de la foto) es negra. */
const bajar = async (page: Page) => {
    const baja = page.waitForEvent("download"); await page.getByRole("button", { name: "Descargar", exact: true }).click(); const d = await baja, b = readFileSync(await d.path());
    const negro = (x: number, y: number, w: number, h: number) => page.evaluate(async ([b64, x, y, w, h]) => {
        const m = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))])), g = new OffscreenCanvas(m.width, m.height).getContext("2d")!; g.drawImage(m, 0, 0); const p = g.getImageData(x, y, w, h).data; let n = 0;
        for (let i = 0; i < p.length; i += 4) if (p[i]! + p[i + 1]! + p[i + 2]! < 40) n++; return n / (w * h);
    }, [b.toString("base64"), x, y, w, h] as const);
    return { nombre: d.suggestedFilename(), bytes: b, negro };
};
const arrastrar = async (page: Page, desde: [number, number], hasta: [number, number]) => {
    const r = (await page.locator(".cz-escena").boundingBox())!, en = ([x, y]: [number, number]) => [r.x + r.width * x, r.y + r.height * y] as const;
    await page.mouse.move(...en(desde)); await page.mouse.down(); await page.mouse.move(...en([(desde[0] + hasta[0]) / 2, (desde[1] + hasta[1]) / 2])); await page.mouse.move(...en(hasta)); await page.mouse.up();
};

test("la credencial de ejemplo: encuentra la cara y los cuatro datos, y la copia sale negra ahí y sin metadatos", async ({ page }) => {
    const violaciones: string[] = [], afuera: string[] = []; page.on("console", (m) => { if (/Content Security Policy/i.test(m.text())) violaciones.push(m.text()); });
    page.on("request", (r) => { if (r.method() !== "GET" && (r.postDataBuffer()?.length ?? 0) > 5000) afuera.push(r.url()); });
    await abrir(page); await page.getByRole("button", { name: "Buscar caras y datos" }).click();
    await expect(estado(page)).toHaveText(/^Se taparon: 1 cara y 4 datos\./, { timeout: 90_000 });
    for (const n of ["Cara 1", "RUT 1", "Teléfono 1", "Correo 1", "Dirección 1"]) await expect(page.getByRole("group", { name: n, exact: true })).toBeVisible();
    // Después de leer, un nombre se tapa escribiéndolo.
    await page.getByLabel(/^Tapar un texto/).fill("francisca ejemplo rojas"); await page.getByRole("button", { name: "Tapar", exact: true }).click(); await expect(estado(page)).toHaveText("Se tapó «francisca ejemplo rojas» en 1 lugar.");
    const c = await bajar(page); expect(c.nombre).toBe("credencial_censurada.jpg");
    // Nombre, RUT, teléfono, correo y dirección, donde están escritos en la imagen.
    for (const [x, y, w, h] of [[500, 312, 455, 26], [502, 418, 224, 26], [504, 520, 288, 26], [506, 624, 394, 26], [508, 726, 572, 26]] as const) expect(await c.negro(x, y, w, h), `${x},${y}`).toBeGreaterThan(0.985);
    expect(await c.negro(1000, 300, 200, 100)).toBe(0);
    const l = leerFoto(c.bytes.buffer.slice(c.bytes.byteOffset, c.bytes.byteOffset + c.bytes.length) as ArrayBuffer); expect(l.datos).toEqual([]);
    // Buscar otra vez no repite lo tapado.
    const antes = await zonas(page).count(); await page.getByRole("button", { name: "Buscar caras y datos" }).click(); await expect(estado(page)).toHaveText(/^Ya estaban tapados/, { timeout: 60_000 }); expect(await zonas(page).count()).toBe(antes);
    expect(violaciones).toEqual([]); expect(afuera).toEqual([]);
});

test("en una pintura con ocho personas tapa todas las caras", async ({ page }) => {
    await abrir(page, "tests/fixtures/leccion-tulp.jpg"); await page.getByRole("button", { name: "Buscar caras y datos" }).click(); await expect(estado(page)).toHaveText(/^Se taparon: \d+ caras/, { timeout: 90_000 });
    // El centro de cada cara, en partes de la foto, cae dentro de una zona ovalada.
    const cajas = await zonas(page).evaluateAll((e) => e.filter((x) => (x as HTMLElement).dataset.forma === "ovalo").map((x) => { const s = (x as HTMLElement).style; return [s.left, s.top, s.width, s.height].map((v) => parseFloat(v) / 100); }));
    for (const [x, y] of [[0.635, 0.358], [0.279, 0.175], [0.503, 0.28], [0.329, 0.341], [0.178, 0.482], [0.366, 0.507], [0.431, 0.462], [0.066, 0.48]] as const) expect(cajas.some(([l, t, w, h]) => x > l! && x < l! + w! && y > t! && y < t! + h!), `${x},${y}`).toBe(true);
});

test("a mano: marcar, mover, estirar, deshacer y quitar, con el puntero y con el teclado", async ({ page }) => {
    await abrir(page); await expect(page.getByRole("button", { name: "Descargar", exact: true })).toBeDisabled();
    await arrastrar(page, [0.4, 0.3], [0.7, 0.4]); await expect(zonas(page)).toHaveCount(1); const z = zonas(page).first(), caja = async () => (await z.boundingBox())!, a = await caja();
    await arrastrar(page, [0.55, 0.35], [0.55, 0.6]); const b = await caja(); expect(b.y - a.y).toBeGreaterThan(40); expect(Math.abs(b.width - a.width)).toBeLessThan(2);
    const e = (await z.locator('[data-esquina="se"]').boundingBox())!; await page.mouse.move(e.x + e.width / 2, e.y + e.height / 2); await page.mouse.down(); await page.mouse.move(e.x + 60, e.y + 50); await page.mouse.up(); const c = await caja(); expect(c.width - b.width).toBeGreaterThan(40); expect(c.height - b.height).toBeGreaterThan(30);
    await page.getByRole("button", { name: "Deshacer" }).click(); expect(Math.abs((await caja()).width - b.width)).toBeLessThan(2);
    const tomar = z.locator(".cz-tomar"); await tomar.focus(); await page.keyboard.press("ArrowRight"); expect((await caja()).x).toBeGreaterThan(b.x); await page.keyboard.press("Shift+ArrowRight"); expect((await caja()).width).toBeGreaterThan(b.width);
    // Con el mismo panel, sin arrastrar.
    await page.getByRole("button", { name: "Más grande" }).click(); await page.getByRole("button", { name: "Pixelado" }).click(); await expect(page.getByText("Para texto usa negro", { exact: false })).toBeVisible(); await page.getByRole("button", { name: "Óvalo" }).click(); await expect(z).toHaveAttribute("data-forma", "ovalo");
    await tomar.focus(); await page.keyboard.press("Delete"); await expect(zonas(page)).toHaveCount(0); await page.keyboard.press("Control+z"); await expect(zonas(page)).toHaveCount(1);
    await page.getByRole("button", { name: "Agregar una zona" }).click(); await expect(zonas(page)).toHaveCount(2); await page.getByRole("button", { name: "Quitar todas" }).click(); await expect(zonas(page)).toHaveCount(0);
});

test("lo pixelado cambia de verdad y no deja leer; un arrastre hacia afuera no se sale de la foto", async ({ page }) => {
    await abrir(page); await page.getByRole("button", { name: "Pixelado" }).click(); await arrastrar(page, [0.33, 0.32], [0.72, 0.4]); await arrastrar(page, [0.8, 0.8], [0.999, 0.999]);
    const r = (await page.locator(".cz-escena").boundingBox())!; await page.mouse.move(r.x + r.width * 0.9, r.y + r.height * 0.1); await page.mouse.down(); await page.mouse.move(r.x + r.width + 300, r.y - 200, { steps: 4 }); await page.mouse.up(); await expect(zonas(page)).toHaveCount(3);
    for (const z of await zonas(page).all()) { const b = (await z.boundingBox())!; expect(b.x).toBeGreaterThanOrEqual(r.x - 1); expect(b.y).toBeGreaterThanOrEqual(r.y - 1); expect(b.x + b.width).toBeLessThanOrEqual(r.x + r.width + 1); expect(b.y + b.height).toBeLessThanOrEqual(r.y + r.height + 1); }
    // La letra del nombre es casi negra: en los bloques promediados ya no queda nada tan oscuro.
    const c = await bajar(page); expect(await c.negro(500, 310, 455, 30)).toBe(0);
});

test("cambiar de foto parte de cero, y sin conexión con los lectores igual se marca a mano", async ({ page, context }) => {
    await context.route(/\/ia\/(censura|documentos|tararea)\//, (r) => r.abort("failed")); await abrir(page); await arrastrar(page, [0.4, 0.3], [0.7, 0.4]); await page.getByRole("button", { name: "Buscar caras y datos" }).click();
    await expect(estado(page)).toHaveText(/^No se pudo buscar\..*a mano\.$/, { timeout: 60_000 }); await expect(zonas(page)).toHaveCount(1); await page.getByRole("button", { name: "Cambiar foto" }).click(); await expect(page.getByRole("button", { name: "Probar con un ejemplo" })).toBeVisible();
    await page.getByRole("button", { name: "Probar con un ejemplo" }).click(); await expect(page.locator(".cz-escena canvas")).toBeVisible(); await expect(zonas(page)).toHaveCount(0);
});

test.describe("con el dedo", () => {
    test.use({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 740 } });
    test("en un teléfono cabe, los botones son grandes y se agrega una zona sin arrastrar", async ({ page }) => {
        await abrir(page); await page.getByRole("button", { name: "Agregar una zona" }).tap(); await expect(zonas(page)).toHaveCount(1); await page.getByRole("button", { name: "Abajo", exact: true }).tap();
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
        for (const b of await page.locator(".cz button:visible:not(.cz-tomar)").all()) expect((await b.boundingBox())!.height, await b.innerText()).toBeGreaterThanOrEqual(39.5);
        const t = (await page.locator(".cz-tomar").boundingBox())!; expect(Math.min(t.width, t.height)).toBeGreaterThanOrEqual(31.5);
    });
});
