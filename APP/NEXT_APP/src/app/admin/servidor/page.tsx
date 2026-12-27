import type { Metadata } from "next";
import { CircleCheck, RefreshCw, TriangleAlert } from "lucide-react";
import { verifySuperAdmin } from "@/lib/auth/dal";
import Link from "next/link";
import { avisosDe, duracion, peso } from "@/lib/estado-servidor";
import { tituloCaida, vueltaCaida, type Caso } from "@/lib/caidas";
import { Caidas, type CaidaVista } from "@/modules/admin/servidor/Caidas";
import { EnVivo } from "@/modules/admin/visitas/EnVivo";
import { HistoriaMaquina } from "@/modules/admin/visitas/Historia";
import { historiaMaquina, maquinaAhora } from "@/services/muestras";
import { caidasAbiertas, caidasRevisadas } from "@/services/caidas";
import { estadoServidor } from "@/services/servidor";
import { BOTON_SEC, FILA_HOVER, FOCO, TITULO } from "../jobs/estilos";
import "@/modules/admin/visitas/visitas.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Servidor" };

const AVISO = "grid grid-cols-[20px_minmax(0,1fr)] gap-x-3 py-4";
const RANGOS = [[1, "Un día"], [7, "7 días"], [30, "30 días"], [90, "90 días"]] as const;

export default async function Servidor({ searchParams }: { searchParams: Promise<{ dias?: string }> }) {
    await verifySuperAdmin();
    const pedido = Number((await searchParams).dias), dias = RANGOS.some(([d]) => d === pedido) ? pedido : 1;
    const [e, vivo, tramos] = await Promise.all([estadoServidor(), maquinaAhora(), historiaMaquina(dias)]), ahora = new Date(), avisos = avisosDe(e, ahora), hace = (d: Date) => duracion(ahora.getTime() - d.getTime());
    // Después de estadoServidor(), que ya pasó lo nuevo a la base.
    const [abiertas, revisadas] = await Promise.all([caidasAbiertas(), caidasRevisadas()]).catch(() => [[], []] as [[], []]);
    const ver = (c: Pick<Caso, "pieza" | "que" | "veces" | "mal" | "vuelve" | "inicio"> & { id: string }): CaidaVista => ({ id: c.id, titulo: tituloCaida(c), vuelta: vueltaCaida(c), cuando: `hace ${hace(c.inicio)}`, iso: c.inicio.toISOString() });
    const datos: [string, string, string?][] = [
        ["Último respaldo", e.respaldo ? `hace ${hace(e.respaldo.fecha)}` : "sin registro", e.respaldo ? peso(e.respaldo.bytes) : undefined],
        ...(e.copiaFuera ? [["Copia fuera del servidor", e.copiaFuera.ultima ? `hace ${hace(e.copiaFuera.ultima)}` : "nunca ha salido", e.copiaFuera.bien ? undefined : "la última no salió"] as [string, string, string?]] : []),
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
                    <h1 className="ad-titulo">Servidor</h1>
                    <p className="mt-1 max-w-[60ch] text-[var(--mut)]">La máquina donde corre el sitio, leída desde adentro. El panel no guarda llaves de la máquina ni puede ejecutar comandos en ella.</p>
                </div>
                <a href="/admin/servidor" className={BOTON_SEC}><RefreshCw className="size-4" aria-hidden="true" />Leer todo de nuevo</a>
            </header>

            <EnVivo inicial={vivo} />

            <section aria-labelledby="revisar">
                <h2 id="revisar" className={`${TITULO} mb-2`}>Qué revisar</h2>
                <ul className="border-t border-[var(--linea)]">
                    {avisos.map((a) => (
                        <li key={a.id} className="border-b border-[var(--linea)] text-sm">{((dentro) => a.ir ? <a href={a.ir} className={`${AVISO} ${FILA_HOVER} ${FOCO}`}>{dentro}</a> : <div className={AVISO}>{dentro}</div>)(<>
                            <TriangleAlert className={`mt-0.5 size-4 ${a.grave ? "text-red-400" : "text-amber-400"}`} aria-hidden="true" />
                            <span className="max-w-[72ch]"><b className="block font-semibold text-[var(--txt)]">{a.titulo}</b><span className="mt-0.5 block text-[var(--mut)]">{a.detalle}</span></span>
                        </>)}</li>
                    ))}
                    {!avisos.length && <li className="flex items-center gap-3 border-b border-[var(--linea)] py-4 text-sm text-[var(--txt)]"><CircleCheck className="size-4 text-emerald-400" aria-hidden="true" />Todo en orden.</li>}
                </ul>
            </section>

            <section id="caidas" aria-labelledby="caidas-t" className="scroll-mt-24">
                <h2 id="caidas-t" className={TITULO}>Caídas</h2>
                <p className="mb-3 mt-1 max-w-[72ch] text-sm text-[var(--mut)]">El reinicio automático levanta el sitio, Nginx, Redis y la conexión con Cloudflare, hasta tres veces por hora. No arregla la causa: cada caso queda abierto hasta que la escribas.</p>
                <Caidas abiertas={abiertas.map(ver)} revisadas={revisadas.map((c) => ({ ...ver({ ...c, que: c.que as Caso["que"] }), causa: c.causa, prevencion: c.prevencion }))} />
            </section>

            <section aria-labelledby="historia">
                <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
                    <h2 id="historia" className={TITULO}>Cómo ha estado</h2>
                    <nav aria-label="Rango de la historia" className="vi-rango">{RANGOS.map(([d, n]) => <Link key={d} href={`/admin/servidor?dias=${d}`} aria-current={d === dias ? "true" : undefined} scroll={false}>{n}</Link>)}</nav>
                </div>
                {tramos.length > 1 ? <HistoriaMaquina tramos={tramos} dias={dias} /> : <p className="vi-vacio border-t border-[var(--linea)]">La máquina se mide cada minuto y se guarda cada cinco. En un rato habrá una curva aquí.</p>}
            </section>

                <section aria-labelledby="piezas">
                    <h2 id="piezas" className={`${TITULO} mb-2`}>Piezas</h2>
                    <dl className="border-t border-[var(--linea)] text-sm">
                        {datos.map(([t, v, d]) => (
                            <div key={t} className="flex flex-wrap justify-between gap-x-6 border-b border-[var(--linea)] py-3"><dt className="text-[var(--mut)]">{t}</dt><dd className="m-0 text-right text-[var(--txt)]">{v}{d && <span className="block text-[var(--mut)]">{d}</span>}</dd></div>
                        ))}
                    </dl>
                </section>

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
