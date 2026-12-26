import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createAuditLog } from "@/lib/audit";
import { verifySuperAdminForApi } from "@/lib/auth/dal";
import { faltaIdentidad } from "@/lib/identidad.server";
import { guardarClave, quitarClave, verClave } from "@/lib/ia-propia/claves.server";
import { probarProveedor } from "@/lib/ia-propia/index.server";
import { claveMal, NOMBRE_PROVEEDOR, PROVEEDORES, type ProveedorIA } from "@/lib/ia-propia/modelos";
import { ipCliente } from "@/lib/ip-cliente";
import { checkRateLimit } from "@/lib/redis";

/**
 * Las claves de Claude y ChatGPT. Entran, se cifran y no vuelven a salir: el navegador solo recibe cómo terminan.
 * Una clave no va nunca a los registros ni a la auditoría.
 */
export const dynamic = "force-dynamic";
const responder = (d: object, status = 200) => NextResponse.json(d, { status, headers: { "Cache-Control": "private, no-store" } });
const deCual = z.object({ proveedor: z.enum(PROVEEDORES) });
const SIN_PERMISO = { error: "Solo el superadministrador puede cambiar esto." };

const anotar = (request: NextRequest, userId: string, action: string, proveedor: ProveedorIA) =>
    createAuditLog({ action, category: "security", userId, metadata: { servicio: NOMBRE_PROVEEDOR[proveedor] }, ipAddress: ipCliente(request.headers), userAgent: request.headers.get("user-agent")?.slice(0, 500) ?? undefined });

const FALLO: Record<Exclude<Awaited<ReturnType<typeof probarProveedor>>, object>, string> = {
    "clave": "El servicio no aceptó la clave. Revisa que esté completa y activa.",
    "saldo": "La clave sirve, pero la cuenta no tiene saldo.",
    "ocupada": "El servicio está ocupado. Prueba en unos minutos.",
    "tiempo": "El servicio no alcanzó a responder. Prueba de nuevo.",
    "rechazo": "El servicio respondió, pero no quiso contestar la prueba.",
    "caida": "El servicio no respondió bien. Puede que tu cuenta no tenga acceso a ese modelo.",
    "sin-clave": "Primero guarda la clave.",
    "tope": "No cabe en el tope de gasto. Súbelo o espera a mañana.",
};

export async function PUT(request: NextRequest) {
    const s = await verifySuperAdminForApi(); if (!s) return responder(SIN_PERMISO, 403);
    const p = deCual.extend({ clave: z.string().max(400).transform((c) => c.trim()) }).safeParse(await request.json().catch(() => null));
    if (!p.success) return responder({ error: "Pega la clave completa." }, 400);
    const { proveedor, clave } = p.data, mal = claveMal(proveedor, clave); if (mal) return responder({ error: mal }, 400);
    const falta = await faltaIdentidad(); if (falta) return falta;
    await guardarClave(proveedor, clave);
    await anotar(request, s.user.id, "ai.key.saved", proveedor);
    return responder({ clave: await verClave(proveedor) });
}

export async function DELETE(request: NextRequest) {
    const s = await verifySuperAdminForApi(); if (!s) return responder(SIN_PERMISO, 403);
    const p = deCual.safeParse(await request.json().catch(() => null)); if (!p.success) return responder({ error: "Falta decir cuál." }, 400);
    const falta = await faltaIdentidad(); if (falta) return falta;
    await quitarClave(p.data.proveedor);
    await anotar(request, s.user.id, "ai.key.removed", p.data.proveedor);
    return responder({ clave: null });
}

/** POST: una pregunta mínima con la clave guardada. Cuesta menos de una milésima de dólar en el nivel económico. */
export async function POST(request: NextRequest) {
    const s = await verifySuperAdminForApi(); if (!s) return responder(SIN_PERMISO, 403);
    const p = deCual.safeParse(await request.json().catch(() => null)); if (!p.success) return responder({ error: "Falta decir cuál." }, 400);
    if (!(await checkRateLimit(`ia:probar:${s.user.id}`, 10, 600)).allowed) return responder({ error: "Ya la probaste varias veces. Espera unos minutos." }, 429);
    const r = await probarProveedor(p.data.proveedor);
    return typeof r === "object" ? responder({ bien: true, modelo: r.modelo }) : responder({ bien: false, error: FALLO[r] });
}
