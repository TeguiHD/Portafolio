import { expect, test, type Page } from "@playwright/test";

/**
 * En un teléfono lento la página se ve antes de responder. Lo que se escribía en ese rato se perdía: los campos de varias
 * líneas volvían al ejemplo y los de una mostraban lo escrito con el resultado de antes (28-12-2026). Lo repite
 * src/lib/lo-escrito.ts cuando el campo ya responde.
 */
const CAMPO = 'main :is(textarea, input:not([type=checkbox], [type=radio], [type=file], [type=range], [type=color], [type=date], [type=hidden], [type=search]))';
// Sin el service worker: entregaba los programas guardados y no quedaban retenidos.
test.use({ serviceWorkers: "block" });
/** Sin los milisegundos que tardó el probador de regex: aparecen solo si pasan de cero. */
const visto = (p: Page) => p.evaluate((sel) => ({ campo: document.querySelector<HTMLInputElement>(sel)!.value, pagina: document.querySelector("main")!.innerText.replace(/\s+/g, " ").replace(/ [\d.,]+ ms(?= banderas)/, "") }), CAMPO);

/** Los programas del sitio quedan retenidos hasta llamar a lo que devuelve. */
async function retener(page: Page) {
    let soltar = () => {}; const puerta = new Promise<void>((r) => { soltar = r; });
    await page.route(/\/(_next\/static|i)\/.*\.js/, async (r) => { await puerta; await r.continue().catch(() => undefined); });
    return () => soltar();
}

// Un servidor recién encendido entrega la UF del día mientras pide por detrás la de fin de mes: si llegaba entre una página y
// la otra, los resultados eran distintos sin que se perdiera nada. Se espera a que ya la tenga (sin internet, sigue igual).
test.beforeAll(async ({ request }) => {
    for (let k = 0; k < 10; k++) {
        const html = await (await request.get("/herramientas/sueldo-liquido")).text();
        if (html.includes("ufFinDeMes") && html.includes("ufMesPasado")) return;
        await new Promise((r) => setTimeout(r, 2000));
    }
});

for (const [ruta, texto] of [["rut", "11111111-1"], ["sueldo-liquido", "1850000"], ["finiquito", "1190000"], ["json", '{"a":1}'], ["base64", "Hola"], ["regex", "[0-9]+"], ["qr", "https://ejemplo.cl"]] as const) {
    test(`/herramientas/${ruta}: lo escrito antes de que la página responda vale igual`, async ({ page, context }) => {
        // La UF de fin de mes se pide aparte y puede llegar a una página y a la otra no: ninguna la recibe.
        await context.route(/\/api\//, (r) => r.abort());
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.goto(`/herramientas/${ruta}`); await page.waitForLoadState("networkidle"); await page.locator(CAMPO).first().fill(texto);

        const otra = await context.newPage(); await otra.emulateMedia({ reducedMotion: "reduce" });
        const soltar = await retener(otra); await otra.goto(`/herramientas/${ruta}`, { waitUntil: "commit" });
        await otra.locator(CAMPO).first().fill(texto); soltar();
        await expect(async () => expect(await visto(otra)).toEqual(await visto(page))).toPass({ timeout: 8000 });
        expect((await visto(otra)).campo.replace(/\D/g, "")).toBe(texto.replace(/\D/g, ""));
    });
}

/** Como un teléfono lento. Sin el freno la página despertaba entre dos letras y la prueba pasaba con el defecto puesto. */
const lento = async (page: Page) => { await (await page.context().newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: 6 }); };

test("quien sigue escribiendo mientras carga no pierde ni repite letras", async ({ page }) => {
    const soltar = await retener(page); await lento(page); await page.goto("/herramientas/sueldo-liquido", { waitUntil: "commit" });
    const campo = page.locator(CAMPO).first(); await campo.click(); await campo.press("Control+a"); await campo.pressSequentially("18", { delay: 40 }); soltar(); await campo.pressSequentially("50000", { delay: 160 });
    await expect(campo).toHaveValue("1.850.000", { timeout: 15_000 }); await page.waitForTimeout(3000); await expect(campo).toHaveValue("1.850.000");
    expect(await campo.evaluate((e: HTMLInputElement) => e.selectionStart), "el cursor queda al final").toBe(9);
});

