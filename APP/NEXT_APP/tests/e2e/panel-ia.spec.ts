import { createServer, type Server } from "node:http";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { HAY_ADMIN, sesionDelPanel } from "./panel-entrada";

/**
 * La IA con las claves del dueño, en el panel. Claude y ChatGPT son un servidor falso en 127.0.0.1:8798 (el sitio tiene que
 * estar arriba con ANTHROPIC_BASE_URL y OPENAI_BASE_URL apuntando ahí) y la gratis, uno en 8799. Nunca contra producción.
 */
test.skip(!HAY_ADMIN, "necesita el admin de prueba sembrado");
test.describe.configure({ mode: "serial" });

const BUENA = `sk-ant-api03-${"b".repeat(40)}zz91`, MALA = `sk-ant-api03-${"m".repeat(44)}`, OPENAI = `sk-proj-${"c".repeat(40)}yy42`;
let pago: Server, gratis: Server, ctx: BrowserContext, page: Page, claudeCaido = false;
const vistos: { ruta: string; cuerpo: string }[] = []; let gratisPedidos = 0;

test.beforeAll(async ({ browser }) => {
    pago = createServer((req, res) => {
        let cuerpo = ""; req.on("data", (d: Buffer) => (cuerpo += d.toString())).on("end", () => {
            const ruta = req.url ?? "", clave = req.headers.authorization ?? ""; vistos.push({ ruta, cuerpo });
            const responder = (s: number, d: object) => res.writeHead(s, { "Content-Type": "application/json" }).end(JSON.stringify(d));
            if (ruta.endsWith("/messages")) {
                if (claudeCaido) return responder(529, { type: "error", error: { type: "overloaded_error", message: "x" } });
                if (clave !== `Bearer ${BUENA}`) return responder(401, { type: "error", error: { type: "authentication_error", message: "x" } });
                return responder(200, { id: "m", type: "message", role: "assistant", model: "x", content: [{ type: "text", text: "Construí permisos en línea." }], stop_reason: "end_turn", usage: { input_tokens: 2000, output_tokens: 300 } });
            }
            return responder(200, { id: "r", object: "response", status: "completed", output: [{ type: "message", id: "o", role: "assistant", status: "completed", content: [{ type: "output_text", text: "Desde ChatGPT.", annotations: [] }] }], usage: { input_tokens: 2000, output_tokens: 300 } });
        });
    });
    gratis = createServer((_, res) => { gratisPedidos++; res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ texto: "Desde la gratis.", modelo: "falso", cortado: false })); });
    await Promise.all([new Promise<void>((r) => pago.listen(8798, "127.0.0.1", r)), new Promise<void>((r) => gratis.listen(8799, "127.0.0.1", r))]);
    ctx = await browser.newContext({ storageState: await sesionDelPanel(browser), viewport: { width: 1280, height: 900 } }); page = await ctx.newPage();
    // Parte sin claves y con los topes de fábrica: una de las pruebas deja el tope en cero.
    await page.goto("/admin/ia"); await page.evaluate(async () => { const a = await fetch("/api/admin/ia", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ primero: "claude", nivel: "economico", topeDia: 0.5, topeMes: 5, usos: ["cv", "empleos", "propuestas", "finanzas", "boletas"] }) }); if (!a.ok) throw new Error(`ajustes ${a.status}`); await a.text(); for (const proveedor of ["claude", "openai"]) { const r = await fetch("/api/admin/ia/clave", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ proveedor }) }); await r.text(); } });
});
test.afterAll(async () => { await ctx?.close(); await Promise.all([pago, gratis].map((s) => new Promise((r) => s.close(r)))); });

