import { execFileSync } from "node:child_process";
import { expect, request as cliente, test, type APIRequestContext, type Browser, type Page } from "@playwright/test";
import { createClient } from "redis";

/**
 * Amigo secreto contra el servidor y una base de prueba (contenedor pg-prueba). Sin DATABASE_URL_PRUEBA se salta entero:
 * el resto de las suites corre sin base.
 */
const BASE = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";
const API = "/api/amigo-secreto";
test.skip(!process.env.DATABASE_URL_PRUEBA, "necesita la base de prueba (pg-prueba) y DATABASE_URL_PRUEBA");
test.describe.configure({ mode: "serial" });

const sql = (consulta: string) => execFileSync("podman", ["exec", "pg-prueba", "psql", "-U", "postgres", "-d", "prueba", "-Atc", consulta], { encoding: "utf8" }).trim();
const enDias = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
const NOMBRES = ["Ana", "Benjamín", "Carla", "Diego", "Elisa"];
const grupoDePrueba = (extra: Record<string, unknown> = {}) => ({ nombre: "Oficina de prueba", fecha: enDias(10), monto: 10000, nombres: NOMBRES, exclusiones: [], ...extra });

interface Creado { grupo: string; organizador: string; participantes: { nombre: string; fragmento: string }[] }
const abiertos: APIRequestContext[] = [];
/** Un navegador aparte, con sus propias cookies. */
async function persona(): Promise<APIRequestContext> {
    const c = await cliente.newContext({ baseURL: BASE });
    abiertos.push(c);
    return c;
}
async function crear(quien: APIRequestContext, extra: Record<string, unknown> = {}): Promise<Creado> {
    const r = await quien.post(`${API}/grupos`, { data: grupoDePrueba(extra) });
    expect(r.status(), await r.text()).toBe(201);
    return (await r.json()) as Creado;
}
/** Un navegador nuevo que abre un enlace y llega a su grupo. */
async function entrarComo(browser: Browser, fragmento: string, opciones: Parameters<Browser["newContext"]>[0] = {}): Promise<Page> {
    const ctx = await browser.newContext({ baseURL: BASE, ...opciones });
    const page = await ctx.newPage();
    await page.goto(`/amigo-secreto/entrar#${fragmento}`);
    await page.waitForURL(/\/amigo-secreto\/[a-z2-9]{10}$/);
    return page;
}
const desbordes = (page: Page) => page.evaluate(() => [...document.querySelectorAll("main *")]
    .filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > innerWidth + 1 || r.left < -1); })
    .map((e) => `${e.tagName}.${e.className}`).slice(0, 5));
async function entrar(quien: APIRequestContext, fragmento: string) {
    return quien.post(`${API}/entrar`, { data: { secreto: fragmento } });
}

test.beforeEach(async () => {
    // El tope de 5 grupos por hora (y los demás) cortaría la suite: cada prueba parte con los contadores en cero.
    const redis = createClient({ url: process.env.REDIS_URL });
    await redis.connect();
    // También el del proxy (240 por minuto): la suite entera, desde una sola dirección, lo pasa.
    // El de mensajes por persona no se toca: cada prueba crea gente nueva, y la otra suite puede estar contándolo en ese momento.
    const llaves = [...(await redis.keys("ratelimit:amigo:*")).filter((l) => !l.startsWith("ratelimit:amigo:mensajes:")), ...await redis.keys("ratelimit:proxy:*:amigo*")];
    if (llaves.length) await redis.del(llaves);
    await redis.quit();
});
test.afterEach(async () => {
    await Promise.all(abiertos.splice(0).map((c) => c.dispose()));
});

