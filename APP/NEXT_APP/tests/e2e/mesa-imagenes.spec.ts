import { expect, test, type Page } from "@playwright/test";

/** Las nueve herramientas de imagen y el lote, sobre la mesa de dos lados (src/components/tools/mesa/MesaImagen.tsx). */
test.setTimeout(90_000);

async function fixture(page: Page, nombre = "prueba.png") {
    const encoded = await page.evaluate(() => {
        const canvas = document.createElement("canvas");
        canvas.width = 320; canvas.height = 240;
        const context = canvas.getContext("2d")!;
        context.fillStyle = "#1c7866"; context.fillRect(0, 0, 320, 240);
        context.fillStyle = "#edbd89"; context.fillRect(80, 60, 160, 120);
        return canvas.toDataURL("image/png").split(",")[1];
    });
    return { name: nombre, mimeType: "image/png", buffer: Buffer.from(encoded, "base64") };
}
const cargar = async (page: Page) => page.getByLabel("Seleccionar imagen", { exact: true }).setInputFiles(await fixture(page));
const sinDesborde = async (page: Page, ancho: number) => {
    await page.setViewportSize({ width: ancho, height: 850 });
    // html y body recortan lo que se sale: se mira cada elemento, salvo lo que va dentro de algo que recorta o desliza a propósito.
    const salidos = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("main *")].filter((e) => {
        const r = e.getBoundingClientRect(); if (r.width < 1 || (r.right <= innerWidth + 1 && r.left >= -1) || e.closest(".sr-only")) return false;
        for (let p = e.parentElement; p && p.tagName !== "MAIN"; p = p.parentElement) if (getComputedStyle(p).overflowX !== "visible") return false;
        return true;
    }).map((e) => `${e.tagName}.${e.className}`));
    expect(salidos).toEqual([]);
};

/** Pulsar y mantener: hover() espera a que el botón esté estable y a la vista antes de bajar el ratón. */
async function mantener(page: Page, nombre: string) {
    await page.getByRole("button", { name: nombre, exact: true }).hover();
    await page.mouse.down();
    return async () => { await page.mouse.up(); };
}

