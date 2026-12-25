import { NextResponse } from "next/server";
import { comprobarAuditoria } from "@/lib/auditoria.server";
import { negarSin } from "@/lib/permiso-api";

/** Recorre la cadena de sellos entera y dice si falta o cambió algún registro. */
export async function POST() {
    const no = await negarSin("audit.view"); if (no) return no;
    try { return NextResponse.json(await comprobarAuditoria(), { headers: { "Cache-Control": "private, no-store" } }); }
    catch (e) { console.error("[Auditoría] No se pudo comprobar:", e); return NextResponse.json({ error: "No se pudo comprobar la auditoría" }, { status: 500 }); }
}
