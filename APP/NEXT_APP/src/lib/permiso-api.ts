import "server-only";
import { NextResponse } from "next/server";
import type { Role } from "@/generated/prisma/client";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permission-check";

/** Para rutas de lectura del panel: null si puede, o la respuesta que corresponde (OWASP A01). Pide sesión, dos pasos y permiso. */
export async function negarSin(permiso: string, soloDueno = false): Promise<NextResponse | null> {
    const s = await auth();
    if (!s?.user?.id) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    const rol = (s.user.role || "USER") as Role;
    if (s.user.mfaEnabled !== true || (soloDueno && rol !== "SUPERADMIN") || !(await hasPermission(s.user.id, rol, permiso))) return NextResponse.json({ error: "Sin permiso" }, { status: 403 });
    return null;
}
