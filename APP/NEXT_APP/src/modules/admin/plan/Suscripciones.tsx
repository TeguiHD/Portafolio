"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { FilaPanel } from "@/lib/plan/panel.server";
import { pesos } from "@/lib/plan/reglas";
import { confirmar } from "@/modules/admin/confirmar/confirmar";
import { fetchConIdentidad } from "@/modules/admin/confirmar/identidad";
import { BOTON_PELIGRO, BOTON_SEC, CAMPO, ETIQUETA, TITULO } from "@/app/admin/jobs/estilos";

const dia = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Santiago" }), fecha = (s: string) => dia.format(new Date(s));
const ESTADO: Record<string, string> = { activa: "Activa", pausada: "En pausa", cancelada: "Cancelada", pendiente: "Sin terminar de pagar" }, PAGO: Record<string, string> = { aprobado: "Pagado", devuelto: "Devuelto", otro: "No se cobró" };

export function Suscripciones({ filas, cupo }: { filas: FilaPanel[]; cupo: number }) {
    const id = useId(), router = useRouter(), [busca, setBusca] = useState(""), [ocupada, setOcupada] = useState<string | null>(null), [clave, setClave] = useState<{ de: string; clave: string } | null>(null);
    const q = busca.replace(/\D/g, ""), ver = q ? filas.filter((f) => f.pagos.some((p) => p.id.includes(q))) : filas;
    const hacer = async (f: FilaPanel, accion: "revisar" | "cancelar" | "devolver" | "clave", listo: string, extra: object = {}) => {
        setOcupada(f.id); setClave(null);
        try {
            const init = { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: f.id, accion, ...extra }) }, r = accion === "revisar" ? await fetch("/api/admin/plan/suscripcion", init) : await fetchConIdentidad("cambiar una suscripción", "/api/admin/plan/suscripcion", init), d = await r.json().catch(() => ({})) as { error?: string; clave?: string };
            if (!r.ok) toast.error(d.error ?? "No se pudo."); else { if (d.clave) setClave({ de: f.id, clave: d.clave }); toast.success(listo); }
            router.refresh();
        } catch { toast.error("No hay conexión con el servidor."); } finally { setOcupada(null); }
    };
    const cancelar = async (f: FilaPanel) => { if (await confirmar({ titulo: "¿Cancelar esta suscripción?", detalle: "No se le vuelve a cobrar. Puede usar lo que ya pagó hasta que se cumpla el mes.", accion: "Cancelar la suscripción", cancelar: "Volver", peligro: true })) await hacer(f, "cancelar", "Suscripción cancelada"); };
    const devolver = async (f: FilaPanel, p: FilaPanel["pagos"][number]) => { if (await confirmar({ titulo: `¿Devolver ${pesos(p.monto)}?`, detalle: `Vuelve completo al medio con que pagó (operación ${p.id}). No cancela la suscripción.`, accion: "Devolver", peligro: true })) await hacer(f, "devolver", "Pago devuelto", { pago: p.id }); };
    const nueva = async (f: FilaPanel) => { if (await confirmar({ titulo: "¿Darle otra clave a esta cuenta?", detalle: "La anterior deja de servir de inmediato. Hazlo solo si quien la pide te mostró el comprobante de un pago de esta cuenta.", accion: "Crear otra clave" })) await hacer(f, "clave", "Clave nueva creada"); };
    return (
        <section aria-labelledby="suscripciones">
            <h2 id="suscripciones" className={`${TITULO} mb-2`}>Suscripciones</h2>
            {!filas.length ? <p className="text-[var(--mut)]">Todavía no hay ninguna.</p> : (
                <>
                    <div className="mb-4 max-w-[320px]"><label className={ETIQUETA} htmlFor={id}>Buscar por número de operación</label><input id={id} className={CAMPO} type="search" inputMode="numeric" value={busca} onChange={(e) => setBusca(e.target.value)} /></div>
                    {!ver.length ? <p className="text-[var(--mut)]" role="status">Ningún pago tiene ese número.</p> : null}
                    <ul className="pp-lista">
                        {ver.map((f) => (
                            <li key={f.id} data-vigente={f.vigente} aria-busy={ocupada === f.id}>
                                <div>
                                    <h3>{ESTADO[f.estado] ?? f.estado}, {pesos(f.monto)} al mes{f.prueba ? " (de prueba)" : ""}</h3>
                                    <p>Desde el {fecha(f.creada)}. {f.proximo ? `Próximo cobro: ${fecha(f.proximo)}.` : f.hasta ? `Pagada hasta el ${fecha(f.hasta)}.` : ""} {f.vigente ? `Lleva ${f.usadas} de ${cupo} lecturas este mes.` : ""}</p>
                                </div>
                                <div className="pp-botones">
                                    <button type="button" className={BOTON_SEC} disabled={!!ocupada} onClick={() => void hacer(f, "revisar", "Al día con Mercado Pago")}>Revisar</button>
                                    <button type="button" className={BOTON_SEC} disabled={!!ocupada} onClick={() => void nueva(f)}>Otra clave</button>
                                    {f.estado === "activa" || f.estado === "pausada" ? <button type="button" className={BOTON_PELIGRO} disabled={!!ocupada} onClick={() => void cancelar(f)}>Cancelar</button> : null}
                                </div>
                                {clave?.de === f.id ? <p className="pp-clave"><output>{clave.clave}</output></p> : null}
                                {f.pagos.length ? <details className="pp-pagos" open={!!q}><summary>{f.pagos.length === 1 ? "1 pago" : `${f.pagos.length} pagos`}</summary><ul>{f.pagos.map((p) => <li key={p.id}><span>{fecha(p.fecha)}</span><span>{pesos(p.monto)}</span><span>{PAGO[p.estado] ?? p.estado}</span><span>Operación {p.id}</span>{p.estado === "aprobado" ? <button type="button" className={BOTON_PELIGRO} disabled={!!ocupada} onClick={() => void devolver(f, p)}>Devolver</button> : <span />}</li>)}</ul></details> : null}
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </section>
    );
}
