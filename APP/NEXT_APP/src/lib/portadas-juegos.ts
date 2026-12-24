/**
 * Las portadas de los juegos (public/juegos/<slug>[-640|-960].avif) se guardan días en Cloudflare y en el navegador. La
 * versión va en la dirección para que una imagen nueva no quede tapada por la anterior: es el resumen de todos los
 * archivos, y `portadas-juegos-logica.spec.ts` falla con el valor correcto si se cambia una imagen y no esto.
 */
export const VERSION_PORTADAS = "08f10317";

export const portada = (slug: string, ancho?: 640 | 960): string => `/juegos/${slug}${ancho ? `-${ancho}` : ""}.avif?v=${VERSION_PORTADAS}`;

/** Los tamaños para `srcSet`; la entera (1280) sobra donde la imagen siempre se ve chica. */
export const portadas = (slug: string, conEntera = true): string => `${portada(slug, 640)} 640w, ${portada(slug, 960)} 960w${conEntera ? `, ${portada(slug)} 1280w` : ""}`;
