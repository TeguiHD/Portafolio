import "server-only";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permission-check";
import { faltaDosPasos } from "@/lib/politica-acceso.server";
import { checkRateLimit } from "@/lib/redis";
import type { Role } from "@/generated/prisma/client";

export type Fallo = { error: string };

/** Sesión con el permiso pedido (y con los dos pasos, si el panel los exige), o el motivo para mostrar. Toda acción de Postulaciones pasa por aquí. */
export async function conPermiso(permiso: string, limite = 60): Promise<{ userId: string } | Fallo> {
    const s = await auth();
    if (!s?.user?.id) return { error: "Tu sesión expiró. Vuelve a entrar." };
    if (await faltaDosPasos(s.user.mfaEnabled)) return { error: "Activa la verificación en dos pasos en tu perfil." };
    if (!(await hasPermission(s.user.id, s.user.role as Role, permiso))) return { error: "No tienes permiso para hacer esto." };
    const l = await checkRateLimit(`empleos:${permiso}:${limite}:${s.user.id}`, limite, 60);
    return l.allowed ? { userId: s.user.id } : { error: "Vas muy rápido. Espera un minuto." };
}
