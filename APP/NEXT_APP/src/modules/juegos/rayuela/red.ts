import { DISTANCIA, LADO, POR_MANO, type Juego, type Tejo, type V3 } from "./motor";

/**
 * Lo que viaja en una partida por enlace. Quien creó la sala lleva la cuenta oficial; cada tiro lo juegan los dos equipos con
 * la misma física. Los mensajes pueden perderse o llegar desordenados: cada uno vale por sí solo, lleva el número de partido y
 * de tiro, y se repite hasta que el otro lado lo recibió. Todo lo que llega se valida.
 */
const M = 1e6, DONDE = ["greda", "tierra"] as const;
const lista = (t: string, letra: string, min: number, max = min): number[] | null => {
    if (t[0] !== letra || t.length > 600) return null;
    try { const a = JSON.parse(t.slice(1)) as unknown; return Array.isArray(a) && a.length >= min && a.length <= max && a.every((x) => typeof x === "number" && Number.isFinite(x)) ? (a as number[]) : null; } catch { return null; }
};
const entero = (x: number, a: number, b: number) => Number.isInteger(x) && x >= a && x <= b;
const quieto = { vx: 0, vy: 0, vz: 0 };
/** Los tejos a la millonésima de metro, igual en los dos equipos: el tiro siguiente parte de lo mismo. */
export const redondear = (j: Juego): Juego => ({ ...j, tejos: j.tejos.map((t) => ({ ...t, ...quieto, x: Math.round(t.x * M) / M, y: Math.round(t.y * M) / M, z: Math.round(t.z * M) / M })) });

export function empacarJuego(partido: number, j: Juego): string {
    return `S${JSON.stringify([partido, j.tiros, j.turno, j.abre, j.mano, ...j.puntos, j.gana === null ? 0 : j.gana + 1, ...j.tejos.flatMap((t) => [t.de, DONDE.indexOf(t.donde as "greda"), Math.round(t.x * M), Math.round(t.y * M), Math.round(t.z * M)])])}`;
}
export function desempacarJuego(t: string): { partido: number; juego: Juego } | null {
    const a = lista(t, "S", 8, 8 + POR_MANO * 2 * 5); if (!a || (a.length - 8) % 5 || !a.every(Number.isInteger)) return null;
    const [partido, tiros, turno, abre, mano, p0, p1, gana] = a as [number, number, number, number, number, number, number, number];
    if (!entero(partido, 0, 1e9) || !entero(tiros, 0, 1e5) || !entero(turno, 0, 1) || !entero(abre, 0, 1) || !entero(mano, 1, 1e4) || !entero(p0, 0, 99) || !entero(p1, 0, 99) || !entero(gana, 0, 2)) return null;
    const tejos: Tejo[] = [];
    for (let i = 8; i < a.length; i += 5) {
        const [de, donde, x, y, z] = [a[i]!, a[i + 1]!, a[i + 2]! / M, a[i + 3]! / M, a[i + 4]! / M];
        if (!entero(de, 0, 1) || !entero(donde, 0, 1) || Math.abs(x) > 12 || y < -2 || y > 30 || z < 0 || z > 2 || (donde === 0 && (Math.abs(x) > LADO || Math.abs(y - DISTANCIA) > LADO))) return null;
        tejos.push({ de: de as 0 | 1, donde: DONDE[donde]!, x, y, z, ...quieto });
    }
    return { partido, juego: { tejos, puntos: [p0, p1], turno: turno as 0 | 1, abre: abre as 0 | 1, mano, tiros, gana: gana ? ((gana - 1) as 0 | 1) : null } };
}
export interface Envio { partido: number; numero: number; v: V3 }
export const empacarTiro = (e: Envio): string => `T${JSON.stringify([e.partido, e.numero, e.v.x, e.v.y, e.v.z])}`;
export function desempacarTiro(t: string): Envio | null {
    const a = lista(t, "T", 5); if (!a || !entero(a[0]!, 0, 1e9) || !entero(a[1]!, 0, 1e5)) return null;
    const [partido, numero, x, y, z] = a as [number, number, number, number, number];
    return Math.abs(x) > 2 || y < 3 || y > 16 || z < 1 || z > 18 ? null : { partido, numero, v: { x, y, z } };
}
/** Dónde apunta quien está por lanzar, para verlo desde el otro lado. */
export interface Apunte { partido: number; numero: number; lado: number; fuerza: number }
export const empacarApunte = (a: Apunte): string => `A${JSON.stringify([a.partido, a.numero, Math.round(a.lado * 1e3) / 1e3, Math.round(a.fuerza * 1e3) / 1e3])}`;
export function desempacarApunte(t: string): Apunte | null {
    const a = lista(t, "A", 4); if (!a) return null; const [partido, numero, lado, fuerza] = a as [number, number, number, number];
    return Math.abs(lado) > 1 || fuerza < 0 || fuerza > 1 ? null : { partido, numero, lado, fuerza };
}
export const vale = (j: Juego, partido: number, e: Envio, quien: 0 | 1): boolean => e.partido === partido && e.numero === j.tiros && j.gana === null && j.turno === quien;
