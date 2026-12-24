/** Las dos noches en que cambia la hora de Chile continental en 2027 (decreto 98 del Ministerio del Interior, 2026). Todo se cuenta en minutos reales desde las 21:00. */
export type CualNoche = "atrasa" | "adelanta";
export interface Noche { fecha: string; /** Minutos reales entre las 21:00 y el cambio. */ cambio: number; /** Cuánto se mueve el reloj en ese instante. */ salto: -60 | 60; antes: string; despues: string }
export const NOCHES: Record<CualNoche, Noche> = {
    atrasa: { fecha: "sábado 3 de abril de 2027", cambio: 180, salto: -60, antes: "UTC−3", despues: "UTC−4" },
    adelanta: { fecha: "sábado 4 de septiembre de 2027", cambio: 180, salto: 60, antes: "UTC−4", despues: "UTC−3" },
};
const DIA = 1440, INICIO = 21 * 60, dos = (n: number) => String(n).padStart(2, "0");
export const aTexto = (m: number) => `${dos(Math.floor((((m % DIA) + DIA) % DIA) / 60))}:${dos(((m % 60) + 60) % 60)}`;
/** Lo que marca el reloj de la pared cuando han pasado `real` minutos desde las 21:00. */
export const pared = (n: Noche, real: number) => aTexto(INICIO + real + (real >= n.cambio ? n.salto : 0));
/** En qué momentos el reloj marca esa hora durante la noche y el día siguiente: uno, dos o ninguno. */
export function momentos(n: Noche, hora: string): number[] {
    const [h, m] = hora.split(":").map(Number), corrido = (((h! * 60 + m! - INICIO) % DIA) + DIA) % DIA, r: number[] = [];
    if (corrido < n.cambio) r.push(corrido);
    const luego = corrido - n.salto; if (luego >= n.cambio) r.push(luego);
    return r;
}
/** Cuánto dura un turno de una hora a otra. `resta` es lo que da restar los relojes, sin saber del cambio. */
export function turno(n: Noche, entra: string, sale: string, vez: { entra?: number; sale?: number } = {}) {
    const a = momentos(n, entra), b = momentos(n, sale), de = a[Math.min(vez.entra ?? 0, a.length - 1)], minutos = (t: string) => { const [h, m] = t.split(":").map(Number); return h! * 60 + m!; };
    const resta = (((minutos(sale) - minutos(entra)) % DIA) + DIA) % DIA;
    if (de === undefined || !b.length) return { a, b, resta, real: null };
    const hasta = b[Math.min(vez.sale ?? 0, b.length - 1)]!;
    return { a, b, resta, real: hasta > de ? hasta - de : null };
}
export function enHoras(min: number): string { const h = Math.floor(min / 60), m = min % 60, hh = h ? `${h} ${h === 1 ? "hora" : "horas"}` : "", mm = m ? `${m} ${m === 1 ? "minuto" : "minutos"}` : ""; return [hh, mm].filter(Boolean).join(" y ") || "0 minutos"; }
