import type { ReactNode } from "react";
import { requireAnyPermission } from "@/lib/page-security";
import { BajadaPostulaciones } from "./components/BajadaPostulaciones";
import { JobsSubNav } from "./components/JobsSubNav";

export const dynamic = "force-dynamic";

export default async function JobsLayout({ children }: { children: ReactNode }) {
    await requireAnyPermission([
        "jobs.vacancies.view",
        "jobs.applications.view",
    ]);

    return (
        <div className="max-w-[1180px] space-y-8 max-sm:space-y-6">
            {/* Arriba del título, como en Finanzas y Visitas. */}
            <JobsSubNav />
            <header>
                <h1 className="ad-titulo">
                    Postulaciones
                </h1>
                <BajadaPostulaciones />
            </header>
            <div>{children}</div>
        </div>
    );
}
