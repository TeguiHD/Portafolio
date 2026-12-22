import type { Metadata } from "next";
import { CircleCheck, RefreshCw, TriangleAlert } from "lucide-react";
import { verifySuperAdmin } from "@/lib/auth/dal";
import { avisosDe, duracion, peso, porciento } from "@/lib/estado-servidor";
import { estadoServidor } from "@/services/servidor";
import { BOTON_SEC, TITULO } from "../jobs/estilos";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Servidor" };

export default async function Servidor() {
    await verifySuperAdmin();
    const e = await estadoServidor(), ahora = new Date(), avisos = avisosDe(e, ahora), hace = (d: Date) => duracion(ahora.getTime() - d.getTime());
    const barras = [
        e.memoria && { t: "Memoria", v: porciento(e.memoria.usada, e.memoria.total), de: `${peso(e.memoria.usada)} de ${peso(e.memoria.total)}` },
        e.disco && { t: "Disco", v: porciento(e.disco.usado, e.disco.total), de: `quedan ${peso(e.disco.total - e.disco.usado)} de ${peso(e.disco.total)}` },
        { t: "Procesador", v: porciento(e.carga.minuto, e.carga.nucleos), de: `carga ${e.carga.minuto.toLocaleString("es-CL", { maximumFractionDigits: 2 })} con ${e.carga.nucleos} ${e.carga.nucleos === 1 ? "núcleo" : "núcleos"}` },
        e.sitio.tope && { t: "Memoria del sitio", v: porciento(e.sitio.usada, e.sitio.tope), de: `${peso(e.sitio.usada)} de su tope de ${peso(e.sitio.tope)}` },
    ].filter((x) => !!x);
    const datos: [string, string, string?][] = [
        ["Último respaldo", e.respaldo ? `hace ${hace(e.respaldo.fecha)}` : "sin registro", e.respaldo ? peso(e.respaldo.bytes) : undefined],
        ["Base de datos", e.base ? peso(e.base.bytes) : "no responde", e.base ? `responde en ${e.base.ms.toLocaleString("es-CL", { maximumFractionDigits: 1 })} ms, ${e.base.conexiones} conexiones` : undefined],
        ["Redis", e.redis ? peso(e.redis.bytes) : "no responde", e.redis ? `responde en ${e.redis.ms.toLocaleString("es-CL", { maximumFractionDigits: 1 })} ms` : undefined],
        ["Máquina encendida", `hace ${hace(e.maquinaDesde)}`],
        ["Sitio arriba", `hace ${hace(e.sitio.arribaDesde)}`, `Node ${e.sitio.node}${e.sitio.version ? `, versión ${e.sitio.version.slice(0, 8)}` : ""}`],
        ["Avisos por correo", e.servicios.correo ? "configurados" : "sin configurar"],
        ["Notificaciones del navegador", e.servicios.push ? "configuradas" : "sin configurar"],
        ["IA del panel", e.servicios.ia ? "configurada" : "sin configurar"],
        ["Fuentes del blog", e.fuentes.total ? `${e.fuentes.total - e.fuentes.caidas.length} de ${e.fuentes.total} responden` : "todavía sin leer", e.fuentes.caidas.map((f) => f.nombre).join(", ") || undefined],
    ];
    return (
        <div className="space-y-10">
            <header className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h1 className="text-[clamp(28px,4vw,44px)] font-extrabold leading-tight tracking-[-0.03em] text-[var(--txt)]">Servidor</h1>
                    <p className="mt-1 max-w-[60ch] text-[var(--mut)]">La máquina donde corre el sitio, leída desde adentro. El panel no guarda llaves de la máquina ni puede ejecutar comandos en ella.</p>
                </div>
                <a href="/admin/servidor" className={BOTON_SEC}><RefreshCw className="size-4" aria-hidden="true" />Medir de nuevo</a>
            </header>

            <section aria-labelledby="revisar">
                <h2 id="revisar" className={`${TITULO} mb-2`}>Qué revisar</h2>
                <ul className="border-t border-[var(--linea)]">
                    {avisos.map((a) => (
                        <li key={a.id} className="grid grid-cols-[20px_minmax(0,1fr)] gap-x-3 border-b border-[var(--linea)] py-4 text-sm">
                            <TriangleAlert className={`mt-0.5 size-4 ${a.grave ? "text-red-400" : "text-amber-400"}`} aria-hidden="true" />
                            <div className="max-w-[72ch]"><p className="m-0 font-semibold text-[var(--txt)]">{a.titulo}</p><p className="m-0 mt-0.5 text-[var(--mut)]">{a.detalle}</p></div>
                        </li>
                    ))}
                    {!avisos.length && <li className="flex items-center gap-3 border-b border-[var(--linea)] py-4 text-sm text-[var(--txt)]"><CircleCheck className="size-4 text-emerald-400" aria-hidden="true" />Todo en orden.</li>}
                </ul>
            </section>

            <div className="grid gap-x-14 gap-y-10 lg:grid-cols-2">
                <section aria-labelledby="uso">
                    <h2 id="uso" className={`${TITULO} mb-2`}>Uso ahora</h2>
                    <ul className="border-t border-[var(--linea)]">
                        {barras.map((b) => (
                            <li key={b.t} className="border-b border-[var(--linea)] py-4 text-sm">
                                <p className="m-0 flex justify-between gap-4 text-[var(--txt)]"><span>{b.t}</span><span className="font-semibold tabular-nums">{b.v} %</span></p>
                                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--linea-2)]" aria-hidden="true"><i className={`block h-full rounded-full ${b.v >= 85 ? "bg-amber-500" : "bg-[var(--acento)]"}`} style={{ width: `${Math.max(2, b.v)}%` }} /></div>
                                <p className="m-0 mt-1.5 text-[var(--mut)]">{b.de}</p>
                            </li>
                        ))}
                    </ul>
                </section>
                <section aria-labelledby="piezas">
                    <h2 id="piezas" className={`${TITULO} mb-2`}>Piezas</h2>
                    <dl className="border-t border-[var(--linea)] text-sm">
                        {datos.map(([t, v, d]) => (
                            <div key={t} className="flex flex-wrap justify-between gap-x-6 border-b border-[var(--linea)] py-3"><dt className="text-[var(--mut)]">{t}</dt><dd className="m-0 text-right text-[var(--txt)]">{v}{d && <span className="block text-[var(--mut)]">{d}</span>}</dd></div>
                        ))}
                    </dl>
                </section>
            </div>

            {e.base && e.base.tablas.length > 0 && (
                <section aria-labelledby="tablas">
                    <h2 id="tablas" className={`${TITULO} mb-2`}>Lo que más ocupa en la base</h2>
                    <table className="w-full border-t border-[var(--linea)] text-sm">
                        <thead><tr className="text-left text-[var(--mut)]"><th scope="col" className="py-2 font-medium">Tabla</th><th scope="col" className="py-2 text-right font-medium">Filas</th><th scope="col" className="py-2 text-right font-medium">Tamaño</th></tr></thead>
                        <tbody>{e.base.tablas.map((t) => <tr key={t.nombre} className="border-t border-[var(--linea)] tabular-nums text-[var(--txt)]"><th scope="row" className="py-2.5 text-left font-normal">{t.nombre}</th><td className="text-right">{Math.max(0, t.filas).toLocaleString("es-CL")}</td><td className="text-right">{peso(t.bytes)}</td></tr>)}</tbody>
                    </table>
                </section>
            )}
        </div>
    );
}