test("en un campo de varias líneas tampoco: lo escrito antes y después queda junto", async ({ page }) => {
    const soltar = await retener(page); await lento(page); await page.goto("/herramientas/comparar-textos", { waitUntil: "commit" });
    const campo = page.getByRole("textbox", { name: "Antes" }); await campo.click(); await campo.press("Control+a"); await campo.pressSequentially("uno", { delay: 40 }); soltar(); await campo.pressSequentially(" dos tres cuatro", { delay: 160 });
    await expect(campo).toHaveValue("uno dos tres cuatro", { timeout: 15_000 }); await page.waitForTimeout(3000); await expect(campo).toHaveValue("uno dos tres cuatro");
});

/**
 * El teclado de Android manda en cada toque la palabra entera, no la letra: con las teclas del PC esto no se ve. Antes de cada una avisa con la
 * tecla 229, y el dictado no avisa. `en` dice cuántas letras lleva.
 */
async function android(page: Page, palabra: string, { ms, tecla, en }: { ms: number; tecla: boolean; en: (letras: number) => void }) {
    const cdp = await page.context().newCDPSession(page);
    for (let i = 1; i <= palabra.length; i++) {
        if (tecla) await cdp.send("Input.dispatchKeyEvent", { type: "rawKeyDown", windowsVirtualKeyCode: 229, nativeVirtualKeyCode: 229, key: "Unidentified" });
        await cdp.send("Input.imeSetComposition", { text: palabra.slice(0, i), selectionStart: i, selectionEnd: i }); en(i); await page.waitForTimeout(ms);
    }
    await cdp.send("Input.insertText", { text: palabra });
}

// La primera corrección dejó «hoholhola» en los teléfonos: sumaba la palabra entera a lo ya escrito (30-12-2026).
for (const [ruta, como, tecla, palabra, ms] of [["qr", "sin la tecla 229", false, "electroencefalografista", 160], ["regex", "con la tecla 229", true, "electroencefalografista", 160], ["comparar-textos", "sin la tecla 229", false, "electroencefalografista", 160],
    ["comparar-textos", "con la tecla 229", true, "electroencefalografista", 160], ["comparar-textos", "con pausas a media palabra", true, "electro", 700]] as const) {
    test(`/herramientas/${ruta}: con el teclado de Android la palabra no se repite, ${como}`, async ({ page }) => {
        const soltar = await retener(page); await lento(page); await page.goto(`/herramientas/${ruta}`, { waitUntil: "commit" });
        const campo = page.locator(CAMPO).first(); await campo.click(); await campo.press("Control+a"); await android(page, palabra, { ms, tecla, en: (n) => { if (n === 3) soltar(); } });
        await expect(campo).toHaveValue(palabra, { timeout: 10_000 }); await page.waitForTimeout(2500); await expect(campo).toHaveValue(palabra);
    });
}

/** Espera a que React tome el campo, sin dar tiempo a que se le avise. */
const despierta = (page: Page, sel: string) => page.waitForFunction((s) => Object.keys(document.querySelector(s) ?? {}).some((k) => k.startsWith("__reactProps$")), sel, { polling: 5 });

// El teclado de Android también cambia la palabra que está escribiendo: le pone la tilde o le saca una letra. Quedaba «cancioncanción» (30-12-2026).
for (const [ruta, letras, fin] of [["qr", ["can", "cancion"], "canción"], ["comparar-textos", ["can", "cancion"], "canción"], ["qr", ["hol", "holaa"], "hola"], ["comparar-textos", ["hol", "holaa"], "hola"]] as const) {
    test(`/herramientas/${ruta}: si el teclado de Android corrige la palabra al despertar la página, no se repite (${letras.at(-1)} → ${fin})`, async ({ page }) => {
        const soltar = await retener(page); await page.goto(`/herramientas/${ruta}`, { waitUntil: "commit" });
        const cdp = await page.context().newCDPSession(page), campo = page.locator(CAMPO).first(); await campo.click(); await campo.press("Control+a");
        for (const t of letras) { await cdp.send("Input.imeSetComposition", { text: t, selectionStart: t.length, selectionEnd: t.length }); await page.waitForTimeout(80); }
        soltar(); await despierta(page, CAMPO); await page.waitForTimeout(2000); await cdp.send("Input.insertText", { text: fin }); await cdp.send("Input.insertText", { text: " " }); await expect(campo).toHaveValue(`${fin} `);
    });
}

