import { Fragment } from "react";
import { diceLuz, type Luz } from "../../pais/luz";
import type { AvisoViaje, ViajePais } from "../../pais/viaje";

const CDC = "https://wwwnc.cdc.gov/travel/notices", EMBER = "https://ourworldindata.org/grapher/share-elec-by-source";
const Avisos = ({ l }: { l: readonly AvisoViaje[] }) => l.map((a, i) => <Fragment key={a.enlace}>{i ? (i === l.length - 1 ? " y " : ", ") : ""}<a href={a.enlace} target="_blank" rel="noopener noreferrer">{a.que}</a>{a.parte ? " en una parte del país" : ""}</Fragment>);

/** Lo que no es de esta hora: los avisos de salud para quien viaja y con qué se hace la electricidad. */
export function DelPais({ iso, viaje, luz }: { iso: string; viaje: (ViajePais & { casiTodos: string[] }) | undefined; luz: Luz | null }) {
    const l = viaje?.avisos ?? [], no = l.filter((a) => a.nivel > 2), otros = l.filter((a) => a.nivel < 3);
    return <>
        {viaje && viaje.estado !== "sin-dato" && iso !== "US" && <p><b>Si viajas:</b> {!l.length && <>el <a href={CDC} target="_blank" rel="noopener noreferrer">CDC de Estados Unidos</a> no tiene un aviso de salud para este país.</>}
            {no.length > 0 && <>el CDC de Estados Unidos pide no ir por <Avisos l={no} />. </>}
            {otros.length > 0 && <>{no.length ? "También avisa" : "el CDC de Estados Unidos avisa"} de <Avisos l={otros} />. </>}
            {l.length > 0 && "No reemplaza a tu médico."}{viaje.casiTodos.length > 0 && ` El aviso de ${viaje.casiTodos.join(" y ")} es para casi todo el mundo.`}</p>}
        {luz && <p><b>Su electricidad en {luz.anio}:</b> {diceLuz(luz).replace(/^\p{Lu}/u, (c) => c.toLowerCase())}, según <a href={EMBER} target="_blank" rel="noopener noreferrer">Ember</a>.</p>}
    </>;
}
