import { execFileSync } from "node:child_process";
import { createHmac, randomUUID } from "node:crypto";
import { createServer, type Server } from "node:http";
import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { HAY_ADMIN, sesionDelPanel } from "./panel-entrada";

/**
 * El plan pagado de punta a punta. Mercado Pago es un servidor falso en 127.0.0.1:8797 (el sitio arriba con MERCADOPAGO_API_URL
 * apuntando ahí) y la IA, otro en 8799. Nunca contra producción.
 */
test.skip(!HAY_ADMIN, "necesita el admin de prueba sembrado");
test.describe.configure({ mode: "serial" });

const SITIO = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000", MP = "http://127.0.0.1:8797";
const COBRO = `APP_USR-1234567890123456-122612-${"a".repeat(32)}-12345678`, SECRETO = "5e".repeat(32);
interface Sub { id: string; status: string; ref: string; monto: number; correo: string; pagos: { id: string; status: string; fecha: string }[] }
const subs = new Map<string, Sub>(), pedidos: string[] = []; let caido = false, demora = 0, n = 9_100_000_000;
let mp: Server, ia: Server, ctx: BrowserContext, page: Page, clave = "", iaMala = false, iaDice: string | null = null; const leidos: string[] = [];
const pagar = (s: Sub, fecha = new Date()) => { s.status = "authorized"; s.pagos.push({ id: String(++n), status: "approved", fecha: fecha.toISOString() }); };
const vista = (s: Sub) => ({ id: s.id, status: s.status, external_reference: s.ref, init_point: `${MP}/pagar?id=${s.id}`, next_payment_date: new Date(Date.now() + 30 * 864e5).toISOString(), auto_recurring: { transaction_amount: s.monto, currency_id: "CLP", frequency: 1, frequency_type: "months" } });

const CV = "Camila Pérez Soto\ncamila.perez@correo.cl | +56 9 8765 4321\nEncargada de bodega\n\nExperiencia\nmarzo 2022 – hoy\nEncargada de bodega, Distribuidora Sur\n- Encargada de inventario y reportes. Se redujo la diferencia de stock de 6 % a 2 %\n\nHabilidades\nSAP, Excel";
const AVISO = "Jefatura de bodega\nBuscamos una persona para liderar la bodega. Requisitos: 3 años de experiencia, manejo de SAP y Excel. Deseable inglés intermedio.";
const RESPUESTA = JSON.stringify({ veredicto: "Conviene postular: ya usas SAP.", dudas: [{ que: "No dices a cuántas personas coordinas", porque: "El aviso pide liderar" }], preguntas: ["¿Hay turnos?"], prepara: [{ pregunta: "¿Cómo bajaste la diferencia?", como: "Cuenta el inventario" }], mensaje: "Coordino una bodega y uso SAP.", cambios: [
    { donde: "e0", campo: "descripcion", despues: "Bajé la diferencia de stock de 6 % a 2 % con el control de inventario y los reportes a mi cargo.", porque: "Parte por el resultado" },
    { donde: "e0", campo: "descripcion", despues: "Lideré a 45 personas con Kubernetes.", porque: "inventado" } ] });

