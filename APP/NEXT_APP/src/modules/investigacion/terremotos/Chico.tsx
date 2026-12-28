import { avisos, CURVAS, FIN, GRANDES, perfil, TOPE } from "./alarma";

/** Para la portada de investigación y el blog: 41 años de Santiago a Angol, con la alarma puesta en 5. */
const Z = 3, x = (t: number) => (504 * Math.max(0, t)) / FIN;
export const TerremotosChico = () => (
    <svg className="te-chica" viewBox="0 0 504 220" aria-hidden="true">
        <g transform="translate(0 20) scale(1 3.6)"><path className="te-c-perfil" d={perfil(CURVAS[Z]!)} /></g>
        {avisos(5).filter((a) => a.zona === Z).map((a) => <rect key={a.desde} data-que={a.que} x={x(a.desde)} y={176} width={Math.max(2, x(a.hasta) - x(a.desde))} height={16} />)}
        {GRANDES.filter((g) => g.zona === Z).map((g) => <path key={g.t} className="te-c-grande" d={`M${x(g.t)} 8V200`} />)}
        <path className="te-c-linea" d={`M0 ${20 + 3.6 * (TOPE - 5)}H504`} />
    </svg>
);
