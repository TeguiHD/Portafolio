import { execFileSync } from "node:child_process";
import { expect, request as cliente, test, type APIRequestContext, type Browser, type Page } from "@playwright/test";
import { createClient } from "redis";

/** El chat del amigo secreto contra el servidor y la base de prueba. Sin DATABASE_URL_PRUEBA se salta entero. */
const BASE = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";
const API = "/api/amigo-secreto";
test.skip(!process.env.DATABASE_URL_PRUEBA, "necesita la base de prueba (pg-prueba) y DATABASE_URL_PRUEBA");
test.describe.configure({ mode: "serial" });

type Lado = "regalo" | "recibo";
interface Conversacion { cara: number; miCara: number; mensajes: { n: number; mio: boolean; texto: string; cuando: string }[]; sinLeer: number; silencio: "mio" | "suyo" | null }
type Chat = Record<Lado, Conversacion>;
const sql = (consulta: string) => execFileSync("podman", ["exec", "pg-prueba", "psql", "-U", "postgres", "-d", "prueba", "-Atc", consulta], { encoding: "utf8" }).trim();
const NOMBRES = ["Ana", "Benjamín", "Carla", "Diego"];
const abiertos: APIRequestContext[] = [];

/** Un grupo nuevo con cada persona ya adentro, en su propio navegador, y a quién le toca cada una. */
async function grupo() {
    const organiza = await cliente.newContext({ baseURL: BASE });
    abiertos.push(organiza);
    const r = await organiza.post(`${API}/grupos`, { data: { nombre: "Chat de prueba", fecha: new Date(Date.now() + 864e6).toISOString().slice(0, 10), monto: null, nombres: NOMBRES, exclusiones: [] } });
    expect(r.status(), await r.text()).toBe(201);
    const creado = (await r.json()) as { grupo: string; participantes: { nombre: string; fragmento: string }[] };
    const gente = new Map<string, APIRequestContext>();
    for (const p of creado.participantes) {
        const c = await cliente.newContext({ baseURL: BASE });
        abiertos.push(c); gente.set(p.nombre, c);
        expect((await c.post(`${API}/entrar`, { data: { secreto: p.fragmento } })).ok()).toBe(true);
    }
    const toca = new Map(sql(`SELECT a.name || '>' || b.name FROM "SecretSantaMember" a JOIN "SecretSantaMember" b ON b.id = a."givesToId" WHERE a."groupId" = '${creado.grupo}'`).split("\n").map((x) => x.split(">") as [string, string]));
    const url = `${API}/grupos/${creado.grupo}/chat`;
    return {
        id: creado.grupo, url, organiza, toca, participantes: creado.participantes,
        leer: async (n: string, q = "") => (await (await gente.get(n)!.get(url + q)).json()) as Chat,
        crudo: async (n: string) => (await gente.get(n)!.get(url)).text(),
        escribe: (n: string, lado: Lado, texto: string) => gente.get(n)!.post(url, { data: { lado, texto } }),
        ajusta: (n: string, data: Record<string, unknown>) => gente.get(n)!.patch(url, { data }),
    };
}
async function entrarComo(browser: Browser, fragmento: string, opciones: Parameters<Browser["newContext"]>[0] = {}): Promise<Page> {
    const page = await (await browser.newContext({ baseURL: BASE, ...opciones })).newPage();
    await page.goto(`/amigo-secreto/entrar#${fragmento}`);
    await page.waitForURL(/\/amigo-secreto\/[a-z2-9]{10}$/);
    return page;
}

test.beforeEach(async () => {
    const redis = createClient({ url: process.env.REDIS_URL });
    await redis.connect();
    // También el del proxy (240 por minuto): la suite entera, desde una sola dirección, lo pasa.
    // El de mensajes por persona no se toca: cada prueba crea gente nueva, y la otra suite puede estar contándolo en ese momento.
    const llaves = [...(await redis.keys("ratelimit:amigo:*")).filter((l) => !l.startsWith("ratelimit:amigo:mensajes:")), ...await redis.keys("ratelimit:proxy:*:amigo*")];
    if (llaves.length) await redis.del(llaves);
    await redis.quit();
});
test.afterEach(async () => { await Promise.all(abiertos.splice(0).map((c) => c.dispose())); });

