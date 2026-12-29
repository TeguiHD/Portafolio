/**
 * Las fuentes que hoy se pueden pedir: responden sin clave, su robots.txt lo permite y su licencia, leída, deja usarlas en un sitio que ofrece servicios.
 * Lo que espera permiso está al final, con el motivo, y nadie lo pide.
 */
import * as A from "./lectores/abiertos";
import { leePasosAr, leeRutasAr } from "./lectores/argentina";
import { leeDatex } from "./lectores/datex";
import { leeWzdx } from "./lectores/wzdx";
import type { Quien } from "./base";
import type { Caja } from "./limpia";
import { pedir, type Pedir } from "./red";
import type { Contexto, Fuente, Lectura } from "./tipos";

const MB = 1_000_000, ARC = "/query?where=1%3D1&outFields=*&f=geojson&outSR=4326", BY4 = "CC BY 4.0", CC0 = "CC0 1.0";
type Lee = (cuerpo: string, c: Contexto, q: Quien & { caja: Caja; enlace?: string }) => Lectura;
/** [id, nombre, país, dirección, tope en MB, minutos, licencia, dónde se leyó, crédito, lector, caja, enlace para la persona] */
type Fila = readonly [string, string, string, string, number, number, string, string, string, Lee, Caja, string?];
const FILAS: readonly Fila[] = [
    ["es-dgt", "la DGT", "es", "https://nap.dgt.es/datex2/v3/dgt/SituationPublication/datex2_v37.xml", 12, 5, "CC BY", "https://datos.gob.es/es/catalogo/e00130502-incidencias-de-trafico-srti-en-formato-lod-datex-ii", "Dirección General de Tráfico (España)", leeDatex, [-18.5, 27.3, 4.6, 44]],
    ["es-madrid", "el Ayuntamiento de Madrid", "es", "https://informo.madrid.es/informo/tmadrid/incid_aytomadrid.xml", 3, 5, BY4, "https://datos.madrid.es/pages/condiciones-de-uso", "Origen de los datos: Ayuntamiento de Madrid", A.leeMadrid, [-4, 40.2, -3.4, 40.7]],
    ["fr-bison", "Bison Futé", "fr", "https://tipi.bison-fute.gouv.fr/bison-fute-ouvert/publicationsDIR/Evenementiel-DIR/grt/RRN/content.xml", 12, 6, "Licence Ouverte 2.0", "https://www.data.gouv.fr/datasets/62558686864eeafd3af07eac", "DGITM, Bison Futé", leeDatex, [-5.3, 41.2, 9.7, 51.2]],
    ["nl-ndw", "NDW", "nl", "https://opendata.ndw.nu/tijdelijke_verkeersmaatregelen_afsluitingen.xml.gz", 20, 10, CC0, "https://docs.ndw.nu/algemeen/data-gebruiksvoorwaarden/", "NDW (Países Bajos)", leeDatex, [3.2, 50.7, 7.3, 53.7]],
    ["be-vl", "Verkeerscentrum", "be", "https://www.verkeerscentrum.be/uitwisseling/datex2v3", 8, 10, "CC BY", "https://www.transportdata.be/dataset/datex2-feed-verkeerscentrum-vlaanderen-full-version", "Verkeerscentrum, Agentschap Wegen en Verkeer (Flandes)", leeDatex, [2.5, 50.6, 6, 51.6]],
    ["lu-cita", "CITA", "lu", "https://www.cita.lu/info_trafic/datex/situationrecord", 5, 10, CC0, "https://data.public.lu/fr/datasets/cita-evenements-trafic-en-datex-ii/", "CITA, Administration des ponts et chaussées (Luxemburgo)", leeDatex, [5.7, 49.4, 6.6, 50.2]],
    ["fi-digi", "Fintraffic", "fi", "https://tie.digitraffic.fi/api/traffic-message/v1/messages?situationType=TRAFFIC_ANNOUNCEMENT&includeAreaGeometry=false", 8, 5, BY4, "https://www.digitraffic.fi/en/terms-of-service/", "Fuente: Fintraffic / digitraffic.fi, licencia CC BY 4.0", A.leeDigitraffic, [19, 59, 32, 71]],
    ["is-irca", "la autoridad vial de Islandia", "is", "https://gagnaveita.vegagerdin.is/api/faerd2017_1", 3, 15, BY4, "https://www.vegagerdin.is/vegagerdin/gagnasafn/vefthjonustur/terms-and-conditions", "IRCA (Vegagerðin), estado de caminos, con la fecha del dato", A.leeIslandia, [-25, 63, -13, 67]],
    ["gb-tfl", "Transport for London", "gb", "https://api.tfl.gov.uk/Road/all/Disruption", 8, 5, "OGL v2 con términos de TfL", "https://tfl.gov.uk/corporate/terms-and-conditions/transport-data-service", "Powered by TfL Open Data. Contains OS data © Crown copyright and database rights. Geomni UK Map data © and database rights", A.leeTfl, [-0.7, 51.2, 0.5, 51.8]],
    ["ca-bc", "DriveBC", "ca", "https://api.open511.gov.bc.ca/events?format=json&status=ACTIVE&limit=500", 8, 5, "Open Government Licence – British Columbia", "https://www2.gov.bc.ca/gov/content/data/policy-standards/open-data/open-government-licence-bc", "Contains information licensed under the Open Government Licence – British Columbia", A.leeOpen511, [-140, 48, -113, 61]],
    ["ca-qc", "Transports Québec", "ca", "https://ws.mapserver.transports.gouv.qc.ca/swtq?service=wfs&version=2.0.0&request=getfeature&typename=ms:evenements&srsname=EPSG:4326&outputformat=geojson", 5, 15, BY4, "https://www.donneesquebec.ca/recherche/dataset/avertissement-routier", "Ministère des Transports et de la Mobilité durable du Québec", A.leeQuebec, [-80, 44.9, -56, 63]],
    ["ca-toronto", "la ciudad de Toronto", "ca", "https://secure.toronto.ca/opendata/cart/road_restrictions/v3?format=json", 12, 15, "Open Government Licence – Toronto", "https://ckan0.cf.opendata.inter.prod-toronto.ca/api/3/action/package_show?id=road-restrictions", "Contains information licensed under the Open Government Licence – Toronto", A.leeToronto, [-79.7, 43.5, -79, 43.9]],
    ["us-ca-07", "Caltrans", "us", "https://cwwp2.dot.ca.gov/data/d7/lcs/lcsStatusD07.json", 12, 5, "Dominio público", "https://dot.ca.gov/conditions-of-use", "Caltrans (California)", A.leeCaltrans, [-125, 32, -114, 42.1]],
    ["us-ia", "Iowa DOT", "us", `https://services.arcgis.com/8lRhdTsQyJpO52F1/arcgis/rest/services/CARS511_Iowa_View/FeatureServer/0${ARC}`, 5, 5, BY4, "https://511ia.org/help/terms-of-use", "Iowa DOT", A.leeIowa, [-97, 40, -90, 44]],
    ["nz-nzta", "NZTA", "nz", `https://services.arcgis.com/CXBb7LAjgIIdcsPt/arcgis/rest/services/NZTA_Highway_Information/FeatureServer/0${ARC}`, 8, 10, "CC BY 4.0 (NZTA)", "https://www.arcgis.com/home/item.html?id=ff0c25d3abcc49668703f0e8c2cfdf83", "NZ Transport Agency Waka Kotahi", A.leeNz, [166, -48, 179.5, -34]],
    ["au-wa", "Main Roads WA", "au", `https://services2.arcgis.com/cHGEnmsJ165IBJRM/arcgis/rest/services/WebEoc_RoadClosures/FeatureServer/4${ARC}`, 5, 10, BY4, "https://www.arcgis.com/home/item.html?id=6bb807d09b37476f83a073cb4660e932", "Main Roads Western Australia", A.leeWa, [112, -36, 129.1, -13]],
    ["hk-td", "el Departamento de Transporte de Hong Kong", "hk", "https://www.td.gov.hk/en/special_news/trafficnews.xml", 1, 3, "Términos de DATA.GOV.HK", "https://data.gov.hk/en/terms-and-conditions", "Transport Department, DATA.GOV.HK", A.leeHongKong, [113.8, 22.1, 114.5, 22.6]],
    // Obras de Estados Unidos: cada archivo trae escrita su licencia CC0.
    ...([["us-md", "Maryland", "https://filter.ritis.org/wzdx_v4.1/mdot.geojson"], ["us-mo", "Misuri", "https://traveler.modot.org/timconfig/feed/desktop/mo_wzdx.json"], ["us-mn", "Minnesota", "https://mn.carsprogram.org/carsapi_v1/api/wzdx"], ["us-ks", "Kansas", "https://kscars.kandrive.gov/carsapi_v1/api/wzdx"], ["us-in", "Indiana", "https://in.carsprogram.org/carsapi_v1/api/wzdx"], ["us-nd", "Dakota del Norte", "https://travelfiles.dot.nd.gov/geojson_nc/wzdx_geojson.json"]] as const)
        .map(([id, n, u]): Fila => [id, `Transportes de ${n}`, "us", u, 25, 15, "CC0 1.0, escrita en el archivo", u, `${n}, WZDx`, leeWzdx, [-125, 24, -66, 50]]),
    ["ar-rutas", "Vialidad Nacional de Argentina", "ar", "https://docs.google.com/spreadsheets/d/17AqjqeNvM4nG6cOUsUFKFaKXMiNmztYfzHIxeM9FcXk/gviz/tq?tqx=out:csv&sheet=tablavisible", 2, 15, BY4, "https://www.argentina.gob.ar/terminos-y-condiciones", "Vialidad Nacional (Argentina), CC BY 4.0", leeRutasAr, [-76, -56, -53, -21], "https://www.argentina.gob.ar/obras-publicas/vialidad-nacional/estado-de-las-rutas"],
    ["ar-pasos", "Argentina, pasos internacionales", "ar", "https://www.argentina.gob.ar/seguridad/pasosinternacionales/listado", 2, 15, BY4, "https://www.argentina.gob.ar/terminos-y-condiciones", "Ministerio de Seguridad (Argentina), CC BY 4.0", leePasosAr, [-76, -56, -53, -21], "https://www.argentina.gob.ar/seguridad/pasosinternacionales"],
];
const EN_PRUEBA = new Set(["gb-tfl"]);
export const FUENTES: readonly Fuente[] = FILAS.map(([id, nombre, pais, url, mb, cada, licencia, condiciones, credito, lee, caja, enlace]) => {
    const q = { id, familia: id, clase: "camino" as const, pais, caja, enlace };
    return { id, nombre, pais, clase: "camino" as const, familia: id, url, hosts: [new URL(url).hostname], maxBytes: mb * MB, plazo: 25_000, licencia, condiciones, credito, cada, enPrueba: EN_PRUEBA.has(id), lee: (s: string, c: Contexto) => lee(s, c, q) };
});
/** Pide y lee una fuente. Si falla, falla: quien llama guarda la copia anterior con su hora. */
export const trae = async (f: Fuente, c: Contexto, pide: Pedir = pedir): Promise<Lectura> => f.lee(await pide({ url: f.url, maxBytes: f.maxBytes, plazo: f.plazo, hosts: f.hosts }), c);

