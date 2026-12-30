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
