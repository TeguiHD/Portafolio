"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import "./horizonte.css";

/**
 * El escenario del pie: el suelo en perspectiva tiene un horizonte, y en cada temporada vive ahí una escena chica (un
 * pueblito nevado, los cerros de Valparaíso…). Es decorativa (`aria-hidden`) y anima solo mientras se ve: sin
 * `data-visible`, el CSS pausa todo, y los hijos reciben `visible` para no correr temporizadores en vano. La escena se
 * arma recién cuando el pie se acerca (y se queda): quien no baja hasta el pie no carga sus cientos de nodos.
 */
export function Horizonte({ clase, children, ...resto }: { clase: string; children: (visible: boolean) => ReactNode } & Record<`data-${string}`, string | undefined>) {
    const [pie, setPie] = useState<HTMLElement | null>(null);
    const [caja, setCaja] = useState<HTMLDivElement | null>(null);
    const [visible, setVisible] = useState(false);
    const [vista, setVista] = useState(false);
    useEffect(() => { setPie(document.querySelector<HTMLElement>("footer.suelo")); }, []);
    useEffect(() => {
        if (!caja) return;
        const io = new IntersectionObserver((es) => { const seVe = es[es.length - 1].isIntersecting; setVisible(seVe); if (seVe) setVista(true); }, { rootMargin: "200px 0px" });
        io.observe(caja);
        return () => io.disconnect();
    }, [caja]);
    if (!pie) return null;
    return createPortal(
        <div ref={setCaja} className={`horizonte ${clase}`} aria-hidden="true" data-visible={visible ? "" : undefined} {...resto}>
            {vista && children(visible)}
        </div>,
        pie,
    );
}
