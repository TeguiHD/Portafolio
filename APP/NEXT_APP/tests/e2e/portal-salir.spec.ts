import { expect, test } from "@playwright/test";

/** «Salir» del portal deja sin efecto la sesión, no solo la cookie de ese navegador. Necesita la base de prueba (PORTAL_PRUEBA=1). */
test.skip(process.env.PORTAL_PRUEBA !== "1", "necesita la base de prueba sembrada (PORTAL_PRUEBA=1)");

test("una copia de la cookie no sirve después de salir", async ({ browser }) => {
    const c = await browser.newContext(), p = await c.newPage();
    await p.goto("/cotizacion"); await p.getByLabel("Usuario").fill("Cliente Prueba"); await p.getByLabel("Contraseña", { exact: true }).fill("clave-prueba-123");
    await p.getByRole("button", { name: "Entrar", exact: true }).click(); await expect(p).toHaveURL(/\/cotizacion\/cliente-prueba$/);
    const copia = (await c.cookies()).filter((x) => x.name === "qt_cliente"); expect(copia).toHaveLength(1);

    const otro = await browser.newContext(); await otro.addCookies(copia); const q = await otro.newPage();
    await q.goto("/cotizacion/cliente-prueba"); await expect(q.getByRole("heading", { level: 1 })).toHaveText("Hola, Cliente de Prueba.");
    await p.getByRole("button", { name: "Salir" }).click(); await expect(p).toHaveURL(/\/cotizacion$/);
    await q.goto("/cotizacion/cliente-prueba"); await expect(q).toHaveURL(/\/cotizacion(\?.*)?$/); await expect(q.getByLabel("Usuario")).toBeVisible();
    await c.close(); await otro.close();
});
