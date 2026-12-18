"use client";

import { useEffect, useState, type ComponentType } from "react";
import type { Temporada } from "./calendario";
import { enReposo, useTemporada } from "./comun";

/**
 * Cada temporada es un módulo aparte (con su CSS): se descarga solo en sus días y cuando la página ya cargó.
 * Fuera de temporada este componente no pide nada.
 */
const MODULOS: Partial<Record<Temporada, () => Promise<{ default: ComponentType }>>> = {
    navidad: () => import("./navidad/Navidad"),
    "anio-nuevo": () => import("./anio-nuevo/AnioNuevo"),
    "san-valentin": () => import("./san-valentin/SanValentin"),
    pascua: () => import("./pascua/Pascua"),
    "fiestas-patrias": () => import("./fiestas-patrias/FiestasPatrias"),
    halloween: () => import("./halloween/Halloween"),
};

export function Adornos() {
    const t = useTemporada();
    const [Modulo, setModulo] = useState<{ t: Temporada; C: ComponentType } | null>(null);

    useEffect(() => {
        const cargar = t ? MODULOS[t] : undefined;
        if (!t || !cargar) return;
        let vigente = true;
        const cancelar = enReposo(() => {
            void cargar().then((m) => { if (vigente) setModulo({ t, C: m.default }); }).catch(() => { /* sin adornos: el sitio sigue igual */ });
        });
        return () => { vigente = false; cancelar(); };
    }, [t]);

    if (!t || !Modulo || Modulo.t !== t) return null;
    return <div className="adornos" data-temporada={t}><Modulo.C /></div>;
}