test("con la página ocupada lo escrito sigue a la vista, y marcarlo todo lo cambia entero", async ({ page }) => {
    // Sin tiempo libre nunca llega el aviso: tiene que bastar con la tecla siguiente.
    await page.addInitScript({ content: "window.requestIdleCallback = function () { return 0; };" });
    const soltar = await retener(page); await page.goto("/herramientas/comparar-textos", { waitUntil: "commit" });
    const campo = page.getByRole("textbox", { name: "Antes" }); await campo.click(); await campo.press("Control+a"); await campo.pressSequentially("uno", { delay: 40 });
    soltar(); await despierta(page, CAMPO); await page.waitForTimeout(800); await expect(campo).toHaveValue("uno");
    await campo.press("Control+a"); await campo.pressSequentially("dos", { delay: 60 }); await expect(campo).toHaveValue("dos"); await page.waitForTimeout(800); await expect(campo).toHaveValue("dos");
});

test("lo que se cambia apenas la página despierta manda sobre lo de antes: una opción y «Borrar»", async ({ page }) => {
    let soltar = await retener(page); await lento(page); await page.goto("/investigacion/idiomas", { waitUntil: "commit" });
    const lengua = page.locator("main input[name=id-lengua]"); await lengua.nth(1).focus(); await page.keyboard.press("Space"); soltar(); await despierta(page, "main input[name=id-lengua]");
    await lengua.nth(2).focus(); await page.keyboard.press("Space"); await page.waitForTimeout(2500); await expect(lengua.nth(2)).toBeChecked();

    soltar = await retener(page); await page.goto("/herramientas/comparar-textos", { waitUntil: "commit" });
    const campo = page.getByRole("textbox", { name: "Antes" }); await campo.click(); await campo.press("Control+a"); await campo.pressSequentially("hola"); soltar(); await despierta(page, CAMPO);
    await page.getByRole("button", { name: "Borrar" }).first().click(); await page.waitForTimeout(2500); await expect(campo).toHaveValue("");
});

test("lo escrito después de un clic sin respuesta no lo borra ese clic", async ({ page }) => {
    const soltar = await retener(page); await page.goto("/herramientas/comparar-textos", { waitUntil: "commit" });
    const campo = page.getByRole("textbox", { name: "Antes" }); await page.getByRole("button", { name: "Borrar" }).first().click(); await campo.click(); await campo.press("Control+a"); await campo.pressSequentially("hola");
    soltar(); await despierta(page, CAMPO); await page.waitForTimeout(2500); await expect(campo).toHaveValue("hola");
});

test("después de despertar se puede deshacer lo escrito antes", async ({ page }) => {
    const soltar = await retener(page); await page.goto("/herramientas/comparar-textos", { waitUntil: "commit" });
    const campo = page.getByRole("textbox", { name: "Antes" }), ejemplo = await campo.inputValue(); await campo.click(); await campo.press("Control+a"); await campo.press("Backspace"); await expect(campo).toHaveValue("");
    soltar(); await despierta(page, CAMPO); await page.waitForTimeout(2000); await expect(campo).toHaveValue(""); await campo.press("Control+z"); await expect(campo).toHaveValue(ejemplo);
});

test.describe("una fecha a medio escribir", () => {
    test.use({ locale: "es-CL" });
    test("el año no queda en 0027 si la página despierta entre sus cifras", async ({ page }) => {
        const soltar = await retener(page); await page.goto("/herramientas/dias-habiles", { waitUntil: "commit" });
        const desde = page.locator("#dh-desde"); await desde.focus(); await page.keyboard.type("120520", { delay: 40 }); soltar(); await despierta(page, "#dh-desde"); await page.waitForTimeout(2000);
        await page.keyboard.type("27", { delay: 40 }); await expect(desde).toHaveValue("2027-05-12");
    });
});

