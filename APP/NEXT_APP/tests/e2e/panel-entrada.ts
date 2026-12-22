import { createHmac } from "node:crypto";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { expect, test, type Browser, type Page } from "@playwright/test";

/** El admin de prueba (portafolio-vm/pruebas). Sin él, las pruebas del panel se saltan. */
const CORREO = process.env.ADMIN_PRUEBA_CORREO, CLAVE = process.env.ADMIN_PRUEBA_CLAVE, TOTP = process.env.ADMIN_PRUEBA_TOTP;
export const HAY_ADMIN = !!(CORREO && CLAVE && TOTP);

/** El código de 6 dígitos de la app autenticadora (RFC 6238) para este instante. */
export function codigo(secreto: string): string {
    const alfabeto = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    let bits = 0, valor = 0; const bytes: number[] = [];
    for (const c of secreto) { valor = (valor << 5) | alfabeto.indexOf(c); bits += 5; if (bits >= 8) { bytes.push((valor >>> (bits - 8)) & 0xff); bits -= 8; } }
    const n = Buffer.alloc(8); n.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
    const h = createHmac("sha1", Buffer.from(bytes)).update(n).digest(), o = h[19]! & 0xf;
    return (((h[o]! & 0x7f) << 24 | h[o + 1]! << 16 | h[o + 2]! << 8 | h[o + 3]!) % 1e6).toString().padStart(6, "0");
}

/** Un código sirve una sola vez: si otra prueba ya usó el de estos 30 segundos, espera el siguiente. */
async function entrarAlPanel(page: Page) {
    test.setTimeout(test.info().timeout + 45_000);
    await page.goto("/acceso");
    await page.getByLabel("Correo").fill(CORREO!);
    await page.getByLabel("Contraseña", { exact: true }).fill(CLAVE!);
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    const campo = page.getByLabel("Código de tu app autenticadora"), usado = page.getByRole("alert").filter({ hasText: "no coincide" });
    // Si rechaza el ingreso (por ejemplo, la IP de pruebas quedó en pausa por la batería), se dice al tiro en vez de esperar el tope.
    const rechazo = page.getByRole("alert").filter({ hasText: "no coinciden" });
    await expect(campo.or(rechazo)).toBeVisible({ timeout: 15_000 });
    if (await rechazo.isVisible()) throw new Error("El sitio rechazó el correo o la contraseña de prueba, o la IP está en pausa: reinicia el servidor local.");
    for (let intento = 0; ; intento++) {
        await campo.fill(codigo(readFileSync(TOTP!, "utf8").trim()));
        await page.getByRole("button", { name: "Verificar y entrar" }).click();
        await expect.poll(async () => /\/admin/.test(page.url()) || (await usado.isVisible()), { timeout: 20_000 }).toBe(true);
        if (/\/admin/.test(page.url())) return;
        if (intento === 1) throw new Error("El código de dos pasos no sirvió dos veces seguidas.");
        await page.waitForTimeout(30_000 - (Date.now() % 30_000) + 400);
    }
}

export const ESTADO = "test-results/panel-sesion.json";

/**
 * La sesión del panel que comparten las pruebas (para `storageState`). Se entra una sola vez: un ingreso nuevo reemplaza
 * al anterior, y varios seguidos topan con el límite de ingresos por minuto del proxy.
 */
export async function sesionDelPanel(browser: Browser): Promise<string> {
    if (existsSync(ESTADO)) {
        const ctx = await browser.newContext({ storageState: ESTADO }), page = await ctx.newPage();
        await page.goto("/admin/profile");
        const viva = new URL(page.url()).pathname === "/admin/profile";
        await ctx.close();
        if (viva) return ESTADO;
    }
    mkdirSync("test-results", { recursive: true });
    const ctx = await browser.newContext(), page = await ctx.newPage();
    await entrarAlPanel(page);
    await ctx.storageState({ path: ESTADO });
    await ctx.close();
    return ESTADO;
}
