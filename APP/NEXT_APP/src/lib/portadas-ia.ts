/**
 * Las imágenes de los casos de IA (public/ia/<slug>[-640|-960].avif) se guardan una semana en Cloudflare y en el navegador. La versión va en la
 * dirección para que una imagen nueva no quede tapada por la anterior: `portadas-juegos-logica.spec.ts` falla con el valor correcto si cambia una.
 * Se rehacen con `node scripts/capturas-ia.mjs <casos>` cada vez que cambia el diseño de la página.
 */
export const VERSION_PORTADAS_IA = "2ae0a519";

export const portadaIA = (slug: string, ancho?: 640 | 960): string => `/ia/${slug}${ancho ? `-${ancho}` : ""}.avif?v=${VERSION_PORTADAS_IA}`;
export const portadasIA = (slug: string): string => `${portadaIA(slug, 640)} 640w, ${portadaIA(slug, 960)} 960w, ${portadaIA(slug)} 1280w`;
