import { REPLICAS } from "./alarma";

/** Los días que siguieron al terremoto de 2010: lo que hubo y lo que el modelo esperaba cada medianoche. */
const TOPE = 180, DIAS = REPLICAS.hubo.length;
export const Replicas = () => (
    <figure className="te-replicas">
        <div role="img" aria-label={`Sismos de 4,8 o más por día desde el 27 de febrero de 2010. Hubo ${REPLICAS.hubo.join(", ")}. El modelo esperaba ${REPLICAS.esperaba.map((v) => Math.round(v)).join(", ")}.`}>
            {REPLICAS.hubo.map((v, i) => <span key={i}><i style={{ height: `${(100 * v) / TOPE}%` }}><b>{v}</b></i><em style={{ bottom: `${(100 * REPLICAS.esperaba[i]!) / TOPE}%` }} /></span>)}
        </div>
        <div className="te-fases" aria-hidden="true">{Array.from({ length: DIAS }, (_, i) => <span key={i}>{i === 0 ? "27 feb" : i === 2 ? "1 mar" : i === 11 ? "10 mar" : ""}</span>)}</div>
        <figcaption>Sismos de 4,8 o más por día. La raya es lo que el modelo esperaba la medianoche anterior.</figcaption>
    </figure>
);
