import { SITIOS, trazo, INICIO, FIN } from "./datos";

/** Los seis bofedales de comparación al lado de Lagunillas, cada uno contra lo que tenía entre 1986 y 1993. */
const TOPE = 2.7, y = (v: number) => TOPE - v;
export const Otros = () => (
    <figure className="bo-otros">
        <ul>
            {SITIOS.map(({ nombre, serie }) => {
                const minimo = Math.min(...serie.filter((v) => v !== null)), anio = INICIO + serie.indexOf(minimo);
                return (
                    <li key={nombre}>
                        <b>{nombre}</b>
                        <svg viewBox={`0 0 ${FIN - INICIO} ${TOPE}`} preserveAspectRatio="none" role="img" aria-label={`${nombre}: lo más bajo fue ${Math.round(minimo * 100)} % en ${anio}`}><path className="bo-base" d={`M0 ${y(1)}H${FIN - INICIO}`} /><path d={trazo(serie, y)} /></svg>
                        <span>Lo más bajo: {Math.round(minimo * 100)}{"\u00a0"}%, {anio}</span>
                    </li>
                );
            })}
        </ul>
        <figcaption>Verde de cada año entre {INICIO} y {FIN}. La línea punteada es lo que había entre 1986 y 1993.</figcaption>
    </figure>
);
