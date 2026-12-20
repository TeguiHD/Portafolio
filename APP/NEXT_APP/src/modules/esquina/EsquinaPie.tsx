"use client";

import { useEffect, useState } from "react";
import { esDeNoche } from "@/lib/sol";
import { TEMPORADAS } from "@/modules/temporadas/calendario";
import "./esquina-pie.css";

/** Ancho y alto de las imágenes (px CSS); el archivo va al doble para pantallas densas. Las genera scripts/esquina-pie.mjs. */
export const PIE_ANCHO = 168, PIE_ALTO = 138;
/** Sube al regenerar las imágenes: Cloudflare guarda lo estático 30 días por URL. */
const VERSION = 1;

/** La imagen de la esquina que toca: de día o de noche en Santiago, con la temporada si hay una. */
export function imagenPie(noche: boolean, temporada: string | null): string {
    return `/esquina/pie-${noche ? "noche" : "dia"}${temporada ? `-${temporada}` : ""}.webp?v=${VERSION}`;
}

/**
 * La esquina de la portada, chica, sobre el horizonte del pie de todas las páginas. Es una imagen pregenerada (no WebGL):
 * no suma JavaScript a cada página y se pide recién cuando el pie se acerca. Decorativa: `alt=""`.
 */
export function EsquinaPie() {
    const [src, setSrc] = useState<string | null>(null);
    useEffect(() => {
        const elegir = () => {
            const t = document.documentElement.dataset.temporada;
            setSrc(imagenPie(esDeNoche(new Date()), t && t in TEMPORADAS ? t : null));
        };
        elegir();
        const mo = new MutationObserver(elegir);
        mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-temporada"] });
        const reloj = setInterval(elegir, 60_000);
        return () => { mo.disconnect(); clearInterval(reloj); };
    }, []);
    return src ? <img className="esquina-pie" src={src} width={PIE_ANCHO} height={PIE_ALTO} alt="" loading="lazy" decoding="async" /> : null;
}
