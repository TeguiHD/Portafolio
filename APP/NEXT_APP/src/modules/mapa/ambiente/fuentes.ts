/** A quién se le pregunta, con qué permiso y cómo se lee. Ninguna de estas rutas está vedada por el robots.txt de su sitio (revisado el 29-12-2026). */
import { pedirTexto, type Pedir } from "../servidor/red";
import { alemania, canberra, cuentas, deBelgica, deReinoUnido, finlandia, francia, singapur, sos, taiwan, vertiendo, type Leida, type Vierte } from "./lectores";

const MB = 1024 * 1024, HORA = 3_600_000, corta = (ms: number) => `${new Date(ms).toISOString().slice(0, 19)}Z`;
interface Base { id: string; nombre: string; url: string; licencia: string }
export interface Medida extends Base {
    que: "aire" | "radiacion";
    /** Una red que solo mide en su país lo dice: por la ubicación, una estación pegada a la frontera quedaba en el de al lado. */ pais?: string;
    pide: (p: Pedir, ahora: number) => Promise<Leida[]>;
}
export interface Desagues extends Base { que: "vertidos"; capa: string }
export type Red = Medida | Desagues;
const DL = "dl-de/by-2-0", CC = "CC BY 4.0";
const fmi = (consulta: string, desde: number) => `https://opendata.fmi.fi/wfs?service=WFS&version=2.0.0&request=getFeature&storedquery_id=${consulta}&starttime=${corta(desde)}`;

export const MEDIDAS: readonly Medida[] = [
    { id: "bfs", que: "radiacion", pais: "DE", nombre: "Bundesamt für Strahlenschutz (BfS)", url: "https://odlinfo.bfs.de/", licencia: DL,
        pide: async (p) => alemania(await pedirTexto(p, "https://www.imis.bfs.de/ogc/opendata/ows?service=WFS&version=1.1.0&request=GetFeature&typeName=opendata:odlinfo_odl_1h_latest&outputFormat=application/json", { maxBytes: 4 * MB, plazo: 25_000 })) },
    { id: "teleray", que: "radiacion", nombre: "ASNR, réseau Téléray", url: "https://teleray.asnr.fr/", licencia: "Licence Ouverte 2.0",
        pide: async (p, ahora) => francia(await pedirTexto(p, `https://api.teleray.asnr.fr/wfs/collections/measures/items?limit=2000&sortby=-time&datetime=${corta(ahora - 0.9 * HORA)}/${corta(ahora)}`, { maxBytes: 4 * MB, plazo: 25_000 })) },
    { id: "stuk", que: "radiacion", pais: "FI", nombre: "STUK e Instituto Meteorológico de Finlandia", url: "https://en.ilmatieteenlaitos.fi/open-data", licencia: CC,
        pide: async (p) => finlandia("radiacion", await pedirTexto(p, "https://opendata.fmi.fi/wfs?service=WFS&version=2.0.0&request=getFeature&storedquery_id=stuk::observations::external-radiation::latest::multipointcoverage", { maxBytes: 3 * MB, plazo: 25_000 })) },
    { id: "nusc", que: "radiacion", pais: "TW", nombre: "Comisión de Seguridad Nuclear de Taiwán", url: "https://www.nusc.gov.tw/", licencia: "Open Government Data License 1.0",
        pide: async (p) => taiwan(await pedirTexto(p, "https://www.nusc.gov.tw/open/gammamonitor_u.csv", { maxBytes: MB, plazo: 20_000 })) },
    { id: "ukair", que: "aire", pais: "GB", nombre: "UK-AIR, Defra", url: "https://uk-air.defra.gov.uk/latest/currentlevels", licencia: "Open Government Licence v3.0",
        pide: async (p) => sos(await pedirTexto(p, "https://uk-air.defra.gov.uk/sos-ukair/api/v1/timeseries?phenomenon=6001&expanded=true", { maxBytes: 3 * MB, plazo: 30_000 }), "la-lo", deReinoUnido) },
    { id: "irceline", que: "aire", pais: "BE", nombre: "IRCELINE", url: "https://www.irceline.be/en", licencia: CC,
        pide: async (p) => sos(await pedirTexto(p, "https://geo.irceline.be/sos/api/v1/timeseries?phenomenon=6001&expanded=true", { maxBytes: 3 * MB, plazo: 30_000 }), "lo-la", deBelgica) },
    { id: "fmi", que: "aire", pais: "FI", nombre: "Instituto Meteorológico de Finlandia", url: "https://en.ilmatieteenlaitos.fi/air-quality", licencia: CC,
        pide: async (p, ahora) => finlandia("aire", await pedirTexto(p, `${fmi("urban::observations::airquality::hourly::multipointcoverage", ahora - 4 * HORA)}&parameters=PM25_PT1H_avg&bbox=19,59,32,71`, { maxBytes: 3 * MB, plazo: 25_000 })) },
    { id: "nea", que: "aire", pais: "SG", nombre: "National Environment Agency de Singapur", url: "https://www.nea.gov.sg/haze", licencia: "Open Data Licence de Singapur",
        pide: async (p) => singapur(await pedirTexto(p, "https://api-open.data.gov.sg/v2/real-time/api/pm25", { maxBytes: MB, plazo: 20_000 })) },
    { id: "act", que: "aire", pais: "AU", nombre: "ACT Health, Canberra", url: "https://www.data.act.gov.au/Environment/Air-Quality-Monitoring-Data/94a5-zqnn", licencia: CC,
        pide: async (p) => canberra(await pedirTexto(p, "https://www.data.act.gov.au/resource/94a5-zqnn.json?$order=datetime%20DESC&$limit=12", { maxBytes: MB, plazo: 20_000 })) },
];

