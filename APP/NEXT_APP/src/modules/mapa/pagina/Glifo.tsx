import { GLIFOS, type Glifo as Cual } from "./glifos";

export const Glifo = ({ de, nivel }: { de: Cual; /** El color de su alerta, si la tiene. */ nivel?: string }) => <svg viewBox="0 0 24 24" className="mp-glifo" data-de={de} data-nivel={nivel} aria-hidden="true"><path d={GLIFOS[de].d} {...("lleno" in GLIFOS[de] ? { fill: "currentColor", fillRule: "evenodd" as const } : { fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const })} /></svg>;
