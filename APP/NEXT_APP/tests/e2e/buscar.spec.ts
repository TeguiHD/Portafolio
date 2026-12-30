import { expect, test, type APIRequestContext } from "@playwright/test";
import { aUnError, buscar, preparar, type Entrada } from "../../src/lib/buscar";
import { buscarEnSitio } from "../../src/lib/buscar-sitio";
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

test("una emergencia lleva a la instrucción, y querer contratar, a Servicios", async ({ request }) => {
    const l = preparar(await entradas(request));
    for (const q of ["fuego", "incendio", "hay fuego", "hay un incendio cerca", "incendi"]) expect(buscar(l, q)[0]?.u, q).toBe("/emergencia#incendio");
    for (const [q, u] of [["tsunami", "/emergencia#tsunami"], ["humo", "/emergencia#humo"], ["volcan", "/emergencia#volcan"], ["aluvion", "/emergencia#aluvion"], ["olor a gas", "/emergencia"], ["emergencia", "/emergencia"]] as const) expect(buscar(l, q)[0]?.u, q).toBe(u);
    for (const q of ["necesito una pagina web", "tienda online", "pyme", "programador", "software a medida", "cuanto cuesta una pagina web", "hacer un sitio web"]) expect(buscar(l, q).slice(0, 2).map((e) => e.u), q).toContain("/servicios");
    // La Dirección de Presupuestos se llama así: va primera, y Servicios al lado.
    expect(buscar(l, "presupuesto").slice(0, 2).map((e) => e.u)).toContain("/servicios");
    // Lo que ya encontraba lo suyo no cambia.
    expect(buscar(l, "tierra del fuego")[0]!.u).toMatch(/^\/indice-web-chilena\//);
    expect(buscar(l, "dudo")[0]!.u).toBe("/juegos/dudo");
    expect(buscar(l, "estudio incendio")[0]!.u).toBe("/investigacion/incendio");
});

test("una emergencia dicha con las palabras de uno también va primera, y no se cuela donde no la hay", async ({ request }) => {
    const l = preparar(await entradas(request)), da = (q: string) => buscarEnSitio(l, q);
    for (const [u, frases] of Object.entries({
        "/emergencia#incendio": ["se esta quemando la casa del vecino", "hay un incendio en el cerro", "incendio forestal"], "/emergencia#aluvion": ["se salio el rio", "inundacion"], "/emergencia#tsunami": ["maremoto en iquique"],
        "/manual#herido": ["mi papá no respira", "me duele el pecho", "se desmayó", "mi hijo se ahoga", "me corté con un cuchillo", "me chocó un auto", "dolor al pecho", "mi hijo se tragó una pila", "se cayó de la escalera", "estoy enfermo", "se quemó"], "/manual#animo": ["me siento triste", "me quiero matar", "suicidio", "no quiero vivir", "quiero ahorcarme"], "/manual#telefonos": ["violencia intrafamiliar", "mi marido me pega"],
    })) for (const q of frases) expect(da(q)[0]?.u, q).toBe(u);
    for (const q of ["cambiar clave", "hora en costa rica", "calcular golpe", "corte de luz", "corte de pelo", "sistema de inventario"]) expect(da(q).slice(0, 3).filter((e) => e.ya).map((e) => e.u), q).toEqual([]);
});

test("las palabras de todos los días llegan aunque la página se llame de otra forma", async ({ request }) => {
    const l = preparar(await entradas(request));
    for (const [q, u] of [["juegos", "/juegos"], ["herramientas", "/herramientas"], ["privacidad", "/privacidad"], ["wordle", "/juegos/cinco-letras"], ["sistema de inventario", "/servicios/sistemas-internos"], ["que pajaro es", "/ia/trino"], ["sacar el iva", "/herramientas/impuestos"], ["mejorar un audio con ruido", "/ia/limpia"], ["pintar fotos viejas", "/ia/colorea"], ["cuanto cobras", "/servicios"], ["me llegó una carta y no la entiendo", "/herramientas/entender-carta"], ["mi hospital protege su correo", "/indice-web-chilena/dmarc"]] as const) expect(buscarEnSitio(l, q)[0]?.u, q).toBe(u);
    expect(buscarEnSitio(l, "traductor").slice(0, 2).map((e) => e.u)).toContain("/ia/traduce");
});

test("una frase entera también encuentra: no hace falta que calcen todas las palabras", async ({ request }) => {
    const l = preparar(await entradas(request));
    for (const [q, u] of [["me despidieron cuanto me pagan", "/herramientas/finiquito"], ["achicar una foto pa mandarla por correo", "/herramientas/comprimir-imagen"], ["cuanto me queda de sueldo", "/herramientas/sueldo-liquido"], ["pasar de metros a pies", "/herramientas/unidades"],
        ["finikito", "/herramientas/finiquito"], ["quiero contratar un programador", "/servicios"], ["hay mucho humo en mi casa", "/emergencia#incendio"], ["quien es el dueño", "/sobre-mi"]] as const) expect(buscarEnSitio(l, q)[0]?.u, q).toBe(u);
    // Lo que calza entero no cambia, y lo que no existe sigue sin traer nada.
    for (const q of ["sueldo", "municipalidad de arica", "dudo"]) expect(buscarEnSitio(l, q)).toEqual(buscar(l, q));
    for (const q of ["zzzz", "asdf qwerty", "   "]) expect(buscarEnSitio(l, q), q).toEqual([]);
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
