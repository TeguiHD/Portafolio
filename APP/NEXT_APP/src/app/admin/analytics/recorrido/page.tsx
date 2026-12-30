import type { Metadata } from "next";
import { requirePagePermission } from "@/lib/page-security";
import { datosRecorrido, nombresHerramientas, rangoDe } from "@/modules/admin/visitas/datos";
import { SECCIONES, nombreHistoria, nombrePieza, nombreRuta, rato } from "@/modules/admin/visitas/nombres";
import { Barras, Cabecera, Cifras, DETALLE, Seccion, cien, numero } from "@/modules/admin/visitas/piezas";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Recorrido por el sitio" };

export default async function Recorrido({ searchParams }: { searchParams: Promise<{ dias?: string }> }) {
    await requirePagePermission("analytics.view");
    const dias = rangoDe((await searchParams).dias), [d, h] = await Promise.all([datosRecorrido(dias), nombresHerramientas()]), llego = new Map(d.tramos.map((t) => [t.clave, t.n])), fin = d.hondura.at(-1)!.n, c = d.contacto;
    const pasos: [string, number, string?][] = [["Vieron la sección", c.ven], ["Abrieron el formulario", c.abren], ["Empezaron a escribir", c.escriben], ["Lo enviaron", c.envian, c.mensajes !== c.envian ? `${numero.format(c.mensajes)} mensajes recibidos` : undefined]];
    return (
        <>
            <Cabecera titulo="Recorrido" dias={dias} ruta="/admin/analytics/recorrido">Hasta dónde llega la gente en la portada, qué toca y si termina en Contacto. Cuenta {DETALLE[dias]}.</Cabecera>
            <Cifras nombre="La portada" lista={[
                ["Veces que se abrió la portada", numero.format(d.portada)], ["La recorrieron entera", `${cien(fin, d.portada)} %`, numero.format(fin)], ["Tocaron algo en 3D", `${cien(d.con3d, d.portada)} %`, numero.format(d.con3d)], ["Tiempo en ella (mediana)", rato(d.mediana)],
            ]} />
            <div className="grid gap-x-14 gap-y-11 lg:grid-cols-2">
                <Seccion id="bajada" titulo="Bajar por la portada" nota="De cada cien veces que se abrió, en cuántas se detuvieron al menos un segundo en cada sección, y cuánto rato." className="lg:col-span-2">
                    {d.portada ? (
                        <ol className="vi-bajada">
                            {SECCIONES.map(([id, nombre]) => { const p = cien(llego.get(id) ?? 0, d.portada); return <li key={id}><span>{nombre}</span><s aria-hidden="true"><i style={{ inlineSize: `${Math.max(0.6, p)}%`, "--v": p / 100 } as React.CSSProperties} /></s><b>{p}&nbsp;%<small>{d.medianas[id] ? rato(d.medianas[id]) : "nadie"}</small></b></li>; })}
                        </ol>
                    ) : <p className="vi-vacio">Todavía no hay visitas medidas a la portada en este rango.</p>}
                </Seccion>
                <Seccion id="contacto" titulo="De ver Contacto a escribir" nota={c.copian ? `Además, ${numero.format(c.copian)} ${c.copian === 1 ? "persona copió" : "personas copiaron"} el correo.` : undefined}>
                    <Barras total={c.ven || undefined} filas={pasos.map(([nombre, n, detalle]) => ({ clave: nombre, nombre, n, detalle }))} vacio="" />
                </Seccion>
                <Seccion id="piezas" titulo="Lo que más tocan en 3D" nota="Visitas distintas que tocaron o giraron cada pieza."><Barras porciento={false} filas={d.piezas.map((f) => ({ clave: f.clave, nombre: nombrePieza(f.clave), n: f.n }))} vacio="Nadie ha tocado una pieza en este rango." /></Seccion>
                <Seccion id="llegan" titulo="Por dónde entran" nota="La primera página de cada visita."><Barras porciento={false} filas={d.llegan.map((f) => ({ clave: f.clave, nombre: nombreRuta(f.clave, h), n: f.n }))} vacio="Sin visitas en este rango." /></Seccion>
                <Seccion id="siguen" titulo="Desde la portada siguen a"><Barras porciento={false} filas={d.siguen.map((f) => ({ clave: f.clave || "fin", nombre: f.clave ? nombreRuta(f.clave, h) : "Ninguna: ahí termina la visita", n: f.n }))} vacio="Sin visitas en este rango." /></Seccion>
                <Seccion id="cuento" titulo="En la historia del pedido" className="lg:col-span-2"><Barras porciento={false} filas={d.historia.map((f) => ({ clave: f.clave, nombre: nombreHistoria(f.clave), n: f.n }))} vacio="Nadie ha usado sus botones en este rango." /></Seccion>
            </div>
        </>
    );
}
