/**
 * El pulso: con el tejo en la mano la puntería se mueve sola. Al tomarlo se afirma, pasa un segundo quieta y después el brazo
 * se cansa y vuelve a temblar. Lanzar bien es soltar en el momento justo, no solo apuntar.
 */
export const AFIRMA = 0.8, CANSA = 2.8;
/** Cuánto tiembla (1 es sin tomar el tejo) después de sostenerlo esos segundos. */
export function temblor(sostiene: number | null): number {
    if (sostiene === null) return 1;
    const k = Math.min(1, Math.max(0, sostiene) / AFIRMA), firme = 1 - 0.68 * k * k * (3 - 2 * k);
    return Math.min(1.5, firme + Math.max(0, sostiene - CANSA) * 0.32);
}
/** Cuánto se corre la puntería en ese instante, en metros: hacia el lado y a lo largo. */
export function pulso(segundos: number, sostiene: number | null): { x: number; y: number } {
    const a = temblor(sostiene), t = segundos;
    return { x: a * 0.06 * (Math.sin(t * 1.9) + 0.5 * Math.sin(t * 4.3 + 1)), y: a * 0.135 * (Math.sin(t * 2.6 + 0.6) + 0.5 * Math.sin(t * 5.7)) };
}
