"use client";

import { useEffect, useState } from "react";
import { TEMPORADAS } from "@/modules/temporadas/calendario";
import "./esquina-pie.css";

/** Ancho y alto de las imágenes (px CSS); el archivo va al doble para pantallas densas. Las genera scripts/esquina-pie.mjs. */
export const PIE_ANCHO = 168, PIE_ALTO = 138;
/** Sube al regenerar las imágenes: Cloudflare guarda lo estático 30 días por URL. */
const VERSION = 2;

/** La imagen de la esquina que toca: de día o de noche según el tema, con la temporada si hay una. */
export function imagenPie(noche: boolean, temporada: string | null): string {
    return `/esquina/pie-${noche ? "noche" : "dia"}${temporada ? `-${temporada}` : ""}.webp?v=${VERSION}`;
}

/**
 * La esquina de la portada, chica, en la vereda del pie de todas las páginas. Es una imagen pregenerada (no WebGL):
 * no suma JavaScript a cada página y se pide recién cuando el pie se acerca. Decorativa: `alt=""`.
 */
export function EsquinaPie() {
    const [src, setSrc] = useState<string | null>(null);
    useEffect(() => {
        const elegir = () => {
            const { temporada: t, tema } = document.documentElement.dataset;
            setSrc(imagenPie(tema !== "claro", t && t in TEMPORADAS ? t : null));
        };
        elegir();
        const mo = new MutationObserver(elegir);
        mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-temporada", "data-tema"] });
        return () => mo.disconnect();
    }, []);
    return src ? <img className="esquina-pie" src={src} width={PIE_ANCHO} height={PIE_ALTO} alt="" loading="lazy" decoding="async" /> : null;
}