test("quitar fondo: se ve el avance, se recupera de un error, y comparar, máscara y cambios funcionan", async ({ page, context }) => {
    await context.route("**/ia/relieve/fondo-1.7.0/**", (route) => route.abort("failed"));
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/herramientas/quitar-fondo");
    await cargar(page);
    await expect(page.getByRole("heading", { name: "El recorte no se completó" })).toBeVisible({ timeout: 60_000 });
    await page.getByRole("button", { name: "Abrir editor manual" }).click();

    const canvas = page.getByLabel("Resultado editable", { exact: true });
    const alpha = () => canvas.evaluate((node: HTMLCanvasElement) => node.getContext("2d")!.getImageData(node.width / 2, node.height / 2, 1, 1).data[3]);
    // Las herramientas van con su nombre, debajo de la imagen y a la vista sin bajar.
    const barra = page.getByRole("toolbar", { name: "Herramientas de retoque" });
    const caja = (await barra.boundingBox())!, escenario = (await page.locator(".mesa-escenario").boundingBox())!;
    expect(caja.y).toBeGreaterThanOrEqual(escenario.y + escenario.height - 1);
    for (const nombre of ["Borrar", "Restaurar", "Deshacer", "Rehacer", "Ver máscara"]) await expect(barra.getByText(nombre, { exact: true })).toBeVisible();

    await page.getByLabel("Dureza", { exact: true }).fill("100");
    const box = (await canvas.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect.poll(alpha).toBe(0);
    await expect(page.locator(".mesa-cambios")).toHaveText("1 cambio");

    const comparar = page.getByRole("button", { name: "Comparar con el original", exact: true });
    const soltar = await mantener(page, "Comparar con el original");
    await expect.poll(alpha).toBe(255);
    await expect(comparar).toHaveAttribute("aria-pressed", "true");
    // La página puede estar deslizándose, o el dedo correrse: mientras no se suelte, se sigue comparando.
    await page.mouse.move(20, 20);
    await page.waitForTimeout(150);
    await expect(comparar).toHaveAttribute("aria-pressed", "true");
    await soltar();
    await expect.poll(alpha).toBe(0);

    await page.getByRole("button", { name: "Ver máscara", exact: true }).click();
    await expect(page.getByLabel("Máscara editable del recorte", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Ver máscara", exact: true }).click();
    await expect(canvas).toBeVisible();

    await canvas.focus();
    await page.keyboard.down("c");
    await expect.poll(alpha).toBe(255);
    await page.keyboard.up("c");
    await expect.poll(alpha).toBe(0);
    await sinDesborde(page, 390);
});

test("quitar fondo: con movimiento reducido no queda ninguna animación activa", async ({ page, context }) => {
    await context.route("**/ia/relieve/fondo-1.7.0/**", (route) => route.abort("failed"));
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/herramientas/quitar-fondo");
    await cargar(page);
    await page.getByRole("button", { name: "Abrir editor manual" }).click({ timeout: 60_000 });
    const animadas = await page.evaluate(() => { const todo = [...document.querySelectorAll(".mi, .mi *")]; return { hay: todo.length, mueven: todo.filter((e) => getComputedStyle(e).animationName !== "none").length }; });
    expect(animadas.hay).toBeGreaterThan(20);
    expect(animadas.mueven).toBe(0);
});

test("recortar: modos con nombre, proporciones, y la medida que va a salir", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/herramientas/recortar-imagen");
    await cargar(page);
    const barra = page.getByRole("toolbar", { name: "Herramientas de recorte" });
    await expect(barra.getByRole("button", { name: "Recortar", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".mi-medida")).toHaveText("320 × 240");
    await page.getByRole("button", { name: /^16:9:/ }).click();
    await expect(page.getByRole("button", { name: /^16:9:/ })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".mi-medida")).toHaveText("320 × 180");
    await expect(page.getByRole("button", { name: /Descargar/ })).toBeEnabled();
    await expect(page.getByLabel("Zoom", { exact: true })).toBeVisible();
    await barra.getByRole("button", { name: "Marcar sujeto", exact: true }).click();
    await expect(page.getByLabel("Margen", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Zoom", { exact: true })).toHaveCount(0);
    await sinDesborde(page, 375);
    // En el celular las siete proporciones caben en dos filas.
    const filas = await page.locator(".mi-proporcion button").evaluateAll((b) => new Set(b.map((e) => Math.round(e.getBoundingClientRect().top))).size);
    expect(filas).toBe(2);
});

test("comprimir: la cifra dice cuánto baja, comparar muestra el original y los ajustes van al lado", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/herramientas/comprimir-imagen");
    await cargar(page);
    await expect(page.locator(".md-grande")).toHaveText(/% (menos|más)|Pesa lo mismo/);
    await expect(page.locator(".md-rotulo").first()).toHaveText(/^De .+ a .+/);
    await expect(page.getByRole("img", { name: "Vista previa del resultado" })).toBeVisible();
    const soltar = await mantener(page, "Comparar con el original");
    await expect(page.getByRole("img", { name: "Imagen original" })).toBeVisible();
    await soltar();
    await expect(page.getByRole("img", { name: "Vista previa del resultado" })).toBeVisible();
    const imagen = (await page.locator(".mesa-escenario").boundingBox())!, ajustes = (await page.getByRole("group", { name: "Ajustes de imagen" }).boundingBox())!;
    expect(ajustes.x).toBeGreaterThanOrEqual(imagen.x + imagen.width - 1);
    await sinDesborde(page, 375);
});

test("en el celular la imagen acompaña mientras se mueven los ajustes, y no queda bajo la barra del sitio", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/herramientas/comprimir-imagen");
    await cargar(page);
    await expect(page.getByRole("button", { name: "Descargar", exact: true })).toBeEnabled();
    await page.getByLabel("Lado máximo (px)").evaluate((e) => e.scrollIntoView({ block: "end", behavior: "instant" }));
    const caja = (await page.locator(".mesa-escenario").boundingBox())!, campo = (await page.getByLabel("Lado máximo (px)").boundingBox())!;
    expect(caja.y).toBeGreaterThanOrEqual(56);
    expect(caja.y + caja.height).toBeLessThanOrEqual(campo.y);
    await expect(page.getByRole("img", { name: "Vista previa del resultado" })).toBeInViewport({ ratio: 0.9 });
});

for (const caso of [
    { ruta: "/herramientas/favicon", boton: "Descargar ZIP" },
    { ruta: "/herramientas/convertir-ico", boton: "Descargar ICO" },
    { ruta: "/herramientas/marca-agua", boton: "Descargar PNG con marca de agua" },
    { ruta: "/herramientas/paleta-colores", boton: "Descargar CSS" },
]) {
    test(`${caso.ruta}: descarga y el ícono lo confirma`, async ({ page }) => {
        await page.goto(caso.ruta);
        await cargar(page);
        const download = page.getByRole("button", { name: caso.boton, exact: true });
        await expect(download).toBeEnabled({ timeout: 20_000 });
        const event = page.waitForEvent("download");
        await download.click();
        await event;
        await expect(download.locator(".mesa-ico-descargar")).toHaveAttribute("data-listo", "true");
        await sinDesborde(page, 375);
    });
}

test("nada de letra chica: con una imagen cargada, todo mide 13 px o más y se puede tocar", async ({ page, context }) => {
    await context.route("**/ia/relieve/fondo-1.7.0/**", (route) => route.abort("failed"));
    await page.setViewportSize({ width: 390, height: 844 });
    for (const slug of ["convertir-imagen", "comprimir-imagen", "redimensionar", "recortar-imagen", "marca-agua", "paleta-colores", "favicon", "convertir-ico", "quitar-fondo"]) {
        await page.goto(`/herramientas/${slug}`);
        await cargar(page);
        await page.locator(".mi").waitFor();
        await page.waitForTimeout(500);
        const malos = await page.evaluate(() => {
            const chicos = [...document.querySelectorAll<HTMLElement>(".mi *")].filter((e) => !e.closest(".sr-only") && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()) && parseFloat(getComputedStyle(e).fontSize) < 13).map((e) => `letra ${e.textContent!.trim().slice(0, 30)}`);
            const bajos = [...document.querySelectorAll<HTMLElement>(".mi button, .mi input:not(.sr-only):not([role=switch])")].filter((e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.height < 34; }).map((e) => `toque ${e.getAttribute("aria-label") ?? e.id ?? e.textContent}`);
            return [...chicos, ...bajos];
        });
        expect(malos, slug).toEqual([]);
    }
});

test("elegir imagen: con el dedo ofrece la cámara y no habla de soltar; con ratón, al revés", async ({ page, browser }) => {
    await page.goto("/herramientas/comprimir-imagen");
    await expect(page.getByRole("button", { name: "Elegir imágenes" })).toBeVisible();
    await expect(page.locator(".zi-soltar")).toBeVisible();
    await expect(page.getByRole("button", { name: "Sacar una foto" })).toBeHidden();
    const celular = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const otra = await celular.newPage();
    await otra.goto(new URL("/herramientas/comprimir-imagen", page.url()).href);
    await expect(otra.getByRole("button", { name: "Sacar una foto" })).toBeVisible();
    await expect(otra.locator(".zi-soltar")).toBeHidden();
    await otra.getByLabel("Foto de la cámara").setInputFiles(await fixture(otra, "camara.png"));
    await expect(otra.getByRole("heading", { name: "camara.png" })).toBeVisible();
    await otra.goto(new URL("/herramientas/favicon", page.url()).href);
    await expect(otra.getByRole("button", { name: "Elegir tu logo" })).toBeVisible();
    await expect(otra.getByRole("button", { name: "Sacar una foto" })).toHaveCount(0);
    await otra.goto(new URL("/herramientas/unir-pdf", page.url()).href);
    await expect(otra.getByRole("button", { name: "Elegir PDF o imágenes" })).toBeVisible();
    await expect(otra.locator(".do-soltar")).toBeHidden();
    await celular.close();
});
