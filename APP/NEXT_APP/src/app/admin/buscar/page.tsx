import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { faltaDosPasos } from "@/lib/politica-acceso.server";
import { verifyAnyRole } from "@/lib/auth/dal";
import { getUserEffectivePermissions } from "@/lib/permission-check";
import { Campo } from "@/modules/admin/buscar/Campo";
import { TIPOS, esTipo, leerConsulta, type Tipo } from "@/modules/admin/buscar/consulta";
import { ICONOS } from "@/modules/admin/buscar/iconos";
import { buscar, tiposDe } from "@/modules/admin/buscar/motor";
import { Resaltado } from "@/modules/admin/buscar/Resaltado";
import { hoyChile } from "@/modules/finance/fechas";
import "@/modules/admin/buscar/buscar.css";

export const metadata: Metadata = { title: "Buscar | Panel" };

const pesos = new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 });
const fecha = (iso: string) => new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", year: "numeric", timeZone: iso.endsWith("T00:00:00.000Z") ? "UTC" : "America/Santiago" }).format(new Date(iso));
/** Cada ejemplo sale solo si se puede ver lo que busca. */
const EJEMPLOS: [string, string, Tipo][] = [
    ["pagos de este mes", "por fecha: «hoy», «semana pasada», «noviembre», «15 de octubre»", "pago"], ["propuestas de más de 300 mil", "por monto: «entre 50 y 80 mil», «hasta 1 millón», «$39.750»", "propuesta"],
    ["#ideas", "los apuntes con esa etiqueta", "apunte"], ["\"mantención mensual\"", "entre comillas, las palabras tal cual y juntas", "contrato"], ["movimientos de ayer", "de tus finanzas personales", "movimiento"],
];

export default async function BuscarPage({ searchParams }: { searchParams: Promise<{ q?: string | string[]; en?: string | string[] }> }) {
    const s = await verifyAnyRole(); if (await faltaDosPasos(s.user.mfaEnabled)) redirect("/admin/profile");
    const p = await searchParams, uno = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v) ?? "";
    const q = uno(p.q).trim().slice(0, 160), pedido = uno(p.en), en = esTipo(pedido) ? pedido : null;
    const permisos = await getUserEffectivePermissions(s.user.id, s.user.role), consulta = leerConsulta(q, hoyChile());
    const r = q.length >= 2 ? await buscar({ userId: s.user.id, role: s.user.role, permisos, consulta, porTipo: en ? 100 : 8 }) : null;
    const lista = r ? r.hallazgos.filter((h) => !en || h.tipo === en) : [], hay = r ? (Object.keys(TIPOS) as Tipo[]).filter((t) => r.cuenta[t]) : [], total = hay.reduce((n, t) => n + r!.cuenta[t]!, 0);
    const conEn = (t: Tipo | null) => `/admin/buscar?${new URLSearchParams({ q, ...(t ? { en: t } : {}) })}`, puede = tiposDe(permisos);

    return (
        <div className="bu">
            <h1 className="ad-titulo">Buscar</h1>
            <Campo q={q} en={en ?? ""} />
            {!r ? (
                <section aria-labelledby="bu-como" className="bu-como">
                    <h2 id="bu-como">Se puede pedir como se dice</h2>
                    <ul>{EJEMPLOS.filter(([, , t]) => puede.includes(t)).map(([e, que]) => <li key={e}><Link href={`/admin/buscar?${new URLSearchParams({ q: e })}`}>{e}</Link><span>{que}</span></li>)}</ul>
                    <p>Busca en {puede.map((t) => TIPOS[t].toLowerCase()).join(", ")}, también dentro del texto de cada uno. No importan las tildes ni el orden de las palabras.</p>
                </section>
            ) : (
                <>
                    <p className="bu-dicho" role="status">
                        {total === 0 ? <>Nada con «{q}».{consulta.dicho.length ? " Prueba sin la fecha o el monto." : " Prueba con otras palabras."}</> : r.como === "parecido" ? <>Nada con «{q}» tal cual. Esto se le parece:</> : r.como === "alguna" ? <>Nada con todo eso junto. Esto tiene una parte:</> : `${total} ${total === 1 ? "resultado" : "resultados"}`}
                        {consulta.dicho.length ? <> <span>Se entendió: {consulta.dicho.join(", ")}.</span></> : null}
                    </p>
                    {hay.length > 1 ? (
                        <nav className="bu-tipos" aria-label="Filtrar por tipo">
                            <Link href={conEn(null)} aria-current={!en || undefined} scroll={false}>Todo <small>{total}</small></Link>
                            {hay.map((t) => <Link key={t} href={conEn(t)} aria-current={en === t || undefined} scroll={false}>{TIPOS[t]} <small>{r.cuenta[t]}</small></Link>)}
                        </nav>
                    ) : null}
                    <ul className="bu-lista">
                        {lista.map((h) => {
                            const I = ICONOS[h.tipo];
                            return (
                                <li key={`${h.tipo}-${h.id}`}>
                                    <Link href={h.href}>
                                        <I size={19} aria-hidden="true" />
                                        <span className="bu-que"><b><Resaltado texto={h.nombre} palabras={consulta.palabras} /></b>{h.detalle ? <small><Resaltado texto={h.detalle} palabras={consulta.palabras} /></small> : null}{h.trozo ? <q><Resaltado texto={h.trozo} palabras={consulta.palabras} /></q> : null}</span>
                                        <span className="bu-dato">{h.monto !== null ? <b>{pesos.format(h.monto)}</b> : null}{h.fecha ? <time dateTime={h.fecha}>{fecha(h.fecha)}</time> : null}</span>
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                    {!en && lista.length < total ? <p className="bu-mas">De cada tipo salen los mejores ocho. Elige uno arriba para verlos todos.</p> : null}
                </>
            )}
        </div>
    );
}
