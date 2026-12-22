/**
 * IA de texto del panel de devnico.cl. La app le manda los mensajes (con su clave) y responde el modelo de Workers AI
 * que corresponde a la tarea. Los modelos se eligen aquí, no en la app: con la clave filtrada, nadie podría usar otros.
 *
 * POST /   Authorization: Bearer <TOKEN>   { tarea, mensajes: [{ rol, texto, imagen? }], maximo?, temperatura? }
 *   → 200 { texto, modelo, cortado }
 * Errores: 401 clave · 405 método · 400 cuerpo · 413 muy grande · 429 límite por minuto o cuota del día · 503 el modelo.
 * No guarda ni registra nada de lo que recibe.
 */
export const MODELOS = {
    /** Redactar y analizar con criterio (CV, ofertas, finanzas). */
    texto: { id: "@cf/openai/gpt-oss-120b", extra: { reasoning_effort: "low" } },
    /** Respuestas cortas (conversación, expresiones regulares). */
    corto: { id: "@cf/mistralai/mistral-small-3.1-24b-instruct", extra: {} },
    /** Leer una imagen (boletas y facturas). */
    vision: { id: "@cf/mistralai/mistral-small-3.1-24b-instruct", extra: {} },
};
export const LIMITES = { cuerpo: 8_000_000, mensajes: 16, texto: 60_000, maximo: 4096 };
const ROLES = { sistema: "system", usuario: "user", asistente: "assistant" };
const IMAGEN = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/;

const json = (cuerpo, status, extra = {}) => new Response(JSON.stringify(cuerpo), {
    status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra },
});

async function mismaClave(dada, esperada) {
    const [a, b] = await Promise.all([dada, esperada].map((s) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))));
    return crypto.subtle.timingSafeEqual(a, b);
}

/** El cuerpo pedido, ya con la forma de Workers AI; null si algo no calza. */
export function armarPedido(datos) {
    const { tarea, mensajes, maximo = 1200, temperatura = 0.2 } = datos ?? {};
    if (typeof tarea !== "string" || !Object.hasOwn(MODELOS, tarea)) return null;
    if (!Array.isArray(mensajes) || mensajes.length === 0 || mensajes.length > LIMITES.mensajes) return null;
    if (!Number.isInteger(maximo) || maximo < 1 || maximo > LIMITES.maximo) return null;
    if (typeof temperatura !== "number" || !(temperatura >= 0 && temperatura <= 1)) return null;
    let largo = 0;
    const messages = [];
    for (const m of mensajes) {
        if (typeof m?.texto !== "string" || typeof m.rol !== "string" || !Object.hasOwn(ROLES, m.rol)) return null;
        largo += m.texto.length;
        if (m.imagen === undefined) { messages.push({ role: ROLES[m.rol], content: m.texto }); continue; }
        if (tarea !== "vision" || m.rol !== "usuario" || typeof m.imagen !== "string" || !IMAGEN.test(m.imagen)) return null;
        messages.push({ role: "user", content: [{ type: "text", text: m.texto }, { type: "image_url", image_url: { url: m.imagen } }] });
    }
    if (largo > LIMITES.texto) return null;
    const modelo = MODELOS[tarea];
    return { modelo: modelo.id, opciones: { messages, max_tokens: maximo, temperature: temperatura, ...modelo.extra } };
}

export default {
    async fetch(request, env) {
        if (request.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST" } });
        if (!env.TOKEN || !(await mismaClave(request.headers.get("authorization") ?? "", `Bearer ${env.TOKEN}`))) return new Response(null, { status: 401 });
        if (Number(request.headers.get("content-length") ?? 0) > LIMITES.cuerpo) return json({ error: "muy-grande" }, 413);
        const crudo = await request.text();
        if (crudo.length > LIMITES.cuerpo) return json({ error: "muy-grande" }, 413);
        let pedido = null;
        try { pedido = armarPedido(JSON.parse(crudo)); } catch { /* queda en null */ }
        if (!pedido) return json({ error: "cuerpo" }, 400);
        if (env.POR_MINUTO && !(await env.POR_MINUTO.limit({ key: "panel" })).success) return json({ error: "por-minuto" }, 429, { "Retry-After": "60" });
        try {
            const r = await env.AI.run(pedido.modelo, pedido.opciones);
            const eleccion = r?.choices?.[0];
            const texto = eleccion?.message?.content ?? r?.response ?? "";
            return json({ texto: typeof texto === "string" ? texto : JSON.stringify(texto), modelo: pedido.modelo, cortado: eleccion?.finish_reason === "length" }, 200);
        } catch (e) {
            // 4006 (o 3036): se acabó la cuota gratis del día. Todo lo demás es una caída pasajera del modelo.
            const cuota = /\b(4006|3036)\b|daily free allocation|neurons/i.test(String(e?.message ?? e));
            return json({ error: cuota ? "cuota-del-dia" : "modelo" }, cuota ? 429 : 503);
        }
    },
};
