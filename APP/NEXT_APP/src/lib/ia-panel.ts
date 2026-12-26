/**
 * IA de texto del panel. Un solo lugar para todos los servicios: CV, ofertas, finanzas, boletas, cotizaciones y regex.
 * Si quien pide dice para qué es (`uso`) y el dueño puso una clave de Claude o de ChatGPT, responde esa (src/lib/ia-propia).
 * Si no, o si no alcanza, el Worker propio «ia-panel» (infra/ia-panel), con los modelos de Cloudflare de su plan gratis.
 *
 * Nunca lanza: quien llama decide qué mostrar cuando la IA no está. Nada del texto se escribe en los registros.
 */
import { logger } from "@/lib/logger";
import { pedirPropia } from "@/lib/ia-propia/index.server";
import type { UsoIA } from "@/lib/ia-propia/modelos";

export { leerJson } from "@/lib/json-ia";

export type TareaIA = "texto" | "corto" | "vision";
export interface MensajeIA { rol: "sistema" | "usuario" | "asistente"; texto: string; imagen?: string }
export type MotivoIA = "sin-configurar" | "ocupada" | "cuota" | "tiempo" | "caida";
export type RespuestaIA = { ok: true; texto: string; modelo: string; cortado: boolean } | { ok: false; motivo: MotivoIA };

export const AVISO_IA: Record<MotivoIA, string> = {
    "sin-configurar": "La IA no está configurada en este servidor.",
    ocupada: "La IA está atendiendo muchas consultas. Prueba en un minuto.",
    cuota: "Se acabó la cuota gratis de IA de hoy. Se renueva esta noche.",
    tiempo: "La IA tardó demasiado. Vuelve a intentarlo.",
    caida: "La IA no respondió. Vuelve a intentarlo en un rato.",
};

const MAX_A_LA_VEZ = 4;
let enCurso = 0;

/** Sin `uso` responde solo la IA gratis: así lo que usa el público gratis nunca gasta la clave del dueño. El plan pagado sí lleva `uso`. */
export interface PedidoIA { uso?: UsoIA; tarea: TareaIA; mensajes: MensajeIA[]; maximo?: number; temperatura?: number; esperaMs?: number }

export async function pedirIA(pedido: PedidoIA): Promise<RespuestaIA> {
    if (enCurso >= MAX_A_LA_VEZ) return { ok: false, motivo: "ocupada" };
    enCurso++;
    try {
        const { uso, tarea, mensajes, maximo = 1200, esperaMs = 45_000 } = pedido, hasta = Date.now() + esperaMs;
        const r = uso && await pedirPropia({
            uso, maximo, esperaMs, esfuerzo: tarea === "texto" ? "medium" : "low",
            sistema: mensajes.filter((m) => m.rol === "sistema").map((m) => m.texto).join("\n\n"),
            turnos: mensajes.flatMap((m) => (m.rol === "sistema" ? [] : [{ rol: m.rol, texto: m.texto, imagen: m.imagen }])),
        });
        return r ? { ok: true, texto: r.texto, modelo: r.modelo, cortado: r.cortado } : await pedirGratis({ ...pedido, esperaMs: Math.max(15_000, hasta - Date.now()) });
    } finally { enCurso--; }
}

async function pedirGratis({ tarea, mensajes, maximo = 1200, temperatura = 0.2, esperaMs = 45_000 }: PedidoIA): Promise<RespuestaIA> {
    const url = process.env.IA_PANEL_URL, clave = process.env.IA_PANEL_TOKEN;
    if (!url || !clave) return { ok: false, motivo: "sin-configurar" };
    try {
        const r = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${clave}` },
            body: JSON.stringify({ tarea, mensajes, maximo, temperatura }),
            signal: AbortSignal.timeout(esperaMs),
            cache: "no-store",
            redirect: "error",
        });
        const d = (await r.json().catch(() => null)) as { texto?: unknown; modelo?: unknown; cortado?: unknown; error?: unknown } | null;
        if (!r.ok) {
            const motivo: MotivoIA = d?.error === "cuota-del-dia" ? "cuota" : r.status === 429 ? "ocupada" : "caida";
            logger.warn("[ia-panel] Sin respuesta", { tarea, estado: r.status, motivo });
            return { ok: false, motivo };
        }
        if (typeof d?.texto !== "string" || !d.texto.trim()) return { ok: false, motivo: "caida" };
        return { ok: true, texto: d.texto, modelo: String(d.modelo ?? ""), cortado: d.cortado === true };
    } catch (e) {
        const motivo: MotivoIA = e instanceof DOMException && e.name === "TimeoutError" ? "tiempo" : "caida";
        logger.warn("[ia-panel] Sin respuesta", { tarea, motivo });
        return { ok: false, motivo };
    }
}
