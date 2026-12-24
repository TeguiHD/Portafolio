import type { Metadata } from "next";
import { requirePagePermission } from "@/lib/page-security";
import { datosContenido, rangoDe, type FilaContenido } from "@/modules/admin/visitas/datos";
import { FAMILIAS, nombreRuta, rato } from "@/modules/admin/visitas/nombres";
import { Barras, Cabecera, DETALLE, Seccion, numero } from "@/modules/admin/visitas/piezas";
import { familiaDe } from "@/modules/medidas/reglas";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Contenido más visto" };
const VISIBLES = 10;

export default async function Contenido({ searchParams }: { searchParams: Promise<{ dias?: string }> }) {
    await requirePagePermission("analytics.view");
    const dias = rangoDe((await searchParams).dias), { filas, herramientas } = await datosContenido(dias);
    const de = (clave: string) => filas.filter((f) => familiaDe(f.ruta).familia === clave), otras = filas.filter((f) => ["portada", "otra"].includes(familiaDe(f.ruta).familia));
    const barras = (fs: FilaContenido[], verbo: string) => fs.map((f) => ({
        clave: f.ruta, nombre: nombreRuta(f.ruta, herramientas), n: f.personas, href: f.ruta,
        detalle: [verbo && f.uso !== null ? `${Math.round(f.uso)} de cada 100 ${verbo}` : null, f.mediana !== null ? `se quedan ${rato(f.mediana)}` : null].filter(Boolean).join(", "),
        dice: <>{numero.format(f.personas)}<i>{numero.format(f.vistas)}</i></>,
    }));
    return (
        <>
            <Cabecera titulo="Contenido" dias={dias} ruta="/admin/analytics/contenido">Qué se abre y qué se usa en {DETALLE[dias]}. A la derecha, visitas que la abrieron y veces que se abrió; el tiempo es la mediana.</Cabecera>
            <div className="grid gap-x-14 gap-y-11 lg:grid-cols-2">
                {FAMILIAS.map((x) => {
                    const fs = de(x.clave), suma = fs.reduce((a, f) => a + f.vistas, 0);
                    return (
                        <Seccion key={x.clave} id={`c-${x.clave}`} titulo={`${x.nombre}${suma ? `, ${numero.format(suma)} vistas` : ""}`}>
                            <Barras filas={barras(fs.slice(0, VISIBLES), x.verbo)} vacio="Nadie abrió ninguna en este rango." />
                            {fs.length > VISIBLES ? <details className="vi-mas"><summary>Ver las otras {fs.length - VISIBLES}</summary><Barras filas={barras(fs.slice(VISIBLES), x.verbo)} vacio="" /></details> : null}
                        </Seccion>
                    );
                })}
                <Seccion id="c-otras" titulo="Portada y otras páginas"><Barras filas={barras(otras.slice(0, 14), "")} vacio="Nadie abrió ninguna en este rango." /></Seccion>
            </div>
        </>
    );
}