test("cambiar de línea o borrar mientras la página despierta no bota lo anterior", async ({ page }) => {
    const soltar = await retener(page); await lento(page); await page.goto("/herramientas/comparar-textos", { waitUntil: "commit" });
    const campo = page.getByRole("textbox", { name: "Antes" }); await campo.click(); await campo.press("Control+a"); await campo.pressSequentially("uno", { delay: 40 }); soltar();
    for (const linea of ["dos", "tres", "cuatro", "cinco"]) { await campo.press("Enter"); await page.waitForTimeout(160); await campo.pressSequentially(`${linea}s`, { delay: 160 }); await campo.press("Backspace"); await page.waitForTimeout(160); }
    await expect(campo).toHaveValue("uno\ndos\ntres\ncuatro\ncinco", { timeout: 15_000 }); await page.waitForTimeout(3000); await expect(campo).toHaveValue("uno\ndos\ntres\ncuatro\ncinco");
});

test.describe("un clic dado antes de que la página responda se cumple, y una sola vez", () => {
    test("Editar Word: «Empezar en blanco» abre el documento", async ({ page }) => {
        const soltar = await retener(page); await page.goto("/herramientas/editar-word", { waitUntil: "commit" });
        await page.getByRole("button", { name: "Empezar en blanco" }).click(); soltar();
        await expect(page.getByRole("textbox", { name: "Texto del documento" })).toBeVisible({ timeout: 15_000 });
    });

    test("Comparar textos: «Ver todo» queda puesto, no puesto y sacado", async ({ page }) => {
        const soltar = await retener(page); await page.goto("/herramientas/comparar-textos", { waitUntil: "commit" });
        const boton = page.getByRole("button", { name: /^(Ver todo|Solo los cambios)$/ }); await boton.click(); await expect(boton).toHaveAttribute("aria-pressed", "false"); soltar();
        await expect(boton).toHaveAttribute("aria-pressed", "true", { timeout: 15_000 }); await page.waitForTimeout(1500); await expect(boton).toHaveAttribute("aria-pressed", "true");
    });

    test("dos clics seguidos sobre lo mismo cuentan como uno, y uno normal sigue contando una vez", async ({ page }) => {
        const soltar = await retener(page); await page.goto("/herramientas/comparar-textos", { waitUntil: "commit" });
        const boton = page.getByRole("button", { name: /^(Ver todo|Solo los cambios)$/ }); await boton.click(); await boton.click(); soltar();
        await expect(boton).toHaveAttribute("aria-pressed", "true", { timeout: 15_000 }); await page.waitForTimeout(1200); await boton.click(); await expect(boton).toHaveAttribute("aria-pressed", "false"); await page.waitForTimeout(600); await expect(boton).toHaveAttribute("aria-pressed", "false");
    });
});

