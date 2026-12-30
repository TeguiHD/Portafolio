import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
// El Worker que lee los dibujos de /ia/lapiz (infra/ia-lapiz): valida lo que llega, limita y limpia lo que contesta el modelo.
import worker, { Cupo, limpiarLectura, MAX_BYTES, MODELO, pngValido, POR_DIA } from "../../../../infra/ia-lapiz/worker.mjs";

const ORIGEN = "https://devnico.cl";

/** Un PNG mínimo de `ancho` × `alto` (solo firma e IHDR: el Worker no decodifica la imagen). */
function png(ancho = 512, alto = 256, extra = 0) {
    const b = new Uint8Array(33 + extra);
    b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
    const v = new DataView(b.buffer);
    v.setUint32(16, ancho);
    v.setUint32(20, alto);
    return b;
}

/** El Durable Object de verdad sobre un almacén en memoria: lo guardado, y a qué hora se borra. */
function cuentaDelDia() {
    const datos = new Map<string, unknown>(), reloj = { alarma: 0 }; let lista = Promise.resolve();
    // `despierta`: Cloudflare lo saca de la memoria cuando nadie lo llama; al volver parte de lo guardado.
    const nuevo = () => new Cupo({ blockConcurrencyWhile: (f) => (lista = f()), storage: {
        get: async (k: string) => structuredClone(datos.get(k)), put: async (k: string, v: unknown) => { datos.set(k, structuredClone(v)); },
        setAlarm: async (t: number) => { reloj.alarma = t; }, deleteAll: async () => { datos.clear(); },
    } });
    const vivo = { cupo: nuevo() };
    return { datos, reloj, vivo, despierta: () => { vivo.cupo = nuevo(); }, CUPO: { idFromName: (n: string) => n, get: () => ({ fetch: async (u: string, init: RequestInit) => { await lista; return vivo.cupo.fetch(new Request(u, init)); } }) } };
}

function entorno({ respuesta = { response: "hola" } as unknown, ip = true, todos = true, falla = "", cuenta = cuentaDelDia() } = {}) {
    const pedidos: { modelo: string; entrada: { messages: { role: string; content: unknown }[]; max_tokens: number } }[] = [];
    return {
        pedidos, cuenta,
        env: {
            ORIGEN,
            AI: { run: async (modelo: string, entrada: never) => { pedidos.push({ modelo, entrada }); if (falla) throw new Error(falla); return respuesta; } },
            POR_IP: { limit: async () => ({ success: ip }) },
            TODOS: { limit: async () => ({ success: todos }) },
            CUPO: cuenta.CUPO,
        },
    };
}

const leer = (env: unknown, init: RequestInit & { url?: string } = {}) => worker.fetch(new Request(init.url ?? `${ORIGEN}/api/ia/leer`, {
    method: "POST",
    headers: { "Content-Type": "image/png", Origin: ORIGEN, "CF-Connecting-IP": "203.0.113.7" },
    body: png(),
    ...init,
}), env);

