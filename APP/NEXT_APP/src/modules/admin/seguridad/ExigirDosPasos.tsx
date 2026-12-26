"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { confirmar } from "@/modules/admin/confirmar/confirmar";
import { fetchConIdentidad } from "@/modules/admin/confirmar/identidad";

/** Si las cuentas del panel están obligadas a usar los dos pasos. Lo ve solo el superadministrador. */
export function ExigirDosPasos({ exige, propia, sinActivar }: { exige: boolean; propia: boolean; sinActivar: number }) {
    const id = useId(), router = useRouter(), [ocupado, setOcupado] = useState(false);
    const cambiar = async () => {
        const nuevo = !exige;
        if (nuevo && sinActivar && !(await confirmar({ titulo: "¿Exigir los dos pasos a todas las cuentas?", detalle: `${sinActivar === 1 ? "Una cuenta no los tiene" : `${sinActivar} cuentas no los tienen`}: hasta activarlos solo podrán abrir Mi perfil.`, accion: "Exigir" }))) return;
        setOcupado(true);
        try {
            const r = await fetchConIdentidad("cambiar quién necesita los dos pasos", "/api/admin/security/dos-pasos", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ exige: nuevo }) });
            const d = await r.json().catch(() => ({})) as { error?: string };
            if (!r.ok) { toast.error(d.error ?? "No se pudo cambiar."); return; }
            toast.success(nuevo ? "Ahora todas las cuentas del panel los necesitan" : "Ahora cada cuenta decide si los usa"); router.refresh();
        } catch { toast.error("No hay conexión con el servidor."); } finally { setOcupado(false); }
    };
    return (
        <div className="flex items-start justify-between gap-4 border-b border-[var(--linea)] py-3">
            <div>
                <p id={`${id}-t`} className="text-[15px] font-semibold text-[var(--txt)]">Exigir la verificación en dos pasos</p>
                <p id={`${id}-d`} className="text-[15px] text-[var(--mut)]">{exige ? "Todas las cuentas del panel la necesitan." : propia ? "Cada cuenta decide si la usa." : "Cada cuenta decide si la usa. Para exigirla, actívala antes en la tuya."}</p>
            </div>
            <button type="button" role="switch" aria-checked={exige} aria-labelledby={`${id}-t`} aria-describedby={`${id}-d`} aria-busy={ocupado} disabled={ocupado || (!exige && !propia)} onClick={() => void cambiar()} className="ad-palanca"><span aria-hidden="true" /></button>
        </div>
    );
}
