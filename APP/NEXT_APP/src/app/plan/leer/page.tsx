import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { leerPlan } from "@/lib/plan/ajustes.server";
import { cuentaActual } from "@/lib/plan/cuentas.server";
import { vistaDe } from "@/lib/plan/suscripciones.server";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import { Leer } from "@/modules/plan/Leer";

export const metadata: Metadata = { title: "Leer mi CV", robots: { index: false, follow: false } };

export default async function PaginaLeer() {
    const cuenta = await cuentaActual(); if (!cuenta) redirect("/plan");
    const [vista, plan] = await Promise.all([vistaDe(cuenta), leerPlan()]); if (!vista.vigente) redirect("/plan/cuenta");
    return (
        <Esqueleto>
            <main id="main-content" className="pl-pagina pl-ancha">
                <header className="pl-cabeza"><h1>Leer mi CV</h1><p><Link href="/plan/cuenta">Tu cuenta</Link></p></header>
                <Leer quedan={Math.max(0, plan.lecturas - vista.usadas)} deTantas={plan.lecturas} />
            </main>
        </Esqueleto>
    );
}
