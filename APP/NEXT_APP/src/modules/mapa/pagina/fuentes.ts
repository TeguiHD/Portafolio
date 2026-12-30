/** De dónde sale cada indicador, con la página oficial donde cualquiera puede revisarlo. */
import type { CabeceraTiempo, Fuente, Minuto } from "../tipos";
import type { Datos, Indicador } from "./filas";
import type { Glifo } from "./glifos";
import { mp25 } from "./pinturas";

export interface Origen { n: string; url: string; /** Qué es el dato y qué no cuenta. */ dice: string }
const GFS = { n: "Pronóstico GFS de la NOAA", url: "https://www.nco.ncep.noaa.gov/pmb/products/gfs/" };
export const ORIGENES: Record<Indicador, Origen> = {
    fuego: { n: "NASA FIRMS", url: "https://firms.modaps.eosdis.nasa.gov/map/", dice: "Calor visto por satélite. No siempre es un incendio, y bajo las nubes no se ve." },
    viento: { ...GFS, dice: "Un punto resume unos 25 km: un valle angosto puede tener otro viento." },
    temperatura: { ...GFS, dice: "En la cordillera puede errar varios grados." },
    lluvia: { ...GFS, dice: "Lo que cae en cada tramo de 3 horas." },
    aire: { n: "SINCA, Ministerio del Medio Ambiente", url: "https://sinca.mma.gob.cl/", dice: "Polvo fino, promedio de 24 horas. La norma es 50 µg/m³." },
    luz: { n: "SEC", url: "https://apps.sec.cl/INTONLINEv1/index.aspx", dice: "Lo que informan las empresas eléctricas, por comuna." },
    rios: { n: "Dirección General de Aguas", url: "https://snia.mop.gob.cl/dgasat/pages/dgasat_main/dgasat_main.htm", dice: "Estaciones sobre su umbral azul, amarillo o rojo." },
    sismos: { n: "CSN, por el EMSC", url: "https://www.sismologia.cl/", dice: "De 2,5 o más en 7 días. El Centro Sismológico Nacional es el registro oficial; llega por el EMSC (CC BY 4.0), y el USGS completa." },
    aeropuertos: { n: "Aeropuertos, por la NOAA", url: "https://aviationweather.gov/data/metar/", dice: "Hasta dónde se ve y a qué altura están las nubes, medido en la pista. Si un vuelo sale o no lo dice la aerolínea." },
};
const AEROPUERTOS: Origen = { n: "Aeropuertos, por la NOAA", url: "https://aviationweather.gov/data/metar/", dice: "Temperatura y viento medidos, no calculados. En Chile informan unos 33." };

export type Medida = "sismos" | "medido" | "fuego" | "aire" | "luz" | "rios" | "tiempo";
/** Cada cuántos minutos se le pregunta a cada fuente (servidor/estado.ts). */
export const REVISIONES: readonly { k: Medida; n?: string; cada: number; glifo: Glifo; origen?: Origen }[] = [
    { k: "sismos", cada: 3, glifo: "sismos" }, { k: "medido", n: "Tiempo de ahora", cada: 5, glifo: "temperatura", origen: AEROPUERTOS }, { k: "fuego", cada: 20, glifo: "fuego" }, { k: "luz", cada: 10, glifo: "luz" }, { k: "aire", cada: 15, glifo: "aire" }, { k: "rios", cada: 15, glifo: "rios" },
    { k: "tiempo", n: "Pronóstico", cada: 10, glifo: "viento", origen: { ...GFS, dice: "Viento, temperatura y lluvia de las próximas 48 horas. Se calcula cada 6 horas." } },
];

type Todo = Datos & { tiempo?: CabeceraTiempo | null };
/** De cuándo es lo último que entregó cada una. Undefined mientras llega; null si no hay dato. */
export function vistoDe(k: Medida, d: Todo): Minuto | null | undefined {
    if (k === "fuego") return d.hoy && d.hoy.fuentes.focos.visto;
    // De SINCA solo se muestra el polvo fino: que otro gas sea de hace media hora no lo pone al día.
    if (k === "aire") return d.aire && d.aire.estaciones.reduce<Minuto | null>((u, e) => { const t = mp25(e)?.t; return t !== undefined && (u === null || t > u) ? t : u; }, null);
    const llego = d[k];
    return llego && llego.fuente.visto;
}
/** La fuente que contestó por este indicador. Undefined mientras llega. */
export function fuenteDe(id: Indicador, d: Todo): Fuente | undefined {
    if (id === "fuego") return d.hoy?.fuentes.focos;
    if (id === "viento" || id === "temperatura" || id === "lluvia") return d.tiempo?.fuente;
    if (id === "aeropuertos") return d.medido?.fuente;
    const f = d[id]?.fuente;
    return f && { ...f, visto: vistoDe(id, d) ?? null };
}
