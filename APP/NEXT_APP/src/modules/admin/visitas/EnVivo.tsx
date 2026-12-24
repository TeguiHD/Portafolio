"use client";

import { useEffect, useState } from "react";
import type { AhoraMaquina } from "@/services/muestras";
import { peso } from "@/lib/estado-servidor";

const NOMBRE = { holgada: "La máquina está holgada", exigida: "La máquina va exigida", saturada: "La máquina está saturada" } as const, CADA = 10_000;
const PIEZAS: Record<string, string> = { portfolio_web: "Sitio (Next.js)", "portfolio-db": "Base de datos", portfolio_redis: "Redis", portfolio_nginx: "Nginx", portfolio_conexion: "Conexión con Cloudflare", quelte: "Quelte" };
const uno = (n: number) => n.toLocaleString("es-CL", { maximumFractionDigits: 1 });

/** El veredicto y el uso de este momento. Se vuelve a medir cada diez segundos mientras se mira. */
export function EnVivo({ inicial }: { inicial: AhoraMaquina }) {
    const [d, setD] = useState(inicial), [corte, setCorte] = useState(false);
    useEffect(() => {
        let vivo = true;
        const pedir = async () => {
            if (document.visibilityState !== "visible") return;
            const r = await fetch("/api/analytics/maquina", { cache: "no-store" }).catch(() => null), x = r?.ok ? ((await r.json().catch(() => null)) as AhoraMaquina | null) : null;
            if (!vivo) return;
            setCorte(!x); if (x?.muestra) setD(x);
        };
        const reloj = setInterval(() => void pedir(), CADA), alVolver = () => void pedir();
        document.addEventListener("visibilitychange", alVolver);
        return () => { vivo = false; clearInterval(reloj); document.removeEventListener("visibilitychange", alVolver); };
    }, []);
    const m = d.muestra, filas: [string, number, string][] = [
        ["Procesador", m.cpu, `espera: ${uno(m.esperaCpu)} % del último minuto`], ["Memoria", m.memoria, `espera: ${uno(m.esperaMem)} %`], ["Disco", m.disco, `espera: ${uno(m.esperaDisco)} %`], ["Memoria del sitio", m.sitio, "de su propio tope"],
    ];
    return (
        <>
            <section className="se-veredicto" data-nivel={d.veredicto.nivel} aria-label="Estado de la máquina">
                <i aria-hidden="true" /><p role="status"><b>{NOMBRE[d.veredicto.nivel]}</b>{d.veredicto.motivo}</p>
                <small>{corte ? "Sin respuesta; reintento solo" : m.baseMs === null ? "La base no respondió" : `La base responde en ${uno(m.baseMs)} ms`}</small>
            </section>
            <div className="grid gap-x-14 gap-y-10 lg:grid-cols-2">
                <section aria-labelledby="uso">
                    <h2 id="uso" className="text-[15px] font-semibold text-[var(--mut)]">Uso ahora</h2>
                    <ul className="vi-barras mt-2 border-t border-[var(--linea)]">{filas.map(([t, v, x]) => <li key={t}><p><span>{t}<small>{x}</small></span><b>{Math.round(v)} %</b></p><s aria-hidden="true"><i style={{ inlineSize: `${Math.max(1, v)}%`, ...(v >= 85 ? { background: "#d9930d" } : {}) }} /></s></li>)}</ul>
                </section>
                <section aria-labelledby="contenedores">
                    <h2 id="contenedores" className="text-[15px] font-semibold text-[var(--mut)]">Quién la usa</h2>
                    {d.contenedores.length ? (
                        <ul className="vi-barras mt-2 border-t border-[var(--linea)]">{[...d.contenedores].sort((a, b) => b.memoria - a.memoria).map((c) => (
                            <li key={c.nombre}><p><span>{PIEZAS[c.nombre] ?? c.nombre}<small>{[c.estado === "healthy" || c.estado === "running" ? `procesador ${uno(c.cpu)} %` : `estado: ${c.estado}`, c.reinicios ? c.reinicios === 1 ? "un reinicio" : `${c.reinicios} reinicios` : ""].filter(Boolean).join(", ")}</small></span><b>{peso(c.memoria)}{c.tope ? <i>{Math.round((c.memoria / c.tope) * 100)} %</i> : null}</b></p>
                                <s aria-hidden="true"><i style={{ inlineSize: `${c.tope ? Math.max(1, (c.memoria / c.tope) * 100) : 1}%` }} /></s></li>
                        ))}</ul>
                    ) : <p className="vi-vacio mt-2 border-t border-[var(--linea)]">El servidor todavía no entrega el uso por contenedor.</p>}
                </section>
            </div>
        </>
    );
}
