/**
 * Puntos de dibujo por punto de pantalla: nítido hasta 2x, sin pasar de cuatro millones de puntos en total, que es lo que
 * una gráfica integrada pinta fluido cuando el juego llena una pantalla grande.
 */
export const nitidez = (ancho: number, alto: number): number => Math.min(2, devicePixelRatio || 1, Math.sqrt(4e6 / Math.max(1, ancho * alto)));
