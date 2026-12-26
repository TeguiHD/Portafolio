"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { dolares, MODELOS, NIVELES, NOMBRE_NIVEL, NOMBRE_PROVEEDOR, NOMBRE_USO, PROVEEDORES, tipica, USOS, type AjustesIA } from "@/lib/ia-propia/modelos";
import { fetchConIdentidad } from "@/modules/admin/confirmar/identidad";
import { BOTON, CAMPO, ETIQUETA, TITULO } from "@/app/admin/jobs/estilos";

export function AjustesDeIA({ inicial }: { inicial: AjustesIA }) {
    const id = useId(), router = useRouter(), [a, setA] = useState(inicial), [guardado, setGuardado] = useState(inicial), [ocupado, setOcupado] = useState(false);
    const [topes, setTopes] = useState({ dia: String(inicial.topeDia), mes: String(inicial.topeMes) }), [mal, setMal] = useState<"dia" | "mes" | null>(null);
    const numero = (t: string, max: number) => { const n = Number(t.replace(",", ".")); return t.trim() && Number.isFinite(n) && n >= 0 && n <= max ? n : null; };
    const dia = numero(topes.dia, 20), mes = numero(topes.mes, 200), nuevo: AjustesIA = { ...a, topeDia: dia ?? -1, topeMes: mes ?? -1 };
    const cambio = JSON.stringify({ ...nuevo, usos: [...nuevo.usos].sort() }) !== JSON.stringify({ ...guardado, usos: [...guardado.usos].sort() });

    const guardar = async (e: React.FormEvent) => {
        e.preventDefault();
        const falla = dia === null ? "dia" : mes === null ? "mes" : null; setMal(falla); if (falla) { document.getElementById(`${id}-${falla}`)?.focus(); return; }
        setOcupado(true);
        try {
            const r = await fetchConIdentidad("cambiar los ajustes de la IA", "/api/admin/ia", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(nuevo) }), d = await r.json().catch(() => ({})) as { error?: string };
            if (!r.ok) { toast.error(d.error ?? "No se pudo guardar."); return; }
            setGuardado(nuevo); toast.success("Ajustes guardados"); router.refresh();
        } catch { toast.error("No hay conexión con el servidor."); } finally { setOcupado(false); }
    };
    const tope = (que: "dia" | "mes", rotulo: string, max: number) => (
        <div>
            <label htmlFor={`${id}-${que}`} className={ETIQUETA}>{rotulo}</label>
            <input id={`${id}-${que}`} name={que} inputMode="decimal" autoComplete="off" required className={CAMPO} value={topes[que]} aria-invalid={mal === que} aria-describedby={mal === que ? `${id}-${que}-e` : undefined} onChange={(e) => { setTopes({ ...topes, [que]: e.target.value }); if (mal === que) setMal(null); }} />
            {mal === que && <p id={`${id}-${que}-e`} className="ia-mal">Un monto en dólares, entre 0 y {max}.</p>}
        </div>
    );
    return (
        <form noValidate aria-labelledby={`${id}-t`} onSubmit={(e) => void guardar(e)} className="ia-ajustes">
            <h2 id={`${id}-t`} className={TITULO}>Cómo se usan</h2>
            <fieldset>
                <legend>Quién responde primero</legend>
                <p>Si no puede, responde el otro. Si tampoco, la IA gratis.</p>
                <div className="ia-opciones">{PROVEEDORES.map((p) => <label key={p}><input type="radio" name="primero" checked={a.primero === p} onChange={() => setA({ ...a, primero: p })} /><span>{NOMBRE_PROVEEDOR[p]}</span></label>)}</div>
            </fieldset>
            <fieldset>
                <legend>Qué tan capaz</legend>
                <p>El precio es el de una consulta típica, como mejorar un texto de tu CV.</p>
                <div className="ia-niveles">{NIVELES.map((n) => { const m = PROVEEDORES.map((p) => MODELOS[p][n]); return (
                    <label key={n}><input type="radio" name="nivel" checked={a.nivel === n} onChange={() => setA({ ...a, nivel: n })} /><span><strong>{NOMBRE_NIVEL[n]}</strong><small>{m.map((x) => x.nombre).join(" y ")}</small></span><span>{[...new Set(m.map((x) => dolares(tipica(x))))].join(" y ")}</span></label>
                ); })}</div>
            </fieldset>
            <fieldset>
                <legend>Hasta cuánto gastar, en dólares</legend>
                <p>Antes de cada consulta se revisa lo más que podría costar. Si no cabe, no se hace.</p>
                <div className="ia-topes">{tope("dia", "Al día", 20)}{tope("mes", "Al mes", 200)}</div>
            </fieldset>
            <fieldset>
                <legend>Para qué</legend>
                <p>Lo que no marques sigue con la IA gratis. Lo gratis del sitio nunca gasta tu clave; el plan pagado sí, hasta el mismo tope.</p>
                <div className="ia-opciones">{USOS.map((u) => <label key={u}><input type="checkbox" name="usos" checked={a.usos.includes(u)} onChange={(e) => setA({ ...a, usos: e.target.checked ? [...a.usos, u] : a.usos.filter((x) => x !== u) })} /><span>{NOMBRE_USO[u]}</span></label>)}</div>
            </fieldset>
            <button className={BOTON} disabled={ocupado || !cambio}>Guardar ajustes</button>
        </form>
    );
}
