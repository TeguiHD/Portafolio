import type { NextRequest } from "next/server";
import { calcular } from "@/lib/empleos/calce";
import { leerCv, tituloDelAviso } from "@/lib/empleos/cv-texto";
import { leerSueldo } from "@/lib/empleos/sueldo-oferta";
import { AVISO_IA } from "@/lib/ia-panel";
import { leerPlan } from "@/lib/plan/ajustes.server";
import { sinDatosPersonales } from "@/lib/plan/anonimo";
import { cuentaActual } from "@/lib/plan/cuentas.server";
import { bien, cabeCuenta, leerCuerpo, mal, MUCHAS, SIN_SESION } from "@/lib/plan/http";
import { apartar, devolverLectura, suscripcionesDe, usadas } from "@/lib/plan/suscripciones.server";
import { vigente } from "@/lib/plan/reglas";
import { pedirLectura } from "@/services/empleos/lectura";

export const dynamic = "force-dynamic";
export const maxDuration = 70;
const TOPE = 30_000, POCO = 80;
/** Lee un CV frente a un aviso. Ninguno de los dos se guarda ni se anota; si la IA no responde, la lectura no se cuenta. */
export async function POST(request: NextRequest) {
    const cuenta = await cuentaActual(); if (!cuenta) return SIN_SESION();
    if (!(await suscripcionesDe(cuenta)).some((s) => vigente(s))) return mal(402, "Esta cuenta no tiene un mes pagado.");
    if (!(await cabeCuenta(cuenta, "leer", 6, 60))) return MUCHAS();
    const d = await leerCuerpo(request, 2 * TOPE * 3), cv = typeof d?.cv === "string" ? d.cv.trim() : "", aviso = typeof d?.aviso === "string" ? d.aviso.trim() : "";
    if (cv.length < POCO) return mal(400, "Pega tu CV completo.", { campo: "cv" });
    if (aviso.length < POCO) return mal(400, "Pega el aviso completo.", { campo: "aviso" });
    if (cv.length > TOPE || aviso.length > TOPE) return mal(400, "Es demasiado largo: caben 30.000 letras en cada lado.", { campo: cv.length > TOPE ? "cv" : "aviso" });
    const plan = await leerPlan(); if (!(await apartar(cuenta, plan.lecturas))) return mal(429, `Ya usaste las ${plan.lecturas} lecturas de este mes. El día 1 parten de nuevo.`);
    try {
        const leido = leerCv(sinDatosPersonales(cv)).cv, cargo = tituloDelAviso(aviso), c = calcular(leido, { titulo: cargo, texto: aviso, tieneSueldo: leerSueldo(aviso) !== null });
        const r = await pedirLectura({ uso: "plan", cv: leido, aniosCv: c.aniosCv, exigencias: c.exigencias, cargo, empresa: "", aviso });
        if ("motivo" in r) {
            if (r.motivo !== "sin-forma") { await devolverLectura(cuenta); return mal(503, `${r.motivo === "cuota" || r.motivo === "sin-configurar" ? "La IA no está disponible ahora." : AVISO_IA[r.motivo]} Esta lectura no se contó.`); }
            // El modelo respondió y esa consulta se pagó. Se devuelven dos al mes; más que eso, el aviso está hecho para que falle.
            const devuelta = await cabeCuenta(cuenta, "sin-forma", 2, 30 * 86_400); if (devuelta) await devolverLectura(cuenta);
            return mal(503, `La IA respondió algo que no se pudo leer. ${devuelta ? "Esta lectura no se contó." : "Esta lectura se contó: prueba con otro aviso."}`);
        }
        return bien({ lectura: r.lectura, quedan: Math.max(0, plan.lecturas - (await usadas(cuenta))) });
    } catch { await devolverLectura(cuenta); return mal(500, "Algo falló al leer. Esta lectura no se contó."); }
}
