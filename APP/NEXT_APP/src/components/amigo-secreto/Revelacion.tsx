"use client";

import { useEffect, useRef, useState } from "react";
import { Globo, NARRADOR, type Especie } from "./Personaje";

/** A quién le regala quien mira: el nombre aparece solo cuando lo pide, y se puede volver a esconder. */
export function Revelacion({ destino }: { destino: { nombre: string; deseos: string; cara: { especie: Especie; color: string } } }) {
    const [abierto, setAbierto] = useState(false);
    const revelado = useRef<HTMLDivElement>(null);
    const ver = useRef<HTMLButtonElement>(null);
    const tocado = useRef(false);
    // El botón que se apretó desaparece: el foco pasa a lo que apareció (y el lector lo lee), o vuelve al botón.
    useEffect(() => {
        if (!tocado.current) return;
        (abierto ? revelado.current : ver.current)?.focus();
    }, [abierto]);
    const cambiar = (valor: boolean) => { tocado.current = true; setAbierto(valor); };

    if (!abierto) {
        return (
            <Globo cara={NARRADOR}>
                <p>¿Quieres saberlo?</p>
                <button ref={ver} id="as-ver" type="button" className="as-boton" data-principal onClick={() => cambiar(true)}>Ver a quién le regalo</button>
            </Globo>
        );
    }
    return (
        <>
            <div ref={revelado} tabIndex={-1} className="as-revelado as-sale">
                <Globo cara={NARRADOR} className="as-globo-acento">
                    <p>Te tocó regalarle a</p>
                    <p className="as-nombre">{destino.nombre}</p>
                </Globo>
            </div>
            <Globo cara={destino.cara} className="as-deseos-de">
                {destino.deseos
                    ? <><p className="as-quien">{destino.nombre} dejó sus deseos</p><p className="as-texto">{destino.deseos}</p></>
                    : <p>{destino.nombre} todavía no escribe sus deseos. Vuelve a mirar más cerca de la fecha.</p>}
            </Globo>
            <div className="as-acciones as-sangria">
                <button type="button" className="as-boton" onClick={() => cambiar(false)}>Esconder el nombre</button>
            </div>
        </>
    );
}
