import { ECLIPSES, alFilo, enLugar, type DeSol } from "./cuenta";
import { dura, enChile, enlace, fechaCorta, type Sitio } from "./texto";

/** Las ciudades que se nombran primero cuando la franja pasa por varias comunas. */
const CONOCIDAS = ["santiago", "valparaiso", "vina-del-mar", "iquique", "rancagua", "san-antonio", "coyhaique", "castro", "ovalle", "vicuna", "puerto-aysen", "puerto-natales", "torres-del-paine", "cisnes", "chaiten", "quellon", "melipilla", "pica", "pozo-almonte", "cochrane", "guaitecas", "juan-fernandez"];
export interface Grande { e: DeSol; clase: "total" | "anular"; lugares: Sitio[]; cuantas: number; mejor: { s: Sitio; ms: number } }
/** Los eclipses de Sol cuya franja toca una comuna. Las que quedan justo en el borde no se cuentan. */
export function grandes(sitios: readonly Sitio[]): Grande[] {
    const chile = sitios.filter((s) => enChile(s.grupo!)), peso = (s: Sitio) => { const i = CONOCIDAS.indexOf(s.clave); return i < 0 ? 99 : i; };
    return ECLIPSES.flatMap((e): Grande[] => {
        if (e.de === "luna" || e.tipo === "parcial") return [];
        const dentro = chile.flatMap((s) => { const v = enLugar(e, s); return v?.centro && !alFilo(e, s) ? [{ s, ms: v.centro.hasta - v.centro.desde, clase: v.clase as "total" | "anular" }] : []; }); if (!dentro.length) return [];
        const mejor = dentro.reduce((a, b) => (b.ms > a.ms ? b : a));
        return [{ e, clase: mejor.clase, cuantas: dentro.length, mejor, lugares: dentro.map((d) => d.s).sort((a, b) => peso(a) - peso(b)).slice(0, 3) }];
    });
}
const lista = new Intl.ListFormat("es-CL", { type: "conjunction" });
export function Grandes({ de }: { de: readonly Grande[] }) {
    return (
        <ol className="ec-grandes">
            {de.map(({ e, clase, lugares, cuantas, mejor }) => (
                <li key={e.clave}>
                    <a href={`#${enlace(e.clave, lugares[0]!.clave)}`}>
                        <b>{fechaCorta(e.maximo, "America/Santiago")}</b>
                        <span>{clase === "total" ? "El Sol entero" : "Anillo"}, hasta {dura(mejor.ms)}</span>
                        <span>{lista.format([...lugares.map((s) => s.nombre), ...(cuantas > lugares.length ? [`${cuantas - lugares.length} más`] : [])])}</span>
                    </a>
                </li>
            ))}
        </ol>
    );
}