test.describe("amigo secreto: API", () => {
    test("crear sortea en el servidor y entrega un enlace por persona, sin revelar el sorteo", async () => {
        const organizador = await persona();
        const r = await organizador.post(`${API}/grupos`, { data: grupoDePrueba() });
        expect(r.status()).toBe(201);
        const texto = await r.text();
        const creado = JSON.parse(texto) as Creado;
        expect(creado.grupo).toMatch(/^[abcdefghjkmnpqrstuvwxyz23456789]{10}$/);
        expect(creado.organizador).toMatch(/^o\.[A-Za-z0-9_-]{43}$/);
        expect(creado.participantes.map((p) => p.nombre)).toEqual(NOMBRES);
        for (const p of creado.participantes) expect(p.fragmento).toMatch(/^p\.[A-Za-z0-9_-]{43}$/);
        expect(new Set(creado.participantes.map((p) => p.fragmento)).size).toBe(5);
        expect(texto).not.toMatch(/givesTo|regalaA/);
        // En la base: cinco personas, cada una le regala a otra distinta, y ningún secreto guardado tal cual.
        expect(sql(`SELECT count(*), count(DISTINCT "givesToId"), count(*) FILTER (WHERE "givesToId" = id) FROM "SecretSantaMember" WHERE "groupId" = '${creado.grupo}'`)).toBe("5|5|0");
        const guardado = sql(`SELECT "adminHash" || string_agg("secretHash", '') FROM "SecretSantaGroup" g JOIN "SecretSantaMember" m ON m."groupId" = g.id WHERE g.id = '${creado.grupo}' GROUP BY g."adminHash"`);
        expect(guardado).not.toContain(creado.organizador.slice(2));
        for (const p of creado.participantes) expect(guardado).not.toContain(p.fragmento.slice(2));
        for (const id of sql(`SELECT id FROM "SecretSantaMember" WHERE "groupId" = '${creado.grupo}'`).split("\n")) expect(texto).not.toContain(id);
    });

    test("validación: nombres repetidos, cuerpo que no es JSON y sorteo imposible no crean nada", async () => {
        const quien = await persona();
        // Con nombre propio: la suite del chat crea grupos en la misma base mientras corre esta.
        const nombre = `Sin crear ${Date.now()}`;
        const repetido = await quien.post(`${API}/grupos`, { data: grupoDePrueba({ nombre, nombres: ["Ana", "ana", "Carla"] }) });
        expect(repetido.status()).toBe(400);
        expect(await repetido.json()).toMatchObject({ campo: "nombres", error: expect.stringContaining("Ana") });
        expect((await quien.post(`${API}/grupos`, { headers: { "content-type": "application/json" }, data: "esto no es json" })).status()).toBe(400);
        const sinDestino = await quien.post(`${API}/grupos`, { data: grupoDePrueba({ nombre, nombres: ["Ana", "Benja", "Carla"], exclusiones: [[0, 1], [0, 2]] }) });
        expect(sinDestino.status()).toBe(422);
        expect(await sinDestino.json()).toMatchObject({ campo: "exclusiones", sinDestino: "Ana", error: expect.stringContaining("Ana") });
        const imposible = await quien.post(`${API}/grupos`, { data: grupoDePrueba({ nombre, nombres: ["Ana", "Benja", "Carla"], exclusiones: [[0, 1]] }) });
        expect(imposible.status()).toBe(422);
        expect(await imposible.json()).toMatchObject({ campo: "exclusiones", sinDestino: null });
        expect(sql(`SELECT count(*) FROM "SecretSantaGroup" WHERE name = '${nombre}'`)).toBe("0");
    });

    test("cada quien ve lo suyo: el participante a quién le regala, el organizador los enlaces y nunca el sorteo", async () => {
        const organizador = await persona();
        const creado = await crear(organizador);
        const ana = await persona();
        const entrada = await entrar(ana, creado.participantes[0]!.fragmento);
        expect(entrada.status()).toBe(200);
        expect(await entrada.json()).toEqual({ grupo: creado.grupo });
        // La sesión va en dos cookies (una por ruta), solo para el servidor.
        const cookies = entrada.headersArray().filter((h) => h.name.toLowerCase() === "set-cookie").map((h) => h.value);
        expect(cookies.some((c) => /^as_pag=.+; Path=\/amigo-secreto;/.test(c) && /HttpOnly/i.test(c) && /SameSite=lax/i.test(c))).toBe(true);
        expect(cookies.some((c) => /^as_api=.+; Path=\/api\/amigo-secreto;/.test(c) && /HttpOnly/i.test(c))).toBe(true);

        const vista = await (await ana.get(`${API}/grupos/${creado.grupo}`)).json();
        expect(vista).toMatchObject({ id: creado.grupo, nombre: "Oficina de prueba", monto: 10000, organizador: null, yo: { nombre: "Ana", deseos: "", abiertoEnOtro: null } });
        expect(NOMBRES.filter((n) => n !== "Ana")).toContain(vista.yo.regalaA.nombre);
        expect(vista.personas).toEqual(NOMBRES.map((nombre) => ({ nombre, abrio: nombre === "Ana" })));
        expect(vista.fecha).toBe(enDias(10));

        const delOrganizador = await organizador.get(`${API}/grupos/${creado.grupo}`);
        const textoOrganizador = await delOrganizador.text();
        const vistaOrganizador = JSON.parse(textoOrganizador);
        expect(vistaOrganizador.yo).toBeNull();
        expect(vistaOrganizador.organizador.enlaces).toEqual(creado.participantes);
        expect(textoOrganizador).not.toMatch(/givesTo|"regalaA":\{/);

        // Sin sesión, y con sesión de otro grupo: lo mismo que si el grupo no existiera.
        const nadie = await persona();
        const ajeno = await persona();
        await crear(ajeno);
        const inexistente = await nadie.get(`${API}/grupos/aaaaaaaaaa`);
        for (const quien of [nadie, ajeno]) {
            const r = await quien.get(`${API}/grupos/${creado.grupo}`);
            expect(r.status()).toBe(404);
            expect(await r.text()).toBe(await inexistente.text());
        }
    });

    test("un enlace inventado, uno mal escrito y el de un grupo borrado reciben la misma respuesta", async () => {
        const organizador = await persona();
        const creado = await crear(organizador);
        expect((await organizador.delete(`${API}/grupos/${creado.grupo}`)).status()).toBe(204);
        const quien = await persona();
        const bueno = creado.participantes[0]!.fragmento;
        const respuestas: string[] = [];
        for (const secreto of [bueno, `p.${"A".repeat(43)}`, bueno.slice(0, -1), "", `o.${"A".repeat(43)}`]) {
            const r = await entrar(quien, secreto);
            expect(r.status()).toBe(404);
            respuestas.push(await r.text());
        }
        expect(new Set(respuestas).size).toBe(1);
        expect(respuestas[0]).toContain("Este enlace no sirve o el grupo ya se borró.");
        expect((await quien.post(`${API}/entrar`, { data: { secreto: 5 } })).status()).toBe(404);
    });

    test("deseos: los escribe su dueño, los lee quien le regala, y se guardan como texto limpio", async () => {
        const organizador = await persona();
        const creado = await crear(organizador);
        const sesiones = new Map<string, APIRequestContext>();
        let quienRegalaAAna = "";
        for (const p of creado.participantes) {
            const c = await persona();
            await entrar(c, p.fragmento);
            sesiones.set(p.nombre, c);
            const vista = await (await c.get(`${API}/grupos/${creado.grupo}`)).json();
            if (vista.yo.regalaA.nombre === "Ana") quienRegalaAAna = p.nombre;
        }
        expect(quienRegalaAAna).not.toBe("");
        const escrito = `<img src=x onerror=1>${String.fromCodePoint(0x202e)}  libros\n\n\nun mate`;
        expect((await sesiones.get("Ana")!.put(`${API}/grupos/${creado.grupo}/deseos`, { data: { deseos: escrito } })).status()).toBe(204);
        const vista = await (await sesiones.get(quienRegalaAAna)!.get(`${API}/grupos/${creado.grupo}`)).json();
        expect(vista.yo.regalaA).toEqual({ nombre: "Ana", deseos: "<img src=x onerror=1> libros\nun mate" });
        // Quinientos caracteres como mucho.
        await sesiones.get("Ana")!.put(`${API}/grupos/${creado.grupo}/deseos`, { data: { deseos: "x".repeat(900) } });
        expect(sql(`SELECT length(wishes) FROM "SecretSantaMember" WHERE "groupId" = '${creado.grupo}' AND name = 'Ana'`)).toBe("500");
        // Ni el organizador (no es participante) ni alguien de otro grupo pueden escribir aquí.
        const ajeno = await persona();
        await crear(ajeno);
        for (const quien of [organizador, ajeno, await persona()]) {
            expect((await quien.put(`${API}/grupos/${creado.grupo}/deseos`, { data: { deseos: "hola" } })).status()).toBe(404);
        }
        expect((await sesiones.get("Ana")!.put(`${API}/grupos/${creado.grupo}/deseos`, { data: {} })).status()).toBe(400);
    });

    test("aviso de apertura: si el enlace se abre en otro navegador, lo ven los dos, también quien lo abrió primero", async () => {
        const creado = await crear(await persona());
        const fragmento = creado.participantes[1]!.fragmento;
        const primero = await persona();
        const segundo = await persona();
        const vista = async (quien: APIRequestContext) => (await (await quien.get(`${API}/grupos/${creado.grupo}`)).json()) as { yo: { nombre: string; abiertoEnOtro: string | null } };
        await entrar(primero, fragmento);
        await entrar(primero, fragmento); // volver a entrar desde el mismo navegador no avisa nada
        expect((await vista(primero)).yo.abiertoEnOtro).toBeNull();
        await entrar(segundo, fragmento);
        for (const quien of [primero, segundo]) {
            const v = await vista(quien);
            expect(v.yo.nombre).toBe("Benjamín");
            expect(Date.now() - Date.parse(v.yo.abiertoEnOtro!)).toBeLessThan(60_000);
        }
    });

    test("entrar: muchos canjes buenos desde una misma red pasan (una oficina detrás de una IP)", async () => {
        const creado = await crear(await persona());
        const quien = await persona();
        for (let i = 0; i < 40; i++) expect((await entrar(quien, creado.participantes[i % 5]!.fragmento)).status()).toBe(200);
    });

    test("borrar: solo el organizador, y con el grupo se va todo", async () => {
        const organizador = await persona();
        const creado = await crear(organizador);
        const ana = await persona();
        await entrar(ana, creado.participantes[0]!.fragmento);
        for (const quien of [ana, await persona()]) expect((await quien.delete(`${API}/grupos/${creado.grupo}`)).status()).toBe(404);
        expect(sql(`SELECT count(*) FROM "SecretSantaMember" WHERE "groupId" = '${creado.grupo}'`)).toBe("5");
        expect((await organizador.delete(`${API}/grupos/${creado.grupo}`)).status()).toBe(204);
        expect(sql(`SELECT (SELECT count(*) FROM "SecretSantaGroup" WHERE id = '${creado.grupo}') + (SELECT count(*) FROM "SecretSantaMember" WHERE "groupId" = '${creado.grupo}')`)).toBe("0");
        expect((await ana.get(`${API}/grupos/${creado.grupo}`)).status()).toBe(404);
        expect((await entrar(await persona(), creado.participantes[2]!.fragmento)).status()).toBe(404);
    });

    test("el enlace de organizador vuelve a entrar desde otro navegador, y «salir» lo quita de este", async () => {
        const creado = await crear(await persona());
        const otro = await persona();
        expect((await entrar(otro, creado.organizador)).status()).toBe(200);
        const vista = await (await otro.get(`${API}/grupos/${creado.grupo}`)).json();
        expect(vista.organizador.enlaces).toEqual(creado.participantes);
        expect((await otro.post(`${API}/salir`, { data: { grupo: creado.grupo } })).status()).toBe(204);
        expect((await otro.get(`${API}/grupos/${creado.grupo}`)).status()).toBe(404);
        expect(sql(`SELECT count(*) FROM "SecretSantaGroup" WHERE id = '${creado.grupo}'`)).toBe("1");
    });

    test("un grupo vencido no existe para nadie y se borra al crear otro", async () => {
        const organizador = await persona();
        const creado = await crear(organizador);
        expect(sql(`SELECT ("deleteAfter"::date - "exchangeOn") FROM "SecretSantaGroup" WHERE id = '${creado.grupo}'`)).toBe("31");
        sql(`UPDATE "SecretSantaGroup" SET "deleteAfter" = NOW() - INTERVAL '1 minute' WHERE id = '${creado.grupo}'`);
        expect((await organizador.get(`${API}/grupos/${creado.grupo}`)).status()).toBe(404);
        expect((await entrar(await persona(), creado.participantes[0]!.fragmento)).status()).toBe(404);
        await crear(await persona());
        await expect.poll(() => sql(`SELECT count(*) FROM "SecretSantaGroup" WHERE id = '${creado.grupo}'`), { timeout: 10_000 }).toBe("0");
    });

    test("cinco grupos por hora desde una misma red; los intentos que no crean nada no cuentan", async () => {
        const quien = await persona();
        for (let i = 0; i < 3; i++) expect((await quien.post(`${API}/grupos`, { data: grupoDePrueba({ nombres: ["Ana", "Benja"] }) })).status()).toBe(400);
        for (let i = 0; i < 5; i++) await crear(quien);
        const sexto = await quien.post(`${API}/grupos`, { data: grupoDePrueba() });
        expect(sexto.status()).toBe(429);
        expect(await sexto.json()).toEqual({ error: "Ya se crearon varios grupos desde esta red. Prueba en una hora." });
    });
});

test.describe("amigo secreto: zona privada", () => {
    test("no se guarda en cachés, no manda la dirección como referente y no la toca el service worker", async ({ request }) => {
        for (const ruta of ["/amigo-secreto", "/amigo-secreto/entrar", "/amigo-secreto/abc2345678"]) {
            const r = await request.get(ruta);
            expect(r.headers()["cache-control"], ruta).toContain("no-store");
            expect(r.headers()["referrer-policy"], ruta).toBe("no-referrer");
        }
        // Las demás páginas siguen como estaban.
        const publica = await request.get("/herramientas/json");
        expect(publica.headers()["cache-control"]).toBe("private, no-cache");
        expect(publica.headers()["referrer-policy"]).toBe("strict-origin-when-cross-origin");
        const sw = await (await request.get("/sw.js")).text();
        expect(sw).toMatch(/\^\\\/\((?:[^()]*\|)?amigo-secreto[|)][^\n]*\.test\(url\.pathname\)\) return;/);
        const mapa = await (await request.get("/sitemap.xml")).text();
        expect(mapa).toContain("/herramientas/amigo-secreto</loc>");
        expect(mapa).not.toMatch(/<loc>https?:\/\/[^/<]+\/amigo-secreto/);
    });
});

