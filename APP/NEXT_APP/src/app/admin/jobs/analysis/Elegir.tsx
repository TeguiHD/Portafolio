"use client";

import { useId, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CAMPO, ETIQUETA } from "../estilos";

type Opcion = { id: string; nombre: string };
export function Elegir({ vacantes, cvs, vacante, cv }: { vacantes: Opcion[]; cvs: Opcion[]; vacante: string; cv: string }) {
    const router = useRouter(), id = useId(), [pendiente, empezar] = useTransition();
    const ir = (v: string, c: string) => empezar(() => router.push(`/admin/jobs/analysis?vacancyId=${v}&cv=${c}`));
    return (
        <div aria-busy={pendiente} className={`grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] ${pendiente ? "opacity-60" : ""}`}>
            <div>
                <label htmlFor={`${id}-v`} className={ETIQUETA}>Oferta</label>
                <select id={`${id}-v`} value={vacante} onChange={(e) => ir(e.target.value, cv)} className={CAMPO}>
                    {!vacante && <option value="" disabled>Elige una oferta…</option>}
                    {vacantes.map((v) => <option key={v.id} value={v.id}>{v.nombre}</option>)}
                </select>
            </div>
            <div>
                <label htmlFor={`${id}-c`} className={ETIQUETA}>Tu CV</label>
                <select id={`${id}-c`} value={cv} onChange={(e) => (vacante ? ir(vacante, e.target.value) : undefined)} disabled={!vacante} className={CAMPO}>{cvs.map((v) => <option key={v.id} value={v.id}>{v.nombre}</option>)}</select>
            </div>
        </div>
    );
}
