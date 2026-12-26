import { execFileSync } from "node:child_process";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { codigo, HAY_ADMIN, sesionDelPanel } from "./panel-entrada";

/**
 * La verificación en dos pasos es opcional: quien no la tiene entra y usa el panel, la activa y la quita cuando quiere, y el
 * superadministrador puede exigirla a todos. Usa la cuenta de prueba sin dos pasos; nunca contra producción.
 */
const CORREO = process.env.SIN_MFA_PRUEBA_CORREO, CLAVE = process.env.ADMIN_PRUEBA_CLAVE ?? "", BASE = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";
test.skip(!HAY_ADMIN || !CORREO, "necesita las cuentas de prueba sembradas");
test.describe.configure({ mode: "serial" });

const sql = (q: string) => execFileSync("podman", ["exec", "pg-prueba", "psql", "-U", "postgres", "-d", "prueba", "-Atc", q], { encoding: "utf8" }).trim();
const RED = Math.floor(Math.random() * 0xffff).toString(16);
/** Cada ingreso viene de su propia dirección: los topes por origen no se mezclan entre casos. */
async function entrar(browser: Browser, n: number): Promise<Page> {
    const ctx = await browser.newContext({ extraHTTPHeaders: { "cf-connecting-ip": `2001:db8:${RED}:${n}::1` } }), page = await ctx.newPage();
    await page.goto("/acceso");
    await page.getByLabel("Correo").fill(CORREO!);
    await page.getByLabel("Contraseña", { exact: true }).fill(CLAVE);
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    return page;
}
const caja = (p: Page) => p.getByRole("region", { name: "Verificación en dos pasos" });
/** Un código sirve una vez: se espera el de los 30 segundos siguientes. */
const siguiente = (p: Page) => p.waitForTimeout(30_000 - (Date.now() % 30_000) + 400);
let secreto = "", recuperacion: string[] = [], quien: Page;

test("sin los dos pasos se entra y se usa el panel; la sesión dura un día y lo delicado pide la clave", async ({ browser }) => {
    quien = await entrar(browser, 1);
    await quien.waitForURL(/\/admin(?!\/profile)/, { timeout: 20_000 });
    await expect(quien.getByRole("heading", { level: 1 })).toBeVisible();
    expect(sql(`select s.ingreso || ' ' || round(extract(epoch from s."expiresAt" - s."createdAt") / 3600) from "UserSession" s join "User" u on u.id = s."userId" where not u."mfaEnabled" and s."isActive" order by s."createdAt" desc limit 1`)).toBe("clave 24");
    const estado = await (await quien.request.get("/api/admin/identidad")).json();
    expect(estado).toMatchObject({ hasta: null, con: "clave" });
    const mal = await quien.request.put("/api/admin/identidad", { data: { clave: "otra-cosa" }, headers: { origin: BASE } });
    expect(mal.status()).toBe(400);
    const bien = await quien.request.put("/api/admin/identidad", { data: { clave: CLAVE }, headers: { origin: BASE } });
    expect(bien.status(), await bien.text()).toBe(200);
});

test("se activan con cualquier app: hasta escribir su código no cambia nada", async () => {
    await quien.goto("/admin/profile");
    await expect(caja(quien)).toContainText("Es opcional");
    await expect(caja(quien)).toContainText("Microsoft Authenticator");
    await caja(quien).getByRole("button", { name: "Activar" }).click();
    await caja(quien).getByLabel("Tu contraseña", { exact: true }).fill("no-es-esta-clave");
    await caja(quien).getByRole("button", { name: "Continuar" }).click();
    await expect(caja(quien).getByRole("alert")).toHaveText("La contraseña no es correcta.");
    await caja(quien).getByLabel("Tu contraseña", { exact: true }).fill(CLAVE);
    await caja(quien).getByRole("button", { name: "Continuar" }).click();
    await expect(caja(quien).getByRole("img", { name: /Código QR/ })).toBeVisible();
    await caja(quien).getByText("No puedo escanearlo").click();
    secreto = (await caja(quien).locator("details p.font-mono").innerText()).replace(/\s/g, "");
    expect(secreto).toMatch(/^[A-Z2-7]{32}$/);
    await caja(quien).getByLabel(/Código de 6 dígitos/).fill("000000");
    await caja(quien).getByRole("button", { name: "Activar" }).click();
    await expect(caja(quien).getByRole("alert")).toContainText("no coincide");
    expect(sql(`select count(*) from "User" where "mfaSecret" is not null and email <> (select email from "User" where role = 'SUPERADMIN' limit 1)`), "a medio camino la cuenta sigue igual").toBe("0");

    await caja(quien).getByLabel(/Código de 6 dígitos/).fill(codigo(secreto));
    await caja(quien).getByRole("button", { name: "Activar" }).click();
    const lista = caja(quien).getByRole("list", { name: "Códigos de recuperación" });
    await expect(lista).toBeVisible();
    recuperacion = await lista.locator("li").allInnerTexts();
    expect(recuperacion.length).toBeGreaterThanOrEqual(8);
    await caja(quien).getByRole("button", { name: "Ya los guardé" }).click();
    await expect(caja(quien)).toContainText("Activa.");
    expect(sql(`select action from "AuditLog" where action like 'mfa.%' order by "createdAt" desc limit 1`)).toBe("mfa.enabled");
});