test.describe("lectura del lápiz (Worker)", () => {
    test("un PNG del sitio se lee con Mistral Small 3.1 y vuelve el texto, sin guardarse en caché", async () => {
        const { env, pedidos } = entorno({ respuesta: { response: "  «Hola mundo»\n" } });
        const r = await leer(env);
        expect(r.status).toBe(200);
        expect(await r.json()).toEqual({ texto: "Hola mundo" });
        expect(r.headers.get("cache-control")).toBe("no-store");
        expect(pedidos[0].modelo).toBe(MODELO);
        expect(pedidos[0].entrada.max_tokens).toBeLessThanOrEqual(40);
        expect(JSON.stringify(pedidos[0].entrada.messages[1].content)).toContain("data:image/png;base64,");
    });

    test("también entiende la respuesta en formato de chat", async () => {
        const { env } = entorno({ respuesta: { choices: [{ message: { content: "casa" } }] } });
        expect(await (await leer(env)).json()).toEqual({ texto: "casa" });
    });

    test("rechaza otro origen, otro método, otro tipo, lo muy grande y lo que no es PNG, sin llamar al modelo", async () => {
        const { env, pedidos } = entorno();
        expect((await leer(env, { headers: { "Content-Type": "image/png", Origin: "https://otro.cl" } })).status).toBe(403);
        expect((await leer(env, { method: "GET", body: null })).status).toBe(405);
        expect((await leer(env, { headers: { "Content-Type": "image/jpeg", Origin: ORIGEN } })).status).toBe(415);
        expect((await leer(env, { body: png(512, 256, MAX_BYTES) })).status).toBe(413);
        expect((await leer(env, { body: new Uint8Array(100) })).status).toBe(400);
        expect((await leer(env, { body: png(4000, 200) })).status).toBe(400);
        expect((await leer(env, { url: `${ORIGEN}/api/ia/otra` })).status).toBe(404);
        expect(pedidos).toHaveLength(0);
    });

    test("pasado el límite por IP o el de todos, 429 con Retry-After; si el modelo falla, 503", async () => {
        for (const opciones of [{ ip: false }, { todos: false }]) {
            const r = await leer(entorno(opciones).env);
            expect(r.status).toBe(429);
            expect(r.headers.get("retry-after")).toBe("60");
        }
        const caido = await leer(entorno({ falla: "caído" }).env);
        expect(caido.status).toBe(503);
        expect(await caido.json()).toEqual({ error: "No se pudo leer ahora. Vuelve a intentarlo en un rato." });
    });

    test("si se acabó la cuota del día lo dice, en vez de pedir que se intente en un rato", async () => {
        for (const falla of ["AiError: you have used up your daily free allocation of 10,000 neurons", "4006: límite"]) {
            const r = await leer(entorno({ falla }).env);
            expect(r.status).toBe(429);
            expect(await r.json()).toEqual({ error: "Se acabaron las lecturas de hoy. Vuelve a probar mañana." });
        }
    });

    test("al día, una casa lee hasta su tope y las demás siguen leyendo", async () => {
        const { env, pedidos, cuenta } = entorno(), casa = (ip: string) => leer(env, { headers: { "Content-Type": "image/png", Origin: ORIGEN, "CF-Connecting-IP": ip } });
        for (let i = 0; i < POR_DIA.casa; i++) expect((await casa("2001:db8:1:2::1")).status).toBe(200);
        cuenta.despierta();
        // Otra dirección de la misma red es la misma casa. Insistir no gasta lo de las demás.
        for (let i = 0; i < POR_DIA.todas; i++) { const r = await casa(i % 2 ? `2001:db8:1:2::${i + 2}` : `2001:db8:1:${i.toString(16)}::1`); expect(r.status).toBe(429); expect(await r.json()).toEqual({ error: "Se acabaron las lecturas de hoy. Vuelve a probar mañana." }); }
        expect((await casa("203.0.113.8")).status).toBe(200); expect(pedidos).toHaveLength(POR_DIA.casa + 1);
    });

    test("entre todas hay un tope, para que quede cuota para el resto del sitio; al otro día parte de cero", async () => {
        const { env, pedidos, cuenta } = entorno(), casa = (i: number) => leer(env, { headers: { "Content-Type": "image/png", Origin: ORIGEN, "CF-Connecting-IP": `198.51.${i >> 8}.${i & 255}` } });
        const reloj = Date.now; let ahora = Date.parse("2026-12-30T23:50:00Z"); Date.now = () => ahora;
        try {
            for (let i = 0; i < POR_DIA.todas + 50; i++) await casa(i);
            expect(pedidos).toHaveLength(POR_DIA.todas); expect((await casa(9999)).status).toBe(429);
            expect(cuenta.reloj.alarma).toBe(Date.parse("2026-12-31T00:00:00Z"));
            ahora = Date.parse("2026-12-31T00:00:01Z"); expect((await casa(0)).status).toBe(200); expect(cuenta.reloj.alarma).toBe(Date.parse("2027-01-01T00:00:00Z"));
        } finally { Date.now = reloj; }
    });

    test("de la dirección se guarda una huella, y a la medianoche se borra todo", async () => {
        const { env, cuenta } = entorno(); await leer(env);
        expect(cuenta.datos.size).toBe(1); expect(JSON.stringify([...cuenta.datos])).not.toContain("203.0.113");
        await cuenta.vivo.cupo.alarm(); expect(cuenta.datos.size).toBe(0);
    });

    test("dos lecturas al mismo tiempo cuentan las dos", async () => {
        const { env, pedidos } = entorno(); await Promise.all(Array.from({ length: POR_DIA.casa * 2 }, () => leer(env))); expect(pedidos).toHaveLength(POR_DIA.casa);
    });

    test("un PNG que no sirve no gasta el día, y sin la cuenta no se lee", async () => {
        const { env, cuenta } = entorno(); await leer(env, { body: png(4000, 200) }); expect(cuenta.datos.size).toBe(0);
        const roto = entorno(); roto.env.CUPO = { idFromName: (n) => n, get: () => ({ fetch: async () => { throw new Error("caído"); } }) };
        expect((await leer(roto.env)).status).toBe(503); expect(roto.pedidos).toHaveLength(0);
    });

    test("wrangler.toml declara la cuenta con su migración: sin ella no se puede publicar", () => {
        const t = readFileSync(new URL("../../../../infra/ia-lapiz/wrangler.toml", import.meta.url), "utf8");
        expect(t).toMatch(/\[\[durable_objects\.bindings\]\]\s+name = "CUPO"\s+class_name = "Cupo"/); expect(t).toMatch(/\[\[migrations\]\]\s+tag = "v1"\s+new_sqlite_classes = \["Cupo"\]/);
    });

    test("limpiarLectura: sin comillas, sin símbolos raros, «?» es nada, y hasta 80 caracteres", () => {
        expect(limpiarLectura('"Hola"')).toBe("Hola");
        expect(limpiarLectura("?")).toBe("");
        expect(limpiarLectura("Año 2026 <script>")).toBe("Año 2026 script");
        expect(limpiarLectura("a".repeat(200))).toHaveLength(80);
        expect(limpiarLectura(undefined)).toBe("");
    });

    test("pngValido mira la firma, la cabecera y los lados", () => {
        expect(pngValido(png())).toBe(true);
        expect(pngValido(png(0, 10))).toBe(false);
        // Lo que manda la página: 512 × 256. Una imagen más grande gasta varias veces más cuota.
        for (const [a, b] of [[513, 256], [512, 257], [512, 512], [1024, 1024]]) expect(pngValido(png(a, b)), `${a}×${b}`).toBe(false);
        expect(pngValido(new Uint8Array(40))).toBe(false);
        // Dos cabeceras: hay lectores que se quedan con los lados de la segunda.
        const doble = new Uint8Array(58); doble.set(png()); doble.set(png(1024, 1024).subarray(8), 33); expect(pngValido(doble)).toBe(false);
    });
});
