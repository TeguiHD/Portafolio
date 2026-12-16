"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { PERMISOS_JUEGO, SANDBOX_JUEGO, type Juego } from "@/lib/juegos";
import { CAPTURA } from "./datos";

/**
 * El juego como fachada: primero su captura y «Jugar (descarga N MB)». Recién al pulsar se monta el iframe de
 * juegos.devnico.cl, con el foco adentro para jugar sin otro clic. Antes de eso la página no descarga nada del juego.
 */
export function Fachada({ juego }: { juego: Juego }) {
    const [jugando, setJugando] = useState(false);
    const marco = useRef<HTMLIFrameElement>(null);
    const [ancho, alto] = CAPTURA[juego.slug];

    useEffect(() => {
        if (jugando) marco.current?.focus();
    }, [jugando]);

    return (
        <div className="jg-fachada" style={{ "--r": ancho / alto } as CSSProperties}>
            {jugando ? (
                <iframe ref={marco} src={juego.url} title={juego.nombre} sandbox={SANDBOX_JUEGO} allow={PERMISOS_JUEGO} />
            ) : (
                <>
                    <img src={`/juegos/${juego.slug}.avif`} srcSet={`/juegos/${juego.slug}-640.avif 640w, /juegos/${juego.slug}.avif 1280w`}
                        sizes="(min-width: 1240px) 1180px, 100vw" width={ancho} height={alto} fetchPriority="high" decoding="async"
                        alt={`${juego.nombre} en español, tal como se ve al empezar`} />
                    <div className="jg-jugar">
                        <button type="button" className="boton lleno" onClick={() => setJugando(true)}>
                            <svg width="14" height="16" viewBox="0 0 14 16" aria-hidden="true" focusable="false"><path d="M1 1.8v12.4a1 1 0 0 0 1.5.86l10.4-6.2a1 1 0 0 0 0-1.72L2.5.94A1 1 0 0 0 1 1.8Z" fill="currentColor" /></svg>
                            Jugar <span className="jg-peso">(descarga {juego.pesoMB} MB)</span>
                        </button>
                    </div>
                </>
            )}
        </div>
    );
}
