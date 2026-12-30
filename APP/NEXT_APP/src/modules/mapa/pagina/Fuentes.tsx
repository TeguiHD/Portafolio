import type { Minuto } from "../tipos";
import type { Recibido } from "./datos";
import { NOMBRES, type Datos } from "./filas";
import { ORIGENES, REVISIONES, type Medida } from "./fuentes";
import { Glifo } from "./Glifo";
import { hace } from "./marcas";

/** Quién mide cada cosa, cada cuánto se le pregunta y de cuándo es lo último que entregó. */
export function Fuentes({ d, ahora }: { d: Datos & Recibido; ahora: Minuto }) {
    const visto = (k: Medida): string => {
        const f = k === "medido" ? d.medido?.fuente : k === "tiempo" ? d.tiempo?.fuente : k === "fuego" ? d.hoy?.fuentes.focos : d[k]?.fuente, llego = k === "fuego" ? d.hoy : k === "medido" ? d.medido : k === "tiempo" ? d.tiempo : d[k];
        return llego === undefined ? "" : f?.visto ? hace(f.visto, ahora) : "sin datos";
    };
    return (
        <table className="mp-fuentes">
            <thead><tr><th scope="col">Dato</th><th scope="col">Quién lo mide</th><th scope="col">Se revisa</th><th scope="col">Último dato</th></tr></thead>
            <tbody>{REVISIONES.map(({ k, n, cada, glifo, origen }) => { const o = origen ?? ORIGENES[k as keyof typeof ORIGENES]; return (
                <tr key={k} data-de={glifo}>
                    <th scope="row"><Glifo de={glifo} />{n ?? NOMBRES[k as keyof typeof NOMBRES]}</th>
                    <td><a href={o.url}>{o.n}</a> <small>{o.dice}</small></td>
                    <td>cada {cada}&nbsp;min</td>
                    <td>{visto(k)}</td>
                </tr>
            ); })}</tbody>
        </table>
    );
}
