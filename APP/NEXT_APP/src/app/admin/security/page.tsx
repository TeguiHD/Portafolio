import { Suspense } from "react";
import { requirePagePermission } from "@/lib/page-security";
import { Revision } from "@/modules/admin/seguridad/Revision";
import SecurityDashboardClient from "./client";

export const metadata = {
    title: "Seguridad | Panel",
    description: "Tu cuenta, los incidentes y la defensa del sitio",
};

export default async function SecurityPage() {
    const s = await requirePagePermission("security.view");
    return <SecurityDashboardClient><Suspense fallback={<p role="status" className="border-t border-[var(--linea)] py-4 text-[var(--mut)]">Revisando tu cuenta…</p>}><Revision userId={s.user.id} dueno={s.user.role === "SUPERADMIN"} /></Suspense></SecurityDashboardClient>;
}
