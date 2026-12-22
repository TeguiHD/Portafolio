import { expect, test } from "@playwright/test";
import { HAY_ADMIN, sesionDelPanel } from "./panel-entrada";

/** Avisos del panel en un equipo, con el admin de prueba. El sitio tiene que estar arriba con WEB_PUSH_VAPID_* de prueba. */
test.skip(!HAY_ADMIN, "necesita el admin de prueba sembrado");

test("sumar este equipo a los avisos del panel, verlo en la lista y quitarlo", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: await sesionDelPanel(browser) }), page = await ctx.newPage();
    // Un subdominio que no existe: el servidor lo acepta por su dominio y el envío falla sin salir a ningún servicio real.
    await page.addInitScript(() => {
        const w = window as unknown as { __sub: unknown }, endpoint = "https://prueba-no-existe.push.apple.com/x";
        const hacer = () => ({ endpoint, options: {}, toJSON: () => ({ endpoint, keys: { auth: "tBHItJI5svbpez7KI4CCXg", p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM" } }), unsubscribe: async () => { w.__sub = null; return true; } });
        w.__sub = null;
        Object.defineProperty(Notification, "permission", { get: () => "granted" });
        PushManager.prototype.getSubscription = async () => w.__sub as PushSubscription;
        PushManager.prototype.subscribe = async () => { w.__sub = hacer(); return w.__sub as PushSubscription; };
    });
    await page.goto("/admin/notifications");
    const seccion = page.getByRole("region", { name: "Avisos en tus equipos" });
    await seccion.getByRole("button", { name: "Avisarme en este equipo" }).click();
    const fila = seccion.getByRole("listitem");
    await expect(fila).toHaveCount(1);
    await expect(fila).toContainText(/Chrome en .+ \(este\)/);
    await expect(seccion.getByRole("button", { name: "Avisarme en este equipo" })).toHaveCount(0);
    await seccion.getByRole("button", { name: /^Quitar los avisos de/ }).click();
    await expect(fila).toHaveCount(0);
    await expect(seccion.getByRole("button", { name: "Avisarme en este equipo" })).toBeVisible();
    await ctx.close();
});
