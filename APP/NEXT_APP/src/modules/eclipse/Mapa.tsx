import mapa from "./datos/mapa.json";
import type { Sitio } from "./texto";

/** Dónde va el nombre respecto del punto, para que no se monte en otro ni se salga del mapa. Los demás van a la derecha. */
const LADOS: Readonly<Record<string, readonly [x: number, y: number, ancla: "start" | "middle" | "end"]>> = { "Punta del Este": [8, 46, "end"], "Buenos Aires": [-14, 8, "end"], "Bahía Blanca": [-14, 8, "end"], "Mar del Plata": [10, -20, "middle"], Castro: [-14, 8, "end"], Quellón: [-14, 8, "end"] };
/** Los que se callan en un teléfono: ahí no caben. */
const MENORES = new Set(["Concepción", "Temuco", "Quellón", "Coyhaique", "Viedma"]);
/** La franja del anillo entre el Pacífico y el Atlántico. Lo arma `scripts/eclipse/mapa.mts`. */
export function Mapa({ sitios }: { sitios: readonly Sitio[] }) {
    return (
        <svg className="ec-mapa" viewBox={`0 0 ${mapa.ancho} ${mapa.alto}`} role="group" aria-label="Mapa de la franja del anillo, desde Chiloé hasta Punta del Este">
            <path className="ec-vecinos" d={mapa.vecinos} /><path className="ec-chile" d={mapa.chile} />
            <path className="ec-franja" d={mapa.franja} /><path className="ec-centro" d={mapa.centro} />
            {mapa.lineas.map(([, d], i) => <path key={i} className="ec-linea" d={d as string} />)}
            <g className="ec-porcentajes" aria-hidden="true"><text x="968" y="478">80&nbsp;%</text><text x="968" y="628">70&nbsp;%</text><text x="430" y="30">70&nbsp;%</text><text x="640" y="50">80&nbsp;%</text></g>
            {sitios.map((s) => { const x = Math.round((s.lo - mapa.oeste) * mapa.ex), y = Math.round((mapa.norte - s.la) * mapa.ey), [dx, dy, ancla] = LADOS[s.nombre] ?? [14, 8, "start"]; return <a key={s.clave} href={`#${s.clave}`} data-menor={MENORES.has(s.nombre) || undefined}><circle cx={x} cy={y} r="22" className="ec-toque" /><circle cx={x} cy={y} r="6" /><text x={x + dx} y={y + dy} textAnchor={ancla}>{s.nombre}</text></a>; })}
        </svg>
    );
}
