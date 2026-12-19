"use client";

import { useEffect, useState } from "react";
import { diaDeAdviento, horaChile } from "../calendario";

/** Se emite en `window` cuando la guirnalda celebra (se volvieron a encender todas las ampolletas). */
export const RAFAGA = "adornos:rafaga";
const DURA = 12_500;

/**
 * El trineo del Viejito Pascuero cruza el cielo de derecha a izquierda detrás del contenido, como el pavo que cruza la página de Bing: una vez
 * por visita (por pestaña) a los 9 s, cada vez que la guirnalda celebra, y la noche del 24 (desde las 20:00 de Chile)
 * cada dos minutos y medio. Solo se monta sin movimiento reducido.
 */
export function Trineo() {
    const [vuelos, setVuelos] = useState<number[]>([]);
    useEffect(() => {
        const fines = new Set<number>();
        let n = 0;
        const lanzar = () => {
            if (document.hidden) return;
            const id = ++n;
            setVuelos((v) => [...v, id]);
            const fin = window.setTimeout(() => { fines.delete(fin); setVuelos((v) => v.filter((x) => x !== id)); }, DURA);
            fines.add(fin);
        };
        let visto = false;
        try { visto = sessionStorage.getItem("trineo") === "1"; } catch { /* sin almacenamiento: pasa igual */ }
        const primera = visto ? 0 : window.setTimeout(() => {
            if (document.hidden) return;
            try { sessionStorage.setItem("trineo", "1"); } catch { /* idem */ }
            lanzar();
        }, 9_000);
        const nochebuena = window.setInterval(() => { if (diaDeAdviento() === 24 && horaChile() >= 20) lanzar(); }, 150_000);
        addEventListener(RAFAGA, lanzar);
        return () => {
            clearTimeout(primera); clearInterval(nochebuena); removeEventListener(RAFAGA, lanzar);
            fines.forEach((f) => clearTimeout(f));
        };
    }, []);
    return (
        <>
            {vuelos.map((id) => (
                <div key={id} className="trineo" aria-hidden="true">
                    <div className="vuela">
                        <svg viewBox="0 0 132 44">
                            {/* La estela de polvo dorado, detrás del trineo. */}
                            <g className="estela">
                                <circle cx="118" cy="30" r="1.3" /><circle cx="124" cy="27" r="1" /><circle cx="129" cy="31" r=".9" />
                                <circle cx="121" cy="35" r=".8" /><circle cx="127" cy="24" r=".7" />
                            </g>
                            <g className="silueta">
                                {/* Dos renos al galope, con sus astas, mirando hacia donde vuelan (a la izquierda). */}
                                <g transform="translate(32 0) scale(-1 1)">
                                    <path d="M6 24c3-3 9-4 14-3l3-5 2 .6-1.6 4.4c1.4.4 2.2 1.4 2.4 2.6-3 .6-6 .4-8.6 0L14 29l-1.6-.2 1.4-5-4.4.4L6 29l-1.4-.6Z" />
                                    <path d="M23 16.4 21 11.6M23.4 16l2.2-4.6M21.8 13.4l-2-1M24.8 13.2l2-1.4" className="astas" />
                                </g>
                                <g transform="translate(86 0) scale(-1 1)">
                                    <path d="M33 22c3-3 9-4 14-3l3-5 2 .6-1.6 4.4c1.4.4 2.2 1.4 2.4 2.6-3 .6-6 .4-8.6 0L41 27l-1.6-.2 1.4-5-4.4.4L33 27l-1.4-.6Z" />
                                    <path d="M50 14.4 48 9.6M50.4 14l2.2-4.6M48.8 11.4l-2-1M51.8 11.2l2-1.4" className="astas" />
                                </g>
                                {/* Las riendas, del trineo a los renos. */}
                                <path d="M80 22 48 19M80 23 22 22" className="riendas" />
                                {/* El trineo, con su patín curvo, y el Viejito Pascuero con su gorro. */}
                                <path d="M78 22h28c4 0 6-3 7-8h3c-.6 8-4.6 13-11 13H82c-3 0-4.4-2-4-5Z" />
                                <path d="M76 32h34c4 0 6-2 7-5" className="patin" />
                                <path d="M80 27v5M104 27v5" className="patin" />
                                <path d="M88 22c0-6 3-9 6-9s6 3 6 9Z" />
                                <circle cx="94" cy="10.6" r="2.6" />
                                <path d="M92 9c1.4-3.4 4.4-4.6 7-3.4l2.4 4.6-2.2.6-1.6-2.6Z" />
                            </g>
                        </svg>
                    </div>
                </div>
            ))}
        </>
    );
}
