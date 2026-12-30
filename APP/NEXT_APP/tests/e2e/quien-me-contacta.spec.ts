import { expect, test, type Page } from "@playwright/test";

test.use({ locale: "es-CL" });
const RUTA = "/herramientas/quien-me-contacta";
const revisa = async (page: Page, t: string) => { await page.getByLabel("Teléfono, correo, sitio o billetera").fill(t); await page.getByRole("button", { name: "Revisar" }).click(); };
const ficha = (page: Page, f: object, pedidos: string[] = []) => page.route("**/api/tools/contacto", (r) => { pedidos.push(r.request().postData() ?? ""); return r.fulfill({ json: f }); });

test("un número se revisa sin preguntarle a nadie", async ({ page }) => {
    const pedidos: string[] = []; await ficha(page, {}, pedidos); await page.goto(RUTA);
    await revisa(page, "809 123 456"); await expect(page.getByRole("heading", { name: "Publicidad que no pediste" })).toBeVisible(); await expect(page.getByRole("link", { name: "Leer la norma en la Biblioteca del Congreso" })).toHaveAttribute("href", /bcn\.cl\/leychile\/navegar\?idNorma=231185/);
    await revisa(page, "+51 987 654 321"); await expect(page.getByRole("heading", { name: "Un número de Perú" })).toBeVisible();
    await revisa(page, "+56 9 1234 5678"); await expect(page.getByRole("heading", { name: "Un celular chileno" })).toBeVisible();
    expect(pedidos).toEqual([]);
});
test("de un correo viaja solo el dominio, y uno que copia a un banco se dice primero", async ({ page }) => {
    const pedidos: string[] = [], hace = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString().slice(0, 10); await ficha(page, { existe: true, desde: hace(18), recibe: false }, pedidos); await page.goto(RUTA);
    await revisa(page, "Banco <juan.perez@bancoestado-verifica.com>"); await expect(page.getByRole("heading", { name: "Lleva el nombre de bancoestado.cl, pero es otro" })).toBeVisible();
    await expect(page.getByText("Su dominio es bancoestado-verifica.com.")).toBeVisible(); await expect(page.getByText(/^Se inscribió el .+, hace 18 días\.$/)).toBeVisible(); await expect(page.getByText("No puede recibir correo: si respondes, no le llega a nadie.")).toBeVisible();
    expect(pedidos).toEqual(['{"dominio":"bancoestado-verifica.com"}']);
    await revisa(page, "alguien@gmail.com"); await expect(page.getByRole("heading", { name: "Una cuenta gratis de gmail.com" })).toBeVisible();
});
test("de un .cl entrega el enlace a NIC Chile, y si el servidor falla lo dice", async ({ page }) => {
    await ficha(page, { existe: true, desde: null, recibe: true }); await page.goto(RUTA); await revisa(page, "https://www.tiendita.cl/oferta");
    await expect(page.getByRole("link", { name: "Ver en NIC Chile de quién es y desde cuándo" })).toHaveAttribute("href", "https://www.nic.cl/registry/Whois.do?d=tiendita.cl");
    await page.unroute("**/api/tools/contacto"); await page.route("**/api/tools/contacto", (r) => r.fulfill({ status: 429, json: { error: "Ya revisaste varios seguidos. Prueba de nuevo en unos minutos." } }));
    await revisa(page, "otra.cl"); await expect(page.getByRole("alert").filter({ hasText: "Ya revisaste varios seguidos." })).toBeVisible();
});
test("la billetera se busca en la lista sin mandarla a ninguna parte", async ({ page }) => {
    const pedidos: string[] = []; page.on("request", (r) => { pedidos.push(r.url() + (r.postData() ?? "")); }); await page.goto(RUTA);
    const l = (await (await page.request.get("/datos/billeteras-ofac.json")).json()) as { dirs: string[] }, mala = l.dirs.find((d) => d.startsWith("0x"))!;
    await revisa(page, mala); await expect(page.getByRole("heading", { name: "Está en la lista de sanciones de Estados Unidos", exact: true })).toBeVisible();
    await revisa(page, "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa"); await expect(page.getByRole("heading", { name: "No está en la lista de sanciones de Estados Unidos" })).toBeVisible();
    expect(pedidos.filter((p) => p.includes(mala) || p.includes("1A1zP1eP5"))).toEqual([]);
});
test("lo que no se reconoce se explica, y el campo queda como estaba", async ({ page }) => {
    await page.goto(RUTA); await revisa(page, "hola qué tal"); await expect(page.getByRole("alert").filter({ hasText: "No reconozco eso." })).toBeVisible(); await expect(page.getByLabel("Teléfono, correo, sitio o billetera")).toHaveValue("hola qué tal");
    await page.setViewportSize({ width: 360, height: 740 }); await revisa(page, "0x0330070FD38Ec3bB94F58FA55D40368271E9e54A"); await expect(page.locator(".qm-titulo")).toBeVisible(); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
test("la ruta solo acepta un dominio que exista como nombre", async ({ request }) => {
    for (const d of [{}, { dominio: "localhost" }, { dominio: "127.0.0.1" }, { dominio: "a.internal" }, { dominio: "a@b.cl" }, { dominio: "x".repeat(300) }, { dominio: "a.cl", otro: 1 }]) expect((await request.post("/api/tools/contacto", { data: d })).status(), JSON.stringify(d)).toBe(400);
});
