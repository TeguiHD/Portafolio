"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { avisar } from "@/modules/esqueleto/avisos";
import { anioDe } from "../calendario";
import { CAMBIO, quieto } from "../comun";
import { lanzarConfeti } from "../fuegos";
import { encontrados, ESCONDITES, HALLAZGO, marcar, TOTAL, type Escondite } from "./huevitos";
import { Conejo, Hojas } from "./Otono";
import "./pascua.css";

/**
 * Pascua: un huevito escondido en cada una de cinco páginas (portada, juegos, herramientas, blog y sobre mí). Es un
 * botón de verdad (se alcanza con el teclado). Al encontrar los cinco, el punto de la marca y el favicon se vuelven
 * dorados y hay confeti. Como en Chile es otoño, caen hojas secas y un conejo asoma en el horizonte del pie (Otono.tsx).
 */

export default function Pascua() {
    const [mover] = useState(() => !quieto());
    return (
        <>
            {mover && <Hojas />}
            <Conejo />
            <Huevitos />
        </>
    );
}

function Huevitos() {
    const ruta = usePathname();
    const escondite = ESCONDITES.find((e) => e.ruta === ruta);
    const [ancla, setAncla] = useState<{ ruta: string; el: HTMLElement } | null>(null);
    const [hallado, setHallado] = useState(() => !escondite || encontrados(anioDe()).includes(escondite.ruta));
    const esconder = useCallback(() => setHallado(true), []);

    // Si ya están los cinco, el punto dorado: el script inicial lo pone antes de pintar, pero no al volver a encender
    // los adornos (o si lo guardado no se pudo leer en ese momento).
    useEffect(() => {
        const d = document.documentElement.dataset;
        if (!("pascuaCompleta" in d) && encontrados(anioDe()).length >= TOTAL) { d.pascuaCompleta = ""; dispatchEvent(new Event(CAMBIO)); }
    }, []);

    useEffect(() => {
        setHallado(!escondite || encontrados(anioDe()).includes(escondite.ruta));
        if (!escondite) return;
        // Tras navegar dentro del sitio, la página nueva puede tardar un cuadro en estar en el documento.
        let intentos = 0, cuadro = 0;
        const buscar = () => {
            const el = document.querySelector<HTMLElement>(escondite.ancla);
            if (el) setAncla({ ruta: escondite.ruta, el });
            else if (++intentos < 30) cuadro = requestAnimationFrame(buscar);
        };
        buscar();
        return () => cancelAnimationFrame(cuadro);
    }, [escondite]);

    if (!escondite || hallado || !ancla || ancla.ruta !== escondite.ruta) return null;
    return createPortal(<Huevito escondite={escondite} alEncontrar={esconder} />, ancla.el);
}

function Huevito({ escondite, alEncontrar }: { escondite: Escondite; alEncontrar: () => void }) {
    const [roto, setRoto] = useState(false);
    useEffect(() => {
        if (!roto) return;
        const fin = setTimeout(alEncontrar, 420);
        return () => clearTimeout(fin);
    }, [roto, alEncontrar]);

    const encontrar = () => {
        if (roto) return;
        setRoto(true);
        const total = marcar(anioDe(), escondite.ruta);
        dispatchEvent(new Event(HALLAZGO));
        if (total < TOTAL) { avisar(`Encontraste ${total} de ${TOTAL} huevitos`); return; }
        avisar(`Encontraste los ${TOTAL} huevitos: el punto de la marca ahora es dorado`);
        document.documentElement.dataset.pascuaCompleta = "";
        dispatchEvent(new Event(CAMBIO));
        void lanzarConfeti(["#c4b5fd", "#86efac", "#f9a8d4", "#93c5fd", "#fde68a", "#fbbf24"]);
    };

    return (
        <button type="button" className="huevito" aria-label="Huevito de Pascua escondido" data-roto={roto ? "" : undefined}
            style={{ ...escondite.lugar, "--cascaron": escondite.color } as CSSProperties} onClick={encontrar}>
            <svg viewBox="0 0 24 30" aria-hidden="true">
                <path className="cascaron" d="M12 1C6 1 1.5 10.5 1.5 18 1.5 25 6.3 29 12 29s10.5-4 10.5-11C22.5 10.5 18 1 12 1Z" />
                <path className="franja" d="m2.8 15.4 3.1-2.6 3 2.6 3.1-2.6 3.1 2.6 3-2.6 3.1 2.6" />
                <circle className="punto" cx="7.6" cy="21.4" r="1.3" /><circle className="punto" cx="12" cy="23.4" r="1.3" /><circle className="punto" cx="16.4" cy="21.4" r="1.3" />
                <ellipse className="brillo" cx="8.2" cy="8.6" rx="2" ry="3.2" transform="rotate(24 8.2 8.6)" />
            </svg>
        </button>
    );
}
