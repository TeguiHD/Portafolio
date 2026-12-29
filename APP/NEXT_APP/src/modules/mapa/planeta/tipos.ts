/** Lo que entrega /api/mapa/planeta: qué pasa en todo el mundo. */
import type { CorteDicho, CorteMundo } from "../cortes/tipos-mundo";
import type { Minuto } from "../tipos";
import type { Zona } from "./paquete";
import type { TiempoMundo } from "./tiempo-capas";

/** Va en cada capa. Una capa sin dato lo dice: nunca queda en blanco ni parece un cero. */
export interface Estado {
    estado: "al-dia" | "atrasada" | "sin-dato";
    /** Quién contestó, con su nombre; vacío sin dato. */
    fuente: string;
    respaldo: boolean;
    /** Hora del dato más nuevo. */
    hasta: Minuto | null;
    /** Lo que hay que advertir: la falta, el atraso, el respaldo o la fuente que no contestó. Vacío si está todo. */
    dice: string;
}
export type Tipo = "sismo" | "ciclon" | "inundacion" | "volcan" | "sequia" | "incendio";
/** Una magnitud y quién la firma. */
export interface Magnitud { m: number; s: string }
export interface Grave {
    id: string; tipo: Tipo; /** 2 naranjo, 3 rojo. */ nivel: 2 | 3;
    titulo: string; /** Dónde queda, ya escrito. */ d: string; /** El viento de un ciclón o las magnitudes que difieren. */ nota: string;
    la: number; lo: number; desde: Minuto; hasta: Minuto; enlace: string | null;
}
export interface SismoMundo {
    id: string; t: Minuto; la: number; lo: number; /** Profundidad en km; null si no la dan. */ k: number | null;
    m: number; s: string;
    /** Las otras magnitudes del mismo sismo, solo si alguna se aparta en 0,3 o más. */
    otras?: Magnitud[];
    d: string;
}
export interface Vigente { id: string; titulo: string; /** Quién lo emite. */ de: string; emitido: Minuto; hasta: Minuto; enlace: string }
export interface Fuego extends Estado {
    /** Nombra el paquete de cuadros; null si no hay. */
    v: string | null; hecho: Minuto; /** Cuántas horas cubre. */ horas: number; total: number; zonas: Zona[];
}
/** Caminos cerrados, según las autoridades que lo publican con permiso de uso. No es todo el mundo: `paises` dice cuáles. */
export interface CortesPlaneta extends Estado { cerrados: number; aMedias: number; obras: number; sinLugar: number; paises: string[]; lista: CorteMundo[]; aChile: CorteDicho[] }
export interface Planeta {
    hecho: Minuto;
    graves: Estado & { lista: Grave[] };
    sismos: Estado & { lista: SismoMundo[] };
    tsunami: Estado & { avisos: Vigente[] };
    fuego: Fuego;
    cortes: CortesPlaneta;
}
/** Lo que entrega /api/mapa/planeta/tiempo. `hasta` es la hora de la corrida. */
export interface TiempoPlaneta extends Estado { tiempo: TiempoMundo | null }
/** Desde esta magnitud un sismo del mundo entra en la lista: bajo eso hay cientos por semana y casi ninguno hace daño. */
export const MAGNITUD_MUNDO = 4.5;
