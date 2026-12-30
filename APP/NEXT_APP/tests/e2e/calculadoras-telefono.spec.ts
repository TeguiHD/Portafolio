import { readdirSync, readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

/**
 * En un teléfono el resultado grande queda debajo de los datos y el teclado lo tapa: mientras se escribe, una línea
 * junto al campo dice lo mismo. [herramienta, campo, otro valor]
 */
const CASOS = [
    ["sueldo-liquido", "#sl-monto", "1500000"], ["boleta-honorarios", "#hon-monto", "800000"], ["impuestos", "#impuestos-monto", "25000"], ["finiquito", "#fq-sueldo", "1100000"],
    ["uf-utm", "#ind-monto", "25"], ["credito-hipotecario", "#ch-valor", "4000"], ["dias-habiles", "#dh-dias", "20"], ["horas-extra", "#hx-sueldo", "1000000"], ["notas", "#nt-puntaje", "25"], ["reajuste-ipc", "#ri-monto", "600000"],
] as const;
const texto = async (page: Page, sel: string) => (await page.locator(sel).first().innerText()).replace(/\s+/g, " ").trim();

test("toda calculadora de la mesa con el resultado abajo lleva la línea, menos el validador de RUT, que ya lo muestra bajo su único campo", () => {
    const carpeta = "src/components/tools/chile", mesas = readdirSync(carpeta).filter((f) => f.endsWith(".tsx")).map((f) => [f, readFileSync(`${carpeta}/${f}`, "utf8")] as const).filter(([, t]) => t.includes("<MesaDos") && !t.includes("resultadoPrimero"));
    expect(mesas.length).toBe(CASOS.length + 1);
    expect(mesas.filter(([, t]) => !t.includes("<ResultadoJunto")).map(([f]) => f)).toEqual(["ValidadorRut.tsx"]);
});

test.describe("a 390 px", () => {
    test.use({ viewport: { width: 390, height: 844 } });
    for (const [slug, campo, otro] of CASOS) test(`${slug}: el resultado se ve junto al campo mientras se escribe, y nada salta`, async ({ page }) => {
        await page.goto(`/herramientas/${slug}`);
        await expect(page.getByRole("button", { name: "Guardar herramienta" })).toBeEnabled();
        test.skip(!(await page.locator(".md-grande").count()), "sin los valores del día no hay resultado");
        const linea = page.locator(".md-junto"), cifra = linea.locator("b"), antes = await texto(page, ".md-junto > b");
        await expect(linea).toHaveCount(1);
        await expect(linea).toBeVisible();
        await expect(linea).toHaveAttribute("aria-hidden", "true");

        await page.locator(campo).fill(otro);
        await expect.poll(() => texto(page, ".md-junto > b")).not.toBe(antes);
        expect(await texto(page, ".md-junto > b")).toBe(await texto(page, ".md-grande"));
        if (slug !== "dias-habiles") expect(await texto(page, ".md-junto > span")).toBe(await texto(page, ".md-rotulo"));

        // Cerca: con el teclado abierto quedan a la vista unos 300 px desde el campo.
        const cajaCampo = (await page.locator(campo).boundingBox())!, caja = (await linea.boundingBox())!;
        expect(caja.y).toBeGreaterThan(cajaCampo.y);
        expect(caja.y + caja.height - cajaCampo.y).toBeLessThan(220);
        // Una línea entera, sin recortes.
        expect(caja.height).toBeLessThanOrEqual(26);
        expect(await linea.evaluate((e) => [e, ...e.children].every((x) => x.scrollWidth <= x.clientWidth + 1 || getComputedStyle(x).display === "inline"))).toBe(true);

        // Vacío no hay cifra, y lo que está debajo sigue en su lugar.
        const distancia = async () => Math.round((await page.locator(".md-resultado").boundingBox())!.y - (await page.locator(campo).boundingBox())!.y), abajo = await distancia();
        await page.locator(campo).fill("");
        if (slug !== "notas") await expect(cifra).toHaveCount(0); // sin puntaje, la nota es la de cero puntos
        expect(await distancia()).toBe(abajo);
    });

    test("notas, promedio del ramo: la línea sigue a las evaluaciones y dice lo mismo que el resultado", async ({ page }) => {
        await page.goto("/herramientas/notas");
        await page.getByRole("button", { name: "Promedio del ramo" }).click();
        await page.getByLabel("Nota de Examen").fill("55");
        await expect.poll(() => texto(page, ".md-junto > span")).toBe("Tu promedio final");
        expect(await texto(page, ".md-junto > b")).toBe(await texto(page, ".md-grande"));
    });
});

test("a 320 px la línea no ensancha la página", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    for (const [slug] of CASOS) {
        await page.goto(`/herramientas/${slug}`);
        await expect(page.locator(".md-junto")).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth), slug).toBeLessThanOrEqual(320);
    }
});

test("con el resultado al lado, desde 900 px, la línea no está", async ({ page }) => {
    await page.setViewportSize({ width: 900, height: 800 });
    for (const [slug] of CASOS) {
        await page.goto(`/herramientas/${slug}`);
        await expect(page.locator(".md-junto"), slug).toBeHidden();
    }
});
