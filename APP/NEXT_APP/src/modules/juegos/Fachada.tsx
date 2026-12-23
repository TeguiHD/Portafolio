"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { PERMISOS_HYPERSOMNIA, SANDBOX_HYPERSOMNIA, type Juego } from "@/lib/juegos";
import { BarraJuego, BotonAgrandar, llenar } from "./comun/inmersion";
import { CAPTURA } from "./datos";
import { useSoloTactil } from "./tactil";

/**
 * Un juego de otro origen como fachada: primero su captura y «Jugar (descarga N MB)». Recién al pulsar se monta el
 * iframe, la caja crece hasta llenar la ventana y el foco queda adentro para jugar sin otro clic. Antes de eso la página no descarga nada del juego.
 *
 * Mientras la página no termina de cargar su JavaScript, «Jugar» es un enlace que abre el juego en otra pestaña, para
 * que el primer clic nunca se pierda. En un aparato solo táctil no se ofrece jugar aquí: el juego pide teclado y mouse.
 */
const sinSuscripcion = () => () => {};

export function Fachada({ juego }: { juego: Juego }) {
    const [jugando, setJugando] = useState(false), [llena, setLlena] = useState(false);
    const hidratada = useSyncExternalStore(sinSuscripcion, () => true, () => false);
    const soloTactil = useSoloTactil();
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
        if (jugando) marco.current?.focus({ preventScroll: true });
    }, [jugando, llena]);
    // El iframe no se mueve de lugar en el documento: al agrandar o achicar, la partida sigue.
    const volver = useRef(() => {});
    const agrandar = useCallback((si: boolean) => { if (caja.current) llenar(caja.current, si, {
        alCambiar: () => { setJugando(true); setLlena(si); }, alVolver: () => volver.current(),
        // El marco es más alto que la captura que había: al volver, la página baja hasta dejarlo entero, con su nota abajo.
        medir: () => { if (!si) caja.current?.scrollIntoView({ block: "start", behavior: "instant" }); },
    }); }, []);
    useEffect(() => { volver.current = () => agrandar(false); }, [agrandar]);

    let accion;
    if (!hidratada) accion = <a className="boton lleno" href={url} target="_blank" rel="noopener">{texto}</a>;
    else if (!soloTactil) accion = <button type="button" className="boton lleno" onClick={() => agrandar(true)}>{texto}</button>;

    return (
        <>
            <div ref={caja} className="jg-fachada" data-jugando={jugando || undefined} style={{ "--r": ancho / alto } as CSSProperties}>
                <BarraJuego nombre={juego.nombre} llena={llena} alSalir={() => agrandar(false)} />
                {jugando ? (
                    <iframe key="juego" ref={marco} src={url} title={juego.nombre} sandbox={SANDBOX_HYPERSOMNIA} allow={PERMISOS_HYPERSOMNIA} />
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
                    {jugando ? <BotonAgrandar llena={llena} alEntrar={() => agrandar(true)} /> : null}
                    La interfaz del juego está en inglés.{" "}
                    <a href={url} target="_blank" rel="noopener">Abrirlo en una pestaña aparte</a>
                </p>
            )}
        </>
    );
}
