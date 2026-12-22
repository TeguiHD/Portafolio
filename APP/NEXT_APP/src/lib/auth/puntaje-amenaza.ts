/**
 * El puntaje de amenaza de una IP: cada evento de seguridad suma según su gravedad y baja 2 puntos por minuto.
 * Desde UMBRAL_AMENAZA se rechaza el ingreso. Sin estado ni dependencias, para probarlo solo.
 */
export const UMBRAL_AMENAZA = 50;
const BAJA_POR_MINUTO = 2, MINUTO = 60_000;
/** Con este tope la pausa dura a lo más media hora desde el último evento. */
const TOPE = UMBRAL_AMENAZA + 30 * BAJA_POR_MINUTO;
const PUNTOS = { LOW: 5, MEDIUM: 15, HIGH: 30, CRITICAL: 50 } as const;

export type Gravedad = keyof typeof PUNTOS;
export interface EventoPuntuable { severity: Gravedad; category: string; outcome: string; details?: Record<string, unknown> }
/** `desde`: hasta cuándo ya se descontó. Avanza de a minutos enteros para que los eventos seguidos no congelen el descuento. */
export interface Puntaje { puntos: number; desde: number }

export const puntosDeGravedad = (g: Gravedad): number => PUNTOS[g];

function puntosDe(e: EventoPuntuable): number {
    // Entrar bien no es una amenaza, y el rechazo por estar en pausa no puede alargar la misma pausa.
    if (e.category === "AUTHENTICATION" && e.outcome === "SUCCESS") return 0;
    if (e.details?.reason === "IP_BLOCKED_THREAT_SCORE" || e.details?.abuseType === "IP_BLOCKED") return 0;
    return PUNTOS[e.severity];
}

function descontado(p: Puntaje, ahora: number): Puntaje {
    const minutos = Math.max(0, Math.floor((ahora - p.desde) / MINUTO));
    const puntos = Math.max(0, p.puntos - minutos * BAJA_POR_MINUTO);
    return { puntos, desde: puntos ? p.desde + minutos * MINUTO : ahora };
}

export const puntosAhora = (p: Puntaje | undefined, ahora: number): number => (p ? descontado(p, ahora).puntos : 0);

export function conPuntos(p: Puntaje | undefined, e: EventoPuntuable, ahora: number): Puntaje {
    const antes = p ? descontado(p, ahora) : { puntos: 0, desde: ahora };
    return { puntos: Math.min(TOPE, antes.puntos + puntosDe(e)), desde: antes.desde };
}
