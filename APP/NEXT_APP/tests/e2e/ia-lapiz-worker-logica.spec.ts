import { expect, test } from "@playwright/test";
// El Worker que lee los dibujos de /ia/lapiz (infra/ia-lapiz): valida lo que llega, limita y limpia lo que contesta el modelo.
import worker, { limpiarLectura, MAX_BYTES, MODELO, pngValido } from "../../../../infra/ia-lapiz/worker.mjs";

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

function entorno({ respuesta = { response: "hola" } as unknown, ip = true, todos = true, falla = "" } = {}) {
    const pedidos: { modelo: string; entrada: { messages: { role: string; content: unknown }[]; max_tokens: number } }[] = [];
    return {
        pedidos,
        env: {
            ORIGEN,
            AI: { run: async (modelo: string, entrada: never) => { pedidos.push({ modelo, entrada }); if (falla) throw new Error(falla); return respuesta; } },
            POR_IP: { limit: async () => ({ success: ip }) },
            TODOS: { limit: async () => ({ success: todos }) },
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
        expect(pngValido(png(1025, 10))).toBe(false);
        expect(pngValido(new Uint8Array(40))).toBe(false);
    });
});
