import type { NextRequest } from "next/server";
import { guardarDeseos } from "@/lib/amigo-secreto/datos";
import { dentroDelLimite, leerJson, listo, mal, NO_ES_TUYO } from "@/lib/amigo-secreto/http";
import { leerSesion } from "@/lib/amigo-secreto/sesion";

/** Guarda los deseos de quien tiene sesión de participante en ese grupo. */
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    if (!(await dentroDelLimite(request, "deseos", 30, 60))) return mal(429, "Guardaste muchas veces seguidas. Espera un minuto.");
    const cuerpo = await leerJson(request);
    if (typeof cuerpo?.deseos !== "string") return mal(400, "Faltan los deseos.");
    return (await guardarDeseos(await leerSesion(), (await params).id, cuerpo.deseos)) ? listo() : mal(404, NO_ES_TUYO);
}
