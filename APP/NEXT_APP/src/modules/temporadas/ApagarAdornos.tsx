"use client";

import { useEffect, useState } from "react";
import { anioDe, cuentaDelPie, TEMPORADAS, type Temporada } from "./calendario";
import { cambiarAdornos, quieto, useVigente } from "./comun";
import { encontrados, HALLAZGO, TOTAL } from "./pascua/huevitos";

/**
 * En el pie, solo durante una temporada: cuántos días faltan para el día grande («Faltan 7 días para Navidad.») y
 * «Adornos de Navidad — Apagar» (o «Encender»), que recuerda la elección por esta temporada. Con los adornos apagados,
 * solo el botón.
 */
export function ApagarAdornos() {
    const e = useVigente();
    const cuenta = useCuenta(e?.encendidos ? e.vigente : null);
    if (!e) return null;
    return (
        <>
            {cuenta && (
                <p className="sl-cuenta">
                    {cuenta}
                    {e.vigente === "anio-nuevo" && <Matasuegra />}
                </p>
            )}
            <p className="sl-adornos">
                {e.vigente === "pascua" && e.encendidos && <PistaPascua />}
                Adornos de {TEMPORADAS[e.vigente].nombre}
                <button type="button" onClick={() => cambiarAdornos(e.vigente, !e.encendidos)}>
                    {e.encendidos ? "Apagar" : "Encender"}
                </button>
            </p>
        </>
    );
}

/** La frase de la cuenta, con la fecha de Chile; se revisa cada medio minuto y al volver a la pestaña (cruza la medianoche sola). */
function useCuenta(t: Temporada | null): string | null {
    const [cuenta, setCuenta] = useState<string | null>(null);
    useEffect(() => {
        if (!t) { setCuenta(null); return; }
        const leer = () => setCuenta(cuentaDelPie(t, Date.now()));
        const volver = () => { if (!document.hidden) leer(); };
        leer();
        const id = setInterval(leer, 30_000);
        document.addEventListener("visibilitychange", volver);
        return () => { clearInterval(id); document.removeEventListener("visibilitychange", volver); };
    }, [t]);
    return cuenta;
}

const COLORES_ANIO = ["#fcd34d", "#fbbf24", "#f8fafc", "#5eead4", "#fb7185"];

/**
 * Año Nuevo: un matasuegra que lanza confeti hacia arriba desde donde está, como el de Google en sus búsquedas de Año
 * Nuevo. El confeti se descarga recién al tocarlo. Con movimiento reducido no aparece (el confeti no se lanzaría).
 */
function Matasuegra() {
    const [mover, setMover] = useState(false);
    useEffect(() => { setMover(!quieto()); }, []);
    if (!mover) return null;
    return (
        <button type="button" className="sl-matasuegra" aria-label="Lanzar confeti" title="Lanzar confeti"
            onClick={(ev) => {
                const b = ev.currentTarget.getBoundingClientRect();
                const desde = { x: (b.left + b.width / 2) / innerWidth, y: b.top / innerHeight };
                void import("./fuegos").then((m) => m.lanzarConfeti(COLORES_ANIO, desde)).catch(() => { /* sin confeti */ });
            }}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
                <path className="cono" d="M3.5 20.5 8 7.6l8.4 8.4Z" />
                <path className="cinta" d="M8.6 12.4 11.6 15.4M6.9 16.6l1.6 1.6" />
                <path className="chispa" d="M14 3.5v2.2M18.8 5.2l-1.5 1.5M20.5 10h-2.2M12.4 7.2c1-1.4 2.6-1.6 3.6-.6" />
            </svg>
        </button>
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