/** Casillas, listas y deslizadores los cambia el navegador solo, y React no se entera: se veía una cosa y el resultado era de otra (30-12-2026). */
test.describe("lo elegido antes de que la página responda vale igual", () => {
    test("una casilla: sigue puesta y cuenta en el resultado", async ({ page }) => {
        const soltar = await retener(page); await page.goto("/herramientas/comparar-textos", { waitUntil: "commit" });
        const casilla = page.getByRole("switch", { name: "Ignorar espacios" }); await page.getByText("Ignorar espacios", { exact: true }).click(); await expect(casilla).toBeChecked(); soltar();
        await expect(page.getByRole("button", { name: "Guardar herramienta" })).toBeEnabled({ timeout: 15_000 }); await page.waitForTimeout(1500);
        await page.getByRole("textbox", { name: "Antes" }).fill("uno dos"); await page.getByRole("textbox", { name: "Después" }).fill("uno   dos");
        await expect(casilla).toBeChecked(); await expect(page.getByText("Son iguales", { exact: true })).toBeVisible();
        await page.getByText("Ignorar espacios", { exact: true }).click(); await expect(casilla).not.toBeChecked(); await expect(page.getByText("Son iguales", { exact: true })).toHaveCount(0);
    });

    for (const [ruta, control, tecla] of [["sueldo-liquido", "main select", "ArrowDown"], ["claves", "main input[type=range]", "ArrowRight"], ["finiquito", "main select", "ArrowDown"]] as const) {
        test(`/herramientas/${ruta}: ${control.includes("select") ? "una lista" : "un deslizador"} da el mismo resultado que elegido después`, async ({ page, context }) => {
            await context.route(/\/api\//, (r) => r.abort());
            const leer = (p: Page) => p.evaluate((sel) => ({ valor: document.querySelector<HTMLInputElement>(sel)!.value, cifras: [...document.querySelectorAll("main .md-lado, main .md-cifra, main output")].map((e) => (e as HTMLElement).innerText.replace(/\s+/g, " ")).join("|") }), control);
            await page.goto(`/herramientas/${ruta}`); await page.waitForLoadState("networkidle"); const antes = await leer(page);
            for (let k = 0; k < 3; k++) await page.locator(control).first().press(tecla);
            await expect.poll(async () => (await leer(page)).valor).not.toBe(antes.valor); await page.waitForTimeout(500); const bien = await leer(page);

            const otra = await context.newPage(), soltar = await retener(otra); await otra.goto(`/herramientas/${ruta}`, { waitUntil: "commit" });
            for (let k = 0; k < 3; k++) await otra.locator(control).first().press(tecla);
            soltar();
            if (ruta === "claves") { await expect(async () => { const v = await leer(otra); expect(v.valor).toBe(bien.valor); expect(v.cifras).toContain(bien.valor); }).toPass({ timeout: 8000 }); return; }
            await expect(async () => expect(await leer(otra)).toEqual(bien)).toPass({ timeout: 8000 });
        });
    }
});

// Con red lenta los programas llegan de a uno. React guardaba el foco, lo repetía a mitad de la escritura, y «al entrar, selecciona todo» desordenaba las cifras: quedaba 1.850 o 5.000.018.
for (const [ruta, sel] of [["sueldo-liquido", "#sl-monto"], ["finiquito", "#fq-sueldo"], ["notas", "#nt-puntaje"]] as const) test(`/herramientas/${ruta}: un monto escrito mientras los programas llegan de a uno queda entero`, async ({ page }) => {
    let k = 0; await page.route(/\/(_next\/static|i)\/.*\.js/, async (r) => { await new Promise((ok) => setTimeout(ok, ++k * 220)); await r.continue().catch(() => undefined); });
    await page.goto(`/herramientas/${ruta}`, { waitUntil: "commit" }); const e = page.locator(sel).first(); await expect(e).toBeVisible();
    // El momento peligroso: React ya partió y todavía no toma el campo.
    await page.waitForFunction((x) => Object.keys(document).some((c) => c.startsWith("__reactContainer$")) || Object.keys(document.querySelector(x)!).some((c) => c.startsWith("__reactProps$")), sel);
    const despierto = await e.evaluate((x) => Object.keys(x).some((c) => c.startsWith("__reactProps$")));
    await e.click(); await page.keyboard.press("Control+a"); await page.keyboard.type("1850000", { delay: 120 });
    await page.waitForFunction((x) => Object.keys(document.querySelector(x)!).some((c) => c.startsWith("__reactProps$")), sel); await page.waitForTimeout(600);
    expect((await e.inputValue()).replace(/\D/g, ""), despierto ? "el campo ya respondía al partir" : "").toBe("1850000");
});

test.describe("con fechas en español", () => {
    test.use({ locale: "es-CL" });
    test("una fecha a medio escribir cuando la página despierta no cambia por otra", async ({ page }) => {
        const soltar = await retener(page); await page.goto("/herramientas/amigo-secreto", { waitUntil: "commit" }); const e = page.locator("#amigo-fecha"); await expect(e).toBeVisible();
        await e.focus(); await page.keyboard.type("1501", { delay: 60 }); soltar();
        await page.waitForFunction(() => Object.keys(document.querySelector("#amigo-fecha")!).some((c) => c.startsWith("__reactProps$"))); await page.waitForTimeout(700);
        await page.keyboard.type("2027", { delay: 60 }); await page.keyboard.press("Tab");
        await expect(e).toHaveValue("2027-01-15");
    });
});
