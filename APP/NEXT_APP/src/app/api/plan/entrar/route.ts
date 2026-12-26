import type { NextRequest } from "next/server";
import { entrarConClave } from "@/lib/plan/cuentas.server";
import { bien, cabeRed, leerCuerpo, mal, MUCHAS, NO_EXISTE, zonaAbierta } from "@/lib/plan/http";
import { limpiarClave } from "@/lib/plan/reglas";

export const dynamic = "force-dynamic";
const NO = "Esa clave no abre ninguna cuenta. Revisa que esté completa: son 20 letras y números.";
export async function POST(request: NextRequest) {
    if (!(await zonaAbierta())) return NO_EXISTE();
    if (!(await cabeRed(request, "entrar", 10, 600))) return MUCHAS();
    const clave = limpiarClave((await leerCuerpo(request))?.clave); return clave && (await entrarConClave(clave)) ? bien() : mal(401, NO);
}
