"use client";

import { createElement, useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { alPermitir, diceRadio, haceCuanto, pasosParaPermitir, ubica, type Motivo, type Punto, type Ubicacion } from "@/lib/ubicacion";
import "./ubicame.css";

/** Con un radio mayor no se sabe ni la comuna: no sirve para decir qué queda cerca. */
export const LEJOS_M = 5000;
/** Hasta aquí se sabe en qué calle está; más allá, solo en qué sector. */
export const CERCA_M = 100;

/** Pedir la ubicación desde un botón. Entrega cada lectura, también las que la afinan. */
export function useUbicacion(alUbicar: (p: Punto) => void) {
    const [u, setU] = useState<Ubicacion | null>(null), para = useRef(() => {}), otraVez = useRef(false), llega = useEffectEvent(alUbicar), punto = u?.e === "lista" ? u.p : null;
    const pide = useCallback(() => { para.current(); para.current = ubica(setU, undefined, undefined, undefined, otraVez.current ? 0 : undefined); }, []), olvida = useCallback(() => { para.current(); setU(null); }, []);
    useEffect(() => () => para.current(), []);
    useEffect(() => { if (punto) { otraVez.current = true; llega(punto); } }, [punto]);
    const bloqueada = u?.e === "falla" && u.por === "bloqueada";
    useEffect(() => (bloqueada ? alPermitir(pide) : undefined), [bloqueada, pide]);
    return { u, pide, olvida };
}

/** Una línea con lo que está pasando. */
export function diceUbicacion(u: Ubicacion | null): string {
    if (!u || u.e === "falla") return "";
    if (u.e === "pidiendo") return `${u.permiso ? "El navegador te pregunta si la permites." : "Buscando dónde estás…"}${u.tarda ? " Si no aparece, escribe tu comuna." : ""}`;
    const hace = haceCuanto(u.p.cuando);
    return `Ubicación ${u.p.m > LEJOS_M ? "muy aproximada" : u.p.m > CERCA_M ? "aproximada" : "lista"}, con un error de unos ${diceRadio(u.p.m)}.${hace ? ` Es de ${hace}.` : ""}`;
}

const FALLAS: Record<Motivo, string> = {
    bloqueada: "La ubicación está bloqueada para este sitio.",
    "sin-permiso": "Sin tu permiso no se puede saber dónde estás.",
    apagada: "El equipo no entrega la ubicación: puede estar apagada o bloqueada para este sitio.",
    demora: "El equipo no alcanzó a ubicarse.",
    "sin-soporte": "Este navegador no entrega la ubicación.",
};

/** Por qué no se pudo y cómo seguir. `otra`: la salida que no necesita la ubicación. */
export function SinUbicacion({ u, pide, olvida, otra }: { u: Ubicacion | null; pide: () => void; olvida: () => void; otra: string }) {
    const por = u?.e === "falla" ? u.por : null, conNativo = por === "bloqueada" && "HTMLGeolocationElement" in window;
    return (
        <>
            <p className="ub-voz" role="status">{por && `${FALLAS[por]} ${otra}`}</p>
            {por && (
                <div className="ub-falla">
                    <p>{FALLAS[por]} {(por === "bloqueada" || por === "apagada") && !conNativo ? pasosParaPermitir(navigator.userAgent) : ""} {otra}</p>
                    <div>
                        {conNativo ? <ControlNativo pide={pide} /> : por !== "sin-soporte" && <button type="button" className="boton linea" onClick={pide}>Volver a intentar</button>}
                        <button type="button" className="boton linea" onClick={olvida}>Cerrar</button>
                    </div>
                </div>
            )}
        </>
    );
}

/** El control del navegador (Chrome 144 y los suyos): es el único que puede levantar un bloqueo sin mandar a la persona a los ajustes. */
function ControlNativo({ pide }: { pide: () => void }) {
    const g = useRef<HTMLElement>(null);
    useEffect(() => { const e = g.current; e?.addEventListener("location", pide); return () => e?.removeEventListener("location", pide); }, [pide]);
    return createElement("geolocation", { ref: g, lang: "es", className: "ub-nativo" });
}
