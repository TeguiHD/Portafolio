import { R, SAQUE_X, V_MAX, type Tiro } from "./motor";
import type { Juego } from "./reglas";

/**
 * Lo que viaja en una partida por enlace. Quien creó la sala guarda la mesa oficial; el tiro lo juegan los dos equipos con la
 * misma física y llegan a lo mismo. Los mensajes pueden perderse o llegar desordenados, así que cada uno vale por sí solo:
 * lleva el número de partida y de tiro, y se repite hasta que el otro lado lo recibió. Todo lo que llega se valida.
 */
const M = 1e6, GRUPOS = [null, "lisas", "rayadas"] as const;
/** Redondea la mesa a la millonésima de metro, igual en los dos equipos: así el próximo tiro parte de lo mismo. */
export function redondear(j: Juego): Juego { return { ...j, mesa: { bolas: j.mesa.bolas.map((b) => ({ ...b, x: Math.round(b.x * M) / M, y: Math.round(b.y * M) / M, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0 })) } }; }
const lista = (t: string, letra: string, largo: number): number[] | null => {
    if (t[0] !== letra || t.length > 1500) return null;
    try { const a = JSON.parse(t.slice(1)) as unknown; return Array.isArray(a) && a.length === largo && a.every((x) => typeof x === "number" && Number.isFinite(x)) ? (a as number[]) : null; } catch { return null; }
};
const entero = (x: number, a: number, b: number) => Number.isInteger(x) && x >= a && x <= b;

const LARGO_MESA = 7 + 16 * 3;
export function empacarMesa(partida: number, j: Juego): string {
    return `S${JSON.stringify([partida, j.tiros, j.turno, GRUPOS.indexOf(j.grupo), j.saque ? 1 : 0, j.mano ? 1 : 0, j.gana === null ? 0 : j.gana + 1, ...j.mesa.bolas.flatMap((b) => [Math.round(b.x * M), Math.round(b.y * M), b.fuera])])}`;
}
export function desempacarMesa(t: string): { partida: number; juego: Juego } | null {
    const a = lista(t, "S", LARGO_MESA);
    if (!a || !a.every(Number.isInteger) || !entero(a[0], 0, 1e9) || !entero(a[1], 0, 1e5) || !entero(a[2], 0, 1) || !entero(a[3], 0, 2) || !entero(a[4], 0, 1) || !entero(a[5], 0, 1) || !entero(a[6], 0, 2)) return null;
    const bolas = Array.from({ length: 16 }, (_, n) => ({ n, x: a[7 + n * 3] / M, y: a[8 + n * 3] / M, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0, fuera: a[9 + n * 3] }));
    if (bolas.some((b) => Math.abs(b.x) > 1.5 || Math.abs(b.y) > 0.9 || !entero(b.fuera, 0, 6))) return null;
    return { partida: a[0], juego: { mesa: { bolas }, turno: a[2] as 0 | 1, tiros: a[1], grupo: GRUPOS[a[3]], saque: !!a[4], mano: !!a[5], gana: a[6] ? ((a[6] - 1) as 0 | 1) : null } };
}
export interface Envio { partida: number; numero: number; tiro: Tiro; blanca: [number, number] }
export const empacarTiro = (e: Envio): string => `T${JSON.stringify([e.partida, e.numero, e.tiro.dx, e.tiro.dy, e.tiro.v, e.tiro.lado, e.tiro.alto, ...e.blanca])}`;
export function desempacarTiro(t: string): Envio | null {
    const a = lista(t, "T", 9); if (!a || !entero(a[0], 0, 1e9) || !entero(a[1], 0, 1e5)) return null;
    const [partida, numero, dx, dy, v, lado, alto, x, y] = a;
    if (Math.abs(dx * dx + dy * dy - 1) > 1e-6 || v <= 0 || v > V_MAX || Math.abs(lado) > 1 || Math.abs(alto) > 1 || Math.abs(x) > 1.27 || Math.abs(y) > 0.635) return null;
    return { partida, numero, tiro: { dx, dy, v, lado, alto }, blanca: [x, y] };
}
/** Hacia dónde apunta el otro mientras piensa, para verle el taco. */
export interface Apunte { partida: number; numero: number; dx: number; dy: number; fuerza: number; x: number; y: number }
export const empacarApunte = (a: Apunte): string => `A${JSON.stringify([a.partida, a.numero, ...[a.dx, a.dy, a.fuerza, a.x, a.y].map((x) => Math.round(x * 1e4) / 1e4)])}`;
export function desempacarApunte(t: string): Apunte | null {
    const a = lista(t, "A", 7); if (!a) return null;
    const [partida, numero, dx, dy, fuerza, x, y] = a, l = Math.sqrt(dx * dx + dy * dy);
    if (Math.abs(l - 1) > 0.01 || fuerza < 0 || fuerza > 1 || Math.abs(x) > 1.27 || Math.abs(y) > 0.635) return null;
    return { partida, numero, dx: dx / l, dy: dy / l, fuerza, x, y };
}
/** Que la blanca no quede encima de otra. Con una holgura: las dos mesas pueden diferir en la última cifra. */
const libre = (j: Juego, [x, y]: [number, number]) => j.mesa.bolas.every((b) => !b.n || b.fuera || Math.hypot(b.x - x, b.y - y) > 2 * R - 1e-4);
/** ¿Se puede jugar ese tiro ahora? El turno y el número tienen que calzar, y la blanca solo se mueve con la mano. */
export function vale(j: Juego, partida: number, e: Envio, quien: 0 | 1): boolean {
    const b = j.mesa.bolas[0];
    return e.partida === partida && e.numero === j.tiros && j.gana === null && j.turno === quien && (j.mano ? (!j.saque || e.blanca[0] <= SAQUE_X + 1e-6) && libre(j, e.blanca) : Math.abs(b.x - e.blanca[0]) + Math.abs(b.y - e.blanca[1]) < 2e-6);
}
