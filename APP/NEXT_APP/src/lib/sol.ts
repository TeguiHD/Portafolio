/**
 * El sol de Santiago de Chile: a qué hora sale y se pone, con la ecuación de la salida del sol (precisión de un par de
 * minutos, de sobra para encender ventanas). Se calcula con el instante, no con la zona horaria del equipo: un visitante
 * en Tokio ve la noche de Santiago. Lo usan el reloj del pie y la esquina de la portada.
 */
const LATITUD = -33.45, LONGITUD = -70.67;
const RAD = Math.PI / 180, J2000 = 2451545, DIA_MS = 86_400_000, EPOCA_UNIX = 2440587.5;

const juliano = (ms: number) => ms / DIA_MS + EPOCA_UNIX;
const aMs = (j: number) => (j - EPOCA_UNIX) * DIA_MS;

/** Salida y puesta (ms desde 1970) del día solar de Santiago más cercano a `fecha`. */
export function solSantiago(fecha: Date): { salida: number; puesta: number } {
    // El día cuyo mediodía solar queda más cerca del instante: así, a las 23:30 de Chile se habla de ese día y no del
    // siguiente (en UTC ya es mañana).
    const n = Math.round(juliano(fecha.getTime()) - J2000 + LONGITUD / 360);
    const j = n - LONGITUD / 360;
    const m = (357.5291 + 0.98560028 * j) % 360;
    const c = 1.9148 * Math.sin(m * RAD) + 0.02 * Math.sin(2 * m * RAD) + 0.0003 * Math.sin(3 * m * RAD);
    const lambda = (m + c + 180 + 102.9372) % 360;
    const transito = J2000 + j + 0.0053 * Math.sin(m * RAD) - 0.0069 * Math.sin(2 * lambda * RAD);
    const sinDecl = Math.sin(lambda * RAD) * Math.sin(23.4397 * RAD), cosDecl = Math.cos(Math.asin(sinDecl));
    // −0,833°: el borde de arriba del sol toca el horizonte, contando la refracción.
    const cosW = (Math.sin(-0.833 * RAD) - Math.sin(LATITUD * RAD) * sinDecl) / (Math.cos(LATITUD * RAD) * cosDecl);
    const w = Math.acos(Math.max(-1, Math.min(1, cosW))) / RAD;
    return { salida: aMs(transito - w / 360), puesta: aMs(transito + w / 360) };
}

/** true entre la puesta y la salida del sol en Santiago. */
export function esDeNoche(fecha: Date): boolean {
    const { salida, puesta } = solSantiago(fecha), t = fecha.getTime();
    return t < salida || t > puesta;
}

/** Cuánto del día lleva el sol (0 al salir, 1 al ponerse), o null si es de noche. */
export function avanceDelDia(fecha: Date): number | null {
    const { salida, puesta } = solSantiago(fecha), t = fecha.getTime();
    return t < salida || t > puesta ? null : (t - salida) / (puesta - salida);
}

/** Cuánto de la noche ha pasado (0 al ponerse el sol, 1 al salir). De día, 0. */
export function avanceDeLaNoche(fecha: Date): number {
    const { salida, puesta } = solSantiago(fecha), t = fecha.getTime(), noche = DIA_MS - (puesta - salida);
    return t > puesta ? Math.min(1, (t - puesta) / noche) : t < salida ? Math.max(0, 1 - (salida - t) / noche) : 0;
}
