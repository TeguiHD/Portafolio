import type { NextRequest } from "next/server";
import { planVisible } from "@/lib/plan/ajustes.server";
import { crearCuenta, limpiar } from "@/lib/plan/cuentas.server";
import { bien, cabeRed, MUCHAS, NO_EXISTE } from "@/lib/plan/http";
import { conGuiones } from "@/lib/plan/reglas";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";
/** Crea una cuenta y muestra su clave por única vez. */
export async function POST(request: NextRequest) {
    if (!(await planVisible())) return NO_EXISTE();
    if (!(await cabeRed(request, "crear", 5, 3600))) return MUCHAS();
    await limpiar().catch(() => logger.warn("[plan] No se pudo limpiar lo viejo"));
    return bien({ clave: conGuiones(await crearCuenta()) });
}
