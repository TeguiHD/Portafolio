import type { NextRequest } from "next/server";
import { planVisible } from "@/lib/plan/ajustes.server";
import { cuentaActual } from "@/lib/plan/cuentas.server";
import { bien, cabeCuenta, cabeRed, leerCuerpo, mal, MUCHAS, NO_EXISTE, SIN_SESION } from "@/lib/plan/http";
import { CONDICIONES, correoBueno } from "@/lib/plan/reglas";
import { empezar } from "@/lib/plan/suscripciones.server";

export const dynamic = "force-dynamic";
/** Abre la página de pago de Mercado Pago. El correo se le pasa a ellos y no se guarda ni se anota. */
export async function POST(request: NextRequest) {
    const plan = await planVisible(); if (!plan) return NO_EXISTE();
    const cuenta = await cuentaActual(); if (!cuenta) return SIN_SESION();
    const d = await leerCuerpo(request), correo = typeof d?.correo === "string" ? d.correo.trim() : "";
    if (!correoBueno(correo)) return mal(400, "Escribe el correo de tu cuenta de Mercado Pago, como nombre@correo.cl.", { campo: "correo" });
    if (d?.condiciones !== CONDICIONES) return mal(400, "Para suscribirte hay que aceptar las condiciones.", { campo: "acepto" });
    if (d.precio !== plan.precio) return mal(409, "El precio cambió mientras tenías la página abierta. Recárgala para ver el de ahora.");
    if (!(await cabeCuenta(cuenta, "pagar", 6, 3600)) || !(await cabeRed(request, "pagar", 12, 3600))) return MUCHAS();
    const r = await empezar(cuenta, correo, plan); return "url" in r ? bien(r) : mal(r.status, r.error);
}
