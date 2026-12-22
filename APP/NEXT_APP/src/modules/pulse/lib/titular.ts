import type { PulseNewsItem } from "@/modules/pulse/types";

const INGLES = /\b(the|and|of|to|for|with|is|in|on|from|how|new|your|are)\b/i;
/** Para textos sin idioma declarado (repositorios, lecturas del radar). */
export const pareceIngles = (texto: string) => INGLES.test(texto) && !/[áéíóúñ¿¡]/i.test(texto);
export const enIngles = (n: PulseNewsItem) => (n.idioma ? n.idioma === "en" : pareceIngles(n.title));

/** El titular que se muestra (traducido si ya hay traducción) y el idioma en que está, para el atributo `lang`. */
export function titular(n: PulseNewsItem): { texto: string; lang?: "en"; traducido: boolean } {
    if (n.tituloEs) return { texto: n.tituloEs, traducido: true };
    return { texto: n.title, lang: enIngles(n) ? "en" : undefined, traducido: false };
}
export function resumen(n: PulseNewsItem): { texto: string; lang?: "en" } | null {
    if (n.resumenEs) return { texto: n.resumenEs };
    return n.excerpt ? { texto: n.excerpt, lang: enIngles(n) ? "en" : undefined } : null;
}
