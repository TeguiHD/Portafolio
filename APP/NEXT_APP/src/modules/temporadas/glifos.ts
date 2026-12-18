import type { Temporada } from "./calendario";

/**
 * El punto de la marca en cada temporada, dibujado en 16 × 16: lo usan el punto de «devnico.cl» (CSS en base.css,
 * mismo SVG como data:), el ícono de la pestaña y los íconos de la app. Una sola fuente: si cambia un dibujo aquí,
 * hay que regenerar base.css (`node scripts/iconos-temporada.mjs --css`) y los íconos; una prueba lo vigila.
 */
export type Glifo = Temporada | "pascua-dorada";

export const GLIFOS: Record<Glifo, string> = {
    // Esfera roja con su casquete dorado y un brillo.
    navidad: '<rect x="6.1" y="1.4" width="3.8" height="2.8" rx=".7" fill="#fbbf24"/><circle cx="8" cy="9.7" r="5.6" fill="#e11d48"/><circle cx="6" cy="7.9" r="1.5" fill="#fff" fill-opacity=".55"/>',
    // Chispa de cuatro puntas.
    "anio-nuevo": '<path d="M8 .8 9.7 6.3 15.2 8 9.7 9.7 8 15.2 6.3 9.7.8 8 6.3 6.3Z" fill="#fcd34d"/>',
    "san-valentin": '<path d="M8 14.4C3 10.8 1.2 8.2 1.2 5.7 1.2 3.4 2.9 1.8 4.9 1.8c1.4 0 2.5.8 3.1 2 .6-1.2 1.7-2 3.1-2 2 0 3.7 1.6 3.7 3.9 0 2.5-1.8 5.1-6.8 8.7Z" fill="#fb7185"/>',
    // Huevito lila con una franja.
    pascua: '<path d="M8 1.2c3 0 5.6 4.8 5.6 8.2 0 3.2-2.5 5.4-5.6 5.4s-5.6-2.2-5.6-5.4C2.4 6 5 1.2 8 1.2Z" fill="#c4b5fd"/><path d="M2.6 8.9q2.7-1.5 5.4 0t5.4 0" stroke="#fde68a" stroke-width="1.7" fill="none"/>',
    "pascua-dorada": '<path d="M8 1.2c3 0 5.6 4.8 5.6 8.2 0 3.2-2.5 5.4-5.6 5.4s-5.6-2.2-5.6-5.4C2.4 6 5 1.2 8 1.2Z" fill="#fbbf24"/><path d="M2.6 8.9q2.7-1.5 5.4 0t5.4 0" stroke="#fff7d6" stroke-width="1.7" fill="none"/>',
    // La estrella de la bandera: blanca sobre azul (se lee en tema claro y oscuro).
    "fiestas-patrias": '<circle cx="8" cy="8" r="7.6" fill="#1d4ed8"/><path d="m8 2.6 1.5 3.6 3.9.3-3 2.5.9 3.8L8 10.7l-3.3 2.1.9-3.8-3-2.5 3.9-.3Z" fill="#fff"/>',
    // Calabaza de tres gajos con su tallo.
    halloween: '<path d="M8.2 4.6c-.9-.3-1.2-1.6-.6-2.8" stroke="#65a30d" stroke-width="1.5" fill="none" stroke-linecap="round"/><ellipse cx="5.2" cy="9.6" rx="3.5" ry="4.6" fill="#ea580c"/><ellipse cx="10.8" cy="9.6" rx="3.5" ry="4.6" fill="#ea580c"/><ellipse cx="8" cy="9.6" rx="3.2" ry="4.9" fill="#f97316"/>',
};

/** El glifo como SVG completo. */
export const glifoSvg = (g: Glifo) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">${GLIFOS[g]}</svg>`;

/** El glifo como dirección `data:` para CSS (`url("…")`): comillas simples y solo lo imprescindible codificado. */
export const glifoCss = (g: Glifo) => `data:image/svg+xml,${glifoSvg(g).replace(/"/g, "'").replace(/[%#<>]/g, encodeURIComponent)}`;