test.describe("amigo secreto: la página de crear", () => {
    test("abre con un ejemplo listo para sortear, sin nada personal en el HTML", async ({ page, request }) => {
        const html = await (await request.get("/herramientas/amigo-secreto")).text();
        expect(html).not.toMatch(/#[op]\.[A-Za-z0-9_-]{20}/);
        expect(html).toContain("Amigo secreto de la oficina");
        await page.goto("/herramientas/amigo-secreto");
        await expect(page.locator("h1")).toHaveCount(1);
        await expect(page.locator("#amigo-nombre")).toHaveValue("Amigo secreto de la oficina");
        await expect(page.locator("#amigo-fecha")).toHaveValue(/^\d{4}-12-24$/);
        await expect(page.locator("#amigo-monto")).toHaveValue("10.000");
        await expect(page.locator("#amigo-nombres")).toHaveValue("Ana\nBenjamín\nCarla\nDiego\nElisa");
        await expect(page.locator(".md")).toContainText("5 personas");
        await expect(page.locator(".md")).toContainText("Entran al sorteo Ana, Benjamín, Carla, Diego y Elisa.");
        await expect(page.locator(".md")).toContainText("El sorteo se hace en el servidor");
    });

    test("en el celular nada se sale de la pantalla, ni antes ni después de sortear", async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto("/herramientas/amigo-secreto");
        const desbordes = () => page.evaluate(() => [...document.querySelectorAll("main *")]
            .filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > innerWidth + 1 || r.left < -1); })
            .map((e) => `${e.tagName}.${e.className}`).slice(0, 5));
        expect(await desbordes()).toEqual([]);
        await page.getByRole("button", { name: "Sortear" }).click();
        const filas = page.getByRole("list", { name: "Un enlace por persona" }).getByRole("listitem");
        await expect(filas).toHaveCount(5);
        expect(await desbordes()).toEqual([]);
        // Los enlaces quedan debajo del formulario: la pantalla llega hasta ellos y los dos botones de cada fila van en una línea.
        await expect(page.locator(".md-llegada")).toBeFocused();
        await expect(page.locator(".md-llegada")).toBeInViewport();
        const [whatsapp, copiar] = await Promise.all([filas.first().getByRole("link").boundingBox(), filas.first().getByRole("button").boundingBox()]);
        expect(Math.abs(whatsapp!.y - copiar!.y)).toBeLessThan(4);
        // Fecha y monto quedan alineados aunque una etiqueta ocupe más líneas.
        const [fecha, monto] = await Promise.all([page.locator("#amigo-fecha").boundingBox(), page.locator("#amigo-monto").boundingBox()]);
        expect(Math.abs(fecha!.y + fecha!.height - (monto!.y + monto!.height))).toBeLessThan(2);
    });

    test("dos nombres iguales se avisan en el campo, sin llamar al servidor", async ({ page }) => {
        const llamadas: string[] = [];
        page.on("request", (r) => { if (r.url().includes("/api/amigo-secreto")) llamadas.push(r.url()); });
        await page.goto("/herramientas/amigo-secreto");
        await page.locator("#amigo-nombres").fill("Ana\nana\nCarla");
        await page.getByRole("button", { name: "Sortear" }).click();
        await expect(page.locator("#amigo-nombres")).toHaveAttribute("aria-invalid", "true");
        await expect(page.locator("#amigo-nombres")).toHaveAttribute("aria-describedby", "amigo-error");
        await expect(page.getByRole("alert").filter({ hasText: "Ana" })).toContainText("Hay dos «Ana»");
        expect(llamadas).toEqual([]);
        // Al corregir, el aviso se va.
        await page.locator("#amigo-nombres").fill("Ana\nBenja\nCarla");
        await expect(page.locator("#amigo-nombres")).not.toHaveAttribute("aria-invalid", "true");
        await expect(page.locator("#amigo-error")).toHaveText("");
    });

    test("sortear entrega un enlace por persona para WhatsApp, el de organizador y la entrada al grupo", async ({ page }) => {
        await page.goto("/herramientas/amigo-secreto");
        await page.locator("#amigo-nombre").fill("Familia López");
        await page.getByRole("button", { name: "Sortear" }).click();
        const filas = page.getByRole("list", { name: "Un enlace por persona" }).getByRole("listitem");
        await expect(filas).toHaveCount(5);
        await expect(filas.first()).toContainText("Ana");
        const whatsapp = await filas.first().getByRole("link", { name: /Enviar por WhatsApp/ }).getAttribute("href");
        expect(whatsapp).toMatch(/^https:\/\/wa\.me\/\?text=/);
        const mensaje = decodeURIComponent(whatsapp!.split("?text=")[1]!);
        const inicio = `Hola Ana, este es tu enlace del amigo secreto «Familia López». Ábrelo para ver a quién le regalas: ${BASE}/amigo-secreto/entrar#p.`;
        expect(mensaje.slice(0, inicio.length)).toBe(inicio); expect(mensaje.slice(inicio.length)).toMatch(/^[A-Za-z0-9_-]{43}$/);
        await expect(filas.first().getByRole("link", { name: /Enviar por WhatsApp/ })).toHaveAttribute("rel", /noreferrer/);
        await expect(filas.first().getByRole("button", { name: "Copiar el enlace de Ana" })).toBeVisible();
        await expect(page.locator(".md")).toContainText("Guárdalo: es la única forma de volver a esta lista.");
        const alGrupo = await page.getByRole("link", { name: "Ir al grupo" }).getAttribute("href");
        expect(alGrupo).toMatch(/^\/amigo-secreto\/[a-z2-9]{10}$/);
        expect(sql(`SELECT name FROM "SecretSantaGroup" WHERE id = '${alGrupo!.split("/").pop()}'`)).toBe("Familia López");
        // «Crear otro grupo» vuelve a la explicación sin perder lo escrito.
        await page.getByRole("button", { name: "Crear otro grupo" }).click();
        await expect(page.locator(".md")).toContainText("Lo que va a pasar");
        await expect(page.locator("#amigo-nombre")).toHaveValue("Familia López");
    });

    test("parejas que no se tocan: se agregan, se quitan y viajan al sorteo", async ({ page }) => {
        await page.goto("/herramientas/amigo-secreto");
        await page.locator("#amigo-nombres").fill("Ana\nBenja\nCarla");
        await page.locator("summary", { hasText: "Personas que no se pueden tocar" }).click();
        await page.locator("#amigo-excl-a").selectOption("Ana");
        await page.locator("#amigo-excl-b").selectOption("Benja");
        await page.getByRole("button", { name: "Agregar" }).click();
        await expect(page.getByRole("list", { name: "Parejas que no se tocan" })).toContainText("Ana y Benja");
        await expect(page.locator(".md")).toContainText("1 pareja que no se toca");
        // Con tres personas y esa pareja no hay sorteo posible: el servidor lo dice y no crea nada.
        await page.getByRole("button", { name: "Sortear" }).click();
        await expect(page.locator("#amigo-error")).toContainText("no hay sorteo posible");
        await page.getByRole("button", { name: "Quitar a Ana y Benja" }).click();
        await expect(page.getByRole("list", { name: "Parejas que no se tocan" })).toHaveCount(0);
        await page.getByRole("button", { name: "Sortear" }).click();
        await expect(page.getByRole("list", { name: "Un enlace por persona" }).getByRole("listitem")).toHaveCount(3);
    });

    test("cuando el servidor corta por el tope de grupos, lo dice con sus palabras", async ({ page }) => {
        await page.route("**/api/amigo-secreto/grupos", (ruta) => ruta.fulfill({ status: 429, contentType: "application/json", body: JSON.stringify({ error: "Ya se crearon varios grupos desde esta red. Prueba en una hora." }) }));
        await page.goto("/herramientas/amigo-secreto");
        await page.getByRole("button", { name: "Sortear" }).click();
        await expect(page.locator("#amigo-error")).toHaveText("Ya se crearon varios grupos desde esta red. Prueba en una hora.");
        await expect(page.getByRole("button", { name: "Sortear" })).toBeEnabled();
    });

    test("está en el catálogo, y la privacidad dice qué se guarda y cuándo se borra", async ({ page, request }) => {
        await page.goto("/herramientas");
        await expect(page.locator('a[href="/herramientas/amigo-secreto"]').first()).toBeVisible();
        const privacidad = await (await request.get("/privacidad")).text();
        expect(privacidad).toContain('id="amigo-secreto"');
        expect(privacidad).toMatch(/30 días después de la fecha del intercambio/);
    });
});

