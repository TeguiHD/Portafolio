import type { NextRequest } from "next/server";
import { cuentaActual } from "@/lib/plan/cuentas.server";
import { bien, cabeCuenta, leerCuerpo, mal, MUCHAS, SIN_SESION } from "@/lib/plan/http";
import { arrepentirse, cancelar, vistaDe } from "@/lib/plan/suscripciones.server";

export const dynamic = "force-dynamic";
/** Cancelar siempre se puede, esté el plan abierto o no. Con `devolver`, además devuelve el primer pago si está en plazo. */
export async function POST(request: NextRequest) {
    const cuenta = await cuentaActual(); if (!cuenta) return SIN_SESION();
    if (!(await cabeCuenta(cuenta, "cancelar", 10, 600))) return MUCHAS();
    const d = await leerCuerpo(request), r = d?.devolver === true ? await arrepentirse(cuenta) : await cancelar(cuenta);
    return r === true ? bien({ cuenta: await vistaDe(cuenta) }) : mal(r.status, r.error, { cuenta: await vistaDe(cuenta) });
}
