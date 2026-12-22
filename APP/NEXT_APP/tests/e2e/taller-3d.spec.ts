import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { glb } from "../../src/modules/taller3d/glb";
import { PASOS, PREGUNTAS, RESPONDEN } from "../../src/modules/taller3d/datos";
import { COSAS } from "../../src/modules/esquina/equipo";

/** /3d: la esquina para desarmarla y la ruta para aprender. Diseño: docs/superpowers/specs/2026-12-22-esquina-por-dentro-design.md */
const taller = (page: Page) => page.locator(".t3[data-tocadas]");
async function abrir(page: Page, ruta = "/3d") {
    await page.goto(ruta);
    await expect(taller(page)).toHaveAttribute("data-estado", "lista", { timeout: 30_000 });
}
/** Lo que trae un GLB: la cabecera, el JSON y dónde empiezan los datos. */
function leer(b: Buffer) {
    const largo = b.readUInt32LE(12);
    return { magia: b.toString("ascii", 0, 4), version: b.readUInt32LE(4), total: b.readUInt32LE(8), json: JSON.parse(b.toString("utf8", 20, 20 + largo)), datos: 28 + largo };
}
async function bajar(page: Page, boton: string | RegExp) {
    const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: boton }).click()]);
    return { nombre: d.suggestedFilename(), datos: await readFile(await d.path()) };
}

test.describe("el archivo GLB", () => {
    const cuadrado = {
        posiciones: new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0]), normales: new Float32Array(Array.from({ length: 6 }, () => [0, 0, 2]).flat()),
        colores: new Float32Array(Array.from({ length: 6 }, () => [1, 0.5, 0]).flat()), indices: new Uint32Array([0, 1, 2, 3, 4, 5]),
    };
    test("une los vértices repetidos, deja las normales de largo 1 y declara bien los tamaños", () => {
        const b = Buffer.from(glb(cuadrado)), g = leer(b);
        expect([g.magia, g.version, g.total]).toEqual(["glTF", 2, b.length]);
        expect(g.json.accessors.map((a: { count: number }) => a.count)).toEqual([4, 4, 4, 6]);
        expect([g.json.accessors[0].min, g.json.accessors[0].max]).toEqual([[0, 0, 0], [1, 1, 0]]);
        expect(g.datos + g.json.buffers[0].byteLength).toBe(b.length);
        expect(b.readFloatLE(g.datos + g.json.bufferViews[1].byteOffset + 8)).toBe(1);
        expect(g.json.nodes[0].scale).toBeUndefined();
        expect(leer(Buffer.from(glb(cuadrado, { escala: 0.02 }))).json.nodes[0].scale).toEqual([0.02, 0.02, 0.02]);
    });
    test("cada cosa que responde en la escena tiene su botón", () => {
        expect(RESPONDEN.map((r) => r.id).sort()).toEqual([...COSAS].sort());
    });
});

test("el contenido llega en el HTML, con sus datos para buscadores", async ({ request }) => {
    const html = await (await request.get("/3d")).text();
    expect(html).toContain("Modelado 3D que se toca");
    for (const p of PASOS) expect(html).toContain(p.titulo);
    for (const q of PREGUNTAS) expect(html).toContain(q.p);
    expect(html).toContain('"@type":"3DModel"');
    expect(html).toMatch(/<link rel="canonical" href="https:\/\/devnico\.cl\/3d"/);
    expect(await (await request.get("/sitemap.xml")).text()).toContain("/3d</loc>");
    const modelo = await request.get("/3d/esquina.glb");
    expect(modelo.status()).toBe(200);
    expect(leer(await modelo.body()).json.nodes[0].scale).toEqual([0.02, 0.02, 0.02]);
});

test("cada botón hace lo suyo, y se cuentan las que ya se usaron", async ({ page }) => {
    await abrir(page);
    const toldo = page.getByRole("button", { name: /^El toldo/ });
    await expect(toldo).toHaveAttribute("aria-pressed", "true");
    await toldo.click();
    await expect(page.getByText("1 de 11")).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "El toldo se recoge y se abre." })).toBeAttached();
    await expect(toldo).toHaveAttribute("aria-pressed", "false", { timeout: 15_000 });
    // El farol y el selector de hora son la misma cosa.
    await page.getByRole("radio", { name: "Día" }).check({ force: true });
    await page.getByRole("button", { name: /^El farol/ }).click();
    await expect(page.getByRole("radio", { name: "Noche" })).toBeChecked({ timeout: 15_000 });
});

