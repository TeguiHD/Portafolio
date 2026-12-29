import type { Flecha } from "./comparado";
export type { Flecha };

/** Cuánto subió o bajó. La frase completa la lee quien no ve la flecha. */
export const Cambio = ({ f }: { f: Flecha }) => <span className="mp-cambio" data-tono={f.tono}>{f.dif !== 0 && <svg viewBox="0 0 12 12" aria-hidden="true"><path d={f.dif > 0 ? "M6 2l5 8H1z" : "M6 10L1 2h10z"} /></svg>}<span aria-hidden="true">{f.n}</span><span className="mp-oculto">{f.dice}</span></span>;
