"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { anioDe, cuentaRegresiva } from "../calendario";
import { quieto, useBarra } from "../comun";
import { Horizonte } from "../Horizonte";
import { enCelular, repartir, varsDe, type Plano, type Rango } from "../planos";
import { Valparaiso } from "./Valparaiso";
import { lanzarConfeti, lanzarFuegos } from "../fuegos";
import "./anio-nuevo.css";

/**
 * Año Nuevo (27 dic – 2 ene): el punto de la marca es una chispa que titila; detrás del contenido suben chispas doradas
 * en tres planos, y en el horizonte del pie están los cerros de Valparaíso con sus fuegos. El matasuegra del pie (en
 * ApagarAdornos) lanza confeti. El 31, bajo la marca, una cuenta
 * regresiva discreta; a medianoche de Chile, fuegos artificiales y confeti, una sola vez. Si la pestaña estaba oculta
 * a esa hora, salen al volver (hasta 10 minutos después de la medianoche real, también si el equipo estuvo suspendido).
 * El 1 y el 2 de enero, «Feliz 2027» lanza fuegos al tocarlo. Fuera del 31 la hora se revisa cada minuto: una pestaña
 * abierta desde antes ve la cuenta al llegar el día.
 */

const DURACION = 25_000;
/** Hasta cuándo, pasada la medianoche, todavía se celebra al volver a la pestaña. */
const GRACIA = 10 * 60_000;
const dos = (n: number) => String(n).padStart(2, "0");

/** El 1 y el 2 de enero de Chile. */
const enEnero = (ms: number) => cuentaRegresiva(ms) === null && new Intl.DateTimeFormat("en-US", { timeZone: "America/Santiago", month: "numeric" }).format(new Date(ms)) === "1";

export default function AnioNuevo() {
    const [mover] = useState(() => !quieto());
    return (
        <>
            {mover && <Chispas />}
            <Horizonte clase="valparaiso">{(visible) => <Valparaiso visible={visible} mover={mover} />}</Horizonte>
            <Cuenta />
        </>
    );
}

const PLANOS: Record<Plano, Rango> = {
    lejos: { s: [1.2, 2], d: [30, 40], o: [0.2, 0.4], w: 4 },
    medio: { s: [2, 3.2], d: [20, 26], o: [0.35, 0.55], w: 8 },
    cerca: { s: [3.4, 5], d: [13, 17], o: [0.5, 0.8], w: 12 },
};

/** Chispas doradas que suben despacio y titilan, detrás del contenido: 18 en el computador y 9 en el celular. */
function Chispas() {
    const [piezas] = useState(() => repartir(enCelular() ? { lejos: 4, medio: 3, cerca: 2 } : { lejos: 8, medio: 6, cerca: 4 }, PLANOS, 2027));
    return (
        <div className="chispas" aria-hidden="true">
            {piezas.map((c, i) => <i key={i} data-plano={c.plano} style={varsDe(c) as CSSProperties} />)}
        </div>
    );
}

/** La cuenta regresiva del 31 y el «Feliz 2027» de enero, bajo la marca. */
function Cuenta() {
    const barra = useBarra();
    const [ahora, setAhora] = useState(() => Date.now());
    const medianoche = useRef<number | null>(null);
    // El instante de la medianoche según la última cuenta vista (no según cuándo se notó: el equipo pudo dormir).
    const finCuenta = useRef<number | null>(null);
    const pendiente = useRef(false);
    const c = cuentaRegresiva(ahora);

    // El 31 se cuenta cada segundo; los demás días basta con mirar la hora cada minuto (y al volver a la pestaña).
    const contando = c !== null;
    useEffect(() => {
        const id = setInterval(() => setAhora(Date.now()), contando ? 1000 : 60_000);
        const volver = () => { if (!document.hidden) setAhora(Date.now()); };
        document.addEventListener("visibilitychange", volver);
        return () => { clearInterval(id); document.removeEventListener("visibilitychange", volver); };
    }, [contando]);

    const antes = useRef(c);
    useEffect(() => {
        const previa = antes.current;
        antes.current = c;
        if (c) { finCuenta.current = Date.now() + (c.h * 3600 + c.m * 60 + c.s) * 1000; return; }
        if (!previa) return;
        medianoche.current = finCuenta.current ?? Date.now();
        if (Date.now() - medianoche.current >= GRACIA) return;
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
