import { readFileSync } from "node:fs";
import { expect, test, type Browser, type CDPSession, type Page } from "@playwright/test";
import { ESTADO, codigo, HAY_ADMIN, sesionDelPanel } from "./panel-entrada";

/**
 * Llaves de acceso (passkeys) con el autenticador de mentira de Chromium: agregar una pide clave y código, con ella se
 * entra sin escribir nada, y quitada deja de servir. En serie: las tres comparten la misma llave.
 */
test.describe.configure({ mode: "serial" });
test.skip(!HAY_ADMIN, "necesita el administrador de prueba (portafolio-vm/pruebas)");

const CLAVE = process.env.ADMIN_PRUEBA_CLAVE ?? "", TOTP = process.env.ADMIN_PRUEBA_TOTP ?? "";
interface Credencial { credentialId: string; isResidentCredential: boolean; rpId?: string; privateKey: string; userHandle?: string; signCount: number }
let guardada: Credencial;

async function autenticador(page: Page): Promise<{ cdp: CDPSession; id: string }> {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("WebAuthn.enable");
    const { authenticatorId } = await cdp.send("WebAuthn.addVirtualAuthenticator", { options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
    return { cdp, id: authenticatorId };
}
const perfil = async (browser: Browser) => {
    const ctx = await browser.newContext({ storageState: await sesionDelPanel(browser) }), page = await ctx.newPage();
    return { ctx, page };
};
const seccion = (page: Page) => page.getByRole("region", { name: "Llaves de acceso" });

test("agregar una llave pide la contraseña y el código, y queda en la lista", async ({ browser }) => {
    test.setTimeout(150_000);
    const { ctx, page } = await perfil(browser), { cdp, id } = await autenticador(page);
    await page.goto("/admin/profile");
    const s = seccion(page);
    for (const quitar of await s.getByRole("button", { name: /^Quitar / }).all()) { await quitar.click(); await page.getByRole("button", { name: "Quitar llave" }).click(); }
    await s.getByRole("button", { name: "Agregar una llave" }).click();
    await s.getByLabel("Tu contraseña").fill("no-es-la-clave");
    await s.getByLabel("Código de tu app autenticadora").fill("000000");
    await s.getByRole("button", { name: "Crear la llave" }).click();
    await expect(s.getByRole("alert")).toHaveText("La contraseña no es correcta.");
    expect((await cdp.send("WebAuthn.getCredentials", { authenticatorId: id })).credentials).toHaveLength(0);

    await s.getByLabel("Tu contraseña").fill(CLAVE);
    for (let intento = 0; intento < 2; intento++) {
        await s.getByLabel("Código de tu app autenticadora").fill(codigo(readFileSync(TOTP, "utf8").trim()));
        await s.getByRole("button", { name: "Crear la llave" }).click();
        const lista = s.locator("[data-llaves] li"), usado = s.getByRole("alert").filter({ hasText: "no coincide" });
        await expect(lista.or(usado)).toBeVisible({ timeout: 15_000 });
        if (await lista.isVisible()) break;
        // Un código sirve una sola vez: si la entrada ya gastó el de estos 30 segundos, se espera el siguiente.
        await page.waitForTimeout(30_000 - (Date.now() % 30_000) + 400);
    }
    await expect(s.locator("[data-llaves] li")).toHaveCount(1);
    await expect(s.locator("[data-llaves] li")).toContainText("Sin usar todavía.");

    await s.getByRole("button", { name: /^Cambiar el nombre de / }).click();
    await s.getByLabel("Nombre de la llave").fill("Notebook de prueba");
    await s.getByRole("button", { name: "Guardar nombre" }).click();
    await expect(s.locator("[data-llaves] li")).toContainText("Notebook de prueba");

    const { credentials } = await cdp.send("WebAuthn.getCredentials", { authenticatorId: id });
    expect(credentials).toHaveLength(1);
    expect(credentials[0]).toMatchObject({ isResidentCredential: true, rpId: "localhost" });
    guardada = credentials[0] as Credencial;
    await ctx.close();
});

test("con la llave se entra sin escribir correo, contraseña ni código", async ({ browser }) => {
    const ctx = await browser.newContext(), page = await ctx.newPage(), { cdp, id } = await autenticador(page);
    // Sin presencia automática: si no, la sugerencia del campo entraría sola antes de tocar el botón.
    await cdp.send("WebAuthn.setAutomaticPresenceSimulation", { authenticatorId: id, enabled: false });
    await cdp.send("WebAuthn.addCredential", { authenticatorId: id, credential: guardada });
    await page.goto("/acceso?callbackUrl=/admin/profile");
    await expect(page.getByLabel("Correo")).toHaveAttribute("autocomplete", "username webauthn");
    await cdp.send("WebAuthn.setAutomaticPresenceSimulation", { authenticatorId: id, enabled: true });
    await page.getByRole("button", { name: "Entrar con llave de acceso" }).click({ timeout: 5_000 }).catch(() => undefined);
    await page.waitForURL(/\/admin\/profile/, { timeout: 20_000 });
    await expect(seccion(page).locator("[data-llaves] li")).toContainText("Último uso");
    guardada = (await cdp.send("WebAuthn.getCredentials", { authenticatorId: id })).credentials[0] as Credencial;
    // Esta sesión reemplazó a la compartida: queda en su lugar. Volver a entrar con clave y código sumaría fallos a propósito
    // hasta la pausa por intentos (cuatro seguidos desde la misma dirección).
    await ctx.storageState({ path: ESTADO });
    await ctx.close();
});

test("una respuesta inventada no entra, y sin sesión no se agrega ni se quita nada", async ({ request, page }) => {
    const reto = await request.post("/api/auth/llaves/entrar");
    expect(reto.status()).toBe(200);
    const opciones = await reto.json() as { challenge: string; rpId: string; allowCredentials?: unknown[]; userVerification: string };
    expect(opciones).toMatchObject({ rpId: "localhost", userVerification: "required" });
    expect(opciones.allowCredentials ?? [], "no revela qué llaves existen").toEqual([]);

    const cliente = Buffer.from(JSON.stringify({ type: "webauthn.get", challenge: opciones.challenge, origin: "http://localhost:3000" })).toString("base64url");
    const falsa = { id: guardada.credentialId.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""), type: "public-key", clientExtensionResults: {}, response: { clientDataJSON: cliente, authenticatorData: Buffer.alloc(37).toString("base64url"), signature: Buffer.alloc(70, 7).toString("base64url") } };
    await page.goto("/acceso");
    const { csrfToken } = await (await page.request.get("/api/auth/csrf")).json() as { csrfToken: string };
    const r = await page.request.post("/api/auth/callback/llave", { form: { csrfToken, respuesta: JSON.stringify({ ...falsa, rawId: falsa.id }), json: "true" }, headers: { "X-Auth-Return-Redirect": "1", Origin: "http://localhost:3000" } });
    expect((await r.json() as { url: string }).url).toContain("error=");
    expect((await page.request.get("/api/auth/session").then((x) => x.json()))).toBeNull();

    for (const [metodo, ruta] of [["POST", "alta"], ["PUT", "alta"], ["PATCH", "x"], ["DELETE", "x"]] as const) {
        const x = await request.fetch(`/api/auth/llaves/${ruta}`, { method: metodo, data: { clave: "x", codigo: "000000", nombre: "x" }, headers: { Origin: "http://localhost:3000" } });
        expect(x.status(), `${metodo} ${ruta}`).toBe(401);
    }
});

test("quitada del perfil, la llave ya no entra y la página lo dice", async ({ browser }) => {
    const { ctx, page } = await perfil(browser);
    await page.goto("/admin/profile");
    await seccion(page).getByRole("button", { name: "Quitar Notebook de prueba" }).click();
    await page.getByRole("button", { name: "Quitar llave" }).click();
    await expect(seccion(page).locator("[data-llaves] li")).toHaveCount(0);
    await ctx.close();

    const otro = await browser.newContext(), pagina = await otro.newPage(), { cdp, id } = await autenticador(pagina);
    await cdp.send("WebAuthn.setAutomaticPresenceSimulation", { authenticatorId: id, enabled: false });
    await cdp.send("WebAuthn.addCredential", { authenticatorId: id, credential: guardada });
    await pagina.goto("/acceso");
    await cdp.send("WebAuthn.setAutomaticPresenceSimulation", { authenticatorId: id, enabled: true });
    await pagina.getByRole("button", { name: "Entrar con llave de acceso" }).click({ timeout: 5_000 }).catch(() => undefined);
    await expect(pagina.getByRole("alert").filter({ hasText: "ya no está en tu cuenta" })).toBeVisible({ timeout: 15_000 });
    expect(new URL(pagina.url()).pathname).toBe("/acceso");
    await otro.close();
});