test.describe("amigo secreto: entrar y mis amigos secretos", () => {
    test("abrir un enlace lleva al grupo, y el secreto no queda en la dirección ni viaja fuera del canje", async ({ browser }) => {
        const creado = await crear(await persona());
        const fragmento = creado.participantes[0]!.fragmento;
        const secreto = fragmento.slice(2);
        const ctx = await browser.newContext({ baseURL: BASE });
        const page = await ctx.newPage();
        const fugas: string[] = [];
        let canjes = 0;
        page.on("request", (r) => {
            const esCanje = r.method() === "POST" && new URL(r.url()).pathname === "/api/amigo-secreto/entrar";
            if (esCanje && (r.postData() ?? "").includes(secreto)) canjes++;
            if (r.url().includes(secreto) || JSON.stringify(r.headers()).includes(secreto) || (!esCanje && (r.postData() ?? "").includes(secreto))) fugas.push(r.url());
        });
        await page.goto(`/amigo-secreto/entrar#${fragmento}`);
        await page.waitForURL(new RegExp(`/amigo-secreto/${creado.grupo}$`));
        await expect(page.locator("h1")).toHaveText("Oficina de prueba");
        expect(page.url()).not.toContain(secreto);
        expect(await page.evaluate(() => history.length)).toBeGreaterThan(0);
        await page.goBack();
        expect(page.url()).not.toContain(secreto);
        expect(canjes).toBe(1);
        expect(fugas).toEqual([]);
        await ctx.close();
    });

    test("un enlace que no sirve, o sin clave, lo dice y ofrece crear uno", async ({ page }) => {
        for (const fragmento of ["#p.inventado", "", `#p.${"A".repeat(43)}`]) {
            await page.goto(`/amigo-secreto/entrar${fragmento}`);
            await expect(page.locator("main").getByRole("status")).toHaveText("Este enlace no sirve o el grupo ya se borró.");
            await expect(page.getByRole("link", { name: "Crear un amigo secreto" })).toHaveAttribute("href", "/herramientas/amigo-secreto");
            expect(page.url()).toMatch(/\/amigo-secreto\/entrar$/);
        }
    });

    test("«Mis amigos secretos» lista los grupos de este navegador y abre cada uno", async ({ browser }) => {
        const uno = await crear(await persona(), { nombre: "Familia" });
        const dos = await crear(await persona(), { nombre: "Oficina" });
        const page = await entrarComo(browser, uno.participantes[2]!.fragmento);
        await page.goto(`/amigo-secreto/entrar#${dos.organizador}`);
        await page.waitForURL(new RegExp(`/amigo-secreto/${dos.grupo}$`));
        await page.goto("/amigo-secreto");
        await expect(page.locator("h1")).toHaveText("Mis amigos secretos");
        const filas = page.getByRole("list", { name: "Tus grupos" }).getByRole("listitem");
        await expect(filas).toHaveCount(2);
        await expect(filas.nth(0)).toContainText("Oficina");
        await expect(filas.nth(0)).toContainText("Lo organizas");
        await expect(filas.nth(1)).toContainText("Familia");
        await expect(filas.nth(1)).toContainText("Entras como Carla");
        await filas.nth(1).getByRole("link").click();
        await page.waitForURL(new RegExp(`/amigo-secreto/${uno.grupo}$`));
        // Un navegador sin grupos: la invitación a crear uno.
        const vacio = await (await browser.newContext({ baseURL: BASE })).newPage();
        await vacio.goto("/amigo-secreto");
        await expect(vacio.locator("main")).toContainText("En este navegador no tienes ningún amigo secreto abierto.");
        await expect(vacio.getByRole("link", { name: "Crear un amigo secreto" })).toBeVisible();
    });
});

