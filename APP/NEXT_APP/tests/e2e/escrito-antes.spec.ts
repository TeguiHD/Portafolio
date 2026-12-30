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

test("quien sigue escribiendo mientras carga no pierde ni repite letras", async ({ page }) => {
    const soltar = await retener(page); await page.goto("/herramientas/sueldo-liquido", { waitUntil: "commit" });
    const campo = page.locator(CAMPO).first(); await campo.click(); await campo.press("Control+a"); await campo.pressSequentially("18", { delay: 40 }); soltar(); await campo.pressSequentially("50000", { delay: 160 });
    await expect(campo).toHaveValue("1.850.000"); await page.waitForTimeout(1200); await expect(campo).toHaveValue("1.850.000");
    expect(await campo.evaluate((e: HTMLInputElement) => e.selectionStart), "el cursor queda al final").toBe(9);
});

test.describe("un clic dado antes de que la página responda se cumple, y una sola vez", () => {
    test("Editar Word: «Empezar en blanco» abre el documento", async ({ page }) => {
        const soltar = await retener(page); await page.goto("/herramientas/editar-word", { waitUntil: "commit" });
        await page.getByRole("button", { name: "Empezar en blanco" }).click(); soltar();
        await expect(page.getByRole("textbox", { name: "Texto del documento" })).toBeVisible({ timeout: 15_000 });
    });

    test("Comparar textos: un interruptor queda puesto, no puesto y sacado", async ({ page }) => {
        const soltar = await retener(page); await page.goto("/herramientas/comparar-textos", { waitUntil: "commit" });
        const boton = page.getByRole("switch", { name: "Ignorar espacios" }), antes = await boton.getAttribute("aria-checked"); await boton.click(); expect(await boton.getAttribute("aria-checked")).toBe(antes); soltar();
        await expect(boton).not.toHaveAttribute("aria-checked", antes!, { timeout: 15_000 }); await page.waitForTimeout(1500); await expect(boton).not.toHaveAttribute("aria-checked", antes!);
    });

    test("dos clics seguidos sobre lo mismo cuentan como uno, y uno normal sigue contando una vez", async ({ page }) => {
        const soltar = await retener(page); await page.goto("/herramientas/comparar-textos", { waitUntil: "commit" });
        const boton = page.getByRole("switch", { name: "Ignorar espacios" }), antes = await boton.getAttribute("aria-checked"); await boton.click(); await boton.click(); soltar();
        await expect(boton).not.toHaveAttribute("aria-checked", antes!, { timeout: 15_000 }); await page.waitForTimeout(1200); await boton.click(); await expect(boton).toHaveAttribute("aria-checked", antes!); await page.waitForTimeout(600); await expect(boton).toHaveAttribute("aria-checked", antes!);
    });
});
