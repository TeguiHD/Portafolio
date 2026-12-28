import type { Metadata } from "next";
import { requirePagePermission } from "@/lib/page-security";
import { nombreLugar } from "@/lib/enlace-publicado";
import { NOVEDADES } from "@/lib/novedades";
import { SITE_URL } from "@/lib/seo/metadata";
import { datosPublicaciones, nombresHerramientas, rangoDe } from "@/modules/admin/visitas/datos";
import { nombreRuta, rato } from "@/modules/admin/visitas/nombres";
import { Cabecera, DETALLE, Seccion, numero } from "@/modules/admin/visitas/piezas";
import { Preparar } from "@/modules/admin/visitas/Preparar";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Qué trajo cada publicación" };
const PRIMERO = [{ ruta: "/", nombre: "Portada" }, { ruta: "/servicios", nombre: "Servicios" }, { ruta: "/herramientas", nombre: "Herramientas" }, { ruta: "/juegos", nombre: "Juegos" }, { ruta: "/laboratorio", nombre: "Laboratorio" }, { ruta: "/blog", nombre: "Blog" }];
const DIA = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", timeZone: "America/Santiago" });

export default async function Publicaciones({ searchParams }: { searchParams: Promise<{ dias?: string }> }) {
    await requirePagePermission("analytics.view");
    const dias = rangoDe((await searchParams).dias), [filas, herramientas] = await Promise.all([datosPublicaciones(dias), nombresHerramientas()]);
    const paginas = [...NOVEDADES.map((n) => ({ ruta: n.ruta, nombre: n.titulo })), ...PRIMERO, ...[...herramientas].map(([slug, nombre]) => ({ ruta: `/herramientas/${slug}`, nombre }))];
    return (
        <>
            <Cabecera titulo="Publicaciones" dias={dias} ruta="/admin/analytics/publicaciones">Qué trajo cada enlace que pegaste, en {DETALLE[dias]}. WhatsApp, el correo y las aplicaciones no dicen de dónde viene la visita: el enlace preparado sí.</Cabecera>
            <div className="grid gap-y-12">
                <Seccion id="p-preparar" titulo="Preparar un enlace"><Preparar sitio={SITE_URL} paginas={paginas} /></Seccion>
                <Seccion id="p-trajo" titulo="Lo que trajo cada uno">
                    {filas.length ? (
                        <div className="vi-tabla"><table>
                            <thead><tr><th scope="col">Publicación</th><th scope="col">Llegaron</th><th scope="col">Usaron algo</th><th scope="col">Vieron contacto</th><th scope="col">Se quedaron</th><th scope="col">Desde</th></tr></thead>
                            <tbody>{filas.map((f) => (
                                <tr key={`${f.fuente}-${f.nombre}`}>
                                    <th scope="row">{nombreLugar(f.fuente)}<small>{f.nombre ? `${f.nombre}, ` : ""}{nombreRuta(f.ruta, herramientas)}</small></th>
                                    <td data-de="Llegaron">{numero.format(f.visitas)}</td><td data-de="Usaron algo">{numero.format(f.usaron)}</td><td data-de="Vieron contacto">{numero.format(f.contacto)}</td><td data-de="Se quedaron">{rato(f.mediana)}</td><td data-de="Desde">{DIA.format(new Date(f.desde))}</td>
                                </tr>
                            ))}</tbody>
                        </table></div>
                    ) : <p className="vi-vacio">Nadie ha llegado por un enlace preparado en este rango.</p>}
                </Seccion>
            </div>
        </>
    );
}
