import { after, NextResponse, type NextRequest } from "next/server";
import { borrarVencidos, canjear, gruposVivos } from "@/lib/amigo-secreto/datos";
import { dentroDelLimite, leerJson, mal, NO_SIRVE } from "@/lib/amigo-secreto/http";
import { leerFragmento } from "@/lib/amigo-secreto/secretos";
import { conEntrada, guardarSesion, leerSesion, sesionNueva } from "@/lib/amigo-secreto/sesion";

/**
 * Canjea el secreto de un enlace (que llega en el cuerpo, nunca en la dirección) por la sesión de este navegador.
 * El tope cuenta solo los enlaces que no sirven: una oficina entera detrás de una IP entra sin trabas, y adivinar un
 * secreto de 256 bits no es posible de todos modos.
 */
export async function POST(request: NextRequest) {
    const cuerpo = await leerJson(request);
    const fragmento = typeof cuerpo?.secreto === "string" ? leerFragmento(cuerpo.secreto) : null;
    const sesion = (await leerSesion()) ?? sesionNueva();
    const canje = fragmento ? await canjear(fragmento, sesion.nav) : null;
    if (!canje) {
        if (!(await dentroDelLimite(request, "entrar-mal", 30, 600))) return mal(429, "Demasiados intentos desde esta red. Prueba en unos minutos.");
        return mal(404, NO_SIRVE);
    }

    // Las entradas de grupos ya borrados no ocupan cupo: si no, desplazarían a las vigentes.
    const vivos = await gruposVivos(sesion.entradas.map((e) => e.g));
    await guardarSesion(conEntrada({ nav: sesion.nav, entradas: sesion.entradas.filter((e) => vivos.has(e.g)) }, canje.entrada));
    after(() => borrarVencidos().catch(() => undefined));
    return NextResponse.json({ grupo: canje.grupo });
}