const AGUA = "https://www.streamwaterdata.co.uk/pages/national-storm-overflow-hub";
const desagues = (id: string, nombre: string, capa: string): Desagues => ({ id, que: "vertidos", nombre, url: AGUA, licencia: CC, capa: `https://${capa}/FeatureServer/0/query` });
export const DESAGUES: readonly Desagues[] = [
    desagues("severn-trent", "Severn Trent Water", "services1.arcgis.com/NO7lTIlnxRMMG9Gw/arcgis/rest/services/Severn_Trent_Water_Storm_Overflow_Activity"),
    desagues("united-utilities", "United Utilities", "services5.arcgis.com/5eoLvR0f8HKb7HWP/arcgis/rest/services/United_Utilities_Storm_Overflow_Activity"),
    desagues("yorkshire", "Yorkshire Water", "services-eu1.arcgis.com/1WqkK5cDKUbF0CkH/arcgis/rest/services/Yorkshire_Water_Storm_Overflow_Activity"),
    desagues("northumbrian", "Northumbrian Water", "services-eu1.arcgis.com/MSNNjkZ51iVh8yBj/arcgis/rest/services/Northumbrian_Water_Storm_Overflow_Activity_2_view"),
    desagues("anglian", "Anglian Water", "services3.arcgis.com/VCOY1atHWVcDlvlJ/arcgis/rest/services/stream_service_outfall_locations_view"),
    desagues("wessex", "Wessex Water", "services.arcgis.com/3SZ6e0uCvPROr4mS/arcgis/rest/services/Wessex_Water_Storm_Overflow_Activity"),
    desagues("south-west", "South West Water", "services-eu1.arcgis.com/OMdMOtfhATJPcHe3/arcgis/rest/services/NEH_outlets_PROD"),
    desagues("southern", "Southern Water", "services-eu1.arcgis.com/6qJmARkS2dt2IjVA/arcgis/rest/services/SouthernWater_StormOverflowActivity_PROD_view"),
    desagues("thames", "Thames Water", "services2.arcgis.com/g6o32ZDQ33GpCIu3/arcgis/rest/services/Thames_Water_Storm_Overflow_Activity_(Production)_view"),
];
const CUENTA = encodeURIComponent(JSON.stringify([{ statisticType: "count", onStatisticField: "Status", outStatisticFieldName: "n" }]));
/** Dos pedidos chicos por compañía en vez de bajar los 14 mil sensores: los que vierten, y cuántos hay en cada estado. */
export async function pideDesagues(p: Pedir, d: Desagues): Promise<{ vierten: Vierte[]; sensores: number; mudos: number }> {
    const o = { maxBytes: 3 * MB, plazo: 25_000 };
    const vierten = vertiendo(await pedirTexto(p, `${d.capa}?where=Status%3D1&outFields=*&returnGeometry=false&f=json`, o));
    return { vierten, ...cuentas(await pedirTexto(p, `${d.capa}?where=1%3D1&groupByFieldsForStatistics=Status&outStatistics=${CUENTA}&f=json`, o)) };
}
export const REDES: readonly Red[] = [...MEDIDAS, ...DESAGUES];
/** Los únicos servidores a los que sale este paso. */
export const SERVIDORES: ReadonlySet<string> = new Set(["www.imis.bfs.de", "api.teleray.asnr.fr", "opendata.fmi.fi", "www.nusc.gov.tw", "uk-air.defra.gov.uk", "geo.irceline.be", "api-open.data.gov.sg", "www.data.act.gov.au", ...DESAGUES.map((d) => new URL(d.capa).hostname)]);
