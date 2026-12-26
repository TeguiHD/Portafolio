import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
import type { Consumo, Modelo, ProveedorIA } from "./modelos";
import { HOLGURA } from "./modelos";

/**
 * Claude y ChatGPT con sus bibliotecas oficiales, llevados a una sola forma. No reintentan por su cuenta: si uno falla,
 * quien llama pasa al siguiente. Lo que se preguntó y lo que respondieron no se registra en ninguna parte.
 */
export interface Turno { rol: "usuario" | "asistente"; texto: string; imagen?: string }
export interface Llamada { clave: string; modelo: Modelo; sistema: string; turnos: Turno[]; maximo: number; esfuerzo: "low" | "medium"; esperaMs: number; /** Solo para las pruebas. */ fetch?: typeof fetch }
export type FallaIA = "clave" | "saldo" | "ocupada" | "tiempo" | "rechazo" | "caida";
/** Una respuesta que no sirve también se paga: por eso el consumo viene igual cuando falla. */
export type Salida = { ok: true; texto: string; cortado: boolean; consumo: Consumo } | { ok: false; falla: FallaIA; consumo?: Consumo };

const IMAGEN = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+=*)$/;
export const partirImagen = (dato: string) => { const m = IMAGEN.exec(dato); return m ? { tipo: m[1] as "image/png" | "image/jpeg" | "image/webp", datos: m[2] } : null; };

async function claude(l: Llamada): Promise<Salida> {
    const cliente = new Anthropic({ apiKey: l.clave, maxRetries: 0, timeout: l.esperaMs, ...(l.fetch ? { fetch: l.fetch } : {}) });
    // Una conversación recortada puede quedar partiendo por una respuesta, y Claude exige que parta la persona.
    const desde = Math.max(0, l.turnos.findIndex((t) => t.rol === "usuario"));
    const messages: Anthropic.MessageParam[] = l.turnos.slice(desde).filter((t) => t.texto.trim()).map((t) => {
        const img = t.imagen ? partirImagen(t.imagen) : null;
        return { role: t.rol === "usuario" ? "user" : "assistant", content: img ? [{ type: "image", source: { type: "base64", media_type: img.tipo, data: img.datos } }, { type: "text", text: t.texto }] : t.texto };
    });
    try {
        const r = await cliente.messages.create({
            model: l.modelo.id, max_tokens: l.maximo + HOLGURA, system: l.sistema || undefined, messages, output_config: { effort: l.esfuerzo },
            // Guardar el comienzo cuesta un poco más la primera vez: solo conviene en una conversación que sigue.
            ...(l.turnos.length > 2 ? { cache_control: { type: "ephemeral" as const } } : {}),
        });
        const u = r.usage, consumo: Consumo = { entrada: u.input_tokens + Math.ceil((u.cache_creation_input_tokens ?? 0) * 1.25), cache: u.cache_read_input_tokens ?? 0, salida: u.output_tokens };
        if (r.stop_reason === "refusal") return { ok: false, falla: "rechazo", consumo };
        const texto = r.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("").trim();
        return texto ? { ok: true, texto, cortado: r.stop_reason === "max_tokens", consumo } : { ok: false, falla: "caida", consumo };
    } catch (e) {
        if (e instanceof Anthropic.APIConnectionTimeoutError) return { ok: false, falla: "tiempo" };
        return { ok: false, falla: porEstado(e instanceof Anthropic.APIError ? e.status : undefined) };
    }
}

async function openai(l: Llamada): Promise<Salida> {
    const cliente = new OpenAI({ apiKey: l.clave, maxRetries: 0, timeout: l.esperaMs, ...(l.fetch ? { fetch: l.fetch } : {}) });
    const input: OpenAI.Responses.ResponseInput = l.turnos.map((t) => t.rol === "asistente" ? { role: "assistant" as const, content: t.texto }
        : { role: "user" as const, content: t.imagen && partirImagen(t.imagen) ? [{ type: "input_text" as const, text: t.texto }, { type: "input_image" as const, image_url: t.imagen, detail: "auto" as const }] : t.texto });
    try {
        const r = await cliente.responses.create({ model: l.modelo.id, instructions: l.sistema || undefined, input, max_output_tokens: l.maximo + HOLGURA, reasoning: { effort: l.esfuerzo }, store: false });
        const u = r.usage, enCache = u?.input_tokens_details?.cached_tokens ?? 0, consumo: Consumo = { entrada: Math.max(0, (u?.input_tokens ?? 0) - enCache), cache: enCache, salida: u?.output_tokens ?? 0 };
        const texto = (r.output_text ?? "").trim(), nego = r.output.some((o) => o.type === "message" && o.content.some((c) => c.type === "refusal"));
        if (!texto) return { ok: false, falla: nego || r.incomplete_details?.reason === "content_filter" ? "rechazo" : "caida", consumo };
        return { ok: true, texto, cortado: r.status === "incomplete", consumo };
    } catch (e) {
        if (e instanceof OpenAI.APIConnectionTimeoutError) return { ok: false, falla: "tiempo" };
        if (e instanceof OpenAI.APIError && e.status === 429 && e.code === "insufficient_quota") return { ok: false, falla: "saldo" };
        return { ok: false, falla: porEstado(e instanceof OpenAI.APIError ? e.status : undefined) };
    }
}

function porEstado(s: number | undefined): FallaIA {
    if (s === 401 || s === 403) return "clave";
    if (s === 402) return "saldo";
    if (s === 429 || s === 529 || s === 503) return "ocupada";
    return "caida";
}

export const llamar = (p: ProveedorIA, l: Llamada): Promise<Salida> => (p === "claude" ? claude(l) : openai(l));