test("con ellos activos, entrar pide el código, y uno de recuperación sirve una sola vez", async ({ browser }) => {
    const otra = await entrar(browser, 2);
    await expect(otra.getByLabel("Código de tu app autenticadora")).toBeVisible({ timeout: 15_000 });
    const probar = async (n: number) => {
        const ctx = await browser.newContext({ extraHTTPHeaders: { "cf-connecting-ip": `2001:db8:${RED}:${n}::1` } }), r = ctx.request;
        const { csrfToken } = await (await r.get("/api/auth/csrf")).json() as { csrfToken: string };
        const x = await r.post("/api/auth/callback/credentials", { form: { csrfToken, email: CORREO!, password: CLAVE, mfaRecoveryCode: recuperacion[0]!, callbackUrl: `${BASE}/admin` }, headers: { "x-auth-return-redirect": "1", origin: BASE } });
        const q = new URL((await x.json() as { url: string }).url).searchParams; await ctx.close();
        return q.get("code") ?? q.get("error") ?? "entró";
    };
    // Los dos a la vez: solo uno puede gastarlo.
    const [a, b] = await Promise.all([probar(3), probar(4)]);
    expect([a, b].filter((x) => x === "entró"), `${a} / ${b}`).toHaveLength(1);
    expect(await probar(5)).not.toBe("entró");
    await otra.context().close();
});

test("el superadministrador puede exigirlos: la cuenta sin ellos solo abre su perfil", async ({ browser }) => {
    test.setTimeout(150_000);
    // Se quitan con la clave y un código; y vuelve a bastar la clave.
    await siguiente(quien);
    await quien.goto("/admin/profile");
    await caja(quien).getByRole("button", { name: "Desactivar" }).click();
    await caja(quien).getByLabel("Tu contraseña", { exact: true }).fill(CLAVE);
    await caja(quien).getByLabel(/Código de la app/).fill(codigo(secreto));
    await caja(quien).getByRole("button", { name: "Desactivar" }).click();
    await expect(caja(quien)).toContainText("Es opcional");

    const ctx = await browser.newContext({ storageState: await sesionDelPanel(browser) }), jefe = await ctx.newPage();
    sql(`update "UserSession" set "confirmadaEn" = now() where "isActive" and "userId" = (select id from "User" where role = 'SUPERADMIN' and "mfaEnabled" limit 1)`);
    await jefe.goto("/admin/security");
    const exigir = jefe.getByRole("switch", { name: "Exigir la verificación en dos pasos" });
    await expect(exigir).toHaveAttribute("aria-checked", "false");
    try {
        await exigir.click();
        await jefe.getByRole("button", { name: "Exigir", exact: true }).click();
        await expect(exigir).toHaveAttribute("aria-checked", "true");
        await quien.goto("/admin");
        await expect(quien).toHaveURL(/\/admin\/profile/);
        await expect(caja(quien)).toContainText("El panel la exige");
        for (const ruta of ["/api/finance/accounts", "/api/admin/buscar?q=a"]) expect([401, 403], ruta).toContain((await quien.request.get(ruta)).status());
        await exigir.click();
        await expect(exigir).toHaveAttribute("aria-checked", "false");
        await quien.goto("/admin");
        await expect(quien).not.toHaveURL(/profile/);
    } finally { sql(`delete from "Setting" where key = 'acceso.dos-pasos'`); await ctx.close(); await quien.context().close(); }
});