test("las capas: con el deslizador, con el teclado y con sus nombres", async ({ page }) => {
    await abrir(page);
    const capa = page.getByRole("slider", { name: "De la malla a la luz" });
    await expect(capa).toHaveAttribute("aria-valuetext", "Luz");
    await capa.focus(); await page.keyboard.press("Home");
    await expect(capa).toHaveAttribute("aria-valuetext", "Malla");
    await page.keyboard.press("ArrowRight");
    await expect(capa).toHaveAttribute("aria-valuetext", "Entre malla y arcilla");
    await page.getByRole("button", { name: "Sombra", exact: true }).click();
    await expect(capa).toHaveValue("2");
    await expect(page.getByText("La luz del sol y los rincones oscuros.")).toBeVisible();
});

test("el letrero acerca la cámara a la florería, sale en el modelo y viaja en el enlace sin pasar por el servidor", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const pedidos: string[] = [];
    page.on("request", (r) => pedidos.push(decodeURIComponent(r.url())));
    await abrir(page);
    const antes = leer((await bajar(page, "Descargar el modelo (GLB)")).datos);
    await page.getByLabel("El letrero, con tu nombre").fill("Peña & Rosas");
    await expect(page.getByRole("radio", { name: "Florería" })).toBeChecked();
    const { nombre, datos } = await bajar(page, "Descargar el modelo (GLB)"), despues = leer(datos);
    expect(nombre).toBe("esquina.glb");
    expect(despues.total).toBe(datos.length);
    // A tamaño real, y con otras letras: cambia la cantidad de caras.
    expect(despues.json.nodes[0].scale).toBeUndefined();
    expect(despues.json.accessors[3].count).not.toBe(antes.json.accessors[3].count);
    await page.getByRole("button", { name: "Copiar enlace con este letrero" }).click();
    await expect(page.getByRole("button", { name: "Enlace copiado" })).toBeVisible();
    const enlace = await page.evaluate(() => navigator.clipboard.readText());
    expect(enlace).toMatch(/\/3d#letrero=/);
    const otra = await context.newPage();
    await abrir(otra, enlace);
    await expect(otra.getByLabel("El letrero, con tu nombre")).toHaveValue("Peña & Rosas");
    expect(pedidos.filter((u) => u.includes("Peña"))).toEqual([]);
});

test("la imagen sale sin fondo y grande, aunque la pantalla sea chica", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await abrir(page);
    const { nombre, datos } = await bajar(page, "Descargar una imagen (PNG)");
    expect(nombre).toBe("esquina.png");
    expect(datos.readUInt32BE(16)).toBeGreaterThanOrEqual(1990); // el ancho, en la cabecera del PNG
    expect(datos[25]).toBe(6); // color con transparencia
});

test("en el celular la maqueta sigue a la vista mientras se usan los controles", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), page = await ctx.newPage();
    await abrir(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await page.getByLabel("Temporada").scrollIntoViewIfNeeded();
    await page.evaluate(() => scrollBy({ top: 200, behavior: "instant" }));
    await expect(page.locator(".t3-maqueta")).toBeInViewport({ ratio: 0.9 });
    await page.getByLabel("Temporada").selectOption({ label: "Fiestas Patrias" });
    await expect(taller(page)).toHaveAttribute("data-estado", "lista");
    await ctx.close();
});

test("si el equipo no puede con el 3D, queda la imagen y el modelo para descargar", async ({ page }) => {
    await page.addInitScript(() => { delete (HTMLCanvasElement.prototype as Partial<HTMLCanvasElement>).transferControlToOffscreen; });
    await page.goto("/3d");
    await expect(taller(page)).toHaveAttribute("data-estado", "sin");
    await expect(page.getByRole("img", { name: /Maqueta 3D de una esquina/ })).toBeVisible();
    await expect(page.getByRole("link", { name: "Descargar el modelo (GLB)" })).toHaveAttribute("href", /^\/3d\/esquina\.glb/);
    await expect(page.getByRole("slider")).toBeDisabled();
});
