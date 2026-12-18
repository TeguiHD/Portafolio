"use client";

import { TEMPORADAS } from "./calendario";
import { cambiarAdornos, useVigente } from "./comun";

/** En el pie, solo durante una temporada: «Adornos de Navidad — Apagar» (o «Encender»). Recuerda la elección por esta temporada. */
export function ApagarAdornos() {
    const e = useVigente();
    if (!e) return null;
    return (
        <p className="sl-adornos">
            Adornos de {TEMPORADAS[e.vigente].nombre}
            <button type="button" onClick={() => cambiarAdornos(e.vigente, !e.encendidos)}>
                {e.encendidos ? "Apagar" : "Encender"}
            </button>
        </p>
    );
}
