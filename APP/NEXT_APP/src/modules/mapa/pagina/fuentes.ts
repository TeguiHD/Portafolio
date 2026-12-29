/** De dónde sale cada indicador, con la página oficial donde cualquiera puede revisarlo. */
import type { CabeceraTiempo, Fuente } from "../tipos";
import type { Datos, Indicador } from "./filas";

export interface Origen { n: string; url: string; /** Qué es el dato y qué no cuenta. */ dice: string }
const GFS = { n: "Pronóstico GFS de la NOAA", url: "https://www.nco.ncep.noaa.gov/pmb/products/gfs/" };
export const ORIGENES: Record<Indicador, Origen> = {
    fuego: { n: "NASA FIRMS", url: "https://firms.modaps.eosdis.nasa.gov/map/", dice: "Focos de calor vistos por satélite en las últimas 24 horas. Un foco no siempre es un incendio, y bajo las nubes no se ve ninguno." },
    viento: { ...GFS, dice: "Pronóstico, no medición. Cada punto resume unos 25 km, así que un valle angosto puede tener otro viento." },
    temperatura: { ...GFS, dice: "Pronóstico, no medición. En la cordillera puede errar varios grados." },
    lluvia: { ...GFS, dice: "Pronóstico de lo que cae en cada tramo de 3 horas." },
    aire: { n: "SINCA, Ministerio del Medio Ambiente", url: "https://sinca.mma.gob.cl/", dice: "Polvo fino (MP2,5) promedio de 24 horas en cada estación, frente a la norma diaria de 50 µg/m³." },
    luz: { n: "SEC", url: "https://apps.sec.cl/INTONLINEv1/index.aspx", dice: "Clientes sin suministro por comuna, según informan las empresas eléctricas." },
    rios: { n: "Dirección General de Aguas", url: "https://snia.mop.gob.cl/dgasat/pages/dgasat_main/dgasat_main.htm", dice: "Estaciones que pasaron su umbral azul, amarillo o rojo." },
    sismos: { n: "USGS", url: "https://earthquake.usgs.gov/earthquakes/map/", dice: "Magnitud 2,5 o más en 7 días. El registro oficial de Chile es el del Centro Sismológico Nacional, y puede dar otra magnitud." },
};

/** La fuente que contestó por este indicador. Undefined mientras llega. */
export function fuenteDe(id: Indicador, d: Datos & { tiempo?: CabeceraTiempo | null }): Fuente | undefined {
    if (id === "fuego") return d.hoy?.fuentes.focos;
    if (id === "viento" || id === "temperatura" || id === "lluvia") return d.tiempo?.fuente;
    return d[id]?.fuente;
}
