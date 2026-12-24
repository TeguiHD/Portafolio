import type { Metadata } from "next";
import { requirePagePermission } from "@/lib/page-security";
import { nombreOrigen } from "@/lib/origen-visita";
import { datosPersonas, nombresHerramientas, rangoDe, type Fila } from "@/modules/admin/visitas/datos";
import { EQUIPOS, nombrePais, nombreRuta, rato } from "@/modules/admin/visitas/nombres";
import { Barras, Cabecera, Cifras, DETALLE, Seccion, numero } from "@/modules/admin/visitas/piezas";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Personas que visitan" };
const DIAS = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"], cuando = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Santiago" });
const conPais = (extra: string | null | undefined) => { const p = (extra ?? "").split(", "), c = p.pop() ?? ""; return [...p, c.length === 2 ? nombrePais(c) : c].filter(Boolean).join(", "); };

export default async function Personas({ searchParams }: { searchParams: Promise<{ dias?: string }> }) {
    await requirePagePermission("analytics.view");
    const dias = rangoDe((await searchParams).dias), [d, h] = await Promise.all([datosPersonas(dias), nombresHerramientas()]), mayor = Math.max(1, ...d.horas.flat());
    const lista = (fs: Fila[], nombre: (c: string) => string = (c) => c) => fs.map((f) => ({ clave: f.clave, nombre: nombre(f.clave), n: f.n }));
    return (
        <>
            <Cabecera titulo="Personas" dias={dias} ruta="/admin/analytics/personas">Quién entró al sitio en {DETALLE[dias]}. Una visita es una pestaña abierta, con todas las páginas que se vieron en ella.</Cabecera>
            <Cifras nombre="Cifras del rango" lista={[
                ["Visitas", numero.format(d.visitas)], ["Personas (huella de red)", numero.format(d.personas)], ["Páginas por visita", d.visitas ? (d.paginas / d.visitas).toLocaleString("es-CL", { maximumFractionDigits: 1 }) : "0"],
                ["Tiempo por visita (mediana)", rato(d.mediana)], ["Ya habían venido", d.vuelven === null ? "sin dato" : `${Math.round(d.vuelven)} %`],
            ]} />
            <div className="grid gap-x-14 gap-y-11 lg:grid-cols-2">
                <Seccion id="paises" titulo="País"><Barras filas={lista(d.paises, nombrePais)} total={d.visitas} vacio="Todavía no hay visitas con país." /></Seccion>
                <Seccion id="ciudades" titulo="Ciudad o comuna" nota="Es donde está inscrita la red, no la dirección de la persona: en celulares suele ser la ciudad del proveedor."><Barras filas={d.ciudades.map((f) => ({ clave: `${f.clave}${f.extra}`, nombre: f.clave, detalle: conPais(f.extra), n: f.n }))} total={d.visitas} vacio="Todavía no hay visitas con ciudad." /></Seccion>
                <Seccion id="redes" titulo="Red desde la que entran" nota="Casi siempre es el proveedor de internet. Si aparece una empresa o una universidad, alguien entró desde ahí."><Barras filas={lista(d.redes)} total={d.visitas} vacio="Todavía no hay visitas con red." /></Seccion>
                <div className="grid gap-11 content-start">
                    <Seccion id="equipos" titulo="Equipo"><Barras filas={lista(d.equipos, (c) => EQUIPOS[c] ?? c)} total={d.visitas} vacio="Sin datos." /></Seccion>
                    <Seccion id="navegadores" titulo="Navegador"><Barras filas={lista(d.navegadores)} total={d.visitas} vacio="Sin datos." /></Seccion>
                    <Seccion id="sistemas" titulo="Sistema"><Barras filas={lista(d.sistemas)} total={d.visitas} vacio="Sin datos." /></Seccion>
                </div>
                <Seccion id="horas" titulo="Cuándo entran" nota={`Visitas por día de la semana y hora de Chile. La casilla más llena tuvo ${numero.format(d.visitas ? mayor : 0)}.`} className="lg:col-span-2">
                    <div className="vi-horas" tabIndex={0} role="region" aria-label="Visitas por hora">
                        <table>
                            <colgroup><col />{Array.from({ length: 24 }, (_, h) => <col key={h} />)}</colgroup>
                            <thead><tr><th scope="col"><span className="sr-only">Día</span></th>{Array.from({ length: 24 }, (_, h) => <th key={h} scope="col"><span className={h % 3 ? "sr-only" : undefined}>{h}</span></th>)}</tr></thead>
                            <tbody>{d.horas.map((f, i) => <tr key={DIAS[i]}><th scope="row">{DIAS[i]}</th>{f.map((n, h) => <td key={h} title={`${DIAS[i]} a las ${h}: ${n}`} style={{ "--v": n ? 0.15 + 0.85 * (n / mayor) : 0 } as React.CSSProperties}><span className="sr-only">{n}</span></td>)}</tr>)}</tbody>
                        </table>
                    </div>
                </Seccion>
                <Seccion id="ultimas" titulo="Últimas visitas" nota="La dirección IP va sin su última parte y se borra a los 30 días." className="lg:col-span-2">
                    {d.ultimas.length ? (
                        <ol className="vi-visitas">
                            {d.ultimas.map((v) => (
                                <li key={v.id}>
                                    <time dateTime={v.cuando}>{cuando.format(new Date(v.cuando))}</time>
                                    <div>{[v.ciudad, v.region].filter((x, i, a) => x && a.indexOf(x) === i).join(", ") || nombrePais(v.pais)}{v.ciudad && v.pais && v.pais !== "CL" ? `, ${nombrePais(v.pais)}` : ""}<small>{[v.red, v.ip].filter(Boolean).join(", ") || "Sin datos de red"}</small><small>{[v.equipo ? EQUIPOS[v.equipo] : null, v.navegador, v.sistema].filter(Boolean).join(", ")}</small></div>
                                    <div>{v.rutas.map((r) => nombreRuta(r, h)).filter((x, i, a) => x !== a[i - 1]).join(" → ")}<small>{v.origen ? `Llegó desde ${nombreOrigen(v.origen)}` : "Entró directo"}{v.vuelve === null ? "" : v.vuelve ? ". Ya había venido" : ". Primera vez"}</small></div>
                                    <span>{v.segundos === null ? "" : rato(v.segundos)}</span>
                                </li>
                            ))}
                        </ol>
                    ) : <p className="vi-vacio">Nadie ha entrado en este rango.</p>}
                </Seccion>
            </div>
        </>
    );
}
