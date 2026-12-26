/** La cuenta de los juegos de una vez al día con seis intentos (Comuna, Cinco letras): cuántas, la racha y en cuántos intentos. */
export interface Cuentas { jugadas: number; ganadas: number; racha: number; mejor: number; ultima: string | null; reparto: number[] }
export const VACIAS: Cuentas = { jugadas: 0, ganadas: 0, racha: 0, mejor: 0, ultima: null, reparto: [0, 0, 0, 0, 0, 0] };
const conteo = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0;
export const esCuentas = (x: unknown): x is Cuentas => { const c = x as Cuentas | null; return !!c && [c.jugadas, c.ganadas, c.racha, c.mejor].every(conteo) && (c.ultima === null || typeof c.ultima === "string") && Array.isArray(c.reparto) && c.reparto.length === 6 && c.reparto.every(conteo); };
/** Anota el resultado del día, una sola vez por fecha. La racha sigue solo si ayer también se acertó. */
export function anotar(c: Cuentas, fecha: string, intentos: number, gano: boolean): Cuentas {
    if (c.ultima === fecha) return c;
    const ayer = new Date(Date.parse(`${fecha}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10), racha = gano ? (c.ultima === ayer ? c.racha : 0) + 1 : 0;
    return { jugadas: c.jugadas + 1, ganadas: c.ganadas + (gano ? 1 : 0), racha, mejor: Math.max(c.mejor, racha), ultima: fecha, reparto: c.reparto.map((n, i) => n + (gano && i === intentos - 1 ? 1 : 0)) };
}
/** Cuántos días van desde el 1 de enero de 2027, dentro de una baraja de `n`: no se repite ninguna hasta que salen todas. */
export function turnoDelDia(fecha: string, n: number): number {
    const dias = Math.round((Date.parse(`${fecha}T00:00:00Z`) - Date.UTC(2027, 0, 1)) / 86_400_000);
    return ((dias % n) + n) % n;
}
