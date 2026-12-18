"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { anioDe, cuentaRegresiva } from "../calendario";
import { quieto, useBarra } from "../comun";
import { lanzarConfeti, lanzarFuegos } from "../fuegos";
import "./anio-nuevo.css";

/**
 * Año Nuevo (27 dic – 2 ene): el punto de la marca es una chispa que titila. El 31, bajo la marca, una cuenta
 * regresiva discreta; a medianoche de Chile, fuegos artificiales y confeti, una sola vez. Si la pestaña estaba oculta
 * a esa hora, salen al volver (hasta 10 minutos después). El 1 y el 2 de enero, «Feliz 2027» lanza fuegos al tocarlo.
 */

const DURACION = 25_000;
/** Hasta cuándo, pasada la medianoche, todavía se celebra al volver a la pestaña. */
const GRACIA = 10 * 60_000;
const dos = (n: number) => String(n).padStart(2, "0");

/** El 1 y el 2 de enero de Chile. */
const enEnero = (ms: number) => cuentaRegresiva(ms) === null && new Intl.DateTimeFormat("en-US", { timeZone: "America/Santiago", month: "numeric" }).format(new Date(ms)) === "1";

export default function AnioNuevo() {
    const barra = useBarra();
    const [ahora, setAhora] = useState(() => Date.now());
    const medianoche = useRef<number | null>(null);
    const pendiente = useRef(false);
    const c = cuentaRegresiva(ahora);

    // Solo el 31 se cuenta cada segundo; al pasar la medianoche, el reloj se detiene y se celebra.
    const contando = c !== null;
    useEffect(() => {
        if (!contando) return;
        const id = setInterval(() => setAhora(Date.now()), 1000);
        return () => clearInterval(id);
    }, [contando]);

    const antes = useRef(c);
    useEffect(() => {
        const previa = antes.current;
        antes.current = c;
        if (!previa || c) return;
        medianoche.current = Date.now();
        if (document.hidden) pendiente.current = true;
        else void celebrar();
    }, [c]);

    useEffect(() => {
        const volver = () => {
            if (document.hidden || !pendiente.current) return;
            pendiente.current = false;
            if (medianoche.current !== null && Date.now() - medianoche.current < GRACIA) void celebrar();
        };
        document.addEventListener("visibilitychange", volver);
        return () => document.removeEventListener("visibilitychange", volver);
    }, []);

    const anio = c ? c.anio : anioDe(ahora);
    let pieza = null;
    if (c) {
        pieza = <p className="cuenta" role="timer" aria-live="off">Faltan <b>{dos(c.h)}:{dos(c.m)}:{dos(c.s)}</b> para {c.anio}</p>;
    } else if (enEnero(ahora)) {
        pieza = quieto()
            ? <p className="cuenta">Feliz {anio}</p>
            : <button type="button" className="cuenta" aria-label={`Feliz ${anio}: lanzar fuegos artificiales`} onClick={() => void lanzarFuegos(6000)}>Feliz {anio}</button>;
    }
    return barra && pieza ? createPortal(pieza, barra) : null;
}

function celebrar() {
    return Promise.all([lanzarFuegos(DURACION), lanzarConfeti(["#fcd34d", "#fbbf24", "#ffffff", "#5eead4", "#f472b6"])]);
}
