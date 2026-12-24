import type { Suceso, Tipo } from "./reglas";

/**
 * Anotar algo que la persona hizo (una pieza 3D, una partida, un paso del contacto). Solo lo deja en la cola: quien la manda es
 * recolector.ts, que se carga con la página ya quieta. Si nunca se carga (robot, «No rastrear», mi propio navegador), no pasa nada.
 */
export const cola: Suceso[] = [];
let avisar: (() => void) | null = null;
export const alMedir = (f: (() => void) | null) => { avisar = f; };

export function anotar(t: Tipo, o: string): void {
    if (cola.length >= 40) return;
    cola.push({ t, o: o.slice(0, 80) });
    avisar?.();
}
