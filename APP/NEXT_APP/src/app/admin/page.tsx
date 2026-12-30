import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { faltaDosPasos } from "@/lib/politica-acceso.server";
import { verifyAnyRole } from "@/lib/auth/dal";
import { getUserEffectivePermissions } from "@/lib/permission-check";
import { canOpenAdminDashboard, resolveAdminLandingPath } from "@/lib/admin-landing";
import { fijados } from "@/modules/admin/apuntes/datos.server";
import { nombrar } from "@/modules/admin/apuntes/texto";
import { pendientes, cifras } from "@/modules/admin/hoy/datos";
import { resumen } from "@/modules/admin/hoy/orden";
import { ACCIONES } from "@/modules/admin/armazon/navegacion";
import { Servidor } from "@/modules/admin/hoy/Servidor";
import { Curva } from "@/modules/admin/hoy/Curva";
import "@/modules/admin/hoy/hoy.css";

// Force dynamic rendering - this page requires authentication
export const dynamic = 'force-dynamic';

/** Lo que más se hace, a un toque desde «Hoy». El resto está en el buscador. */
const A_MANO = ["/admin/cotizaciones?nueva=1", "/admin/gestion-comercial/pagos?registrar=1", "/admin/finance/transactions/new", "/admin/jobs/portales"];
const numero = new Intl.NumberFormat("es-CL");
export default async function Hoy() {
    const session = await verifyAnyRole();
    if (await faltaDosPasos(session.user.mfaEnabled)) redirect("/admin/profile");

    const permisos = await getUserEffectivePermissions(session.user.id, session.user.role);
    if (!(canOpenAdminDashboard(session.user.role) && permisos.has("dashboard.view"))) {
        const destino = resolveAdminLandingPath(session.user.role, permisos);
        redirect(destino === "/admin" ? "/unauthorized" : destino);
    }

    const [{ lista, cuenta }, numeros, aMano] = await Promise.all([
        pendientes(session.user.id, permisos),
        cifras(session.user.id, permisos),
        permisos.has("notes.own") ? fijados(session.user.id) : [],
    ]);
    const acciones = ACCIONES.filter((a) => A_MANO.includes(a.href) && permisos.has(a.permiso));
    const fecha = new Intl.DateTimeFormat("es-CL", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Santiago" }).format(new Date());

    return (
        <div className="hoy">
            <header className="hoy-cab">
                <p className="hoy-fecha">{fecha}</p>
                <h1>Hoy.</h1>
                <p className="hoy-resumen">{resumen(cuenta)}</p>
                {acciones.length ? (
                    <nav className="hoy-acciones" aria-label="Accesos directos">
                        {acciones.map(({ nombre, href, icono: Icono }) => <Link key={href} href={href}><Icono size={17} aria-hidden="true" />{nombre}</Link>)}
                    </nav>
                ) : null}
            </header>

            {numeros ? (
                <dl className="hoy-cifras" aria-label="Últimos 30 días">
                    {numeros.cifras.map((c) => (
                        <div key={c.etiqueta}>
                            <dt>{c.etiqueta}</dt>
                            <dd>{numero.format(c.valor)}{c.cambio !== undefined ? <small data-baja={c.cambio < 0 ? "" : undefined}>{c.cambio > 0 ? "+" : ""}{c.cambio}&nbsp;%</small> : null}</dd>
                        </div>
                    ))}
                </dl>
            ) : null}

            <div className="hoy-rejilla">
                <section aria-labelledby="hoy-pendientes">
                    <h2 id="hoy-pendientes">Lo que espera por ti <small>{lista.length}</small></h2>
                    {lista.length ? (
                        <ul className="hoy-lista">
                            {lista.map((p) => (
                                <li key={`${p.href}-${p.titulo}`}>
                                    <Link href={p.href} data-tono={p.tono}>
                                        <i aria-hidden="true" />
                                        <b>{p.titulo}</b>
                                        <span>{p.detalle}</span>
                                        <em aria-hidden="true">{p.accion} →</em>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    ) : <p className="hoy-vacio">Nada pendiente: ni propuestas, mensajes, cobros, entrevistas o cuentas por pagar.</p>}
                </section>
                <div className="hoy-lado">
                    {aMano.length ? (
                        <section aria-labelledby="hoy-apuntes">
                            <h2 id="hoy-apuntes">Apuntes fijados</h2>
                            <ul className="hoy-apuntes">
                                {aMano.map((a) => {
                                    const detalle = a.reservado ? "Reservado" : a.porHacer ? `${a.porHacer} ${a.porHacer === 1 ? "tarea" : "tareas"} por hacer` : a.titulo ? a.extracto : "";
                                    return <li key={a.id}><Link href={`/admin/apuntes?ver=${a.id}`}><b>{nombrar({ titulo: a.titulo, texto: a.extracto, url: a.url })}</b>{detalle ? <span>{detalle}</span> : null}</Link></li>;
                                })}
                            </ul>
                        </section>
                    ) : null}
                    {session.user.role === "SUPERADMIN" ? <Suspense fallback={<p className="hoy-suave" role="status">Leyendo el estado del servidor…</p>}><Servidor /></Suspense> : null}
                    {numeros ? <Curva dias={numeros.dias} /> : null}
                </div>
            </div>
        </div>
    );
}
