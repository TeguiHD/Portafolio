import crudo from "./datos.json";

/** Las distancias van en km y los trazos en píxeles de la lámina. Los arma scripts/estudio-relaves/armar.mjs. */
export interface Derrame {
    id: string; n: string; pais: string; anio: number; /** m³ */ vol: number; w: number; h: number;
    /** Largo de la barra de escala, en píxeles y en km. */ escala: number; escalaKm: number;
    /** El fondo del valle desde la rotura, y su largo. */ camino: [number, number][]; largo: number;
    /** `real`: medida dentro de la huella. `publicada`: la de la tabla de Rana et al., contra la que se compara la fórmula. */
    real: number; publicada: number; modelo: number; formula: number;
    /** Null si el contorno no se puede publicar. */ huella: string | null; calculada: string;
}
export const DERRAMES = crudo as unknown as Derrame[];

const N1 = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 1 }), N0 = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 0 });
/** «300 metros», «2,1 km», «96 km». */
export const largo = (km: number) => (km < 0.95 ? `${N0.format(Math.round(km * 20) * 50)} metros` : km < 20 ? `${N1.format(km)} km` : `${N0.format(km)} km`);
/** «55 mil m³», «2,4 millones de m³». */
export const volumen = (m3: number) => (m3 >= 1e6 ? `${N1.format(m3 / 1e6)} millones de m³` : `${N0.format(m3 / 1e3)} mil m³`);
/** Entre la mitad y el doble de lo real: lo que se pidió antes de medir. */
export const acierta = (veces: number) => veces >= 0.5 && veces <= 2;
export const vecesModelo = (d: Derrame) => d.modelo / d.real, vecesFormula = (d: Derrame) => d.formula / d.publicada;

/** El punto del camino a esa fracción de su largo, en píxeles. */
export function enCamino(d: Derrame, f: number): [number, number] {
    const p = d.camino; let falta = f * p.slice(1).reduce((s, [x, y], i) => s + Math.hypot(x - p[i]![0], y - p[i]![1]), 0);
    for (let i = 1; i < p.length; i++) {
        const [ax, ay] = p[i - 1]!, [bx, by] = p[i]!, l = Math.hypot(bx - ax, by - ay);
        if (falta <= l) return [ax + ((bx - ax) * falta) / (l || 1), ay + ((by - ay) * falta) / (l || 1)];
        falta -= l;
    }
    return p.at(-1)!;
}
/** La fracción del camino más cercana a un punto tocado. */
export function cercaDe(d: Derrame, x: number, y: number): number {
    const p = d.camino; let largoPx = 0, mejor = 0, menos = Infinity;
    for (let i = 1; i < p.length; i++) {
        const [ax, ay] = p[i - 1]!, [bx, by] = p[i]!, l = Math.hypot(bx - ax, by - ay), t = l ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / (l * l))) : 0, q = Math.hypot(ax + (bx - ax) * t - x, ay + (by - ay) * t - y);
        if (q < menos) { menos = q; mejor = largoPx + l * t; }
        largoPx += l;
    }
    return mejor / largoPx;
}
