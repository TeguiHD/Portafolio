import type { CSSProperties } from "react";
import type { Indicador } from "./filas";
import { trazaDoble, trazaPerfil, type Tira as DatosTira } from "./tiras";

/** Desde dónde sube el perfil: la temperatura muestra su rango; el viento y la lluvia nacen en cero. */
const DESDE: Partial<Record<Indicador, number>> = { viento: 0, lluvia: 0 };

/** Chile acostado, de norte a sur, con lo que mide una fila. */
export function Tira({ id, tira }: { id: Indicador; tira: DatosTira | null }) {
    const doble = tira?.forma === "doble" ? trazaDoble(tira, id === "temperatura") : null;
    return (
        <span className="mp-tira" data-de={id} aria-hidden="true">
            {tira?.forma === "perfil" && <svg viewBox={`0 0 ${tira.alto.length} 100`} preserveAspectRatio="none"><path d={trazaPerfil(tira, DESDE[id])} /></svg>}
            {tira?.forma === "doble" && <svg viewBox={`0 0 ${tira.a.length} 100`} preserveAspectRatio="none"><path d={doble!.a} /><path className="mp-antes" d={doble!.b} vectorEffect="non-scaling-stroke" /></svg>}
            {tira?.forma === "rayas" && tira.rayas.map((r, i) => <i key={i} data-tono={r.tono} style={{ "--p": r.p, "--a": r.alto } as CSSProperties} />)}
        </span>
    );
}
