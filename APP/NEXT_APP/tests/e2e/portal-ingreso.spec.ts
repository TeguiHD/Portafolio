import { expect, test } from "@playwright/test";

/** Apretar «Entrar» antes de que cargue el código de la página: sin los archivos de código se queda en ese momento. La clave es inventada. */

for (const { ruta, campo, valor } of [
    { ruta: "/cotizacion", campo: "username", valor: "cliente-inventado" },
    { ruta: "/acceso", campo: "email", valor: "persona@ejemplo.cl" },
]) test(`${ruta}: la contraseña no queda en la dirección`, async ({ page }) => {
    const pedidas: string[] = [];
    page.on("request", (r) => pedidas.push(r.url()));
    await page.route(/\/_next\/static\/.+\.js/, (r) => r.abort());
    await page.goto(ruta);
    const formulario = page.locator("form.pa-form");
    await formulario.locator(`[name=${campo}]`).fill(valor);
    await formulario.locator("[name=password]").fill("clave-inventada");
    const [respuesta] = await Promise.all([page.waitForResponse((r) => r.request().isNavigationRequest()), formulario.getByRole("button", { name: "Entrar", exact: true }).click()]);
    expect(respuesta.request().method()).toBe("POST");
    // Vuelve la misma página, lista para escribir de nuevo.
    expect(respuesta.status()).toBe(200);
    await expect(formulario).toBeVisible();
    expect(new URL(page.url()).search).toBe("");
    for (const u of pedidas) { expect(u).not.toContain("clave-inventada"); expect(decodeURIComponent(u)).not.toContain(valor); }
    expect(await page.content()).not.toContain("clave-inventada");
});
