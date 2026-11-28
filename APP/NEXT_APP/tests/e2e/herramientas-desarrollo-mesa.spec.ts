import { expect, test } from "@playwright/test";

/**
 * Plan 2 del rediseño (28-11): JSON, Base64, JWT y binario en la mesa de dos lados, cada una abriendo con un ejemplo
 * cargado (docs/superpowers/plans/2026-11-28-mesa-texto-desarrollo.md).
 */
test.describe("mesa: área de texto", () => {
    test("la entrada de la mesa es un área de texto monoespaciada", async ({ page }) => {
        await page.goto("/herramientas/json");
        const area = page.locator(".md-entrada textarea.md-texto");
        await expect(area).toBeVisible();
        expect(await area.evaluate((e) => getComputedStyle(e).fontFamily.toLowerCase())).toContain("mono");
    });
});

test.describe("mesa: JSON", () => {
    test("abre con el ejemplo formateado y la línea de estado; Borrar y Volver al ejemplo", async ({ page }) => {
        await page.goto("/herramientas/json");
        await expect(page.getByLabel("Resultado JSON")).toContainText('"sitio": "nicoholas.dev"');
        await expect(page.getByRole("status").filter({ hasText: "JSON válido" })).toBeVisible();
        await expect(page.locator(".md-estado")).toContainText("claves");
        await page.getByRole("button", { name: "Borrar", exact: true }).click();
        await expect(page.getByRole("textbox", { name: "Entrada JSON" })).toHaveValue("");
        await page.getByRole("button", { name: "Volver al ejemplo" }).click();
        await expect(page.getByLabel("Resultado JSON")).toContainText("nicoholas.dev");
    });
    test("todos los botones tienen nombre visible y la vista Árbol sobrevive a volver al ejemplo", async ({ page }) => {
        await page.goto("/herramientas/json");
        await expect(page.locator(".md")).toBeVisible();
        const sinTexto = await page.locator(".md button").evaluateAll((bs) => bs.filter((b) => !(b as HTMLElement).innerText.trim()).length);
        expect(sinTexto).toBe(0);
        await page.getByRole("button", { name: "Árbol" }).click();
        await page.getByRole("button", { name: "Borrar", exact: true }).click();
        await page.getByRole("button", { name: "Volver al ejemplo" }).click();
        await expect(page.locator(".md-resultado")).toContainText("sitio");
    });
    test("un JSON grande sigue mostrando el resultado mientras se analiza", async ({ page }) => {
        await page.goto("/herramientas/json");
        await expect(page.locator(".md")).toBeVisible();
        const grande = JSON.stringify(Array.from({ length: 40000 }, (_, i) => ({ i, nombre: `fila ${i}` })));
        await page.getByRole("textbox", { name: "Entrada JSON" }).fill(grande);
        await expect(page.getByRole("status").filter({ hasText: "JSON válido" })).toBeVisible({ timeout: 20000 });
        await expect(page.getByLabel("Resultado JSON")).toContainText('"nombre": "fila 0"');
    });
});