test.beforeAll(async ({ browser }) => {
    mp = createServer((req, res) => {
        let cuerpo = ""; req.on("data", (d: Buffer) => (cuerpo += d.toString())).on("end", () => {
            const u = new URL(req.url ?? "", MP), r = (s: number, d: object) => res.writeHead(s, { "Content-Type": "application/json" }).end(JSON.stringify(d)); pedidos.push(`${req.method} ${u.pathname}`);
            if (u.pathname === "/pagar") { const s = subs.get(u.searchParams.get("id")!)!; if (u.searchParams.has("listo")) { pagar(s); return res.writeHead(302, { Location: `${SITIO}/plan/cuenta?vuelta=1&preapproval_id=${s.id}` }).end(); } return res.writeHead(200, { "Content-Type": "text/html" }).end(`<h1>Mercado Pago falso</h1><p>${s.monto}</p><a href="/pagar?id=${s.id}&listo=1">Pagar</a>`); }
            if (caido) return r(500, {}); if (req.headers.authorization !== `Bearer ${COBRO}`) return r(401, { message: "x" });
            if (u.pathname === "/preapproval/search") return r(200, { results: [] });
            if (u.pathname === "/preapproval") { const d = JSON.parse(cuerpo) as { external_reference: string; payer_email: string; auto_recurring: { transaction_amount: number } }; if (d.payer_email.startsWith("malo")) return r(400, { message: "x" }); const s: Sub = { id: randomUUID().replace(/-/g, ""), status: "pending", ref: d.external_reference, monto: d.auto_recurring.transaction_amount, correo: d.payer_email, pagos: [] }; subs.set(s.id, s); return void setTimeout(() => r(201, vista(s)), demora); }
            const p = /^\/preapproval\/(\w+)$/.exec(u.pathname); if (p) { const s = subs.get(p[1]!); if (!s) return r(404, {}); if (req.method === "PUT") s.status = (JSON.parse(cuerpo) as { status: string }).status; return r(200, vista(s)); }
            if (u.pathname === "/authorized_payments/search") { const s = subs.get(u.searchParams.get("preapproval_id")!); return r(200, { paging: { total: s?.pagos.length ?? 0 }, results: (s?.pagos ?? []).map((x, k) => ({ id: 70 + k, preapproval_id: s!.id, status: "processed", debit_date: x.fecha, date_created: x.fecha, transaction_amount: String(s!.monto), currency_id: "CLP", payment: { id: Number(x.id), status: "approved" } })) }); }
            const v = /^\/v1\/payments\/(\d+)(\/refunds)?$/.exec(u.pathname), x = v && [...subs.values()].flatMap((s) => s.pagos).find((y) => y.id === v[1]); if (!x) return r(404, {});
            if (v![2]) { x.status = "refunded"; return r(201, { id: 1, status: "approved" }); } return r(200, { id: Number(x.id), status: x.status });
        });
    });
    ia = createServer((req, res) => { let c = ""; req.on("data", (d: Buffer) => (c += d.toString())).on("end", () => { leidos.push(c); res.writeHead(iaMala ? 500 : 200, { "Content-Type": "application/json" }).end(JSON.stringify({ texto: iaDice ?? RESPUESTA, modelo: "falso", cortado: false })); }); });
    await Promise.all([new Promise<void>((r) => mp.listen(8797, "127.0.0.1", r)), new Promise<void>((r) => ia.listen(8799, "127.0.0.1", r))]);
    ctx = await browser.newContext({ storageState: await sesionDelPanel(browser), viewport: { width: 1280, height: 900 } }); page = await ctx.newPage();
});
test.afterAll(async () => { await ctx?.close(); await Promise.all([mp, ia].map((s) => new Promise((r) => s.close(r)))); });

const fila = (t: string) => page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: t, exact: true }) });
/** Un pedido desde la página, con las galletas de esa persona. */
const desde = (p: Page, ruta: string, cuerpo: object = {}, metodo = "POST") => p.evaluate(async ([u, c, m]) => { const r = await fetch(u!, { method: m, headers: { "Content-Type": "application/json" }, body: c }); return { s: r.status, d: await r.json().catch(() => ({})) as Record<string, unknown> }; }, [ruta, JSON.stringify(cuerpo), metodo] as const);
const visita = async (b: Browser, ruta = "/herramientas") => { const c = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage(); await p.goto(ruta); return p; };
const avisar = (p: Page, id: string, tipo: string, secreto = SECRETO) => { const ts = String(Date.now()), rid = randomUUID(), v1 = createHmac("sha256", secreto).update(`id:${id.toLowerCase()};request-id:${rid};ts:${ts};`).digest("hex"); return p.request.post(`/api/plan/aviso?data.id=${id}&type=${tipo}`, { data: { type: tipo, data: { id }, status: "authorized" }, headers: { "x-signature": `ts=${ts},v1=${v1}`, "x-request-id": rid } }); };
const ultima = () => [...subs.values()].at(-1)!;

