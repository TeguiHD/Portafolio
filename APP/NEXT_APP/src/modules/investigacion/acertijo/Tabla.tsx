import { Fragment } from "react";
import { TABLA } from "./tabla";

/** El cruce más corto para cada número de parejas y tamaño de bote, o «no se puede». Marca la versión que usó Apple. */
const K = [2, 3, 4, 5];
const deApple = (n: number, k: number) => (n <= 3 ? k === 2 : k === 3);
export function TablaAcertijo() {
    const filas = [...new Set(TABLA.map((f) => f.n))];
    return (
        <>
        {/* La leyenda va fuera del marco que se desplaza: dentro, en un teléfono, quedaba cortada. */}
        <p className="ac-tabla-nota" aria-hidden="true">Cruces mínimos según cuántos caben en el bote. Marcada, la versión de Apple para cada número de parejas.</p>
        <div className="ac-tabla-marco" tabIndex={0} role="region" aria-label="Tabla de cruces mínimos">
            <table className="ac-tabla">
                <caption className="ia-oculto">Cruces mínimos según cuántos caben en el bote. Marcada, la versión de Apple para cada número de parejas.</caption>
                <thead><tr><th scope="col">Parejas</th>{K.map((k) => <th key={k} scope="col"><span className="ac-largo">Bote para</span><span className="ac-corto">bote</span> {k}</th>)}</tr></thead>
                <tbody>
                    {filas.map((n) => (
                        <tr key={n}>
                            <th scope="row">{n}</th>
                            {K.map((k) => {
                                const c = TABLA.find((f) => f.n === n && f.k === k);
                                return (
                                    <Fragment key={k}>
                                        <td data-apple={deApple(n, k) || undefined} data-no={c && c.pasos === null ? "" : undefined}>
                                            {!c ? "" : c.pasos === null ? <><span className="ac-largo">no se puede</span><span className="ac-corto">no hay</span></> : c.pasos}
                                            {deApple(n, k) && <span className="ia-oculto"> (versión de Apple)</span>}
                                        </td>
                                    </Fragment>
                                );
                            })}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
        </>
    );
}
