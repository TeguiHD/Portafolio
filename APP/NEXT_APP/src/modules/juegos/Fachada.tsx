"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { PERMISOS_HYPERSOMNIA, SANDBOX_HYPERSOMNIA, type Juego } from "@/lib/juegos";
import { CAPTURA } from "./datos";

/**
 * Un juego de otro origen como fachada: primero su captura y «Jugar (descarga N MB)». Recién al pulsar se monta el
 * iframe, a todo el ancho de la ventana, la página baja hasta dejarlo entero a la vista y el foco queda adentro para
 * jugar sin otro clic. Antes de eso la página no descarga nada del juego.
 *
 * Mientras la página no termina de cargar su JavaScript, «Jugar» es un enlace que abre el juego en otra pestaña, para
 * que el primer clic nunca se pierda. En un aparato solo táctil no se ofrece jugar aquí: el juego pide teclado y mouse.
 */
const SOLO_TACTIL = "(pointer: coarse) and (hover: none)";

function alCambiarPuntero(aviso: () => void) {
    const consulta = matchMedia(SOLO_TACTIL);
    consulta.addEventListener("change", aviso);
    return () => consulta.removeEventListener("change", aviso);
}
const sinSuscripcion = () => () => {};

export function Fachada({ juego }: { juego: Juego }) {
    const [jugando, setJugando] = useState(false);
    const hidratada = useSyncExternalStore(sinSuscripcion, () => true, () => false);
    const soloTactil = useSyncExternalStore(alCambiarPuntero, () => matchMedia(SOLO_TACTIL).matches, () => false);
    const caja = useRef<HTMLDivElement>(null);
    const marco = useRef<HTMLIFrameElement>(null);
    const [ancho, alto] = CAPTURA[juego.slug] ?? [1280, 720];
    const url = juego.url ?? "";
    const texto = (
        <>
            <svg width="14" height="16" viewBox="0 0 14 16" aria-hidden="true" focusable="false"><path d="M1 1.8v12.4a1 1 0 0 0 1.5.86l10.4-6.2a1 1 0 0 0 0-1.72L2.5.94A1 1 0 0 0 1 1.8Z" fill="currentColor" /></svg>
            Jugar <span className="jg-peso">(descarga {juego.pesoMB} MB)</span>
        </>
    );

    useEffect(() => {
        if (!jugando) return;
        // El foco primero y sin desplazar: si no, el navegador da un salto y después la página baja otra vez.
        marco.current?.focus({ preventScroll: true });
        const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
        caja.current?.scrollIntoView({ block: "start", behavior: quieto ? "auto" : "smooth" });
    }, [jugando]);

    let accion;
    if (!hidratada) accion = <a className="boton lleno" href={url} target="_blank" rel="noopener">{texto}</a>;
    else if (!soloTactil) accion = <button type="button" className="boton lleno" onClick={() => setJugando(true)}>{texto}</button>;

    return (
        <>
            <div ref={caja} className="jg-fachada" data-jugando={jugando || undefined} style={{ "--r": ancho / alto } as CSSProperties}>
                {jugando ? (
                    <iframe ref={marco} src={url} title={juego.nombre} sandbox={SANDBOX_HYPERSOMNIA} allow={PERMISOS_HYPERSOMNIA} />
                ) : (
                    <>
                        <img src={`/juegos/${juego.slug}.avif`} srcSet={`/juegos/${juego.slug}-640.avif 640w, /juegos/${juego.slug}-960.avif 960w, /juegos/${juego.slug}.avif 1280w`}
                            sizes="(min-width: 1240px) 1180px, 100vw" width={ancho} height={alto} fetchPriority="high" decoding="async"
                            alt={`${juego.nombre}, tal como se ve al jugar`} />
                        {accion && <div className="jg-jugar">{accion}</div>}
                    </>
                )}
            </div>
            {hidratada && soloTactil ? (
                <p className="jg-nota">
                    {juego.nombre} se juega con teclado y mouse, así que en este aparato no se carga aquí.{" "}
                    <a href={url} target="_blank" rel="noopener">Abrirlo igual en una pestaña</a>
                </p>
            ) : (
                <p className="jg-nota">
                    La interfaz del juego está en inglés.{" "}
                    <a href={url} target="_blank" rel="noopener">Abrirlo en una pestaña aparte</a>
                </p>
            )}
        </>
    );
}
