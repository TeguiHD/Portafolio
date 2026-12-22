import "server-only";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permission-check";
import { checkRateLimitAtomic } from "@/lib/rate-limit";
import type { Role } from "@/generated/prisma/client";

export type Fallo = { error: string };

/** Sesión con segundo factor y con el permiso pedido, o el motivo para mostrar. Toda acción de Postulaciones pasa por aquí. */
export async function conPermiso(permiso: string, limite = 60): Promise<{ userId: string } | Fallo> {
    const s = await auth();
    if (!s?.user?.id) return { error: "Tu sesión expiró. Vuelve a entrar." };
    if (s.user.mfaEnabled !== true) return { error: "Activa la verificación en dos pasos en tu perfil." };
    if (!(await hasPermission(s.user.id, s.user.role as Role, permiso))) return { error: "No tienes permiso para hacer esto." };
    const l = await checkRateLimitAtomic({ identifier: `empleos:${permiso}:${limite}:${s.user.id}`, limit: limite, windowMs: 60_000 });
    return l.allowed ? { userId: s.user.id } : { error: "Vas muy rápido. Espera un minuto." };
}
