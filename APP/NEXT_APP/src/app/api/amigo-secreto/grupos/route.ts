import { after, NextResponse, type NextRequest } from "next/server";
import { borrarVencidos, crearGrupo } from "@/lib/amigo-secreto/datos";
import { dentroDelLimite, hoyEnChile, leerJson, mal } from "@/lib/amigo-secreto/http";
import { conEntrada, guardarSesion, leerSesion } from "@/lib/amigo-secreto/sesion";
import { validarGrupo } from "@/lib/amigo-secreto/validar";

/** Crea el grupo, sortea y devuelve el fragmento del enlace de cada persona. Es la única vez que el servidor los entrega sin sesión. */
export async function POST(request: NextRequest) {
    const v = validarGrupo(await leerJson(request), hoyEnChile());
    if (!v.ok) return mal(400, v.error, { campo: v.campo });

    const r = await crearGrupo(v.grupo, () => dentroDelLimite(request, "crear", 5, 3600));
    if (!r.ok) {
        if (r.motivo === "limite") return mal(429, "Ya se crearon varios grupos desde esta red. Prueba en una hora.");
        const error = r.sinDestino
            ? `Con esas parejas, ${r.sinDestino} no tiene a quién regalarle. Quita alguna.`
            : "Con esas parejas no hay sorteo posible. Quita alguna.";
        return mal(422, error, { campo: "exclusiones", sinDestino: r.sinDestino });
    }

    await guardarSesion(conEntrada(await leerSesion(), { g: r.id, o: r.secretoOrganizador }));
    after(() => borrarVencidos().catch(() => undefined));
    return NextResponse.json({ grupo: r.id, organizador: `o.${r.secretoOrganizador}`, participantes: r.participantes }, { status: 201 });
}
