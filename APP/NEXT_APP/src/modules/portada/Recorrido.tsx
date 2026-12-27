"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useSeccion } from "@/modules/esqueleto/Secciones";

const PARADAS = [["proyectos", "Proyectos"], ["decisiones", "Decisiones"], ["herramientas", "Herramientas"], ["indice", "Índice"], ["blog", "Noticias"], ["juegos", "Juegos"], ["contacto", "Contacto"]] as const;

/**
 * La calle que une las paradas. El colectivo es `position: sticky`: queda a media pantalla y es la página la que pasa, así que
 * avanza con el scroll sin una línea de JavaScript. Lo único que hace el script es darlo vuelta al subir y anunciar la próxima.
 */
export function Recorrido({ children }: { children: ReactNode }) {
    const auto = useRef<HTMLDivElement>(null), seccion = useSeccion();
    const [sube, setSube] = useState(false), rec = useRef<HTMLDivElement>(null);
    // Lo de abajo se calcula cuando la página terminó de cargar (portada.css). Al llegar desde otra página no hay primer pintado que
    // cuidar, y la marca se quita aquí mismo, sin pasar por el estado: Next salta a la sección del enlace justo después.
    useLayoutEffect(() => {
        const listo = () => rec.current?.removeAttribute("data-lejos");
        if (document.readyState === "complete") { listo(); return; }
        let quieto = 0;
        const ya = () => { if ("requestIdleCallback" in window) quieto = requestIdleCallback(listo, { timeout: 1500 }); else listo(); };
        addEventListener("load", ya, { once: true });
        return () => { removeEventListener("load", ya); if (quieto) cancelIdleCallback(quieto); };
    }, []);
    useEffect(() => {
        let antes = scrollY, pendiente = 0;
        const ya = () => { pendiente = 0; const y = scrollY; if (Math.abs(y - antes) > 8) { setSube(y < antes); antes = y; } };
        const alMover = () => { pendiente ||= requestAnimationFrame(ya); };
        addEventListener("scroll", alMover, { passive: true });
        return () => { removeEventListener("scroll", alMover); cancelAnimationFrame(pendiente); };
    }, []);
    const aqui = PARADAS.findIndex(([id]) => id === seccion?.id), proxima = PARADAS[aqui + (sube ? -1 : 1)];
    return (
        <div className="rec" data-lejos="" ref={rec}>
            <div className="rec-via" aria-hidden="true">
                <div className="rec-auto" ref={auto} data-sube={sube || undefined}>
                    <svg viewBox="0 0 24 46" width="24" height="46">
                        <rect x="1.5" y="1" width="21" height="44" rx="7" className="rec-lata" />
                        <path d="M5 13.5C8 10.6 16 10.6 19 13.5L17.6 19H6.4Z" className="rec-vidrio" /><path d="M6 37.5h12l-1.4-4.6H7.4Z" className="rec-vidrio" />
                        <rect x="6" y="22.5" width="12" height="6.5" rx="1.5" className="rec-cartel" />
                        <path d="M4 3.4h4M16 3.4h4" className="rec-foco" />
                    </svg>
                    {proxima ? <a href={`#${proxima[0]}`} tabIndex={-1}><small>Próxima parada</small>{proxima[1]}</a> : null}
                </div>
            </div>
            {children}
        </div>
    );
}
