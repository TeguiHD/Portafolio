/** Lo que entrega /api/mapa/planeta: qué pasa en todo el mundo. */
import type { CorteDicho, CorteMundo } from "../cortes/tipos-mundo";
import type { Que } from "../ambiente/tipos";
import type { Resumen } from "../ambiente/resumen";
import type { Luz } from "../pais/luz";
import type { ViajePais } from "../pais/viaje";
import type { Fuente, Medicion, Minuto } from "../tipos";
import type { Zona } from "./paquete";
import type { SolarAhora } from "./solar";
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
    /** Los que nombra la fuente (ISO 3166): una sequía abarca varios y su punto cae en uno solo. */ paises?: readonly string[];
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
    /** Focos de las 24 horas anteriores; null si no se sabe. */
    ayer?: number | null;
    /** Los países con más focos: letras, los de hoy y los de ayer. */
    paises?: [iso: string, hoy: number, ayer: number | null][];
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
    /** Una respuesta guardada de antes llega sin ella. */
    solar?: SolarAhora;
    /** Solo lo que alguien mide y publica con permiso de uso. */
    ambiente?: Partial<Record<Que, Resumen>>;
}
/** Lo que entrega /api/mapa/planeta/tiempo. `hasta` es la hora de la corrida. */
export interface TiempoPlaneta extends Estado { tiempo: TiempoMundo | null }
/** Desde esta magnitud un sismo del mundo entra en la lista: bajo eso hay cientos por semana y casi ninguno hace daño. */
export const MAGNITUD_MUNDO = 4.5;

/** Lo que entrega /api/mapa/pais/<dos letras>: lo mismo, de un solo país. */
export interface EstacionPais extends Medicion { n: string; la: number; lo: number; /** 3, una ciudad de un millón; 0, sin ciudad cerca. */ p: number }
export interface PaisAhora {
    hecho: Minuto; iso: string; nombre: string; /** Oeste, sur, este y norte. */ caja: readonly [number, number, number, number];
    fuego: Estado & { total: number; ayer: number | null; zonas: Zona[] };
    /** De la semana, adentro o a menos de 150 km, de mayor a menor. `dia` y `ayer`: cuántos en las últimas 24 horas y en las anteriores. */
    sismos: Estado & { dia: number; ayer: number; lista: SismoMundo[] };
    graves: Estado & { lista: Grave[] };
    /** `mira`: ese país publica sus cortes con permiso de uso. Si no, no se sabe si hay. */
    cortes: Estado & { mira: boolean; cerrados: number; ayer: number | null; lista: CorteMundo[] };
    medido: { fuente: Fuente; estaciones: EstacionPais[] };
    /** Lo que falta aquí es que ese país no lo publica con permiso de uso. */
    ambiente?: Partial<Record<Que, Resumen>>;
    /** Avisos de salud para quien viaja, y los que son para casi todo el mundo. */
    viaje?: ViajePais & { casiTodos: string[] };
    /** Con qué se hace su electricidad; null si nadie lo publica. */
    luzDe?: Luz | null;
}
