/**
 * Un solo tipo para todo aviso de corte, venga de donde venga. Horas en minutos UTC desde 1970, como en el resto del mapa.
 * Un dato que falta es `null`: nunca cero, ni una fecha supuesta.
 */
export type Estado =
    | "cortado"      // no se pasa
    | "sentido"      // no se pasa en un sentido
    | "parcial"      // se pasa por menos pistas o por turnos
    | "restringido"  // se pasa con condiciones: cadenas, solo livianos, solo de día
    | "abierto";     // la fuente avisa que se abrió
export type Causa =
    | "aluvion" | "crecida" | "derrumbe" | "socavon" | "nieve" | "hielo" | "viento" | "tiempo" | "arbol" | "incendio" | "choque"
    | "manifestacion" | "obra" | "evento" | "puente" | "temporada" | "otra";
/** Hasta dónde se sabe el lugar. Solo «punto» y «tramo» se dibujan sobre el camino; lo demás se dice con palabras. */
export type Precision = "punto" | "tramo" | "via" | "comuna" | "region" | "pais";
/** «camino» cuida esa vía; «autoridad» es otra (policía, municipio, país vecino); «cita» es prensa que nombra a la autoridad; «prensa» habla sola. */
export type Clase = "camino" | "autoridad" | "cita" | "prensa";
export type Punto = readonly [lo: number, la: number];

export interface Corte {
    /** Único dentro de la fuente. */
    id: string;
    fuente: string;
    clase: Clase;
    /** Quiénes cuentan como una sola voz: medios del mismo dueño o que se copian. */
    familia: string;
    pais: string;
    estado: Estado;
    causa: Causa | null;
    /** Nombre de la vía como lo escribe la fuente. */
    via: string | null;
    /** Lo cerrado es una entrada, una salida o un enlace (`ramal`), o la vía de servicio (`lateral`): por la vía principal se pasa. */
    parte: "ramal" | "lateral" | null;
    km: readonly [desde: number, hasta: number] | null;
    comuna: string | null;
    region: string | null;
    precision: Precision;
    puntos: readonly Punto[];
    /** `true` si los puntos siguen el camino. Si es `false`, son solo los extremos y no se unen con una raya. */
    trazo: boolean;
    /** Texto de la fuente, limpio y recortado. */
    detalle: string;
    desde: number | null;
    /** Última vez que la fuente tocó este aviso. No es la hora en que lo leímos. */
    avisado: number | null;
    /** Término anunciado. */
    hasta: number | null;
    /** Vale solo a ciertas horas que la fuente no deja calcular. */
    porHoras: boolean;
    /** Es un plan o un permiso: la fuente no dice que alguien lo haya visto empezar. */
    programado: boolean;
    enlace: string | null;
}
/** Lo que dejó una lectura: si `descartados` crece, el formato cambió. */
export interface Lectura { cortes: Corte[]; /** Hora que la fuente pone a su propia lista. */ generado: number | null; vistos: number; descartados: number }
export interface Contexto { ahora: number }
/** Una fuente: qué se pide, con qué tope, con qué permiso y quién la lee. */
export interface Fuente {
    id: string; nombre: string; pais: string; clase: Clase; familia: string;
    url: string; hosts: readonly string[]; maxBytes: number; plazo?: number;
    /** Frase o nombre de la licencia y dónde está escrita. */
    licencia: string; condiciones: string;
    /** Lo que hay que escribir junto al dato. */
    credito: string;
    /** Minutos entre pedidos: nunca menos de lo que tarda la fuente en cambiar. */
    cada: number;
    /** Se arregló después del examen y no llegaron avisos nuevos para probarlo: no se publica hasta pasar una vuelta. */
    enPrueba: boolean;
    lee: (cuerpo: string, c: Contexto) => Lectura;
}
