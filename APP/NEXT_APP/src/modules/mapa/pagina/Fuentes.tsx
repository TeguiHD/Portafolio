import type { Minuto } from "../tipos";
import type { Recibido } from "./datos";
import { AIRE_ENTERA, NOMBRES, type Datos } from "./filas";
import { ORIGENES, REVISIONES, vistoDe, type Medida } from "./fuentes";
import { Glifo } from "./Glifo";
import { hace } from "./marcas";
import { mp25 } from "./pinturas";

/** Quién mide cada cosa, cada cuánto se le pregunta y de cuándo es lo último que entregó. */
export function Fuentes({ d, ahora }: { d: Datos & Recibido; ahora: Minuto }) {
    const visto = (k: Medida): string => {
        const t = vistoDe(k, d), corta = k === "aire" && !!d.aire && d.aire.estaciones.filter(mp25).length < AIRE_ENTERA;
        return t === undefined ? "" : t ? `${corta ? "incompleto, " : ""}${hace(t, ahora)}` : "sin datos";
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
