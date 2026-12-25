import { NextResponse, type NextRequest } from "next/server";
import { escribir, esLado, leerChat, marcarLeido, silenciar, type Envio } from "@/lib/amigo-secreto/chat";
import { dentroDelLimite, leerJson, listo, mal, NO_ES_TUYO } from "@/lib/amigo-secreto/http";
import { leerSesion } from "@/lib/amigo-secreto/sesion";
import { checkRateLimit } from "@/lib/redis";

type Contexto = { params: Promise<{ id: string }> };
const entero = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x) && x >= 0 && x < 1_000_000;
const cursor = (v: string | null) => (v && /^\d{1,6}$/.test(v) ? Number(v) : 0);

/** Las dos conversaciones de quien tiene la sesión. Con `regalo` y `recibo` se pide solo lo que llegó después de ese mensaje. */
export async function GET(request: NextRequest, { params }: Contexto) {
    const q = request.nextUrl.searchParams;
    const chat = await leerChat(await leerSesion(), (await params).id, { regalo: cursor(q.get("regalo")), recibo: cursor(q.get("recibo")) });
    return chat ? NextResponse.json(chat, { headers: { "Cache-Control": "no-store" } }) : mal(404, NO_ES_TUYO);
}

const ERRORES: Record<Extract<Envio, { ok: false }>["motivo"], [number, string]> = {
    ajeno: [404, NO_ES_TUYO],
    vacio: [400, "El mensaje está vacío."],
    silencio: [409, "Esta conversación está en silencio."],
    lleno: [409, "Esta conversación llegó a su tope de mensajes."],
    limite: [429, "Mandaste muchos mensajes seguidos. Espera un minuto."],
};

/** Escribe en una de las dos conversaciones. */
export async function POST(request: NextRequest, { params }: Contexto) {
    if (!(await dentroDelLimite(request, "mensajes-red", 200, 60))) return mal(...ERRORES.limite);
    const c = await leerJson(request);
    if (!esLado(c?.lado) || typeof c.texto !== "string") return mal(400, "Falta el mensaje.");
    const r = await escribir(await leerSesion(), (await params).id, c.lado, c.texto, async (persona) => (await checkRateLimit(`amigo:mensajes:${persona}`, 15, 60)).allowed);
    return r.ok ? NextResponse.json(r.mensaje, { status: 201 }) : mal(...ERRORES[r.motivo]);
}

/** Marca hasta dónde se leyó (`leido`) o pone y saca el silencio (`silencio`). */
export async function PATCH(request: NextRequest, { params }: Contexto) {
    if (!(await dentroDelLimite(request, "chat-ajustes", 120, 60))) return mal(429, "Muchos cambios seguidos. Espera un minuto.");
    const c = await leerJson(request), sesion = await leerSesion(), grupo = (await params).id;
    if (!esLado(c?.lado)) return mal(400, "Falta la conversación.");
    if (entero(c.leido)) return (await marcarLeido(sesion, grupo, c.lado, c.leido)) ? listo() : mal(404, NO_ES_TUYO);
    if (typeof c.silencio === "boolean") return (await silenciar(sesion, grupo, c.lado, c.silencio)) ? listo() : mal(404, NO_ES_TUYO);
    return mal(400, "Falta qué cambiar.");
}
