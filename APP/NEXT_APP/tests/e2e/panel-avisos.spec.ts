import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

/** Avisos del panel en un equipo, con el admin de prueba. El sitio tiene que estar arriba con WEB_PUSH_VAPID_* de prueba. */
const CORREO = process.env.ADMIN_PRUEBA_CORREO, CLAVE = process.env.ADMIN_PRUEBA_CLAVE, TOTP = process.env.ADMIN_PRUEBA_TOTP;
test.skip(!CORREO || !CLAVE || !TOTP, "necesita el admin de prueba sembrado");

function codigo(secreto: string): string {
    const alfabeto = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    let bits = 0, valor = 0; const bytes: number[] = [];
    for (const c of secreto) { valor = (valor << 5) | alfabeto.indexOf(c); bits += 5; if (bits >= 8) { bytes.push((valor >>> (bits - 8)) & 0xff); bits -= 8; } }
    const n = Buffer.alloc(8); n.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
    const h = createHmac("sha1", Buffer.from(bytes)).update(n).digest(), o = h[19]! & 0xf;
    return (((h[o]! & 0x7f) << 24 | h[o + 1]! << 16 | h[o + 2]! << 8 | h[o + 3]!) % 1e6).toString().padStart(6, "0");
}

test("sumar este equipo a los avisos del panel, verlo en la lista y quitarlo", async ({ page }) => {
    // Un subdominio que no existe: el servidor lo acepta por su dominio y el envío falla sin salir a ningún servicio real.
    await page.addInitScript(() => {
        const w = window as unknown as { __sub: unknown }, endpoint = "https://prueba-no-existe.push.apple.com/x";
        const hacer = () => ({ endpoint, options: {}, toJSON: () => ({ endpoint, keys: { auth: "tBHItJI5svbpez7KI4CCXg", p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM" } }), unsubscribe: async () => { w.__sub = null; return true; } });
        w.__sub = null;
        Object.defineProperty(Notification, "permission", { get: () => "granted" });
        PushManager.prototype.getSubscription = async () => w.__sub as PushSubscription;
        PushManager.prototype.subscribe = async () => { w.__sub = hacer(); return w.__sub as PushSubscription; };
    });
    await page.goto("/acceso");
    await page.getByLabel("Correo").fill(CORREO!);
    await page.getByLabel("Contraseña", { exact: true }).fill(CLAVE!);
    await page.getByRole("button", { name: "Entrar" }).click();
    await page.getByLabel("Código de tu app autenticadora").fill(codigo(readFileSync(TOTP!, "utf8").trim()));
    await page.getByRole("button", { name: "Verificar y entrar" }).click();
    await page.waitForURL(/\/admin/, { timeout: 20_000 });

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
});