test.describe("amigo secreto: el grupo", () => {
    test("la revelación: el nombre sale al pedirlo, siempre el mismo, y el foco lo acompaña", async ({ browser }) => {
        const creado = await crear(await persona());
        const page = await entrarComo(browser, creado.participantes[0]!.fragmento);
        const destino = (await (await page.request.get(`${API}/grupos/${creado.grupo}`)).json()).yo.regalaA.nombre as string;
        await expect(page.locator("main")).toContainText("Psst, Ana.");
        await expect(page.locator(".as-revelado")).toHaveCount(0);
        const ver = page.getByRole("button", { name: "Ver a quién le regalo" });
        await ver.click();
        const revelado = page.locator(".as-revelado");
        await expect(revelado).toContainText("Te tocó regalarle a");
        await expect(revelado.locator(".as-nombre")).toHaveText(destino);
        await expect(revelado).toBeFocused();
        expect(await revelado.evaluate((e) => e.getAnimations().length)).toBeGreaterThan(0);
        await page.getByRole("button", { name: "Esconder el nombre" }).click();
        await expect(revelado).toHaveCount(0);
        await expect(ver).toBeFocused();
        await page.reload();
        await page.getByRole("button", { name: "Ver a quién le regalo" }).click();
        await expect(page.locator(".as-revelado .as-nombre")).toHaveText(destino);
    });

    test("con menos movimiento pedido, el nombre aparece sin animación", async ({ browser }) => {
        const creado = await crear(await persona());
        const page = await entrarComo(browser, creado.participantes[1]!.fragmento, { reducedMotion: "reduce" });
        await page.getByRole("button", { name: "Ver a quién le regalo" }).click();
        await expect(page.locator(".as-revelado .as-nombre")).toBeVisible();
        expect(await page.locator(".as-revelado").evaluate((e) => e.getAnimations().length)).toBe(0);
    });

    test("deseos: se cuentan, se guardan y quien te regala los lee como texto", async ({ browser }) => {
        const creado = await crear(await persona());
        // Quién le regala a Ana: se pregunta por la API con cada uno de los otros.
        let regalaAAna = "";
        for (const p of creado.participantes.slice(1)) {
            const c = await persona();
            await entrar(c, p.fragmento);
            if ((await (await c.get(`${API}/grupos/${creado.grupo}`)).json()).yo.regalaA.nombre === "Ana") regalaAAna = p.fragmento;
        }
        const ana = await entrarComo(browser, creado.participantes[0]!.fragmento);
        await expect(ana.locator(".as-mia")).toContainText("Todavía no escribes tus deseos.");
        const deseos = "<img src=x onerror=1> libros";
        await ana.getByLabel("Tus deseos").fill(deseos);
        await expect(ana.locator("#as-deseos-cuenta")).toHaveText(`${deseos.length} de 500`);
        await expect(ana.getByLabel("Tus deseos")).toHaveAttribute("maxlength", "500");
        await ana.getByRole("button", { name: "Guardar" }).click();
        await expect(ana.locator("#as-deseos-estado")).toHaveText("Guardado.");
        await expect(ana.locator(".as-mia")).toContainText(deseos);
        const regalador = await entrarComo(browser, regalaAAna);
        await regalador.getByRole("button", { name: "Ver a quién le regalo" }).click();
        await expect(regalador.locator(".as-revelado .as-nombre")).toHaveText("Ana");
        await expect(regalador.locator(".as-deseos-de")).toContainText(deseos);
        await expect(regalador.locator('img[src="x"]')).toHaveCount(0);
    });

    test("el grupo dice quién ya entró, sin decir quién le regala a quién", async ({ browser }) => {
        const creado = await crear(await persona());
        const page = await entrarComo(browser, creado.participantes[0]!.fragmento);
        const personas = page.getByRole("list", { name: "Personas del grupo" }).getByRole("listitem");
        await expect(personas).toHaveCount(5);
        await expect(personas.nth(0)).toContainText("Ana");
        await expect(personas.nth(0)).toContainText("tú");
        await expect(personas.nth(1)).toContainText("falta");
        await expect(page.locator("main")).toContainText("1 de 5 ya abrieron su enlace.");
        const html = await page.content();
        expect(html).not.toMatch(/givesTo|"enlaces"/);
    });

    test("aviso de apertura: quien abre un enlace ajeno queda a la vista del dueño, y quien vuelve solo no ve nada", async ({ browser }) => {
        const creado = await crear(await persona());
        const fragmento = creado.participantes[1]!.fragmento;
        const primero = await entrarComo(browser, fragmento);
        await primero.reload();
        await expect(primero.locator("main")).toContainText("Psst, Benjamín.");
        await expect(primero.locator("main")).not.toContainText("se abrió desde otro navegador");
        const segundo = await entrarComo(browser, fragmento);
        await expect(segundo.locator("main")).toContainText("Tu enlace también se abrió desde otro navegador, el");
        await primero.reload();
        await expect(primero.locator("main")).toContainText("Psst, Benjamín.");
        await expect(primero.locator("main")).toContainText("Tu enlace también se abrió desde otro navegador, el");
    });

    test("organizador: ve los enlaces y quién entró, no el sorteo; «Soy yo» y borrar con confirmación", async ({ page }) => {
        const r = await page.request.post(`${API}/grupos`, { data: grupoDePrueba() });
        const creado = (await r.json()) as Creado;
        await page.goto(`/amigo-secreto/${creado.grupo}`);
        await expect(page.locator("h1:visible")).toHaveCount(1);
        const filas = page.getByRole("list", { name: "Los enlaces" }).getByRole("listitem");
        await expect(filas).toHaveCount(5);
        const href = await filas.nth(0).getByRole("link", { name: /Enviar por WhatsApp/ }).getAttribute("href");
        expect(decodeURIComponent(href!.split("?text=")[1]!)).toContain(`/amigo-secreto/entrar#${creado.participantes[0]!.fragmento}`);
        await expect(page.locator("main")).not.toContainText("Te tocó regalarle a");
        expect(await page.content()).not.toMatch(/"destino"|givesTo|regalaA/);
        await expect(page.locator("main")).toContainText("0 de 5 ya abrieron su enlace.");

        await filas.nth(3).getByRole("button", { name: "Soy yo, Diego: abrir mi enlace en este navegador" }).click();
        await expect(page.locator("main")).toContainText("Psst, Diego.");
        await expect(page.getByRole("button", { name: "Ver a quién le regalo" })).toBeFocused();
        await expect(page.getByRole("status").filter({ hasText: "Entraste como Diego." })).toHaveCount(1);
        await expect(page.getByRole("button", { name: /^Soy / })).toHaveCount(0);
        await expect(page.getByRole("list", { name: "Los enlaces" })).toBeVisible();

        // «Soy yo» en la fila equivocada se deshace sin perder el acceso de organizador.
        await page.getByRole("button", { name: "No soy Diego" }).click();
        await expect(page.locator("main")).not.toContainText("Psst, Diego.");
        await expect(page.getByRole("button", { name: /^Soy yo, / })).toHaveCount(5);
        await expect(page.getByRole("list", { name: "Los enlaces" })).toBeVisible();
        expect(sql(`SELECT count(*) FROM "SecretSantaGroup" WHERE id = '${creado.grupo}'`)).toBe("1");

        // Salir como organizador pide confirmar: sin su enlace no vuelve.
        await page.getByRole("button", { name: "Salir de este navegador" }).click();
        const salir = page.getByRole("dialog", { name: "¿Salir de «Oficina de prueba» en este navegador?" });
        await expect(salir).toBeVisible();
        await expect(salir.getByRole("button", { name: "Quedarme" })).toBeFocused();
        await page.keyboard.press("Escape");
        await expect(salir).toBeHidden();
        await expect(page.getByRole("list", { name: "Los enlaces" })).toBeVisible();

        await page.getByRole("button", { name: "Borrar el grupo" }).click();
        const dialogo = page.getByRole("dialog", { name: "¿Borrar «Oficina de prueba»?" });
        await expect(dialogo).toBeVisible();
        await expect(dialogo.getByRole("button", { name: "Cancelar" })).toBeFocused();
        await page.keyboard.press("Escape");
        await expect(dialogo).toBeHidden();
        expect(sql(`SELECT count(*) FROM "SecretSantaGroup" WHERE id = '${creado.grupo}'`)).toBe("1");
        await page.getByRole("button", { name: "Borrar el grupo" }).click();
        await dialogo.getByRole("button", { name: "Borrar el grupo" }).click();
        await page.waitForURL(/\/amigo-secreto$/);
        expect(sql(`SELECT count(*) FROM "SecretSantaGroup" WHERE id = '${creado.grupo}'`)).toBe("0");
    });

    test("sin sesión, o con la de otro grupo, el grupo no existe", async ({ browser }) => {
        const creado = await crear(await persona());
        const otro = await crear(await persona());
        const nadie = await (await browser.newContext({ baseURL: BASE })).newPage();
        expect((await nadie.goto(`/amigo-secreto/${creado.grupo}`))!.status()).toBe(404);
        const ajeno = await entrarComo(browser, otro.participantes[0]!.fragmento);
        expect((await ajeno.goto(`/amigo-secreto/${creado.grupo}`))!.status()).toBe(404);
    });

    test("«Salir de este navegador» quita el grupo de aquí, no lo borra", async ({ browser }) => {
        const creado = await crear(await persona());
        const page = await entrarComo(browser, creado.participantes[0]!.fragmento);
        await page.getByRole("button", { name: "Salir de este navegador" }).click();
        await page.waitForURL(/\/amigo-secreto$/);
        await expect(page.locator("main")).toContainText("En este navegador no tienes ningún amigo secreto abierto.");
        expect((await page.goto(`/amigo-secreto/${creado.grupo}`))!.status()).toBe(404);
        expect(sql(`SELECT count(*) FROM "SecretSantaGroup" WHERE id = '${creado.grupo}'`)).toBe("1");
    });

    test("en el celular nada se sale, como participante ni como organizador", async ({ browser }) => {
        const celular = { viewport: { width: 390, height: 844 } };
        const ctx = await browser.newContext({ baseURL: BASE, ...celular });
        const organizador = await ctx.newPage();
        const creado = (await (await organizador.request.post(`${API}/grupos`, { data: grupoDePrueba({ nombres: ["Maximiliano Alejandro", "Benjamín", "Carla"] }) })).json()) as Creado;
        await organizador.goto(`/amigo-secreto/${creado.grupo}`);
        expect(await desbordes(organizador)).toEqual([]);
        const participante = await entrarComo(browser, creado.participantes[0]!.fragmento, celular);
        await participante.getByRole("button", { name: "Ver a quién le regalo" }).click();
        expect(await desbordes(participante)).toEqual([]);
    });
});
