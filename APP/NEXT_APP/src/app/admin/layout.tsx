import { verifyAnyRole } from "@/lib/auth/dal";
import { getUserEffectivePermissions } from "@/lib/permission-check";
import { faltaDosPasos } from "@/lib/politica-acceso.server";
import { prisma } from "@/lib/prisma";
import { Armazon, type Conteos } from "@/modules/admin/armazon/Armazon";
import { COOKIE_PLEGADOS, leerPlegados } from "@/modules/admin/armazon/navegacion";
import { APP_PANEL } from "@/lib/app-panel";
import { cookies } from "next/headers";
import type { Metadata } from "next";
import { Toaster } from "sonner";
import "./utilidades.css";
import "./tema-panel.css";

// Force dynamic rendering - admin pages require authentication
export const dynamic = 'force-dynamic';
export const metadata: Metadata = APP_PANEL;

/** Lo que va al lado de cada sección en el riel: propuestas por firmar y mensajes sin leer (solo con permiso). */
async function conteos(userId: string, permisos: Set<string>, bloqueado: boolean): Promise<Conteos> {
    if (bloqueado) return {};
    const [propuestas, mensajes] = await Promise.all([
        permisos.has("quotations.view") ? prisma.quotation.count({ where: { userId, status: "PENDING", isDeleted: false } }) : undefined,
        permisos.has("contact.manage") ? prisma.contactMessage.count({ where: { status: "UNREAD", isSpam: false } }) : undefined,
    ]).catch(() => [undefined, undefined] as const);
    return { propuestas, mensajes };
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
    // DAL pattern: Auth verification happens close to data access
    const session = await verifyAnyRole();

    // Load user's effective permissions server-side for secure UI filtering
    const permisos = await getUserEffectivePermissions(session.user.id, session.user.role);
    // Si el panel exige los dos pasos y la cuenta no los tiene, solo se abre el perfil, donde se activan.
    const bloqueado = await faltaDosPasos(session.user.mfaEnabled);

    return (
        <>
            <Armazon user={session.user} permisos={Array.from(permisos)} plegados={leerPlegados((await cookies()).get(COOKIE_PLEGADOS)?.value)} conteos={await conteos(session.user.id, permisos, bloqueado)} bloqueado={bloqueado}>
                {children}
            </Armazon>
            {/* Las secciones avisan con toast() de sonner: sin este contenedor esos avisos nunca se veían. Colores del tema;
                en celular sube por encima de la barra inferior. */}
            <Toaster position="bottom-right" containerAriaLabel="Avisos" mobileOffset={{ bottom: "calc(84px + env(safe-area-inset-bottom))" }}
                style={{ "--normal-bg": "var(--sup)", "--normal-text": "var(--txt)", "--normal-border": "var(--linea-2)" } as React.CSSProperties} />
        </>
    );
}
