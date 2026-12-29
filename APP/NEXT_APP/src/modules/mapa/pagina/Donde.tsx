"use client";

import type { Pais } from "./planeta/paises";

/** Los que comparten frontera con Chile van primero. */
const VECINOS = ["AR", "BO", "PE"];
export const CHILE = "CL", MUNDO = "mundo";

/** Qué parte del mundo se mira. Es el selector del propio equipo: se escribe el nombre y llega. */
export function Donde({ paises, vale, alElegir }: { /** Null mientras baja la lista. */ paises: readonly Pais[] | null; vale: string; alElegir: (v: string) => void }) {
    const opcion = (x: Pais) => <option key={x.iso} value={x.iso}>{x.n}</option>;
    const nombre = vale === CHILE ? "Chile" : vale === MUNDO ? "el mundo" : (paises?.find((x) => x.iso === vale)?.n ?? "…");
    return (
        <span className="mp-pais" data-n={nombre}>
            <select aria-label="Qué lugar ver" value={vale} onChange={(e) => alElegir(e.target.value)}>
                <option value={CHILE}>Chile</option>
                <option value={MUNDO}>el mundo</option>
                {paises && <><optgroup label="Vecinos">{paises.filter((x) => VECINOS.includes(x.iso)).map(opcion)}</optgroup><optgroup label="Más países">{paises.filter((x) => !VECINOS.includes(x.iso)).map(opcion)}</optgroup></>}
                {!paises && vale !== CHILE && vale !== MUNDO && <option value={vale}>…</option>}
            </select>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </span>
    );
}
