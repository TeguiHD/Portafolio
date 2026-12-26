import type { Metadata } from "next";
import { verifySuperAdmin } from "@/lib/auth/dal";
import { clavesDelPlan, leerPlan, ultimoAviso } from "@/lib/plan/ajustes.server";
import { cobradoEsteMes, suscripcionesDelPanel } from "@/lib/plan/panel.server";
import { COMISION, pesos } from "@/lib/plan/reglas";
import { SITE_URL } from "@/lib/seo/metadata";
import { AjustesDelPlan } from "@/modules/admin/plan/Ajustes";
import { ClavesDePago } from "@/modules/admin/plan/Claves";
import { Suscripciones } from "@/modules/admin/plan/Suscripciones";
import { TITULO } from "../jobs/estilos";
import "@/modules/admin/ia/ia.css";
import "@/modules/admin/plan/plan.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Plan pagado" };

export default async function PlanPagado() {
    await verifySuperAdmin();
    const [ajustes, claves, filas, mes] = await Promise.all([leerPlan(), clavesDelPlan(), suscripcionesDelPanel(), cobradoEsteMes()]);
    const activas = filas.filter((f) => f.estado === "activa" && !f.prueba).length;
    return (
        <div className="ia-panel space-y-10">
            <header>
                <h1 className="ad-titulo">Plan pagado</h1>
                <p className="mt-1 max-w-[62ch] text-[var(--mut)]">Suscripción mensual a la lectura de CV con IA. Cobra Mercado Pago.</p>
            </header>
            {/* Lo que se mira a diario va primero; mientras no haya nadie suscrito, solo lo que hay que configurar. */}
            {filas.length ? <><section aria-labelledby="cobrado">
                <h2 id="cobrado" className={`${TITULO} mb-2`}>Este mes</h2>
                <dl className="pp-cuentas">
                    <div><dt>Suscripciones activas</dt><dd>{activas}</dd></div>
                    <div><dt>Cobrado</dt><dd>{pesos(mes.cobrado)}</dd></div>
                    <div><dt>Te queda, sin la comisión</dt><dd>{pesos(mes.cobrado * (1 - COMISION))}</dd></div>
                    {mes.devuelto ? <div><dt>Devuelto</dt><dd>{pesos(mes.devuelto)}</dd></div> : null}
                </dl>
            </section>
            <Suscripciones filas={filas} cupo={ajustes.lecturas} /></> : null}
            <AjustesDelPlan inicial={ajustes} claves={{ cobro: claves.cobro, avisos: claves.avisos }} activas={filas.filter((f) => f.estado === "activa").length} />
            <ClavesDePago iniciales={claves.vistas} aviso={`${SITE_URL}/api/plan/aviso`} ultimo={ultimoAviso()} />
        </div>
    );
}
