import { expect, test } from "@playwright/test";
import { HOLGURA, MODELOS } from "../../src/lib/ia-propia/modelos";
import { llamar, partirImagen, type Llamada } from "../../src/lib/ia-propia/proveedores";

/** Lo que de verdad sale por la red hacia Claude y ChatGPT, y cómo se lee lo que vuelve. El servicio es de mentira. */
type Visto = { url: string; cuerpo: Record<string, unknown>; cabeceras: Headers };
const falso = (estado: number, respuesta: unknown, visto: Visto[] = []) => (async (u: RequestInfo | URL, i?: RequestInit) => {
    visto.push({ url: String(u instanceof Request ? u.url : u), cuerpo: JSON.parse(String(i?.body ?? "{}")), cabeceras: new Headers(i?.headers) });
    return new Response(JSON.stringify(respuesta), { status: estado, headers: { "content-type": "application/json" } });
}) as typeof fetch;
const PNG = "data:image/png;base64,iVBORw0KGgo=";
const base = (p: "claude" | "openai", mas: Partial<Llamada> = {}): Llamada => ({ clave: "clave-de-prueba", modelo: MODELOS[p].economico, sistema: "Eres breve.", turnos: [{ rol: "usuario", texto: "hola" }], maximo: 100, esfuerzo: "low", esperaMs: 5000, ...mas });
const mensaje = (mas: object = {}) => ({ id: "m", type: "message", role: "assistant", model: "x", content: [{ type: "thinking", thinking: "", signature: "s" }, { type: "text", text: "listo" }], stop_reason: "end_turn", usage: { input_tokens: 40, output_tokens: 7, cache_read_input_tokens: 10, cache_creation_input_tokens: 0 }, ...mas });
const respuesta = (mas: object = {}) => ({ id: "r", object: "response", status: "completed", output: [{ type: "message", id: "o", role: "assistant", status: "completed", content: [{ type: "output_text", text: "listo", annotations: [] }] }], usage: { input_tokens: 50, input_tokens_details: { cached_tokens: 10 }, output_tokens: 7 }, ...mas });

test("Claude: manda lo justo, sin parámetros que ya no existen, y lee solo el texto", async () => {
    const v: Visto[] = [], r = await llamar("claude", base("claude", { fetch: falso(200, mensaje(), v) }));
    expect(r).toEqual({ ok: true, texto: "listo", cortado: false, consumo: { entrada: 40, cache: 10, salida: 7 } });
    expect(v[0].url).toBe("https://api.anthropic.com/v1/messages");
    expect(v[0].cabeceras.get("authorization")).toBe("Bearer clave-de-prueba");
    expect(v[0].cuerpo).toMatchObject({ model: "claude-haiku-5-5", max_tokens: 100 + HOLGURA, system: "Eres breve.", output_config: { effort: "low" }, messages: [{ role: "user", content: "hola" }] });
    for (const viejo of ["temperature", "top_p", "thinking", "cache_control"]) expect(v[0].cuerpo).not.toHaveProperty(viejo);
});

test("ChatGPT: no deja guardada la conversación y separa lo que vino de su memoria", async () => {
    const v: Visto[] = [], r = await llamar("openai", base("openai", { fetch: falso(200, respuesta(), v) }));
    expect(r).toEqual({ ok: true, texto: "listo", cortado: false, consumo: { entrada: 40, cache: 10, salida: 7 } });
    expect(v[0].url).toBe("https://api.openai.com/v1/responses");
    expect(v[0].cuerpo).toMatchObject({ model: "gpt-6-luna", instructions: "Eres breve.", max_output_tokens: 100 + HOLGURA, store: false, reasoning: { effort: "low" } });
    expect(v[0].cuerpo).not.toHaveProperty("temperature");
});

test("una foto va como cada servicio la espera, y algo que no es una foto no se manda", async () => {
    const a: Visto[] = [], b: Visto[] = [], turnos = [{ rol: "usuario" as const, texto: "lee la boleta", imagen: PNG }];
    await llamar("claude", base("claude", { turnos, fetch: falso(200, mensaje(), a) }));
    await llamar("openai", base("openai", { turnos, fetch: falso(200, respuesta(), b) }));
    expect(a[0].cuerpo.messages).toEqual([{ role: "user", content: [{ type: "image", source: { type: "base64", media_type: "image/png", data: "iVBORw0KGgo=" } }, { type: "text", text: "lee la boleta" }] }]);
    expect(b[0].cuerpo.input).toEqual([{ role: "user", content: [{ type: "input_text", text: "lee la boleta" }, { type: "input_image", image_url: PNG, detail: "auto" }] }]);
    for (const malo of ["https://otro.cl/a.png", "data:text/html;base64,AAAA", "data:image/svg+xml;base64,AAAA"]) expect(partirImagen(malo)).toBeNull();
});

test("una conversación recortada que parte por una respuesta se manda desde la primera pregunta", async () => {
    const v: Visto[] = [];
    await llamar("claude", base("claude", { turnos: [{ rol: "asistente", texto: "b" }, { rol: "usuario", texto: "c" }], fetch: falso(200, mensaje(), v) }));
    expect(v[0].cuerpo.messages).toEqual([{ role: "user", content: "c" }]);
});

test("en una conversación larga Claude guarda el comienzo para no cobrarlo entero cada vez", async () => {
    const v: Visto[] = [];
    await llamar("claude", base("claude", { turnos: [{ rol: "usuario", texto: "a" }, { rol: "asistente", texto: "b" }, { rol: "usuario", texto: "c" }], fetch: falso(200, mensaje(), v) }));
    expect(v[0].cuerpo.cache_control).toEqual({ type: "ephemeral" });
});

test("cada falla se distingue, y no se reintenta por debajo", async () => {
    const casos: [("claude" | "openai"), number, object, string][] = [
        ["claude", 401, { type: "error", error: { type: "authentication_error", message: "x" } }, "clave"],
        ["claude", 402, { type: "error", error: { type: "billing_error", message: "x" } }, "saldo"],
        ["claude", 429, { type: "error", error: { type: "rate_limit_error", message: "x" } }, "ocupada"],
        ["claude", 529, { type: "error", error: { type: "overloaded_error", message: "x" } }, "ocupada"],
        ["claude", 500, { type: "error", error: { type: "api_error", message: "x" } }, "caida"],
        ["openai", 401, { error: { code: "invalid_api_key", message: "x" } }, "clave"],
        ["openai", 429, { error: { code: "insufficient_quota", message: "x" } }, "saldo"],
        ["openai", 429, { error: { code: "rate_limit_exceeded", message: "x" } }, "ocupada"],
    ];
    for (const [p, estado, cuerpo, falla] of casos) { const v: Visto[] = []; expect(await llamar(p, base(p, { fetch: falso(estado, cuerpo, v) })), `${p} ${estado}`).toEqual({ ok: false, falla }); expect(v).toHaveLength(1); }
});

test("si se niega a responder o no alcanza a escribir nada, igual se anota lo que costó", async () => {
    expect(await llamar("claude", base("claude", { fetch: falso(200, mensaje({ content: [], stop_reason: "refusal" })) }))).toEqual({ ok: false, falla: "rechazo", consumo: { entrada: 40, cache: 10, salida: 7 } });
    expect(await llamar("openai", base("openai", { fetch: falso(200, respuesta({ status: "incomplete", incomplete_details: { reason: "max_output_tokens" }, output: [] })) }))).toEqual({ ok: false, falla: "caida", consumo: { entrada: 40, cache: 10, salida: 7 } });
});
