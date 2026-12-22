import { armar, cabe, copiar, lugarLibre, SAQUE_X, type Mesa, type Suceso } from "./motor";

/** Bola 8, como se juega entre amigos: sin cantar troneras. Aquí no hay física: entra lo que pasó en un tiro y sale de quién es el turno. */
export type Grupo = "lisas" | "rayadas";
export type Falta = "blanca" | "nada" | "ajena" | "ocho";
export interface Juego {
    mesa: Mesa;
    /** De quién es el tiro (0 o 1), cuántos van y qué grupo le tocó al jugador 0. */
    turno: 0 | 1; tiros: number; grupo: Grupo | null;
    /** El siguiente tiro es el saque; la blanca se puede poner donde se quiera. */
    saque: boolean; mano: boolean;
    gana: 0 | 1 | null;
}
export interface Resumen { /** Primera bola que tocó la blanca; 0 si ninguna. */ primera: number; entraron: number[] }
export interface Parte { falta: Falta | null; entraron: number[]; /** Se repartieron los grupos con este tiro. */ reparte: boolean; sigue: boolean; motivoFin: "metio" | "antes" | "falta" | null }

export const grupoDe = (n: number): Grupo | null => (n === 0 || n === 8 ? null : n < 8 ? "lisas" : "rayadas");
const otro = (g: Grupo): Grupo => (g === "lisas" ? "rayadas" : "lisas");
export const grupoDelJugador = (j: Juego, quien: 0 | 1): Grupo | null => (j.grupo ? (quien === 0 ? j.grupo : otro(j.grupo)) : null);
export const nuevoJuego = (azar: () => number, parte: 0 | 1 = 0): Juego => ({ mesa: armar(azar), turno: parte, tiros: 0, grupo: null, saque: true, mano: true, gana: null });
export const quedan = (m: Mesa, g: Grupo): number[] => m.bolas.filter((b) => !b.fuera && grupoDe(b.n) === g).map((b) => b.n);
/** Las bolas a las que se puede apuntar primero. */
export function legales(j: Juego): number[] {
    const g = grupoDelJugador(j, j.turno);
    if (!g) return j.mesa.bolas.filter((b) => !b.fuera && b.n !== 0 && (j.saque || b.n !== 8)).map((b) => b.n);
    const mias = quedan(j.mesa, g); return mias.length ? mias : [8];
}
export function resumir(sucesos: readonly Suceso[]): Resumen {
    const c = sucesos.find((s) => s.que === "choque" && (s.a === 0 || s.b === 0)) as { a: number; b: number } | undefined;
    return { primera: c ? c.a || c.b : 0, entraron: sucesos.flatMap((s) => (s.que === "entra" ? [s.a] : [])) };
}
const reponer = (m: Mesa, n: number, x: number, y: number, tope?: number) => { const b = m.bolas[m.bolas.findIndex((q) => q.n === n)], [px, py] = lugarLibre(m, x, y, n, tope); Object.assign(b, { x: px, y: py, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0, fuera: 0 }); };

/** Cierra un tiro ya detenido: `antes` es el juego con la mesa de antes del tiro y `mesa`, cómo quedó. */
export function cerrarTiro(antes: Juego, mesa: Mesa, r: Resumen): { juego: Juego; parte: Parte } {
    const m = copiar(mesa), yo = antes.turno, mio = grupoDelJugador(antes, yo), valen = legales(antes), metio8 = r.entraron.includes(8), blanca = r.entraron.includes(0);
    const falta: Falta | null = blanca ? "blanca" : r.primera === 0 ? "nada" : antes.saque || valen.includes(r.primera) ? null : r.primera === 8 ? "ocho" : "ajena";
    const j: Juego = { ...antes, mesa: m, tiros: antes.tiros + 1, saque: false, mano: false };
    const parte: Parte = { falta, entraron: r.entraron, reparte: false, sigue: false, motivoFin: null };
    if (metio8 && antes.saque) reponer(m, 8, 0.635, 0); // En el saque, la 8 vuelve a la mesa.
    else if (metio8) {
        const gano = !falta && !!mio && valen.length === 1 && valen[0] === 8;
        j.gana = gano ? yo : ((1 - yo) as 0 | 1); parte.motivoFin = gano ? "metio" : falta && valen[0] === 8 && valen.length === 1 ? "falta" : "antes";
        if (blanca) reponer(m, 0, SAQUE_X, 0);
        return { juego: j, parte };
    }
    const buenas = r.entraron.filter((n) => grupoDe(n));
    if (falta) { if (blanca) reponer(m, 0, SAQUE_X, 0); j.mano = true; j.turno = (1 - yo) as 0 | 1; return { juego: j, parte }; }
    if (!antes.grupo && !antes.saque && buenas.length) { const g = grupoDe(buenas[0])!; j.grupo = yo === 0 ? g : otro(g); parte.reparte = true; }
    parte.sigue = antes.grupo || !antes.saque ? buenas.some((n) => grupoDe(n) === grupoDelJugador(j, yo)) : r.entraron.length > 0;
    if (!parte.sigue) j.turno = (1 - yo) as 0 | 1;
    return { juego: j, parte };
}
/** Mueve la blanca con la mano. En el saque, solo detrás de la línea. */
export function ponerBlanca(j: Juego, x: number, y: number): boolean {
    if (!j.mano || (j.saque && x > SAQUE_X + 1e-6) || !cabe(j.mesa, x, y)) return false;
    const b = j.mesa.bolas[0]; b.x = x; b.y = y; return true;
}
