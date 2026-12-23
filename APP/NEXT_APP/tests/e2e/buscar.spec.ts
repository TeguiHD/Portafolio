import { expect, test, type APIRequestContext } from "@playwright/test";
import { aUnError, buscar, preparar, type Entrada } from "../../src/lib/buscar";
import { JUEGOS } from "../../src/lib/juegos";
import { MENU_JUEGOS, TOTAL_JUEGOS } from "../../src/lib/menu-juegos";

const entradas = async (r: APIRequestContext) => (await (await r.get("/buscar.json")).json()) as Entrada[];

test("un error de tecleo: cambiada, de más, de menos o dos vecinas al revés; dos errores, no", () => {
    for (const [a, b] of [["sudoku", "sudoku"], ["sudoku", "sudaku"], ["sudoku", "sudoko"], ["sudoku", "suodku"], ["sudoku", "sudokku"], ["sudoku", "sudku"], ["sudoku", "udoku"], ["sudoku", "sudokus"]]) expect(aUnError(a!, b!), `${a} ${b}`).toBe(true);
    for (const [a, b] of [["sudoku", "sadaku"], ["sudoku", "sudo"], ["pool", "polo2"], ["abcd", "badc"], ["gato", "taco"]]) expect(aUnError(a!, b!), `${a} ${b}`).toBe(false);
});

test("lo que la gente escribe llega primero a donde corresponde", async ({ request }) => {
    const l = preparar(await entradas(request));
    for (const [consulta, url] of [
        ["qr", "/herramientas/qr"], ["QR", "/herramientas/qr"], ["codigo qr", "/herramientas/qr"], ["sueldo", "/herramientas/sueldo-liquido"], ["sueldo liquido", "/herramientas/sueldo-liquido"], ["sueldo líqudo", "/herramientas/sueldo-liquido"],
        ["pool", "/juegos/pool"], ["ajedres", "/juegos/ajedrez"], ["sudoko", "/juegos/sudoku"], ["volantin", "/juegos/volantines"], ["uf", "/herramientas/uf-utm"], ["iva", "/herramientas/impuestos"], ["contraseña", "/herramientas/claves"],
        ["quitar fondo", "/herramientas/quitar-fondo"], ["juntar pdf", "/herramientas/unir-pdf"], ["contacto", "/contacto"], ["servicios", "/servicios"], ["blog", "/blog"], ["nicoholas", "/sobre-mi"], ["investigacion", "/investigacion"],
    ]) expect(buscar(l, consulta!)[0]?.u, consulta).toBe(url);
});

test("las instituciones del índice se encuentran por su nombre y no tapan lo demás", async ({ request }) => {
    const l = preparar(await entradas(request));
    expect(buscar(l, "municipalidad de arica")[0]!.u).toMatch(/^\/indice-web-chilena\/municipalidades\/.*arica/);
    expect(buscar(l, "bernardo o'higgins").some((e) => e.g === "Índice web chilena")).toBe(true);
    expect(buscar(l, "suel").map((e) => e.u)).not.toContain("/herramientas/reverse-shell");
    expect(buscar(l, "zzzz")).toEqual([]);
    expect(buscar(l, "   ")).toEqual([]);
    expect(buscar(l, "de")).not.toEqual([]);
});

test("el índice no repite direcciones y pesa poco", async ({ request }) => {
    const e = await entradas(request), u = e.map((x) => x.u);
    expect(new Set(u).size).toBe(u.length);
    for (const x of e) expect(x.t.length, x.u).toBeGreaterThan(1);
    expect(JSON.stringify(e).length).toBeLessThan(180_000);
});

test("buscar en todo el sitio toma menos de un cuadro", async ({ request }) => {
    const l = preparar(await entradas(request)), t = performance.now();
    for (const q of ["m", "mu", "mun", "muni", "munic", "municipalidad", "municipalidad de", "municipalidad de san", "sueldo liquido", "zzzzzz"]) buscar(l, q);
    expect((performance.now() - t) / 10).toBeLessThan(16);
});

test("los juegos del menú y su cuenta coinciden con el registro", () => {
    expect(TOTAL_JUEGOS).toBe(JUEGOS.length);
    for (const m of MENU_JUEGOS) expect(JUEGOS.find((j) => j.slug === m.slug)?.nombre, m.slug).toBe(m.nombre);
});

test("se abre con la lupa o con Ctrl K, se recorre con las flechas y Enter lleva a la página", async ({ page }) => {
    await page.goto("/sobre-mi");
    await page.getByRole("button", { name: "Buscar en el sitio" }).click();
    const campo = page.getByRole("combobox", { name: "Buscar en el sitio" }); await expect(campo).toBeFocused();
    await page.keyboard.press("Escape"); await expect(campo).toHaveCount(0);
    await page.keyboard.press("Control+k"); await expect(campo).toBeFocused();
    await campo.fill("ajedres");
    const primera = page.getByRole("option").first(); await expect(primera).toContainText("Ajedrez"); await expect(primera).toHaveAttribute("aria-selected", "true");
    await campo.fill("pdf"); await expect(page.getByRole("option").nth(3)).toBeVisible();
    await page.keyboard.press("ArrowDown"); await page.keyboard.press("ArrowDown"); await expect(page.getByRole("option").nth(2)).toHaveAttribute("aria-selected", "true");
    await expect(campo).toHaveAttribute("aria-activedescendant", (await page.getByRole("option").nth(2).getAttribute("id"))!);
    await campo.fill("pool"); await expect(page.getByRole("option").first()).toContainText("Pool"); await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/juegos\/pool$/); await expect(campo).toHaveCount(0);
});

test("dentro de una herramienta, Ctrl K sigue abriendo su propio buscador y no los dos", async ({ page }) => {
    await page.goto("/herramientas/qr"); const suyo = page.locator(".hc-dialogo[open]");
    // El atajo funciona cuando la página ya cargó su código: se insiste hasta que responde.
    await expect(async () => { if (!(await suyo.count())) await page.keyboard.press("Control+k"); await expect(suyo).toHaveCount(1, { timeout: 400 }); }).toPass();
    await expect(page.locator(".bs")).toHaveCount(0);
});

test("sin conexión, el buscador lo dice en vez de quedarse esperando", async ({ page, context }) => {
    // En el contexto y no en la página: el pedido pasa por el service worker.
    await context.route("**/buscar.json", (r) => r.abort()); await page.goto("/sobre-mi");
    await page.getByRole("button", { name: "Buscar en el sitio" }).click(); await page.getByRole("combobox").fill("pool");
    await expect(page.getByRole("status").filter({ hasText: "No se pudo cargar" })).toBeVisible();
});