test.describe("el chat: API", () => {
    test("lo que escribe quien regala le llega solo a quien recibe, y sin decir quién es", async () => {
        const g = await grupo(), destino = g.toca.get("Ana")!;
        const r = await g.escribe("Ana", "regalo", "¿Qué talla usas?");
        expect(r.status()).toBe(201);
        expect(await r.json()).toMatchObject({ n: 1, mio: true, texto: "¿Qué talla usas?" });
        const suyo = await g.leer(destino);
        expect(suyo.recibo.mensajes).toMatchObject([{ n: 1, mio: false, texto: "¿Qué talla usas?" }]);
        expect(suyo.recibo.sinLeer).toBe(1);
        expect(suyo.regalo.mensajes).toEqual([]);
        // Nada en la respuesta delata a quien escribe: ni nombres ni identificadores.
        const crudo = await g.crudo(destino), ids = sql(`SELECT id FROM "SecretSantaMember" WHERE "groupId" = '${g.id}'`).split("\n");
        for (const x of [...NOMBRES, ...ids]) expect(crudo).not.toContain(x);
        // El resto del grupo no ve nada.
        for (const n of NOMBRES.filter((x) => x !== destino && x !== "Ana")) { const c = await g.leer(n); expect([...c.regalo.mensajes, ...c.recibo.mensajes], n).toEqual([]); }
        // Y se puede contestar.
        expect((await g.escribe(destino, "recibo", "M, gracias")).status()).toBe(201);
        expect((await g.leer("Ana")).regalo.mensajes.map((m) => [m.mio, m.texto])).toEqual([[true, "¿Qué talla usas?"], [false, "M, gracias"]]);
    });

    test("cada lado ve una cara distinta, siempre la misma, y los dos ven las mismas dos", async () => {
        const g = await grupo(), destino = g.toca.get("Carla")!, a = (await g.leer("Carla")).regalo, b = (await g.leer(destino)).recibo;
        expect(a.cara).not.toBe(a.miCara);
        expect([a.cara, a.miCara]).toEqual([b.miCara, b.cara]);
        expect((await g.leer("Carla")).regalo.cara).toBe(a.cara);
        for (const c of [a.cara, a.miCara]) { expect(c).toBeGreaterThanOrEqual(0); expect(c).toBeLessThan(24); }
    });

    test("quien organiza sin jugar, quien no tiene sesión y quien es de otro grupo no leen ni escriben", async () => {
        const g = await grupo(), otro = await grupo(), nadie = await cliente.newContext({ baseURL: BASE });
        abiertos.push(nadie);
        for (const c of [g.organiza, nadie, otro.organiza]) {
            expect((await c.get(g.url)).status()).toBe(404);
            expect((await c.post(g.url, { data: { lado: "regalo", texto: "hola" } })).status()).toBe(404);
            expect((await c.patch(g.url, { data: { lado: "regalo", silencio: true } })).status()).toBe(404);
        }
        expect(sql(`SELECT count(*) FROM "SecretSantaMessage" m JOIN "SecretSantaMember" p ON p.id = m."giverId" WHERE p."groupId" = '${g.id}'`)).toBe("0");
    });

    test("con el cursor llega solo lo nuevo, y lo leído no vuelve a contar", async () => {
        const g = await grupo(), destino = g.toca.get("Ana")!;
        for (const t of ["uno", "dos", "tres"]) await g.escribe("Ana", "regalo", t);
        expect((await g.leer(destino, "?recibo=2")).recibo.mensajes.map((m) => m.texto)).toEqual(["tres"]);
        expect((await g.leer(destino)).recibo.sinLeer).toBe(3);
        expect((await g.ajusta(destino, { lado: "recibo", leido: 2 })).status()).toBe(204);
        expect((await g.leer(destino)).recibo.sinLeer).toBe(1);
        // No retrocede, ni se pasa de lo que hay.
        await g.ajusta(destino, { lado: "recibo", leido: 1 }); expect((await g.leer(destino)).recibo.sinLeer).toBe(1);
        await g.ajusta(destino, { lado: "recibo", leido: 999 }); await g.escribe("Ana", "regalo", "cuatro"); expect((await g.leer(destino)).recibo.sinLeer).toBe(1);
    });

    test("silenciar corta en las dos direcciones, y solo lo levanta quien lo puso", async () => {
        const g = await grupo(), destino = g.toca.get("Ana")!;
        await g.escribe("Ana", "regalo", "hola");
        expect((await g.ajusta(destino, { lado: "recibo", silencio: true })).status()).toBe(204);
        expect((await g.leer(destino)).recibo.silencio).toBe("mio");
        expect((await g.leer("Ana")).regalo.silencio).toBe("suyo");
        expect((await g.escribe("Ana", "regalo", "¿estás?")).status()).toBe(409);
        expect((await g.escribe(destino, "recibo", "no")).status()).toBe(409);
        await g.ajusta("Ana", { lado: "regalo", silencio: false });
        expect((await g.escribe("Ana", "regalo", "¿estás?")).status()).toBe(409);
        // La otra conversación de cada quien sigue igual.
        expect((await g.escribe(destino, "regalo", "a otra persona")).status()).toBe(201);
        await g.ajusta(destino, { lado: "recibo", silencio: false });
        expect((await g.escribe("Ana", "regalo", "de vuelta")).status()).toBe(201);
    });

    test("se guarda limpio y con tope: vacío, muy largo, invisibles, HTML y muchos seguidos", async () => {
        const g = await grupo();
        expect((await g.escribe("Ana", "regalo", "  \n ")).status()).toBe(400);
        expect((await (await g.escribe("Ana", "regalo", "x".repeat(900))).json()).texto).toHaveLength(500);
        expect((await (await g.escribe("Ana", "regalo", "<img src=x onerror=alert(1)>\u202E\u200B hola")).json()).texto).toBe("<img src=x onerror=alert(1)> hola");
        for (const data of [{ lado: "otro", texto: "a" }, { lado: "regalo" }, { lado: "regalo", texto: 5 }, []]) expect((await (abiertos[1]!).post(g.url, { data })).status()).toBe(400);
        let ultimo = 201;
        for (let i = 0; i < 16 && ultimo === 201; i++) ultimo = (await g.escribe("Ana", "regalo", `mensaje ${i}`)).status();
        expect(ultimo).toBe(429);
        // El tope es por persona: el resto del grupo, en la misma red, sigue escribiendo.
        expect((await g.escribe("Carla", "regalo", "yo sí")).status()).toBe(201);
    });

    test("si los dos escriben a la vez no se pierde ninguno", async () => {
        const g = await grupo(), destino = g.toca.get("Ana")!;
        const r = await Promise.all([...Array(5).keys()].flatMap((i) => [g.escribe("Ana", "regalo", `a${i}`), g.escribe(destino, "recibo", `b${i}`)]));
        expect(r.map((x) => x.status()).filter((s) => s !== 201)).toEqual([]);
        const m = (await g.leer("Ana")).regalo.mensajes;
        expect(m.map((x) => x.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
        expect(new Set(m.map((x) => x.texto)).size).toBe(10);
    });

    test("al borrar el grupo se van los mensajes", async () => {
        const g = await grupo();
        await g.escribe("Ana", "regalo", "hola");
        const ana = sql(`SELECT id FROM "SecretSantaMember" WHERE "groupId" = '${g.id}' AND name = 'Ana'`);
        expect(sql(`SELECT count(*) FROM "SecretSantaMessage" WHERE "giverId" = '${ana}'`)).toBe("1");
        expect((await g.organiza.delete(`${API}/grupos/${g.id}`)).status()).toBe(204);
        expect(sql(`SELECT count(*) FROM "SecretSantaMessage" WHERE "giverId" = '${ana}'`)).toBe("0");
    });
});

test.describe("el chat: páginas", () => {
    test("se conversa entre dos navegadores: llega solo, avisa lo no leído y el texto nunca es HTML", async ({ browser }) => {
        test.setTimeout(90_000);
        const g = await grupo(), destino = g.toca.get("Ana")!, enlace = (n: string) => g.participantes.find((p) => p.nombre === n)!.fragmento;
        const ana = await entrarComo(browser, enlace("Ana")), otra = await entrarComo(browser, enlace(destino), { viewport: { width: 390, height: 844 }, hasTouch: true });
        const errores: string[] = []; for (const p of [ana, otra]) p.on("pageerror", (e) => errores.push(e.message));
        // Nadie tiene que buscar a quién le escribe: su nombre no aparece en el chat.
        await expect(ana.locator(".as-chat")).toContainText("Pregúntale lo que quieras");
        await ana.getByRole("button", { name: "¿Qué talla usas?" }).click();
        await expect(ana.getByRole("textbox", { name: "Tu mensaje" })).toHaveValue("¿Qué talla usas?");
        await ana.keyboard.press("Enter");
        await expect(ana.getByRole("log")).toContainText("¿Qué talla usas?");
        await expect(ana.getByRole("textbox", { name: "Tu mensaje" })).toHaveValue("");
        await ana.getByRole("textbox", { name: "Tu mensaje" }).fill("<b>hola</b>"); await ana.getByRole("button", { name: "Enviar" }).click();
        const pestana = otra.getByRole("tab", { name: /Quien te regala/ });
        await expect(pestana).toContainText("2 sin leer", { timeout: 15_000 });
        await pestana.click();
        await expect(otra.getByRole("log")).toContainText("<b>hola</b>");
        await expect(otra.locator(".as-chat")).not.toContainText("Ana");
        await otra.locator(".as-chat").scrollIntoViewIfNeeded();
        await expect.poll(async () => (await g.leer(destino)).recibo.sinLeer, { timeout: 10_000 }).toBe(0);
        await otra.getByRole("textbox", { name: "Tu mensaje" }).fill("Talla M"); await otra.getByRole("button", { name: "Enviar" }).click();
        await expect(ana.getByRole("log")).toContainText("Talla M", { timeout: 15_000 });
        expect(await otra.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
        // Silenciar, y volver.
        await otra.getByRole("button", { name: "Silenciar" }).click();
        await expect(otra.locator(".as-silencio")).toContainText("Silenciaste esta conversación");
        await expect(ana.locator(".as-silencio")).toContainText("La otra persona silenció", { timeout: 15_000 });
        await otra.getByRole("button", { name: "Volver a conversar" }).click();
        await expect(otra.getByRole("textbox", { name: "Tu mensaje" })).toBeVisible();
        expect(errores).toEqual([]);
    });

    test("las pestañas se manejan con flechas, y un error al mandar no borra lo escrito", async ({ browser }) => {
        const g = await grupo(), page = await entrarComo(browser, g.participantes[0]!.fragmento);
        const uno = page.getByRole("tab", { name: /A quien le regalas/ }), dos = page.getByRole("tab", { name: /Quien te regala/ });
        await expect(uno).toHaveAttribute("aria-selected", "true");
        await uno.focus(); await page.keyboard.press("ArrowRight");
        await expect(dos).toBeFocused(); await expect(dos).toHaveAttribute("aria-selected", "true"); await expect(uno).toHaveAttribute("tabindex", "-1");
        await page.keyboard.press("Home"); await expect(uno).toBeFocused();
        await page.route("**/chat", (r) => (r.request().method() === "POST" ? r.abort() : r.continue()));
        await page.getByRole("textbox", { name: "Tu mensaje" }).fill("no te pierdas"); await page.getByRole("button", { name: "Enviar" }).click();
        await expect(page.locator(".as-hilo:visible [role=alert]")).toContainText("No se pudo mandar");
        await expect(page.getByRole("textbox", { name: "Tu mensaje" })).toHaveValue("no te pierdas");
    });
});
