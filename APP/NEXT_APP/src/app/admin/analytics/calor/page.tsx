import type { Metadata } from "next";
import { requirePagePermission } from "@/lib/page-security";
import { CAMPO } from "@/app/admin/jobs/estilos";
import { datosCalor, nombresHerramientas, rangoDe, type Fila } from "@/modules/admin/visitas/datos";
import { EQUIPOS, nombreRuta } from "@/modules/admin/visitas/nombres";
import { Barras, Cabecera, DETALLE, Seccion, numero } from "@/modules/admin/visitas/piezas";
import { Elegir } from "@/modules/admin/visitas/Elegir";
import { MapaCalor } from "@/modules/admin/visitas/MapaCalor";
import { seMide } from "@/modules/medidas/reglas";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Mapa de calor" };
/** Un selector dicho en corto cuando no hay texto guardado: su ancla y la última etiqueta. */
const corto = (f: Fila) => (f.clave !== f.extra ? f.clave : f.clave.replace(/:nth-of-type\(\d+\)/g, "").split(">").filter((_, i, a) => i === 0 || i === a.length - 1).join(" … "));

export default async function Calor({ searchParams }: { searchParams: Promise<{ dias?: string; ruta?: string; equipo?: string }> }) {
    await requirePagePermission("analytics.view");
    const q = await searchParams, dias = rangoDe(q.dias), equipo = q.equipo && q.equipo in EQUIPOS ? q.equipo : "celular";
    const ruta = q.ruta && /^\/[\w\-/]{0,120}$/.test(q.ruta) && !q.ruta.includes("//") && seMide(q.ruta) ? q.ruta : "/", [d, h] = await Promise.all([datosCalor(dias, ruta, equipo), nombresHerramientas()]);
    const rutas = d.rutas.some((r) => r.clave === ruta) ? d.rutas : [{ clave: ruta, n: 0 }, ...d.rutas], toques = d.puntos.reduce((a, p) => a + p.n, 0);
    return (
        <>
            <Cabecera titulo="Mapa de calor" dias={dias} ruta="/admin/analytics/calor" otros={{ ruta, equipo }}>Dónde tocan en cada página. Es la página de verdad: baja por ella y los toques van con cada cosa. Cuenta {DETALLE[dias]}.</Cabecera>
            <Elegir className="vi-elegir">
                <input type="hidden" name="dias" value={dias} />
                <label>Página<select name="ruta" defaultValue={ruta} className={CAMPO}>{rutas.map((r) => <option key={r.clave} value={r.clave}>{nombreRuta(r.clave, h)} ({numero.format(r.n)})</option>)}</select></label>
                <label>Equipo<select name="equipo" defaultValue={equipo} className={CAMPO}>{Object.entries(EQUIPOS).filter(([k]) => k !== "tele").map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
            </Elegir>
            <div className="vi-calor" data-equipo={equipo}>
                <MapaCalor key={`${ruta}${equipo}`} ruta={ruta} equipo={equipo} puntos={d.puntos} nombre={nombreRuta(ruta, h)} />
                <div className="grid content-start gap-11">
                    <p className="m-0 text-[15px] text-[var(--mut)]">{toques ? `${numero.format(toques)} toques en ${numero.format(d.vistas)} ${d.vistas === 1 ? "vez" : "veces"} que se abrió.` : "Todavía no hay toques guardados de esta página en este tipo de equipo."}</p>
                    <Seccion id="tocados" titulo="Lo más tocado"><Barras porciento={false} filas={d.tocados.map((f) => ({ clave: f.extra!, nombre: corto(f), n: f.n }))} vacio="Nada todavía." /></Seccion>
                    <Seccion id="dudas" titulo="Toques que no hicieron nada" nota="Textos e imágenes que alguien tocó esperando algo. Si uno se repite, conviene que responda o que deje de parecer un botón."><Barras porciento={false} filas={d.dudas.map((f) => ({ clave: f.extra!, nombre: corto(f), n: f.n }))} vacio="Ninguno: buena señal." /></Seccion>
                </div>
            </div>
        </>
    );
}
