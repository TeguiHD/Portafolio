import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { leerPlan, planVisible } from "@/lib/plan/ajustes.server";
import { cuentaActual } from "@/lib/plan/cuentas.server";
import { zonaAbierta } from "@/lib/plan/http";
import { vistaDe } from "@/lib/plan/suscripciones.server";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import { Cuenta } from "@/modules/plan/Cuenta";

export const metadata: Metadata = { title: "Tu cuenta", robots: { index: false, follow: false } };

export default async function PaginaCuenta({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    const cuenta = await cuentaActual(); if (!cuenta && !(await zonaAbierta())) notFound();
    const vuelta = "vuelta" in (await searchParams), [visible, ajustes, vista] = await Promise.all([planVisible(), leerPlan(), cuenta ? vistaDe(cuenta, vuelta) : null]);
    return (
        <Esqueleto>
            <main id="main-content" className="pl-pagina pl-angosta">
                <Cuenta vista={vista} oferta={visible ? { precio: visible.precio } : null} lecturas={ajustes.lecturas} vuelta={vuelta} />
            </main>
        </Esqueleto>
    );
}
