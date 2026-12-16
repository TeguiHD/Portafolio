import { test, expect } from "@playwright/test";

// En local se sirve la carpeta infra/juegos; publicado, dist/sitio es la raíz.
const RUTA = process.env.JUEGOS_URL ? "/openttd/" : "/dist/openttd/";
const CARPETA = "/home/web_user/.openttd";

const tamanos = {
    escritorio: { viewport: { width: 1366, height: 768 } },
    "teléfono en horizontal": { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 },
};

/** Colores distintos en una muestra del lienzo: negro o a medio cargar da muy pocos. */
const colores = (page) => page.evaluate(() => {
    const lienzo = document.querySelector("canvas");
    const muestra = new OffscreenCanvas(160, 90);
    const ctx = muestra.getContext("2d");
    ctx.drawImage(lienzo, 0, 0, 160, 90);
    const datos = ctx.getImageData(0, 0, 160, 90).data;
    const vistos = new Set();
    for (let i = 0; i < datos.length; i += 4) vistos.add((datos[i] << 16) | (datos[i + 1] << 8) | datos[i + 2]);
    return vistos.size;
});

const leer = (page, ruta) => page.evaluate((r) => {
    try { return new TextDecoder().decode(window.Module.FS.readFile(r)); } catch { return null; }
}, ruta);

async function abrir(page) {
    const errores = [];
    page.on("console", (m) => { if (m.type() === "error") errores.push(m.text()); });
    page.on("pageerror", (e) => errores.push(String(e)));
    await page.goto(RUTA);
    await expect(page.locator(".marco-carga")).toBeHidden({ timeout: 45_000 });
    return errores;
}

for (const [nombre, opciones] of Object.entries(tamanos)) {
    test.describe(nombre, () => {
        test.use(opciones);

        test("arranca en español, sin errores, y dibuja el menú", async ({ page }) => {
            const errores = await abrir(page);
            await page.waitForTimeout(20_000);
            expect(await colores(page)).toBeGreaterThan(50);
            expect(await leer(page, `${CARPETA}/openttd.cfg`)).toContain("spanish_MX");
            expect(errores).toEqual([]);
        });
    });
}

test("la configuración sobrevive a una recarga", async ({ page }) => {
    await abrir(page);
    await page.evaluate((c) => new Promise((listo) => {
        const FS = window.Module.FS;
        FS.writeFile(`${c}/openttd.cfg`, new TextDecoder().decode(FS.readFile(`${c}/openttd.cfg`)) + "; marca de la prueba\n");
        window.openttd_syncfs(listo);
    }), CARPETA);
    await page.reload();
    await expect(page.locator(".marco-carga")).toBeHidden({ timeout: 45_000 });
    expect(await leer(page, `${CARPETA}/openttd.cfg`)).toContain("; marca de la prueba");
});

test("exportar descarga la partida guardada", async ({ page }) => {
    await abrir(page);
    await page.evaluate((c) => {
        const FS = window.Module.FS;
        try { FS.mkdir(`${c}/save`); } catch { /* ya existe */ }
        FS.writeFile(`${c}/save/Mi empresa.sav`, new Uint8Array([79, 84, 84, 88, 1, 2, 3]));
    }, CARPETA);
    await page.getByRole("button", { name: "Exportar partida" }).click();
    const descarga = page.waitForEvent("download");
    await page.getByRole("dialog").getByRole("button", { name: /Mi empresa/ }).click();
    expect((await descarga).suggestedFilename()).toBe("Mi empresa.sav");
});

test("sin partidas guardadas, exportar lo explica", async ({ page }) => {
    await abrir(page);
    await page.getByRole("button", { name: "Exportar partida" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Aún no hay partidas guardadas" })).toBeVisible();
});

test("importar deja la partida en la carpeta de partidas", async ({ page }) => {
    await abrir(page);
    const eleccion = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Importar partida" }).click();
    await (await eleccion).setFiles({ name: "Traída.sav", mimeType: "application/octet-stream", buffer: Buffer.from([79, 84, 84, 88]) });
    await expect(page.getByRole("status").filter({ hasText: "Traída.sav" })).toBeVisible();
    expect(await page.evaluate((c) => window.Module.FS.readdir(`${c}/save`), CARPETA)).toContain("Traída.sav");
});

test("abierto en dos pestañas, la segunda no arranca hasta que se cierre la primera", async ({ context }) => {
    const primera = await context.newPage();
    await abrir(primera);
    const segunda = await context.newPage();
    let motorPedido = false;
    segunda.on("request", (r) => { if (/openttd(\.[0-9a-f]{16})?\.js$/.test(r.url())) motorPedido = true; });
    await segunda.goto(RUTA);
    await expect(segunda.getByRole("status").filter({ hasText: "abierto en otra pestaña" })).toBeVisible();
    await segunda.waitForTimeout(1500);
    expect(motorPedido).toBe(false);
    await primera.close();
    await expect(segunda.locator(".marco-carga")).toBeHidden({ timeout: 45_000 });
});

/** Importa un .sav por el botón de la barra. */
async function importarArchivo(page, nombre, bytes) {
    const eleccion = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Importar partida" }).click();
    await (await eleccion).setFiles({ name: nombre, mimeType: "application/octet-stream", buffer: Buffer.from(bytes) });
}

test("importar una partida con el nombre de otra no la pisa", async ({ page }) => {
    await abrir(page);
    await importarArchivo(page, "Misma.sav", [1, 1, 1]);
    await expect(page.getByRole("status").filter({ hasText: "«Misma.sav»" })).toBeVisible();
    await importarArchivo(page, "Misma.sav", [2, 2, 2]);
    await expect(page.getByRole("status").filter({ hasText: "«Misma (2).sav»" })).toBeVisible();
    const leidas = await page.evaluate((c) => [...window.Module.FS.readFile(`${c}/save/Misma.sav`), ...window.Module.FS.readFile(`${c}/save/Misma (2).sav`)], CARPETA);
    expect(leidas).toEqual([1, 1, 1, 2, 2, 2]);
});

test("si el navegador no guarda la partida importada, lo dice en vez de darla por guardada", async ({ page }) => {
    await abrir(page);
    await page.evaluate(() => { window.Module.FS.syncfs = (_poblar, listo) => setTimeout(() => listo(new Error("lleno")), 0); });
    await importarArchivo(page, "Sin espacio.sav", [79, 84, 84, 88]);
    await expect(page.getByRole("status").filter({ hasText: "No se pudo guardar en el navegador" })).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "quedó en Cargar partida" })).toHaveCount(0);
});

test("mientras el juego carga, importar pide esperar (lo importado se perdería al leer las partidas)", async ({ page }) => {
    let soltar;
    const retenida = new Promise((r) => { soltar = r; });
    await page.route(/openttd(\.[0-9a-f]{16})?\.data$/, async (ruta) => { await retenida; await ruta.continue(); });
    await page.goto(RUTA);
    let elegido = false;
    page.on("filechooser", () => { elegido = true; });
    await page.getByRole("button", { name: "Importar partida" }).click();
    await expect(page.getByRole("status").filter({ hasText: "termine de cargar" })).toBeVisible();
    expect(elegido).toBe(false);
    soltar();
});