/** No se piden hasta tener permiso escrito o licencia. El lector del MOP está listo en `lectores/chile.ts`. */
export const EN_ESPERA = [
    { id: "cl-mop", nombre: "Vialidad (MOP), emergencias y pasos", falta: "Sin licencia escrita; la ficha pide coordinar el uso con el encargado. Además la lista no se movió en más de 24 h." },
    { id: "cl-red", nombre: "Red Movilidad, desvíos", falta: "Prohíbe el uso comercial sin autorización." },
    { id: "cl-metro", nombre: "Metro de Santiago, estado de la red", falta: "Condiciones que no permiten uso comercial sin permiso." },
    { id: "cl-ti", nombre: "Transporte Informa", falta: "Sin licencia escrita y solo en páginas web." },
    { id: "es-cat", nombre: "Servei Català de Trànsit", falta: "Aviso legal que robots.txt no deja leer." },
    { id: "de-autobahn", nombre: "Autobahn (Alemania)", falta: "Sin licencia escrita." },
    { id: "us-tx-aus", nombre: "Austin, WZDx", falta: "Licencia CC0, pero la descarga manda a otro servidor con una dirección firmada que cambia." },
    { id: "us-az", nombre: "Arizona e Idaho, WZDx", falta: "El archivo no trae licencia." },
] as const;
