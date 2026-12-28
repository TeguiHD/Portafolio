import { expect, test } from "@playwright/test";

/**
 * Separador de miles al escribir (23-11-2026): todo campo donde se escribe un número lo muestra a la chilena mientras
 * se escribe (1.234.567; 1.234,56 donde hay decimales), con el cursor junto al dígito que se tocó.
 * Diseño: docs/superpowers/specs/2026-11-23-separador-miles-design.md
 */
test.describe("campo numérico: en las herramientas", () => {
    const cursor = (campo: import("@playwright/test").Locator) => campo.evaluate((el: HTMLInputElement) => el.selectionStart);
    const ponerCursor = (campo: import("@playwright/test").Locator, n: number) => campo.evaluate((el: HTMLInputElement, i) => el.setSelectionRange(i, i), n);

    test("sueldo: escribir pone los puntos de miles", async ({ page }) => {
        await page.goto("/herramientas/sueldo-liquido");
        const campo = page.getByLabel(/Sueldo bruto mensual/);
        await campo.fill("");
        await campo.pressSequentially("1234567");
        await expect(campo).toHaveValue("1.234.567");
    });

    test("sueldo: escribir en medio deja el cursor tras el dígito escrito", async ({ page }) => {
        await page.goto("/herramientas/sueldo-liquido");
        const campo = page.getByLabel(/Sueldo bruto mensual/);
        await campo.fill("");
        await campo.pressSequentially("1234567");
        await ponerCursor(campo, 3);
        await page.keyboard.type("9");
        await expect(campo).toHaveValue("12.934.567");
        expect(await cursor(campo)).toBe(4);
    });

    test("sueldo: retroceso justo después de un punto borra el dígito de antes", async ({ page }) => {
        await page.goto("/herramientas/sueldo-liquido");
        const campo = page.getByLabel(/Sueldo bruto mensual/);
        await campo.fill("");
        await campo.pressSequentially("1234567");
        await ponerCursor(campo, 6);
        await page.keyboard.press("Backspace");
        await expect(campo).toHaveValue("123.567");
        expect(await cursor(campo)).toBe(3);
    });

    test("IVA: teclear los puntos de miles a mano deja el monto entero (no 1,19)", async ({ page }) => {
        await page.goto("/herramientas/impuestos");
        const campo = page.getByLabel(/Monto neto/);
        await campo.fill("");
        await campo.pressSequentially("1.190.000");
        await expect(campo).toHaveValue("1.190.000");
        await expect(page.locator("body")).toContainText("1.416.100");
    });

    test("UF/UTM: un punto escrito en el monto es la coma decimal", async ({ page }) => {
        await page.goto("/herramientas/uf-utm");
        const campo = page.getByLabel("Monto", { exact: true });
        await campo.fill("");
        await campo.pressSequentially("2.5");
        await expect(campo).toHaveValue("2,5");
    });
});
