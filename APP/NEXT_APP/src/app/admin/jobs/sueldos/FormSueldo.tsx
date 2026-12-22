"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CampoNumero } from "@/components/ui/CampoNumero";
import { BOTON, CAMPO, ETIQUETA } from "../estilos";
import { guardarSueldo } from "../acciones";

export function FormSueldo({ actual, meta }: { actual: number | null; meta: number | null }) {
    const id = useId(), router = useRouter(), [pendiente, empezar] = useTransition();
    const [a, setA] = useState(actual), [m, setM] = useState(meta);
    const campo = (clave: string, nombre: string, valor: number | null, poner: (v: number | null) => void) => (
        <div>
            <label htmlFor={`${id}-${clave}`} className={ETIQUETA}>{nombre}</label>
            <CampoNumero id={`${id}-${clave}`} valor={valor} alCambiar={poner} placeholder="1.500.000" className={`${CAMPO} tabular-nums`} />
        </div>
    );
    return (
        <form className="grid gap-4 border-y border-[var(--linea)] py-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
            onSubmit={(e) => { e.preventDefault(); empezar(async () => { const r = await guardarSueldo(a || null, m || null).catch(() => ({ error: "No hubo respuesta. Vuelve a intentarlo." })); if ("error" in r) { toast.error(r.error); return; } toast.success("Guardado"); router.refresh(); }); }}>
            {campo("actual", "Tu sueldo líquido de hoy", a, setA)}
            {campo("meta", "El que quieres", m, setM)}
            <button type="submit" disabled={pendiente} className={BOTON}>{pendiente ? "Guardando…" : "Guardar"}</button>
        </form>
    );
}
