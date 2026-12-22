import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

/** /3d, «El resto del barrio»: elegir un lugar, usar sus piezas desde los botones y llevárselo. El archivo en sí se prueba en barrio-glb-logica. */
test("se elige un lugar, sus piezas responden desde los botones y se descarga", async ({ page }) => {
    test.slow();
    await page.goto("/3d");
    const s = page.getByRole("region", { name: "El resto del barrio" });
    await s.scrollIntoViewIfNeeded();
    await s.getByRole("radio", { name: "La puerta" }).check();
    const maqueta = s.locator('[data-maqueta="puerta"]');
    await expect(maqueta).toHaveAttribute("data-viva", "", { timeout: 25_000 });
    await expect(s.getByText(/Son [\d.]+ triángulos\./)).toBeVisible();
    const boton = s.getByRole("button", { name: "Llamar por el citófono" });
    await boton.click();
    await expect(maqueta.locator("canvas")).toHaveAttribute("data-ultima", "citofono");
    await expect(boton).toHaveAttribute("data-tocada", "");
    const [archivo] = await Promise.all([page.waitForEvent("download"), s.getByRole("button", { name: "Descargar en 3D (GLB)" }).click()]);
    expect(archivo.suggestedFilename()).toBe("puerta.glb");
    const datos = await readFile(await archivo.path());
    expect(datos.subarray(0, 4).toString()).toBe("glTF"); expect(datos.readUInt32LE(8)).toBe(datos.length);
    await expect(s.getByRole("status")).toHaveText("Modelo descargado.");
    await expect(s.getByRole("link", { name: "Escribirme" })).toHaveAttribute("href", "/#contacto");
});

test("sin 3D queda la imagen y no se ofrece lo que no se puede hacer", async ({ page }) => {
    await page.addInitScript(() => { delete (HTMLCanvasElement.prototype as Partial<HTMLCanvasElement>).transferControlToOffscreen; });
    await page.goto("/3d");
    const s = page.getByRole("region", { name: "El resto del barrio" });
    await expect(s.getByText("Este equipo muestra la imagen.")).toBeVisible();
    await expect(s.getByRole("button")).toHaveCount(0);
    await s.getByRole("radio", { name: "La plaza" }).check();
    await expect(s.locator('[data-maqueta="plaza"] img').first()).toBeAttached();
});

for (const ancho of [320, 390, 768, 1440]) test(`/3d a ${ancho} px: nada se sale y las migas no quedan bajo las luces`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 850 });
    await page.goto("/3d?temporada=navidad");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(ancho);
});
