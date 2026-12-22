"use client";

import { useEffect, useState, useTransition } from "react";
import { BellRing, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { AvisoError, hayAvisos, marcarPanel, soltarPanel, suscribir, suscripcionActual } from "@/lib/push-navegador";
import type { Equipo } from "@/services/avisos-panel";
import { BOTON, BOTON_PELIGRO, TITULO } from "../jobs/estilos";
import { activarEquipo, sacarEquipo } from "./acciones";

const huella = async (t: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, "0")).join("");

/** Los equipos donde llegan los avisos del panel, y el botón para sumar este. */
export function EquiposAviso({ equipos: iniciales, configurado }: { equipos: Equipo[]; configurado: boolean }) {
    const [equipos, setEquipos] = useState(iniciales), [este, setEste] = useState<string | null>(null), [puede, setPuede] = useState<boolean | null>(null), [pendiente, empezar] = useTransition();
    useEffect(() => {
        setPuede(hayAvisos());
        void suscripcionActual().then(async (s) => { if (s) setEste(await huella(s.endpoint)); }).catch(() => undefined);
        // Ya se está mirando el panel: el número sobre el ícono de la app sobra.
        void navigator.clearAppBadge?.().catch(() => undefined);
    }, []);
    const activo = este !== null && equipos.some((e) => e.id === este);

    const activar = () => empezar(async () => {
        try {
            const s = await suscribir(), r = await activarEquipo(s.toJSON());
            if ("error" in r) { toast.error(r.error); return; }
            marcarPanel(true); setEste(await huella(s.endpoint)); setEquipos(r.equipos); toast.success("Listo. Te mandé uno de prueba.");
        } catch (e) { toast.error(e instanceof AvisoError ? e.message : "No se pudo activar en este equipo."); }
    });
    const sacar = (e: Equipo) => empezar(async () => {
        const r = await sacarEquipo(e.id).catch(() => ({ error: "No hubo respuesta. Vuelve a intentarlo." }));
        if ("error" in r) { toast.error(r.error); return; }
        setEquipos(r.equipos);
        if (e.id === este) { const s = await suscripcionActual().catch(() => null); if (s) await soltarPanel(s).catch(() => undefined); }
        toast.success("Ese equipo ya no recibe avisos.");
    });

    return (
        <section aria-labelledby="equipos-aviso" className="mb-10 max-w-[1180px]">
            <h2 id="equipos-aviso" className={TITULO}>Avisos en tus equipos</h2>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-x-8 gap-y-4 border-t border-[var(--linea)] py-4">
                <p className="m-0 max-w-[62ch] text-sm text-[var(--mut)]">
                    {!configurado ? "Las notificaciones no están configuradas en este servidor."
                        : puede === false ? "Este navegador no recibe avisos. En iPhone, primero agrega la app a la pantalla de inicio."
                            : "Llegan aunque el panel esté cerrado: mensajes del formulario, firmas, entradas desde otro equipo, entrevistas que se acercan y problemas graves del servidor."}
                </p>
                {configurado && puede && !activo && <button type="button" className={BOTON} disabled={pendiente} onClick={activar}>{pendiente ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <BellRing className="size-4" aria-hidden="true" />}Avisarme en este equipo</button>}
            </div>
            {equipos.length > 0 && (
                <ul className="border-t border-[var(--linea)]">
                    {equipos.map((e) => (
                        <li key={e.id} className="flex items-center justify-between gap-4 border-b border-[var(--linea)] py-2 text-sm text-[var(--txt)]">
                            <span>{e.nombre}{e.id === este ? " (este)" : ""}<span className="block text-[13px] text-[var(--mut)]">Desde el {new Date(e.desde).toLocaleDateString("es-CL", { day: "numeric", month: "long", timeZone: "America/Santiago" })}</span></span>
                            <button type="button" className={BOTON_PELIGRO} disabled={pendiente} onClick={() => sacar(e)} aria-label={`Quitar los avisos de ${e.nombre}`}>Quitar</button>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