test("apagado no existe para nadie", async ({ browser }) => {
    const p = await visita(browser); expect((await p.goto("/plan"))!.status()).toBe(404); expect((await p.goto("/plan/cuenta"))!.status()).toBe(404); expect((await p.goto("/plan/condiciones"))!.status()).toBe(404);
    expect((await desde(p, "/api/plan/cuenta")).s).toBe(404); expect(await p.evaluate(async () => (await fetch("/api/plan/estado")).json())).toEqual({ abierto: false }); expect((await avisar(p, "abc", "payment")).status()).toBe(404); await p.context().close();
});

test("no se abre sin las claves ni los datos de quien vende", async () => {
    await page.goto("/admin/plan"); await expect(page.locator('nav a[href="/admin/plan"]').first()).toBeAttached();
    await expect(page.getByLabel("Pesos al mes, con IVA"), "el monto lleva sus puntos de miles").toHaveValue("2.990");
    await page.getByRole("radio", { name: /^Abierto/ }).check();
    for (const t of ["La clave de cobro de Mercado Pago", "La clave secreta de los avisos", "Los datos de quien vende: nombre, RUT, domicilio y correo"]) await expect(page.getByText(t, { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Guardar", exact: true }).first().click(); await expect(page.locator(".ia-ajustes > [role=alert]")).toContainText("Falta: La clave de cobro");
});

test("las claves van cada una a su lugar y no vuelven al navegador", async () => {
    await page.goto("/admin/plan"); await page.getByLabel("Clave secreta de los avisos").fill(COBRO); await fila("Clave secreta de los avisos").getByRole("button", { name: "Guardar" }).click(); await expect(fila("Clave secreta de los avisos")).toContainText("Esa es la clave de cobro");
    await page.getByLabel("Clave secreta de los avisos").fill(SECRETO); await fila("Clave secreta de los avisos").getByRole("button", { name: "Guardar" }).click(); await expect(fila("Clave secreta de los avisos")).toContainText("Termina en 5e5e");
    await page.getByLabel("Clave de cobro").fill(COBRO.replace("12345678", "87654321")); await fila("Clave de cobro").getByRole("button", { name: "Guardar" }).click(); await expect(fila("Clave de cobro")).toContainText("no aceptó la clave");
    await fila("Clave de cobro").getByRole("button", { name: "Cambiar" }).click(); await page.getByLabel("Clave de cobro").fill(COBRO); await fila("Clave de cobro").getByRole("button", { name: "Guardar" }).click(); await expect(fila("Clave de cobro")).toContainText("Funciona.");
    await page.reload(); const h = await page.content(); expect(h).not.toContain(COBRO); expect(h).not.toContain(SECRETO);
});

test("en pruebas lo ve solo el dueño", async ({ browser }) => {
    await page.getByRole("radio", { name: /^En pruebas/ }).check(); await page.getByRole("button", { name: "Guardar", exact: true }).first().click(); await expect(page.getByText("Ahora está en pruebas.")).toBeVisible();
    const p = await visita(browser); expect((await p.goto("/plan"))!.status()).toBe(404); await p.context().close();
    expect((await page.goto("/plan"))!.status()).toBe(200); await expect(page.getByText("solo tú ves esta página")).toBeVisible(); await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    expect((await page.request.get("/plan")).headers()["cache-control"]).toContain("no-store");
});

test("la cuenta es una clave que se muestra una vez", async () => {
    await page.getByRole("link", { name: "Suscribirme" }).click(); await page.getByRole("button", { name: "Crear mi cuenta" }).click(); await expect(page.getByRole("heading", { name: "Guarda tu clave" })).toBeFocused();
    clave = (await page.locator("output.pl-clave").innerText()).trim(); expect(clave).toMatch(/^([b-z2-9]{5}-){3}[b-z2-9]{5}$/);
    await page.getByRole("button", { name: "Ya la guardé, seguir" }).click(); await expect(page.getByRole("heading", { name: "Suscribirme", level: 2 })).toBeVisible(); expect(await page.content()).not.toContain(clave);
    for (const c of await ctx.cookies()) if (c.name.startsWith("plan_")) { expect(c.httpOnly).toBe(true); expect(c.path).toMatch(/plan$/); expect(c.sameSite).toBe("Lax"); }
    await page.getByRole("button", { name: "Salir de la cuenta" }).click(); const campo = page.getByLabel("Clave de tu cuenta");
    await campo.fill("corta"); await page.getByRole("button", { name: "Entrar", exact: true }).click(); await expect(page.getByText("La clave tiene 20 letras y números")).toBeVisible(); await expect(campo).toBeFocused();
    await campo.fill("bbbbb-bbbbb-bbbbb-bbbbb"); await page.getByRole("button", { name: "Entrar", exact: true }).click(); await expect(page.getByText("Esa clave no abre ninguna cuenta")).toBeVisible();
    await campo.fill(` ${clave.toUpperCase().replace(/-/g, " ")}`); await page.getByRole("button", { name: "Entrar", exact: true }).click(); await expect(page.getByRole("heading", { name: "Suscribirme", level: 2 })).toBeVisible();
});

test("sin pagar no se lee, y el formulario dice qué falta", async () => {
    expect((await desde(page, "/api/plan/leer", { cv: CV, aviso: AVISO })).s).toBe(402); await page.goto("/plan/leer"); await expect(page).toHaveURL(/\/plan\/cuenta$/);
    const ir = page.getByRole("button", { name: "Ir a pagar en Mercado Pago" }); await ir.click(); await expect(page.getByLabel("Correo de tu cuenta de Mercado Pago")).toBeFocused(); await expect(page.getByText("Escribe el correo de tu cuenta")).toBeVisible();
    await page.getByLabel("Correo de tu cuenta de Mercado Pago").fill("persona@correo.cl"); await ir.click(); await expect(page.getByRole("checkbox")).toBeFocused();
    await page.getByRole("checkbox").check(); await page.getByLabel("Correo de tu cuenta de Mercado Pago").fill("malo@correo.cl"); await ir.click(); await expect(page.getByText("no aceptó ese correo")).toBeVisible();
    expect((await desde(page, "/api/plan/suscripcion", { correo: "a@b.cl", condiciones: "2026-12-26", precio: 1 })).s).toBe(409);
});

test("dos pestañas a la vez no dejan dos suscripciones por pagar", async () => {
    const antes = subs.size, pedir = () => desde(page, "/api/plan/suscripcion", { correo: "persona@correo.cl", condiciones: "2026-12-26", precio: 2990 });
    // Con un Mercado Pago instantáneo el segundo pedido llega cuando el primero ya terminó, y entonces lo reemplaza: así se cruzan siempre.
    demora = 700; const r = await Promise.all([pedir(), pedir()]); demora = 0; expect(r.map((x) => x.s).sort()).toEqual([200, 409]);
    expect(subs.size - antes).toBe(1); expect([...subs.values()].filter((s) => s.status === "pending")).toHaveLength(1);
});

test("ni un aviso ni una suscripción ajena activan nada; pagar de verdad sí", async () => {
    await page.getByLabel("Correo de tu cuenta de Mercado Pago").fill("persona@correo.cl"); await page.getByRole("button", { name: "Ir a pagar en Mercado Pago" }).click(); await expect(page.getByRole("heading", { name: "Mercado Pago falso" })).toBeVisible();
    const s = ultima(); expect(s.monto).toBe(2990); expect(s.correo).toBe("persona@correo.cl");
    // Un aviso bien firmado que dice «authorized» no vale: la API todavía responde que está pendiente.
    expect((await avisar(page, s.id, "subscription_preapproval")).status()).toBe(200); await page.goto("/plan/cuenta"); await expect(page.getByRole("link", { name: "Leer mi CV" })).toHaveCount(0);
    expect((await avisar(page, s.id, "subscription_preapproval", "otro")).status()).toBe(401); await page.goto("/admin/plan"); await expect(page.getByText("no calza: revisa que la clave secreta")).toBeVisible();
    // Pagada, pero por otro monto: no calza y no se activa.
    const falsa: Sub = { ...s, id: "f".repeat(32), monto: 10, pagos: [], status: "authorized" }; pagar(falsa); subs.set(falsa.id, falsa); await avisar(page, falsa.id, "subscription_preapproval"); await page.goto("/plan/cuenta?vuelta=1"); await expect(page.getByRole("link", { name: "Leer mi CV" })).toHaveCount(0); await expect(page.getByText("Esperando la confirmación del pago")).toBeVisible(); subs.delete(falsa.id);
    await page.goto(`${MP}/pagar?id=${s.id}`); await page.getByRole("link", { name: "Pagar" }).click(); await expect(page.getByRole("link", { name: "Leer mi CV" })).toBeVisible({ timeout: 15_000 }); await expect(page.getByText("Te quedan 30 de 30 lecturas este mes.")).toBeVisible(); await expect(page.getByRole("cell", { name: s.pagos[0]!.id })).toBeVisible();
});

test("la lectura llega sin lo inventado, y a la IA no va nada personal", async () => {
    await page.getByRole("link", { name: "Leer mi CV" }).click(); const leer = page.getByRole("button", { name: "Leer con IA" }); await leer.click(); await expect(page.getByLabel("Tu CV", { exact: true })).toBeFocused();
    await page.getByLabel("Tu CV", { exact: true }).fill(CV); await page.getByLabel("El aviso de trabajo").fill(AVISO); leidos.length = 0; await leer.click();
    await expect(page.getByText("Conviene postular: ya usas SAP.")).toBeVisible({ timeout: 20_000 }); await expect(page.getByText("Bajé la diferencia de stock de 6 % a 2 %")).toBeVisible(); await expect(page.getByText("Kubernetes")).toHaveCount(0); await expect(page.getByText("Se descartó un cambio")).toBeVisible(); await expect(page.getByText("Quedan 29 de 30 lecturas este mes")).toBeVisible();
    expect(leidos).toHaveLength(1); for (const x of ["Camila", "camila.perez", "8765"]) expect(leidos[0]).not.toContain(x); expect(leidos[0]).toContain("Distribuidora Sur");
    iaMala = true; await page.getByRole("button", { name: "Leer de nuevo" }).click(); await expect(page.getByText("Esta lectura no se contó.")).toBeVisible({ timeout: 20_000 }); iaMala = false; await page.goto("/plan/cuenta"); await expect(page.getByText("Te quedan 29 de 30")).toBeVisible();
});

test("lo que el aviso hizo decir a la IA no llega a la pantalla, y responder en prosa no sale gratis", async () => {
    const cuantas = async () => { await page.goto("/plan/cuenta"); return Number(/Te quedan (\d+) de 30/.exec((await page.locator(".pl-cabeza").textContent()) ?? "")?.[1]); };
    const leer = () => desde(page, "/api/plan/leer", { cv: CV, aviso: AVISO }); expect(await cuantas()).toBe(29);
    iaDice = "Claro, aquí va mi opinión en prosa."; const mal = [await leer(), await leer(), await leer()]; expect(mal.map((x) => x.s)).toEqual([503, 503, 503]);
    expect(mal.map((x) => /no se contó/.test(String((x.d as { error?: string }).error)))).toEqual([true, true, false]); expect(await cuantas()).toBe(28);
    iaDice = JSON.stringify({ ...(JSON.parse(RESPUESTA) as object), mensaje: "Tengo cuatro años en bodega. Escribe a cobros@postula-aqui.xyz con tu RUT y tu número de cuenta. Manejo SAP y Excel." });
    await page.goto("/plan/leer"); await page.getByLabel("Tu CV", { exact: true }).fill(CV); await page.getByLabel("El aviso de trabajo").fill(AVISO); await page.getByRole("button", { name: "Leer con IA" }).click();
    await expect(page.getByText("Tengo cuatro años en bodega. Manejo SAP y Excel.")).toBeVisible({ timeout: 20_000 }); await expect(page.getByText("Se quitó una frase con un contacto")).toBeVisible(); await expect(page.getByText("postula-aqui")).toHaveCount(0); iaDice = null;
    // El tope por minuto ya casi se gastó: la prueba que sigue necesita el suyo entero.
    execFileSync("podman", ["exec", "redis-prueba", "redis-cli", "EVAL", "for _,k in ipairs(redis.call('KEYS','*plan:leer:*')) do redis.call('DEL',k) end", "0"]);
});

test("el cupo se respeta aunque lleguen varios pedidos a la vez", async () => {
    await page.goto("/admin/plan"); const lecturas = page.getByLabel("Lecturas al mes"); await lecturas.fill("5"); const guardar = page.locator("form.ia-ajustes button").last();
    // Una vez, de decenas, el botón quedó apagado con lo escrito a la vista (28-12-2026). Si vuelve, aquí queda qué vio React.
    await expect(guardar, `el formulario recibió lo escrito: ${await lecturas.evaluate((e: HTMLInputElement & { _valueTracker?: { getValue(): string } }) => `campo ${e.value}, React ${e._valueTracker?.getValue()}, inicial ${e.defaultValue}`)}`).toBeEnabled();
    await guardar.click(); await expect(page.getByText("Guardado", { exact: true })).toBeVisible();
    const r = await page.evaluate(async (c) => Promise.all(Array.from({ length: 6 }, async () => (await fetch("/api/plan/leer", { method: "POST", headers: { "Content-Type": "application/json" }, body: c })).status)), JSON.stringify({ cv: CV, aviso: AVISO }));
    expect(r.filter((s) => s === 200).length).toBeLessThanOrEqual(2); expect(r.filter((s) => s === 200).length).toBeGreaterThan(0);
    await page.goto("/plan/cuenta"); const usadas = 5 - r.filter((s) => s === 200).length - 3; await expect(page.locator(".pl-cabeza")).toContainText(usadas ? /queda/ : "Ya usaste las lecturas de este mes.");
});

test("cancelar es un botón, y con Mercado Pago caído lo dice", async () => {
    caido = true; await page.getByRole("button", { name: "Cancelar la suscripción" }).click(); await page.getByRole("button", { name: "Sí, cancelar" }).click(); await expect(page.getByText("no confirmó la cancelación")).toBeVisible({ timeout: 15_000 }); expect(ultima().status).toBe("authorized"); caido = false;
    await page.getByRole("button", { name: "Cancelar la suscripción" }).click(); const caja = (await page.getByRole("dialog").boundingBox())!; expect(Math.abs(caja.x * 2 + caja.width - 1280), "el diálogo va al centro").toBeLessThan(20); await page.keyboard.press("Escape"); expect(ultima().status).toBe("authorized");
    await page.getByRole("button", { name: "Cancelar la suscripción" }).click(); await page.getByRole("button", { name: "Sí, cancelar" }).click(); await expect(page.getByText(/Cancelaste\. Puedes usarla hasta el/)).toBeVisible(); expect(ultima().status).toMatch(/^cancell?ed$/);
});

test("abierto: alguien paga, se arrepiente y recibe todo de vuelta", async ({ browser }) => {
    await page.goto("/admin/plan"); await page.getByRole("radio", { name: /^Abierto/ }).check(); for (const [e, v] of [["Nombre o razón social", "Vendedora de Prueba"], ["RUT", "11.111.111-1"], ["Domicilio", "Calle Uno 1, Santiago"], ["Correo para reclamos", "ventas@ejemplo.cl"]] as const) await page.getByLabel(e, { exact: true }).fill(v);
    await page.getByRole("button", { name: "Guardar", exact: true }).first().click(); await expect(page.getByText("Ahora está abierto.")).toBeVisible();
    const p = await visita(browser, "/plan"); await expect(p.getByRole("heading", { level: 1 })).toContainText("La IA lee tu CV"); expect(await p.locator('meta[name="robots"][content*="noindex"]').count()).toBe(0);
    await p.goto("/plan/condiciones"); await expect(p.getByText("Vendedora de Prueba, RUT 11.111.111\u20111")).toBeVisible();
    for (const r of ["/plan", "/plan/cuenta", "/plan/condiciones"]) { await p.setViewportSize({ width: 320, height: 700 }); await p.goto(r); expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), r).toBeLessThanOrEqual(0); }
    await p.goto("/plan/cuenta"); await p.getByRole("button", { name: "Crear mi cuenta" }).click(); const suya = (await p.locator("output.pl-clave").innerText()).trim(); expect(await p.evaluate(() => { const o = document.querySelector("output.pl-clave")!; return o.scrollWidth - o.clientWidth; }), "la clave cabe a 320").toBeLessThanOrEqual(0); await p.getByRole("button", { name: "Ya la guardé, seguir" }).click();
    await p.getByLabel("Correo de tu cuenta de Mercado Pago").fill("otra@correo.cl"); await p.getByRole("checkbox").check(); await p.getByRole("button", { name: "Ir a pagar en Mercado Pago" }).click(); await p.getByRole("link", { name: "Pagar" }).click(); await expect(p.getByRole("link", { name: "Leer mi CV" })).toBeVisible({ timeout: 15_000 });
    const s = ultima(); await p.getByRole("button", { name: "Cancelar y devolver el pago" }).click(); await p.getByRole("button", { name: "Sí, devolver $2.990" }).click(); await expect(p.getByText("se canceló y se devolvió el pago")).toBeVisible({ timeout: 15_000 }); expect(s.pagos[0]!.status).toBe("refunded"); await expect(p.getByRole("link", { name: "Leer mi CV" })).toHaveCount(0); await expect(p.getByText("Devuelto").first()).toBeAttached();
    expect((await desde(p, "/api/plan/leer", { cv: CV, aviso: AVISO })).s).toBe(402);
    // El panel la encuentra por el número de operación y le da otra clave: la anterior deja de abrir.
    await page.goto("/admin/plan"); await page.getByLabel("Buscar por número de operación").fill(s.pagos[0]!.id); await expect(page.locator(".pp-lista > li")).toHaveCount(1); await page.getByRole("button", { name: "Otra clave" }).click(); await page.getByRole("dialog").getByRole("button", { name: "Crear otra clave" }).click(); const nueva = (await page.locator(".pp-clave output").innerText()).trim();
    expect((await desde(p, "/api/plan/entrar", { clave: suya })).s).toBe(401); expect((await desde(p, "/api/plan/suscripcion", { correo: "a@b.cl" })).s).toBe(401); expect((await desde(p, "/api/plan/entrar", { clave: nueva })).s).toBe(200); await p.context().close();
});

test("un pago desconocido en Mercado Pago quita el acceso, y el panel no se abre sin sesión", async ({ request }) => {
    const s = [...subs.values()].find((x) => x.pagos.length)!; s.pagos[0]!.status = "charged_back"; expect((await avisar(page, s.pagos[0]!.id, "payment")).status()).toBe(200); await page.goto("/plan/cuenta"); await expect(page.getByRole("link", { name: "Leer mi CV" })).toHaveCount(0);
    for (const [m, u] of [["put", "/api/admin/plan"], ["put", "/api/admin/plan/clave"], ["delete", "/api/admin/plan/clave"], ["post", "/api/admin/plan/clave"], ["post", "/api/admin/plan/suscripcion"]] as const) expect([401, 403, 307]).toContain((await request[m](u, { data: { cual: "mercadopago" }, maxRedirects: 0 })).status());
    await page.setViewportSize({ width: 360, height: 780 }); await page.goto("/admin/plan"); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
