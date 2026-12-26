"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { COMISION, LECTURAS, loQueFalta, pesos, PRECIO, type AjustesPlan, type EstadoPlan, type Vendedor } from "@/lib/plan/reglas";
import { fetchConIdentidad } from "@/modules/admin/confirmar/identidad";
import { BOTON, CAMPO, ENLACE, ETIQUETA, TITULO } from "@/app/admin/jobs/estilos";

const ESTADOS: [EstadoPlan, string, string][] = [["apagado", "Apagado", "Nadie lo ve."], ["prueba", "En pruebas", "Solo tú ves /plan, con tu sesión del panel abierta."], ["abierto", "Abierto", "Cualquiera puede suscribirse, y «Comparar tu CV» lo ofrece."]];
const DATOS: [keyof Vendedor, string, string][] = [["nombre", "Nombre o razón social", "name"], ["rut", "RUT", "off"], ["domicilio", "Domicilio", "street-address"], ["correo", "Correo para reclamos", "email"]];

export function AjustesDelPlan({ inicial, claves, activas }: { inicial: AjustesPlan; claves: { cobro: { deverdad: boolean } | null; avisos: boolean }; activas: number }) {
    const id = useId(), router = useRouter(), [a, setA] = useState(inicial), [guardado, setGuardado] = useState(inicial), [ocupado, setOcupado] = useState(false), [mal, setMal] = useState<string | null>(null);
    const falta = loQueFalta(a, claves), sinGuardar = JSON.stringify(a) !== JSON.stringify(guardado), poner = (c: Partial<AjustesPlan>) => { setA((x) => ({ ...x, ...c })); setMal(null); };
    const guardar = async (e: React.FormEvent) => {
        e.preventDefault(); setOcupado(true); setMal(null);
        try {
            const r = await fetchConIdentidad("cambiar el plan pagado", "/api/admin/plan", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(a) }), d = await r.json().catch(() => ({})) as { error?: string; ajustes?: AjustesPlan };
            if (!r.ok || !d.ajustes) setMal(d.error ?? "No se pudo guardar."); else { setA(d.ajustes); setGuardado(d.ajustes); toast.success("Guardado"); router.refresh(); }
        } catch { setMal("No hay conexión con el servidor."); } finally { setOcupado(false); }
    };
    return (
        <form className="ia-ajustes" onSubmit={(e) => void guardar(e)}>
            <h2 className={TITULO}>Ajustes</h2>
            <fieldset className="pp-estado">
                <legend>Estado</legend>
                <p>Ahora está {ESTADOS.find((x) => x[0] === guardado.estado)![1].toLowerCase()}.{guardado.estado !== "apagado" ? <> <a className={ENLACE} href="/plan" target="_blank" rel="noopener">Ver la página</a></> : null}</p>
                <div className="ia-niveles">{ESTADOS.map(([v, n, d]) => <label key={v}><input type="radio" name={`${id}-estado`} value={v} checked={a.estado === v} onChange={() => poner({ estado: v })} /><span><strong>{n}</strong><small>{d}</small></span></label>)}</div>
                {falta.length ? <><p className="mt-3">Para pasarlo a «{ESTADOS.find((x) => x[0] === a.estado)![1].toLowerCase()}» falta:</p><ul className="pp-falta">{falta.map((f) => <li key={f}>{f}</li>)}</ul></> : null}
                {a.estado === "abierto" && guardado.estado !== "abierto" ? <p className="mt-3">Antes de abrirlo necesitas inicio de actividades en el SII y declarar el IVA de estas ventas. Confírmalo con un contador.</p> : null}
                {a.estado === "apagado" && activas ? <p className="mt-3">Apagarlo no cancela las {activas} suscripciones activas: se siguen cobrando y esas personas pueden seguir entrando. Para terminarlas, cancélalas abajo.</p> : null}
            </fieldset>
            <fieldset>
                <legend>Precio y cupo</legend>
                <p>De {pesos(a.precio || 0)} te quedan cerca de {pesos((a.precio || 0) * (1 - COMISION))} después de la comisión (2,89 % más IVA, con el dinero a 10 días), y de ahí sale tu IVA. Confirma tu tarifa en Mercado Pago, en Costos. Quien ya está suscrito sigue con su precio.</p>
                <div className="ia-topes">
                    <div><label className={ETIQUETA} htmlFor={`${id}-p`}>Pesos al mes, con IVA</label><input id={`${id}-p`} className={CAMPO} type="number" inputMode="numeric" min={PRECIO.min} max={PRECIO.max} step={10} required value={a.precio || ""} onChange={(e) => poner({ precio: Math.round(e.target.valueAsNumber) || 0 })} /></div>
                    <div><label className={ETIQUETA} htmlFor={`${id}-l`}>Lecturas al mes</label><input id={`${id}-l`} className={CAMPO} type="number" inputMode="numeric" min={LECTURAS.min} max={LECTURAS.max} required value={a.lecturas || ""} onChange={(e) => poner({ lecturas: Math.round(e.target.valueAsNumber) || 0 })} /></div>
                </div>
            </fieldset>
            <fieldset>
                <legend>Quién vende</legend>
                <p>La ley pide mostrarlo a quien compra: sale en las condiciones del plan. Queda en la base de datos, no en el código.</p>
                <div className="pp-campos">{DATOS.map(([k, n, ac]) => <div key={k}><label className={ETIQUETA} htmlFor={`${id}-${k}`}>{n}</label><input id={`${id}-${k}`} className={CAMPO} type={k === "correo" ? "email" : "text"} autoComplete={ac} maxLength={k === "rut" ? 14 : 120} value={a.vendedor[k]} onChange={(e) => poner({ vendedor: { ...a.vendedor, [k]: e.target.value } })} /></div>)}</div>
            </fieldset>
            <p role="alert" className="ia-mal">{mal}</p>
            <button className={BOTON} disabled={ocupado || !sinGuardar}>{ocupado ? "Guardando…" : "Guardar"}</button>
        </form>
    );
}
