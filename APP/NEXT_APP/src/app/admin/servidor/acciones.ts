"use server";

import { revalidatePath } from "next/cache";
import { createAuditLog } from "@/lib/audit";
import { verifySuperAdminForApi } from "@/lib/auth/dal";
import { revisarNota } from "@/lib/caidas";
import { cerrarCaida } from "@/services/caidas";

/** Cierra una caída con su causa y lo que se cambió. Sin las dos cosas sigue abierta. */
export async function anotarCaida(id: string, causa: string, prevencion: string): Promise<{ bien: true } | { error: string }> {
    const s = await verifySuperAdminForApi(); if (!s) return { error: "Tu sesión venció o no tiene permiso. Entra de nuevo." };
    if (typeof id !== "string" || typeof causa !== "string" || typeof prevencion !== "string" || id.length > 40) return { error: "No se pudo leer lo que escribiste." };
    const nota = revisarNota(causa, prevencion); if ("error" in nota) return nota;
    if (!(await cerrarCaida(id, nota, s.user.id))) return { error: "Esa caída ya estaba cerrada. Vuelve a cargar la página." };
    await createAuditLog({ action: "server.outage.closed", category: "system", userId: s.user.id, targetId: id, targetType: "caida" });
    revalidatePath("/admin/servidor"); revalidatePath("/admin");
    return { bien: true };
}
