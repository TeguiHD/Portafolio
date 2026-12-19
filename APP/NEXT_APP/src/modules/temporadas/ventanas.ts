"use client";

import { useEffect, useState } from "react";
import { horaChile } from "./calendario";

/**
 * Las ventanas encendidas de una escena del pie (el pueblito de Navidad, los cerros de Valparaíso). Siguen la hora de
 * Santiago: de día casi todas apagadas, al anochecer la mayoría encendidas y de madrugada pocas. Mientras la escena se
 * ve (y sin movimiento reducido), cada 5 a 8 s una casa apaga una luz y otra prende una: el total no cambia.
 */
export function luz(h: number): number {
    if (h >= 19.5) return 0.72;
    if (h < 1) return 0.5;
    if (h < 6) return 0.12;
    if (h < 8) return 0.28;
    return 0.1;
}

const encendidas = (orden: readonly number[], h: number) => new Set(orden.slice(0, Math.ceil(luz(h) * orden.length)));

/** `orden`: los índices de las ventanas en el orden en que se encienden (al azar, fijo). */
export function useVentanas(orden: readonly number[], visible: boolean, mover: boolean): ReadonlySet<number> {
    const [on, setOn] = useState<ReadonlySet<number>>(() => encendidas(orden, horaChile()));
    useEffect(() => {
        let tramo = luz(horaChile());
        const id = setInterval(() => { const t = luz(horaChile()); if (t !== tramo) { tramo = t; setOn(encendidas(orden, horaChile())); } }, 60_000);
        return () => clearInterval(id);
    }, [orden]);
    useEffect(() => {
        if (!visible || !mover) return;
        let t = 0;
        const paso = () => {
            setOn((s) => {
                const prendidas = [...s], apagadas = orden.filter((i) => !s.has(i));
                if (!prendidas.length || !apagadas.length) return s;
                const nuevo = new Set(s);
                nuevo.delete(prendidas[Math.floor(Math.random() * prendidas.length)]);
                nuevo.add(apagadas[Math.floor(Math.random() * apagadas.length)]);
                return nuevo;
            });
            t = window.setTimeout(paso, 5000 + Math.random() * 3000);
        };
        t = window.setTimeout(paso, 4000);
        return () => clearTimeout(t);
    }, [visible, mover, orden]);
    return on;
}
