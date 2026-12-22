"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { conPermiso, type Fallo } from "../jobs/permiso";
import { leerSuscripcion } from "@/lib/push";
import { createAuditLog } from "@/lib/audit";
import { nombreDeEquipo } from "@/lib/nombre-equipo";
import { avisarUsuario, equiposDe, guardarEquipo, quitarEquipo, type Equipo } from "@/services/avisos-panel";

const anotar = (userId: string, action: string) => createAuditLog({ action, category: "security", userId, targetId: userId, targetType: "user" });

/** Este equipo recibirá los avisos del panel. */
export async function activarEquipo(suscripcion: unknown): Promise<{ equipos: Equipo[] } | Fallo> {
    const p = await conPermiso("notifications.view", 20);
    if ("error" in p) return p;
    const s = leerSuscripcion(suscripcion);
    if (!s) return { error: "Este navegador entregó una dirección de avisos que no reconozco." };
    if ((await guardarEquipo(p.userId, s, nombreDeEquipo((await headers()).get("user-agent")))) === "lleno") return { error: "Ya tienes diez equipos con avisos. Quita uno primero." };
    await anotar(p.userId, "notifications.device.added");
    await avisarUsuario(p.userId, { titulo: "Avisos del panel activos", cuerpo: "Aquí llegarán mensajes, firmas, entradas desde otro equipo y entrevistas.", url: "/admin/notifications", etiqueta: "panel-activo" });
    revalidatePath("/admin/notifications");
    return { equipos: await equiposDe(p.userId) };
}

export async function sacarEquipo(id: string): Promise<{ equipos: Equipo[] } | Fallo> {
    const p = await conPermiso("notifications.view", 20);
    if ("error" in p) return p;
    if (typeof id !== "string" || !/^[0-9a-f]{64}$/.test(id)) return { error: "Ese equipo no existe." };
    await quitarEquipo(p.userId, id);
    await anotar(p.userId, "notifications.device.removed");
    revalidatePath("/admin/notifications");
    return { equipos: await equiposDe(p.userId) };
}
