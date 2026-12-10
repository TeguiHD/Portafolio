import { NextResponse, type NextRequest } from "next/server";
import { borrarGrupo, vistaGrupo } from "@/lib/amigo-secreto/datos";
import { listo, mal, NO_ES_TUYO } from "@/lib/amigo-secreto/http";
import { leerSesion } from "@/lib/amigo-secreto/sesion";

type Contexto = { params: Promise<{ id: string }> };

/** El grupo como lo ve esta sesión. Quien no es parte recibe lo mismo que si el grupo no existiera. */
export async function GET(_request: NextRequest, { params }: Contexto) {
    const vista = await vistaGrupo(await leerSesion(), (await params).id);
    return vista ? NextResponse.json(vista) : mal(404, NO_ES_TUYO);
}

/** Borra el grupo y todo lo suyo. Solo el organizador. */
export async function DELETE(_request: NextRequest, { params }: Contexto) {
    return (await borrarGrupo(await leerSesion(), (await params).id)) ? listo() : mal(404, NO_ES_TUYO);
}
