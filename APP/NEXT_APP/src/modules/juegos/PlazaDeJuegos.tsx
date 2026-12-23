"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { Maqueta } from "@/modules/barrio/Maqueta";

/** El juego de cada pieza de la plaza. Llega armado del servidor: así la página no baja los textos de todos los juegos. */
export type Atajos = Record<string, { nombre: string; href: string }>;

/**
 * La plaza de /juegos: al tocar el taca-taca, la pelota, el tablero o el volantín, se mueven y queda a mano su juego. Es un
 * atajo: los mismos enlaces están en las tarjetas de abajo.
 */
export function PlazaDeJuegos({ atajos }: { atajos: Atajos }) {
    const [viva, setViva] = useState(false), [tocada, setTocada] = useState<string | null>(null);
    const alTocar = useCallback((id: string) => { if (atajos[id]) setTocada(id); }, [atajos]), alListar = useCallback(() => setViva(true), []);
    const juego = tocada ? atajos[tocada] : null;
    return (
        <div className="jg-plaza">
            <Maqueta nombre="plaza" sizes="(max-width: 760px) 82vw, 560px" urgente onPieza={alTocar} onLista={alListar} />
            <p className="jg-plaza-pie">
                {juego ? <Link key={juego.href} className="boton linea" href={juego.href}>Jugar {juego.nombre}</Link>
                    : viva ? <span>Toca el taca-taca, la pelota, el tablero o el volantín</span> : null}
            </p>
        </div>
    );
}
