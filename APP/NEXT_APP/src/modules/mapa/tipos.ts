/** Todas las horas van en minutos desde 1970 (UTC): se guardan cortas y la página las escribe en hora de Chile. */
export type Minuto = number;

export interface Fuente {
    /** Hora del dato más nuevo: última pasada, última corrida o última medición. */
    visto: Minuto | null;
    /** Cuándo contestó bien la fuente por última vez. */
    revisado: Minuto | null;
    /** El último intento no resultó: lo que se entrega es lo anterior, o nada. */
    falla: boolean;
}

// — Fuego —
export interface Lugar {
    /** Localidad más cercana y a cuántos kilómetros. */
    n: string; d: number;
    la: number; lo: number;
    /** Focos, potencia mayor (MW) y hora del más nuevo. */
    f: number; frp: number; u: Minuto;
    s: string[];
    /** Velocidad (km/h), hacia dónde sopla (grados desde el norte) y ráfaga (km/h). Null donde no hay pronóstico (Isla de Pascua). */
    w: [number, number, number] | null;
    p: [la: number, lo: number, min: Minuto][];
    /** Personas que viven a menos de 5 km del centro del grupo, según el censo de 2024. Null si no se sabe. */
    g?: number | null;
}
export interface Hoy {
    hecho: Minuto; fuentes: { focos: Fuente; viento: Fuente }; fijas: number; lugares: Lugar[];
    /** Focos de las 24 horas anteriores, contados hasta la misma hora de cada satélite. Null si falta alguno: no se compara con un día a medias. */
    ayer?: number | null;
}

// — Tiempo —
export type ClaveCapa = "viento" | "rafaga" | "temperatura" | "humedad" | "lluvia";
export interface Capa {
    k: ClaveCapa; unidad: string;
    /** Valor real = entero guardado × escala. */
    octetos: 1 | 2; escala: number;
    /** 2 en el viento: hacia el este y hacia el norte. */
    canales: 1 | 2;
}
export interface CabeceraTiempo {
    hecho: Minuto; fuente: Fuente;
    /** Identifica corrida y ventana: va en la dirección de los binarios. */
    v: string; corrida: Minuto;
    /** Malla de noroeste a sureste, por filas. */
    lat0: number; lon0: number; paso: number; nx: number; ny: number;
    horas: Minuto[]; capas: Capa[];
}
/** Pronóstico de un nodo, una lista por variable y un valor por hora. La lluvia es la de las 3 horas que terminan en esa hora. */
export interface SerieTiempo {
    v: string; corrida: Minuto; la: number; lo: number; horas: Minuto[];
    viento: number[]; rumbo: number[]; rafaga: number[]; temperatura: number[]; humedad: number[]; lluvia: number[];
}

// — Lo que miden los aeropuertos —
export interface Medicion {
    /** Código del aeropuerto: su lugar está en datos/estaciones.ts. */
    k: string; t: Minuto;
    /** Grados, y viento y ráfaga en km/h. Null si esa lectura no lo trae. */
    c: number | null; v: number | null; r: number | null;
    /** De dónde viene el viento, en grados. Null si es variable o hay calma. */
    d: number | null;
    x: "" | "lluvia" | "nieve" | "tormenta" | "niebla";
    /** Grados y viento que midió ayer a esta hora. No viene si esa lectura no se guardó. */
    a?: [c: number | null, v: number | null];
    /** Hasta dónde se ve, en metros; 10.000 quiere decir «10 km o más». No viene si ese aeropuerto no lo mide. */
    ve?: number;
    /** A cuántos metros sobre la pista empieza la primera capa que tapa el cielo. Solo si hay. */
    te?: number;
}
export interface Medido { hecho: Minuto; fuente: Fuente; estaciones: Medicion[] }

// — Sismos —
export interface Sismo { t: Minuto; m: number; /** Quién lo calculó: «CSN», «USGS»… */ s?: string; /** Profundidad en km. */ k: number; la: number; lo: number; n: string; d: number; /** Personas a menos de 50 km del epicentro, sin contar la profundidad. */ g?: number | null }
export interface Sismos {
    hecho: Minuto; fuente: Fuente; sismos: Sismo[];
    /** Hasta cuándo está completa la lista: la última vez que contestó el EMSC, por donde llega casi todo. Null si no ha contestado. */ emsc?: Minuto | null;
}

// — Aire —
export type Contaminante = "mp25" | "mp10" | "so2" | "no2" | "o3" | "co";
export interface Medida {
    q: Contaminante; x: number; u: string;
    /** Horas que promedia la fuente: 24 en material particulado, 8 en monóxido de carbono, 1 en el resto. */
    h: number;
    t: Minuto; atrasado: boolean;
}
export interface Estacion { k: string; n: string; la: number; lo: number; c: string; m: Medida[] }
export interface Aire { hecho: Minuto; fuente: Fuente; estaciones: Estacion[]; /** El polvo fino de cada estación ayer a esta hora, por su clave. */ ayer?: Record<string, number> | null }

// — Luz —
export interface Luz {
    hecho: Minuto; fuente: Fuente;
    total: number;
    /** Clientes sin luz ayer a la misma hora. */
    ayer?: number | null;
    /** [código de comuna, clientes]. Solo vienen las que tienen al menos uno. */
    comunas: [codigo: number, clientes: number][];
    /** Nombres de la fuente que no se pudieron ubicar, y cuántos clientes suman. */
    sinUbicar: { nombres: number; clientes: number };
}

// — Ríos —
export interface Rio {
    k: string; /** El río, y dónde se mide. */ n: string; en?: string; la: number; lo: number; c: number;
    /** 1 azul, 2 amarilla, 3 roja, según la leyenda del servicio de la DGA. */
    nivel: 1 | 2 | 3;
    /** Lectura y umbral. La fuente no declara la unidad. */
    x: number | null; umbral: number | null;
    t: Minuto;
}
export interface Rios { hecho: Minuto; fuente: Fuente; alertas: Rio[]; /** Cuántas alertas había ayer a esta hora. */ ayer?: number | null }
