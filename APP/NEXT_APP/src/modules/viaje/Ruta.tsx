"use client";

import { anotar } from "@/modules/medidas/medir";
import { useEffect, useRef, useState, type RefObject } from "react";
import { sinMovimiento } from "@/lib/movimiento";
import { alturaDe, bajando, bajarHasta, donde } from "./bajar";
import { NOMBRES, PARADAS, cercana, destino, duracion, vecina } from "./paradas";

const ULTIMA = PARADAS.length - 1;
/** Las teclas que bajan o suben la página. */
const TECLAS = new Set([" ", "PageDown", "PageUp", "ArrowDown", "ArrowUp"]);
/** Sin que nadie haga nada, el botón se hace notar después de esto: la escena más larga ya terminó. */
const INVITA_MS = 8500;
/** Cuánto se espera a que un gesto mueva la página: en un equipo ocupado el aviso del gesto llega antes que el movimiento. */
const PACIENCIA_MS = 1600;
const AVISA_FIN = typeof window !== "undefined" && "onscrollend" in window;

/** Lo que el resto de la historia le pide a la ruta. */
export interface Guia {
    /** Llevar la página a la escena `i`; `ms`, si el viaje dura otra cosa. */
    ir(i: number, ms?: number): void;
    /** Pasar a la que viene o a la anterior. */
    paso(hacia: 1 | -1): void;
}

/**
 * Las escenas de la historia y cómo pasar de una a otra sin adivinar: con un gesto chico la página sigue sola hasta la escena
 * que viene, y la barra de abajo dice cuántas hay, en cuál se va y cómo seguir. Cualquier gesto corta el viaje. Con menos
 * movimiento la página no se mueve por su cuenta y los botones llevan de una vez.
 */
