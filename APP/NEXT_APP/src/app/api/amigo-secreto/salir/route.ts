import type { NextRequest } from "next/server";
import { leerJson, listo, mal } from "@/lib/amigo-secreto/http";
import { guardarSesion, leerSesion, sinGrupo, sinParticipante } from "@/lib/amigo-secreto/sesion";

/** Quita un grupo de este navegador, o solo la entrada de participante (`papel: "participante"`). El grupo sigue existiendo. */
export async function POST(request: NextRequest) {
    const cuerpo = await leerJson(request);
    if (typeof cuerpo?.grupo !== "string") return mal(400, "Falta el grupo.");
    const sesion = await leerSesion();
    if (sesion) await guardarSesion(cuerpo.papel === "participante" ? sinParticipante(sesion, cuerpo.grupo) : sinGrupo(sesion, cuerpo.grupo));
    return listo();
}
