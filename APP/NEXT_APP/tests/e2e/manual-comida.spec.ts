import { expect, test } from "@playwright/test";

test.use({ locale: "es-CL", viewport: { width: 390, height: 844 } });

test("suma lo que hay, dice para cuántos días y qué falta, y queda anotado", async ({ page }) => {
    await page.goto("/manual/comida");
    const agrega = async (que: string, cuanto: string) => { await page.getByLabel("Qué hay").selectOption(que); await page.locator("#cuanto").fill(cuanto); await page.getByRole("button", { name: "Agregar" }).click(); };
    await page.getByLabel("Personas").fill("4"); await agrega("Arroz", "5");
    await expect(page.getByText("Alcanza para 2\u00a0días")).toBeVisible(); await expect(page.locator("#alcanza li").first()).toContainText("Vitamina C: pimentón rojo");
    await expect(page.getByText("Kilos", { exact: true })).toBeVisible(); await page.getByLabel("Qué hay").selectOption("Aceite de maravilla"); await expect(page.locator("#medida")).toHaveText("Litros");
    await agrega("Aceite de maravilla", "1,5"); await expect(page.getByText("Aceite de maravilla, 1,5\u00a0litros")).toBeVisible();
    // Dos bolsas de lo mismo son una línea.
    await agrega("Arroz", "2"); await expect(page.getByText("Arroz, 7\u00a0kilos")).toBeVisible(); await expect(page.locator("#hay li")).toHaveCount(2);
    await page.reload(); await expect(page.locator("#hay li")).toHaveCount(2); await expect(page.getByLabel("Personas")).toHaveValue("4");
    await page.getByRole("button", { name: "Quitar Arroz" }).click(); await page.getByRole("button", { name: "Quitar Aceite de maravilla" }).click(); await expect(page.locator("#alcanza")).toBeEmpty();
});
test("una cantidad mal escrita se dice y no se anota", async ({ page }) => {
    await page.goto("/manual/comida");
    for (const x of ["", "0", "-2", "mucho"]) { await page.locator("#cuanto").fill(x); await page.getByRole("button", { name: "Agregar" }).click(); await expect(page.getByRole("alert")).toHaveText("Escribe cuánto hay, por ejemplo 2,5."); await expect(page.locator("#hay li")).toHaveCount(0); }
});
test("la tabla se ordena por lo que se busca, y vuelve a su orden", async ({ page }) => {
    await page.goto("/manual/comida"); const primera = page.locator("#comidas tbody tr:not(.g) th").first();
    await expect(primera).toHaveText("Pan blanco, tipo marraqueta"); await page.getByLabel("Ordenar por").selectOption("Vitamina C");
    await expect(primera).toHaveText("Pimentón rojo"); await expect(page.locator("[aria-sort]")).toHaveText("Vitamina C"); await expect(page.getByRole("cell", { name: "128 mg" })).toBeVisible();
    // Lo que no se sabe va al final y lo dice: nunca un cero.
    await expect(page.locator("#comidas tbody tr").last().locator("td.nada")).toContainText(["sin dato"]);
    await page.getByLabel("Ordenar por").selectOption("Tipo de comida"); await expect(primera).toHaveText("Pan blanco, tipo marraqueta"); await expect(page.locator("[aria-sort]")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
test("el manual la ofrece en su índice, al buscar y sin internet", async ({ page, context }) => {
    await page.goto("/manual"); await page.locator("#entradas").getByRole("link", { name: "No hay comida" }).click(); await expect(page.locator(".guia:target").getByRole("link", { name: "¿Para cuántos días alcanza la comida?" })).toBeVisible(); await page.goto("/manual");
    await page.getByLabel("¿Qué está pasando?").fill("qué comida tiene más proteína"); await expect(page.locator("#salida").getByRole("link", { name: /Para cuántos días alcanza/ })).toBeVisible();
    await expect(page.locator("#guardado")).toContainText("quedó guardado", { timeout: 25_000 }); await context.setOffline(true);
    await page.goto("/manual/comida"); await page.locator("#cuanto").fill("1"); await page.getByRole("button", { name: "Agregar" }).click(); await expect(page.getByText(/^Alcanza para/)).toBeVisible();
});