const fila = (n: string) => page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: n, exact: true }) });
/** Una consulta de verdad del panel: el chat que ayuda a escribir una propuesta. */
const consultar = () => page.evaluate(async () => { const r = await fetch("/api/quotations/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: [{ role: "user", content: "Una página para una panadería" }] }) }); return { s: r.status, t: await r.text() }; });

test("sin clave no hay nada que probar y se entra desde el menú", async () => {
    await page.goto("/admin/ia");
    await expect(page.getByRole("heading", { name: "IA", level: 1 })).toBeVisible();
    await expect(fila("Claude")).toContainText("Sin clave.");
    await expect(page.getByRole("button", { name: "Probar" })).toHaveCount(0);
    await expect(page.locator('nav a[href="/admin/ia"]').first()).toBeAttached();
});

test("una clave en el lugar equivocado se avisa sin mandarla", async () => {
    await page.getByLabel("Clave de Claude").fill(OPENAI);
    await fila("Claude").getByRole("button", { name: "Guardar" }).click();
    await expect(fila("Claude")).toContainText("Esa parece la clave de ChatGPT");
    await expect(page.getByLabel("Clave de Claude")).toBeFocused();
});

test("una clave que el servicio rechaza lo dice; la buena queda guardada y no vuelve al navegador", async () => {
    await page.getByLabel("Clave de Claude").fill(MALA);
    await fila("Claude").getByRole("button", { name: "Guardar" }).click();
    await expect(fila("Claude")).toContainText("no aceptó la clave", { timeout: 15_000 });
    await fila("Claude").getByRole("button", { name: "Cambiar" }).click();
    await page.getByLabel("Clave de Claude").fill(BUENA);
    await fila("Claude").getByRole("button", { name: "Guardar" }).click();
    await expect(fila("Claude")).toContainText("Funciona: respondió claude-haiku-5-5", { timeout: 15_000 });
    await expect(fila("Claude")).toContainText("Termina en zz91");
    await page.reload();
    await expect(fila("Claude")).toContainText("Termina en zz91");
    expect(await page.content()).not.toContain(BUENA);
    // La auditoría dice que se guardó, y ni la pantalla ni lo que pide el navegador traen la clave.
    const pedido = page.waitForResponse((r) => r.url().includes("/api/") && /audit/.test(r.url())); await page.goto("/admin/audit"); const lista = await (await pedido).text();
    await expect(page.getByText("Clave de IA guardada").first()).toBeVisible(); expect(lista).toContain("ai.key.saved"); expect(lista).not.toContain(BUENA); expect(await page.content()).not.toContain(BUENA);
    await page.goto("/admin/ia");
});

test("las tareas del panel las responde Claude y queda anotado lo que costó", async () => {
    vistos.length = 0; gratisPedidos = 0;
    const r = await consultar(); expect(r.s).toBe(200);
    expect(vistos.map((v) => v.ruta)).toEqual(["/v1/messages"]); expect(gratisPedidos).toBe(0);
    expect(JSON.parse(vistos[0].cuerpo)).toMatchObject({ model: "claude-haiku-5-5", output_config: { effort: "low" } });
    await page.goto("/admin/ia");
    // 2.000 de entrada a 0,1 y 300 de salida a 0,5 son 350 millonésimas.
    await expect(page.getByRole("row", { name: /Propuestas/ })).toContainText("US$ 0,00035");
});

test("si Claude no responde, sigue ChatGPT; y si ninguno, la gratis", async () => {
    await page.getByLabel("Clave de ChatGPT").fill(OPENAI);
    await fila("ChatGPT").getByRole("button", { name: "Guardar" }).click();
    await expect(fila("ChatGPT")).toContainText("Funciona: respondió gpt-6-luna", { timeout: 15_000 });
    claudeCaido = true; vistos.length = 0; gratisPedidos = 0;
    expect((await consultar()).t).toContain("Desde ChatGPT.");
    expect(vistos.map((v) => v.ruta)).toEqual(["/v1/messages", "/v1/responses"]); expect(gratisPedidos).toBe(0);
    claudeCaido = false;
});

test("con el tope en cero no se gasta nada: responde la gratis", async () => {
    await page.getByLabel("Al día").fill("treinta");
    await page.getByRole("button", { name: "Guardar ajustes" }).click();
    await expect(page.getByLabel("Al día")).toBeFocused();
    await expect(page.getByText("Un monto en dólares, entre 0 y 20.")).toBeVisible();
    await page.getByLabel("Al día").fill("0");
    await page.getByRole("button", { name: "Guardar ajustes" }).click();
    await expect(page.getByText("Ajustes guardados")).toBeVisible();
    vistos.length = 0; gratisPedidos = 0;
    expect((await consultar()).t).toContain("Desde la gratis.");
    expect(vistos).toHaveLength(0); expect(gratisPedidos).toBe(1);
});

test("quitar la clave la borra", async () => {
    for (const n of ["Claude", "ChatGPT"]) {
        await fila(n).getByRole("button", { name: "Quitar" }).click();
        await page.getByRole("dialog").getByRole("button", { name: "Quitar" }).click();
        await expect(fila(n)).toContainText("Sin clave.");
    }
});

test("cabe en un teléfono, y sin sesión no se puede tocar", async ({ request }) => {
    await page.setViewportSize({ width: 360, height: 780 }); await page.goto("/admin/ia");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    for (const [m, u] of [["put", "/api/admin/ia"], ["put", "/api/admin/ia/clave"], ["delete", "/api/admin/ia/clave"], ["post", "/api/admin/ia/clave"]] as const) {
        const r = await request[m](u, { data: { proveedor: "claude" }, maxRedirects: 0 }); expect([401, 403, 307]).toContain(r.status());
    }
});
