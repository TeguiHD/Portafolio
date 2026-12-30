import { eclipse } from "./cuenta";
import { deCadaDiez, dura, enChile, GRUPOS, hora, type Sitio } from "./texto";

const cien = (x: number) => Math.round(x * 100);
/** Todas las comunas y las ciudades vecinas, plegadas por región. Cada nombre abre ese lugar en el visor de arriba. */
export function Lugares({ sitios }: { sitios: readonly Sitio[] }) {
    return (
        <div className="ec-grupos">
            {GRUPOS.map(([g, nombre]) => {
                const filas = sitios.filter((s) => s.grupo === g).map((s) => ({ s, e: eclipse(s)! })), t = filas.map((f) => cien(f.e.vista.tapado)), menos = Math.min(...t), mas = Math.max(...t), anillos = filas.filter((f) => f.e.anillo).length;
                return (
                    <details key={g}>
                        <summary>{nombre}<span>{menos === mas ? menos : `${menos} a ${mas}`}&nbsp;%{anillos ? `, anillo en ${anillos}` : ""}</span></summary>
                        <div className="ec-tabla" role="region" aria-label={`El eclipse en ${nombre}`} tabIndex={0}>
                            <table>
                                <thead><tr><th scope="col">{enChile(g) ? "Comuna" : "Ciudad"}</th><th scope="col">Empieza</th><th scope="col">Máximo</th><th scope="col">Termina</th><th scope="col">Tapado</th>{anillos ? <th scope="col">Anillo</th> : null}<th scope="col">Días con sol</th></tr></thead>
                                <tbody>{filas.map(({ s, e }) => <tr key={s.clave}><th scope="row"><a href={`#${s.clave}`}>{s.nombre}</a></th><td>{hora(e.empieza, s.resta)}</td><td>{hora(e.maximo, s.resta)}</td><td>{hora(e.termina, s.resta)}</td><td>{cien(e.vista.tapado)}&nbsp;%</td>{anillos ? <td>{e.anillo ? dura(e.anillo.hasta - e.anillo.desde) : "No"}</td> : null}<td>{s.conSol === null ? "Sin dato" : deCadaDiez(s.conSol)}</td></tr>)}</tbody>
                            </table>
                        </div>
                    </details>
                );
            })}
        </div>
    );
}
