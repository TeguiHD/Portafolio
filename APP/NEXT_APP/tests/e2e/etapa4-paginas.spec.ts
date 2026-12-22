import { expect, test } from "@playwright/test";

test.describe("Sobre mí, legales y errores con el lenguaje del sitio", () => {
    test("sobre mí: la firma de partículas arriba, el stack que la materia dibuja y nada en píldoras", async ({ page }) => {
        await page.goto("/sobre-mi");
        await expect(page.locator("h1")).toHaveCount(1);
        await expect(page.locator("h1")).toContainText("Sobre mí");
        await expect(page.locator("canvas#materia")).toHaveAttribute("data-forma-activa", "firma");
        expect(await page.locator("#stack .sm-logos button").count()).toBeGreaterThanOrEqual(7);
        await expect(page.getByText("Quién está detrás", { exact: false })).toHaveCount(0);
        await expect(page.locator(".viva.solo-oscuro")).toHaveCount(0);
    });

    // Privacidad cambió el 24-11-2026 (excepciones de lo que sale del equipo) el 10-12-2026 (amigo secreto) y el 22-12-2026 (avisos, páginas sin conexión y juegos por enlace).
    for (const [ruta, titulo, secciones, fecha] of [["/privacidad", "Privacidad", 10, "22 de diciembre de 2026"], ["/terminos", "Términos de uso", 5, "18 de noviembre de 2026"]] as const) {
        test(`${ruta}: fecha fija, índice de secciones y el correo de contacto`, async ({ page }) => {
            await page.goto(ruta);
            await expect(page.locator("h1")).toContainText(titulo);
            await expect(page.getByText(`Última actualización: ${fecha}`)).toBeVisible();
            await expect(page.getByRole("navigation", { name: "En esta página" }).getByRole("link")).toHaveCount(secciones);
            await expect(page.locator('a[href^="mailto:contacto@devnico.cl"]')).toHaveCount(1);
            await expect(page.locator('a[href^="mailto:hola@"]')).toHaveCount(0);
            await expect(page.getByText("IMPORTANTE", { exact: true })).toHaveCount(0);
            await expect(page.locator(".viva.solo-oscuro")).toHaveCount(0);
        });

        for (const ancho of [1440, 390]) {
            test(`${ruta}: al final no queda un bloque vacío antes del pie (${ancho} px)`, async ({ page }) => {
                await page.setViewportSize({ width: ancho, height: 900 });
                await page.goto(ruta);
                const medida = await page.evaluate(() => {
                    const ultimo = document.querySelector(".lg-texto")!.lastElementChild as HTMLElement;
                    // Lo último que se lee: el cierre, o el último párrafo de la última sección.
                    const texto = (ultimo.matches("section") ? ultimo.lastElementChild : ultimo) as HTMLElement;
                    const pie = document.querySelector("footer")!.getBoundingClientRect().top;
                    return { hueco: Math.round(pie - texto.getBoundingClientRect().bottom), raya: getComputedStyle(ultimo).borderBottomWidth };
                });
                // Sin separador colgando tras la última sección, y solo el aire normal antes del pie.
                expect(medida.raya).toBe("0px");
                expect(medida.hueco).toBeLessThanOrEqual(130);
            });
        }
    }

    test("el 404 lleva la barra del sitio una sola vez, sus salidas y la materia escribiendo el código", async ({ page }) => {
        for (const ruta of ["/esta-ruta-no-existe", "/herramientas/no-existe"]) {
            const r = await page.goto(ruta);
            expect(r?.status()).toBe(404);
            await expect(page.locator("header#nb")).toHaveCount(1);
            await expect(page.locator("h1")).toHaveText("Esta página no existe.");
            await expect(page.getByRole("navigation", { name: "Páginas sugeridas" }).getByRole("link")).toHaveCount(6);
            await expect(page.locator("canvas#materia")).toHaveAttribute("data-forma-activa", "texto");
        }
    });
});
