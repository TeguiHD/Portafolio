import { azar } from "./comun";

/**
 * Ambiente con profundidad: lo que cae o sube detrás del contenido (nieve, chispas, hojas) se reparte en tres planos.
 * Lo lejano es chico, lento y tenue; lo cercano, grande, rápido y escaso, como la nieve de varias capas de los sitios
 * que lo hacen bien. Cada elemento lleva sus valores en variables CSS; el CSS de cada temporada los anima.
 */
export type Plano = "lejos" | "medio" | "cerca";
export interface Rango { s: [number, number]; d: [number, number]; o: [number, number]; w: number }
export interface Pieza { plano: Plano; x: number; w: number; d: number; r: number; s: number; o: number; g: number }

/** `cuantos` por plano; `rapido` acorta los tiempos (una ráfaga). La semilla deja el reparto igual entre visitas. */
export function repartir(cuantos: Record<Plano, number>, rangos: Record<Plano, Rango>, semilla: number, rapido = false): Pieza[] {
    const r = azar(semilla), entre = ([a, b]: [number, number]) => a + r() * (b - a);
    return (Object.keys(cuantos) as Plano[]).flatMap((plano) => Array.from({ length: cuantos[plano] }, () => {
        const p = rangos[plano], d = entre(p.d) * (rapido ? 0.55 : 1);
        return { plano, x: r() * 100, w: r() * p.w - p.w / 2, d, r: rapido ? r() * 2 : -r() * d, s: entre(p.s), o: entre(p.o), g: r() };
    }));
}

/** Las variables CSS de una pieza. */
export const varsDe = (c: Pieza) => ({
    "--x": `${c.x.toFixed(1)}vw`, "--w": `${c.w.toFixed(1)}vw`, "--d": `${c.d.toFixed(1)}s`, "--r": `${c.r.toFixed(1)}s`,
    "--s": `${c.s.toFixed(1)}px`, "--o": c.o.toFixed(2), "--g": c.g.toFixed(2),
});

/** En el celular, la mitad. */
/** Preguntando por la media: `innerWidth` obliga a calcular la página entera en ese instante, justo mientras despierta. */
export const enCelular = () => matchMedia("(width < 760px)").matches;
