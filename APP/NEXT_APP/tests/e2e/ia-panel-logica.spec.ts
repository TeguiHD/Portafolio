import { expect, test } from "@playwright/test";

/** Worker «ia-panel»: solo con su clave, solo los modelos de la lista y con topes. El modelo va simulado. */
const RUTA = new URL("../../../../infra/ia-panel/worker.mjs", import.meta.url).href;
type Env = { TOKEN?: string; AI: { run: (m: string, o: unknown) => Promise<unknown> }; POR_MINUTO?: { limit: () => Promise<{ success: boolean }> } };
type Modulo = { default: { fetch: (r: Request, e: Env) => Promise<Response> }; armarPedido: (d: unknown) => { modelo: string; opciones: Record<string, unknown> } | null };
const cargar = () => import(RUTA) as Promise<Modulo>;
const pedir = (cuerpo: unknown, clave = "k") => new Request("https://x/", { method: "POST", headers: { authorization: `Bearer ${clave}` }, body: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo) });
const BIEN = { tarea: "corto", mensajes: [{ rol: "usuario", texto: "hola" }] };

test.beforeAll(() => {
    // Node no trae timingSafeEqual en crypto.subtle; en Workers sí.
    const s = crypto.subtle as unknown as Record<string, unknown>;
    s.timingSafeEqual ??= (a: ArrayBuffer, b: ArrayBuffer) => Buffer.from(a).equals(Buffer.from(b));
});

test("sin clave o con otra: 401, y sin TOKEN configurado también", async () => {
    const { default: w } = await cargar(), AI = { run: async () => { throw new Error("no debía llamarse"); } };
    expect((await w.fetch(pedir(BIEN, "otra"), { TOKEN: "k", AI })).status).toBe(401);
    expect((await w.fetch(pedir(BIEN, ""), { AI })).status).toBe(401);
    expect((await w.fetch(new Request("https://x/"), { TOKEN: "k", AI })).status).toBe(405);
});

test("responde el texto y avisa si quedó cortado", async () => {
    const { default: w } = await cargar(); let usado = "";
    const r = await w.fetch(pedir(BIEN), { TOKEN: "k", AI: { run: async (m) => { usado = m; return { choices: [{ message: { content: "listo" }, finish_reason: "length" }] }; } } });
    expect(await r.json()).toEqual({ texto: "listo", modelo: usado, cortado: true });
    expect(usado).toMatch(/^@cf\//);
});

test("rechaza tareas, roles, tamaños e imágenes fuera de lo permitido", async () => {
    const { armarPedido, default: w } = await cargar();
    for (const malo of [null, {}, { ...BIEN, tarea: "constructor" }, { ...BIEN, tarea: "@cf/otro" }, { ...BIEN, mensajes: [] }, { ...BIEN, mensajes: [{ rol: "toString", texto: "x" }] }, { ...BIEN, maximo: 99999 }, { ...BIEN, temperatura: 3 },
        { ...BIEN, mensajes: [{ rol: "usuario", texto: "x".repeat(60_001) }] }, { ...BIEN, mensajes: [{ rol: "usuario", texto: "x", imagen: "data:image/png;base64,AAAA" }] },
        { tarea: "vision", mensajes: [{ rol: "usuario", texto: "x", imagen: "https://otro.cl/a.png" }] }]) expect(armarPedido(malo), JSON.stringify(malo)?.slice(0, 80)).toBeNull();
    expect(armarPedido({ tarea: "vision", mensajes: [{ rol: "usuario", texto: "x", imagen: "data:image/png;base64,AAAA" }] })).not.toBeNull();
    expect((await w.fetch(pedir("{roto"), { TOKEN: "k", AI: { run: async () => ({}) } })).status).toBe(400);
});

test("límite por minuto, cuota del día y caída del modelo se distinguen", async () => {
    const { default: w } = await cargar(), falla = (m: string) => ({ TOKEN: "k", AI: { run: async () => { throw new Error(m); } } });
    const lim = await w.fetch(pedir(BIEN), { ...falla(""), POR_MINUTO: { limit: async () => ({ success: false }) } });
    expect([lim.status, (await lim.json()).error]).toEqual([429, "por-minuto"]);
    const cuota = await w.fetch(pedir(BIEN), falla("4006: you have used up your daily free allocation of 10,000 neurons"));
    expect([cuota.status, (await cuota.json()).error]).toEqual([429, "cuota-del-dia"]);
    const caida = await w.fetch(pedir(BIEN), falla("internal"));
    expect([caida.status, (await caida.json()).error]).toEqual([503, "modelo"]);
});
