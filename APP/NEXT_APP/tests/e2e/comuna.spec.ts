import { expect, test, type Page } from "@playwright/test";
import DATOS from "../../src/modules/juegos/comuna/comunas.json" with { type: "json" };
import { delDia, type Comuna } from "../../src/modules/juegos/comuna/motor";
import { fechaChile } from "../../src/modules/juegos/sudoku/motor";

/** «¿Qué comuna es?» en la página. Las cuentas (distancia, rumbo, búsqueda) se prueban en comuna-logica.spec.ts. */
const TODAS = DATOS.comunas as unknown as Comuna[], hoy = () => delDia(TODAS, fechaChile());
const campo = (page: Page) => page.getByRole("combobox", { name: "Escribe una comuna" });
const probar = async (page: Page, nombre: string) => { await campo(page).fill(nombre); await campo(page).press("Enter"); };
const otras = (n: number) => TODAS.filter((c) => c !== hoy()).slice(20, 20 + n);

test("acertar muestra la región, los datos y la racha, y mañana es otra", async ({ page }) => {
    await page.goto("/juegos/comuna");
    await expect(page.getByRole("img", { name: /silueta de la comuna/ })).toBeVisible();
    const [mala] = otras(1);
    await probar(page, mala!.n);
    await expect(page.getByRole("list", { name: "Tus intentos" }).getByRole("listitem")).toHaveCount(1);
    await expect(page.getByRole("list", { name: "Tus intentos" })).toContainText(/km/);
    await probar(page, hoy().n);
    await expect(page.locator(".pt-estado")).toHaveText(`Es ${hoy().n}`);
    await expect(page.getByRole("img", { name: new RegExp(`${hoy().n} dentro de la región`) })).toBeVisible();
    await expect(page.locator(".pt-marcador")).toContainText(/Racha\s*1/);
    // Se guarda: al volver no se juega dos veces la del mismo día.
    await page.reload();
    await expect(page.locator(".pt-estado")).toHaveText(`Es ${hoy().n}`);
    await expect(campo(page)).toHaveCount(0);
});

test("al tercer intento dice la región, al quinto la letra, y al sexto la respuesta", async ({ page }) => {
    await page.goto("/juegos/comuna");
    const pista = page.locator(".pt-nota").first();
    for (const [i, c] of otras(6).entries()) {
        await probar(page, c.n);
        if (i === 1) await expect(pista).not.toContainText("región de");
        if (i === 2) await expect(pista).toContainText(/Está en la región/);
        if (i === 4) await expect(pista).toContainText(`Parte con ${hoy().n[0]}`);
    }
    await expect(page.locator(".pt-estado")).toHaveText(`Era ${hoy().n}`);
});

test("lo que no es una comuna no gasta un intento, y la lista se recorre con las flechas", async ({ page }) => {
    await page.goto("/juegos/comuna");
    await probar(page, "Springfield");
    await expect(page.getByRole("status").filter({ hasText: "No hay una comuna que se llame «Springfield»" })).toBeVisible();
    await expect(page.locator(".pt-estado")).toHaveText("¿Qué comuna es?");
    await campo(page).fill("nunoa"); // sin tilde ni eñe
    await expect(page.getByRole("option", { name: /Ñuñoa/ })).toBeVisible();
    await campo(page).fill("san");
    await campo(page).press("ArrowDown");
    await expect(page.getByRole("option").nth(1)).toHaveAttribute("aria-selected", "true");
    await campo(page).press("Escape");
    await expect(page.getByRole("listbox")).toBeHidden();
});

test("en modo libre se juega otra al tiro, sin tocar la racha", async ({ page }) => {
    await page.goto("/juegos/comuna");
    await page.getByRole("radio", { name: "Las más pobladas" }).check();
    for (const c of TODAS.slice(100, 106)) await probar(page, c.n);
    await expect(page.getByRole("button", { name: "Otra comuna" })).toBeVisible();
    await page.getByRole("button", { name: "Otra comuna" }).click();
    await expect(campo(page)).toBeVisible();
});

for (const [ancho, alto] of [[320, 568], [390, 844], [1440, 900]] as const) test(`nada se sale a ${ancho} × ${alto}, ni antes ni después de terminar`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto });
    await page.goto("/juegos/comuna");
    await expect(campo(page)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(ancho);
    await probar(page, hoy().n);
    await expect(page.locator(".cm-region")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(ancho);
});
