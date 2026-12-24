"use client";

import { useEffect, useState, type ComponentType } from "react";
import { aplicarTemporada, claveApagado, fechaDeChile, pascua, RUTAS_HUEVITOS, temporadaEn, type Temporada } from "./calendario";
import { CAMBIO, enReposo, useTemporada } from "./comun";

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

/**
 * Una pestaña puede quedar abierta días: cada minuto (y al volver a ella) se recalcula la temporada con la misma
 * función del script en línea; si cambió (del 26 al 27 de diciembre, por ejemplo), se avisa y cambian los adornos.
 */
function useCalendarioVivo() {
    useEffect(() => {
        const raiz = document.documentElement;
        const revisar = () => {
            if (document.hidden) return;
            const antes = `${raiz.dataset.temporada}|${raiz.dataset.temporadaVigente}`;
            aplicarTemporada(temporadaEn, pascua, claveApagado, fechaDeChile, RUTAS_HUEVITOS);
            if (`${raiz.dataset.temporada}|${raiz.dataset.temporadaVigente}` !== antes) dispatchEvent(new Event(CAMBIO));
        };
        const id = setInterval(revisar, 60_000);
        document.addEventListener("visibilitychange", revisar);
        return () => { clearInterval(id); document.removeEventListener("visibilitychange", revisar); };
    }, []);
}

export function Adornos() {
    useCalendarioVivo();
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