export function Ruta({ lista, guia, pedir }: {
    lista: RefObject<HTMLOListElement | null>;
    guia: RefObject<Guia | null>;
    /** El paso de la segunda a la tercera: el pedido viaja y la página lo sigue. */
    pedir: () => void;
}) {
    const barra = useRef<HTMLElement>(null), [actual, setActual] = useState(0), [anuncio, setAnuncio] = useState("");
    /** Hacia dónde va o iba la página sola: dos toques seguidos a «Siguiente» son dos escenas. */
    const meta = useRef<number | null>(null);

    const ir = async (i: number, { sigue = false, ms }: { sigue?: boolean; ms?: number } = {}) => {
        const ol = lista.current; if (!ol) return;
        meta.current = i; setActual(i);
        const y = alturaDe(ol, PARADAS[i]!);
        if (sinMovimiento()) scrollTo({ top: y, behavior: "instant" });
        else {
            // Si la cortó un gesto, al terminar el gesto se decide a dónde seguir; si la reemplazó otro viaje, manda ese.
            const fin = await bajarHasta(y, ms ?? duracion(PARADAS[i]! - donde(ol)), { sigue });
            if (fin === "gesto" || fin === "otro") return;
        }
        meta.current = null;
    };
    const elegir = (i: number) => { setAnuncio(`Escena ${i + 1} de ${PARADAS.length}: ${NOMBRES[i]}`); anotar("historia", `escena:${i + 1}`); void ir(i); };
    const avanzar = () => {
        const i = meta.current ?? actual;
        if (i >= ULTIMA) { document.getElementById("decisiones")?.scrollIntoView({ behavior: sinMovimiento() ? "instant" : "smooth" }); return; }
        if (i === 1) { setAnuncio(`Escena 3 de ${PARADAS.length}: ${NOMBRES[2]}`); pedir(); return; }
        elegir(i + 1);
    };
    const seguir = useRef(ir); useEffect(() => { seguir.current = ir; });

    useEffect(() => {
        const ol = lista.current, b = barra.current, seccion = ol?.closest("section"); if (!ol || !b || !seccion) return;
        const vida = new AbortController(), { signal } = vida, oir = { signal, passive: true } as const;
        /**
         * Las últimas alturas de la página y cuándo llegó a cada una. El navegador mueve la página antes de avisar de la rueda, así que
         * mirar dónde está al recibir el aviso da el punto de llegada: el de partida es donde estaba a la hora del gesto.
         */
        const rastro: [ms: number, y: number][] = [[performance.now(), scrollY]];
        const alturaEn = (ms: number) => (rastro.findLast(([t]) => t <= ms) ?? rastro[0]!)[1];
        /** Desde dónde partió el gesto en curso; null si no hay ninguno. */
        let partida: number | null = null, cuando = 0, dedos = 0, espera = 0, invita = 0, pendiente = 0, cerca = false;
        /** La rueda y las teclas dicen hacia dónde (1 abajo, -1 arriba); con el dedo es 0 y lo dice la página. */
        let rumbo = 0;
        /** El gesto cortó un viaje: puede que la página no alcance a moverse por él, pero lo que quiso está claro. */
        let corto = false;

        const pintar = () => {
            pendiente = 0; const s = donde(ol), i = cercana(s);
            b.style.setProperty("--va", Math.max(0, Math.min(1, s / ULTIMA)).toFixed(4));
            if (meta.current === null) setActual(i);
        };
        const callar = () => { clearTimeout(invita); delete b.dataset.invita; if (cerca) invita = window.setTimeout(() => { if (!sinMovimiento() && !document.hidden) b.dataset.invita = ""; }, INVITA_MS); };
        const reposo = () => {
            const desde = partida;
            if (desde === null || dedos) return;
            if (!cerca) { partida = null; return; }
            const s = donde(ol), quieta = Math.abs(s - desde) < 0.02, iba = meta.current;
            // La rueda o una tecla y todavía no se mueve: el movimiento viene en camino. Un toque que solo detuvo el viaje no espera.
            if (quieta && !corto && (rumbo || iba === null) && !bajando() && performance.now() - cuando < PACIENCIA_MS) { luego(200); return; }
            partida = null;
            if (bajando()) return; // un botón ya la llevó a otra parte
            meta.current = null;
            // Con la página ampliada, o con un texto más alto que la pantalla, bajar es leer: no se toca.
            const texto = ol.children[cercana(s)]?.querySelector(".hi-texto");
            if (sinMovimiento() || (visualViewport?.scale ?? 1) > 1.01 || (texto?.getBoundingClientRect().height ?? 0) > document.documentElement.clientHeight * 0.86) return;
            // Contra: la página no se movió hacia donde iba el gesto, porque cortó un viaje, porque la persona se arrepintió a medio gesto o
            // porque el equipo se trabó y la rueda llegó tarde. Manda el último giro, no la suma.
            const contra = (s - desde) * rumbo < 0.02 && (corto || (rumbo !== 0 && !quieta));
            const i = quieta && !rumbo ? iba : destino(rumbo && contra ? s - rumbo * 0.03 : desde, s) ?? (contra ? vecina(s, rumbo) : null);
            if (i !== null) void seguir.current(i, { sigue: true });
        };
        const luego = (ms: number) => { clearTimeout(espera); espera = window.setTimeout(reposo, ms); };
        const parte = (e: Event, hacia = 0) => {
            if (partida === null) { partida = donde(ol, alturaEn(e.timeStamp)); corto = bajando(); }
            rumbo = hacia; cuando = performance.now();
        };
        const gesto = (e: Event, hacia: number, ms: number) => { parte(e, hacia); callar(); luego(ms); };

        window.addEventListener("wheel", (e) => { if (!e.ctrlKey && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { if (!bajando()) meta.current = null; gesto(e, Math.sign(e.deltaY), 190); } }, oir);
        window.addEventListener("touchstart", (e) => { dedos = e.touches.length; parte(e); callar(); }, oir);
        for (const n of ["touchend", "touchcancel"] as const) window.addEventListener(n, (e) => { dedos = e.touches.length; if (!dedos && partida !== null) { cuando = performance.now(); luego(190); } }, oir);
        // Un clic a medio camino la detiene; al soltar sigue hasta donde iba.
        window.addEventListener("pointerdown", (e) => { if (cerca && bajando()) parte(e); }, oir);
        window.addEventListener("pointerup", () => { if (partida !== null && !dedos) luego(190); }, oir);
        window.addEventListener("keydown", (e) => { if (TECLAS.has(e.key) && !(e.target as Element | null)?.closest?.("input, textarea, select, button, a, [contenteditable]")) gesto(e, e.key === "ArrowUp" || e.key === "PageUp" || (e.key === " " && e.shiftKey) ? -1 : 1, 260); }, oir);
        window.addEventListener("scroll", () => { rastro.push([performance.now(), scrollY]); if (rastro.length > 40) rastro.shift(); if (cerca) pendiente ||= requestAnimationFrame(pintar); if (partida !== null && !bajando()) luego(AVISA_FIN ? 700 : 190); }, oir);
        // Donde el navegador avisa que la página se detuvo no hay que adivinarlo.
        window.addEventListener("scrollend", () => { if (partida !== null && !bajando()) luego(80); }, oir);

        const ojo = new IntersectionObserver((es) => { cerca = es[es.length - 1]!.isIntersecting; if (cerca) pintar(); else partida = null; callar(); });
        ojo.observe(seccion);
        return () => { vida.abort(); ojo.disconnect(); clearTimeout(espera); clearTimeout(invita); cancelAnimationFrame(pendiente); };
    }, [lista]);

    useEffect(() => {
        guia.current = {
            ir: (i, ms) => void seguir.current(i, { ms }),
            paso: (d) => { const i = (meta.current ?? actual) + d; if (i >= 0 && i <= ULTIMA) void seguir.current(i); },
        };
        return () => { guia.current = null; };
    }, [actual, guia]);

    return (
        <nav className="hi-ruta" ref={barra} aria-label="Escenas de la historia">
            <ol>
                {NOMBRES.map((n, i) => <li key={n}><button type="button" aria-label={`Escena ${i + 1} de ${PARADAS.length}: ${n}`} aria-current={i === actual ? "step" : undefined} title={n} onClick={() => elegir(i)} /></li>)}
            </ol>
            <button type="button" className="hi-sigue" onClick={avanzar} aria-label={actual < ULTIMA ? `Siguiente escena: ${NOMBRES[actual + 1]}` : "Seguir bajando"}>
                {actual < ULTIMA ? "Siguiente" : "Seguir"}
                <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M8 2.5v10M3.5 8.2 8 12.7l4.5-4.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
            <span className="hi-oculto" role="status">{anuncio}</span>
        </nav>
    );
}
