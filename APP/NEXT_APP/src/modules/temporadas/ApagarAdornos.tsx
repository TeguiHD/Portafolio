"use client";

import { useEffect, useState } from "react";
import { anioDe, TEMPORADAS } from "./calendario";
import { cambiarAdornos, useVigente } from "./comun";
import { encontrados, HALLAZGO, TOTAL } from "./pascua/huevitos";

/** En el pie, solo durante una temporada: «Adornos de Navidad — Apagar» (o «Encender»). Recuerda la elección por esta temporada. */
export function ApagarAdornos() {
    const e = useVigente();
    if (!e) return null;
    return (
        <p className="sl-adornos">
            {e.vigente === "pascua" && e.encendidos && <PistaPascua />}
            Adornos de {TEMPORADAS[e.vigente].nombre}
            <button type="button" onClick={() => cambiarAdornos(e.vigente, !e.encendidos)}>
                {e.encendidos ? "Apagar" : "Encender"}
            </button>
        </p>
    );
}

/** En Pascua, la pista de la búsqueda y cuántos huevitos lleva el visitante. */
function PistaPascua() {
    const [llevas, setLlevas] = useState<number | null>(null);
    useEffect(() => {
        const contar = () => setLlevas(encontrados(anioDe()).length);
        contar();
        addEventListener(HALLAZGO, contar);
        return () => removeEventListener(HALLAZGO, contar);
    }, []);
    if (llevas === null) return null;
    return (
        <span className="sl-pista">
            {llevas >= TOTAL ? "Encontraste los cinco huevitos de este año." : `Hay cinco huevitos escondidos en el sitio. Llevas ${llevas}.`}
        </span>
    );
}
