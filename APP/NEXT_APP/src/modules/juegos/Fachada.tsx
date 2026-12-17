"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { PERMISOS_HYPERSOMNIA, SANDBOX_HYPERSOMNIA, type Juego } from "@/lib/juegos";
import { CAPTURA } from "./datos";

/**
 * El juego como fachada: primero su captura y «Jugar (descarga N MB)». Recién al pulsar se monta el iframe de
 * juegos.devnico.cl, con el foco adentro para jugar sin otro clic. Antes de eso la página no descarga nada del juego.
 *
 * En un teléfono la caja es demasiado chica para jugar, y el juego en su propia página ya sabe pedir que se gire el
 * teléfono, ponerse a pantalla completa u ocupar toda la ventana (iPhone): ahí «Jugar» es un enlace a esa página. También
 * lo es mientras la página no termina de cargar su JavaScript, para que el primer toque nunca se pierda.
 */
const TELEFONO = "(pointer: coarse) and (max-width: 760px), (pointer: coarse) and (max-height: 500px)";

function alCambiarPantalla(aviso: () => void) {
    const consulta = matchMedia(TELEFONO);
    consulta.addEventListener("change", aviso);
    return () => consulta.removeEventListener("change", aviso);
}

export function Fachada({ juego }: { juego: Juego }) {
    const [jugando, setJugando] = useState(false);
    const enCaja = useSyncExternalStore(alCambiarPantalla, () => !matchMedia(TELEFONO).matches, () => false);
    const marco = useRef<HTMLIFrameElement>(null);
    const [ancho, alto] = CAPTURA[juego.slug] ?? [1280, 800];
    const texto = (
        <>
            <svg width="14" height="16" viewBox="0 0 14 16" aria-hidden="true" focusable="false"><path d="M1 1.8v12.4a1 1 0 0 0 1.5.86l10.4-6.2a1 1 0 0 0 0-1.72L2.5.94A1 1 0 0 0 1 1.8Z" fill="currentColor" /></svg>
            Jugar <span className="jg-peso">(descarga {juego.pesoMB} MB)</span>
        </>
    );

    useEffect(() => {
        if (jugando) marco.current?.focus();
    }, [jugando]);

    return (
        <div className="jg-fachada" style={{ "--r": ancho / alto } as CSSProperties}>
            {jugando ? (
                <iframe ref={marco} src={juego.url} title={juego.nombre} sandbox={SANDBOX_HYPERSOMNIA} allow={PERMISOS_HYPERSOMNIA} />
            ) : (
                <>
                    <img src={`/juegos/${juego.slug}.avif`} srcSet={`/juegos/${juego.slug}-640.avif 640w, /juegos/${juego.slug}-960.avif 960w, /juegos/${juego.slug}.avif 1280w`}
                        sizes="(min-width: 1240px) 1180px, 100vw" width={ancho} height={alto} fetchPriority="high" decoding="async"
                        alt={`${juego.nombre} en español, tal como se ve al empezar`} />
                    <div className="jg-jugar">
                        {enCaja
                            ? <button type="button" className="boton lleno" onClick={() => setJugando(true)}>{texto}</button>
                            : <a className="boton lleno" href={juego.url}>{texto}</a>}
                    </div>
                </>
            )}
        </div>
    );
}
