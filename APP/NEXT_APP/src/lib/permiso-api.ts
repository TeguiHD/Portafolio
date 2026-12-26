import "server-only";
import { NextResponse } from "next/server";
import type { Role } from "@/generated/prisma/client";
import { auth } from "@/lib/auth";
import { faltaDosPasos } from "@/lib/politica-acceso.server";
import { hasPermission } from "@/lib/permission-check";

/** Para rutas de lectura del panel: null si puede, o la respuesta que corresponde (OWASP A01). Pide sesión y permiso, y los dos pasos si el panel los exige. */
export async function negarSin(permiso: string, soloDueno = false): Promise<NextResponse | null> {
    const s = await auth();
    if (!s?.user?.id) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    const rol = (s.user.role || "USER") as Role;
    if (await faltaDosPasos(s.user.mfaEnabled) || (soloDueno && rol !== "SUPERADMIN") || !(await hasPermission(s.user.id, rol, permiso))) return NextResponse.json({ error: "Sin permiso" }, { status: 403 });
    return null;
}

/** Lo mismo, para rutas que además necesitan saber quién pide: la sesión, o la respuesta que corresponde. */
export async function conPermiso(permiso: string): Promise<{ user: { id: string; name: string | null; role: Role } } | NextResponse> {
    const s = await auth();
    if (!s?.user?.id) return NextResponse.json({ error: "Tu sesión venció. Entra de nuevo." }, { status: 401 });
    if (!(await hasPermission(s.user.id, s.user.role as Role, permiso))) return NextResponse.json({ error: "No tienes permiso para esto." }, { status: 403 });
    return { user: { id: s.user.id, name: s.user.name, role: s.user.role as Role } };
}
