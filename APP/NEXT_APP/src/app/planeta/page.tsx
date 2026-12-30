import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { compartir, conMarca } from "@/lib/seo/compartir";
import { SITE_URL } from "@/lib/seo/metadata";
import { breadcrumbSchema, type BreadcrumbTrail } from "@/lib/seo/schemas";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import indice from "@/modules/planeta/datos/indice.json";
import { Planeta, type IndicePagina } from "@/modules/planeta/pagina/Planeta";
import { primeraFrase } from "@/modules/planeta/primera";
import "@/modules/planeta/pagina/pagina.css";

/** /planeta: la historia de cualquier lugar del mundo desde que hay registro, y sus datos para bajar. En Chile, también si cambió el paisaje. */
const ALPHAEARTH = "https://developers.google.com/earth-engine/datasets/catalog/GOOGLE_SATELLITE_EMBEDDING_V1_ANNUAL", CC = "https://creativecommons.org/licenses/by/4.0/deed.es";
const TITULO = "¿Cuánto cambió tu lugar? Paisaje, clima y sismos";
const DESCRIPCION = "Elige un lugar y compara dos épocas: temperatura, lluvia, terremotos y pozos en todo el mundo. En Chile, también el paisaje, con fotos de satélite. Datos en CSV.";

export const metadata: Metadata = {
    title: { absolute: conMarca(TITULO) }, description: DESCRIPCION, alternates: { canonical: "/planeta" },
    ...compartir({ titulo: TITULO, descripcion: DESCRIPCION, ruta: "/planeta", tarjeta: "planeta" }),
};
const trail: BreadcrumbTrail = [{ name: "Inicio", path: "" }, { name: "Mapa", path: "/mapa" }, { name: "¿Cuánto cambió tu lugar?", path: "/planeta" }];
const SERIES = ["temperatura", "lluvia", "estaciones", "sismos", "pozos", "agua", "fuego"] as const;
type Ficha = { nombre: string; enlace: string; licencia: string; licenciaUrl: string; cita: string };
const fuentes = indice.fuentes as Record<string, Ficha>, usadas = [...new Set(SERIES.flatMap((k) => indice.series[k].fuentes))];
/** El texto de la licencia; si no es una conocida, donde la fuente dice qué permite. */
const licencia = (f: Ficha) => (f.licencia.includes("CC BY-SA 3.0") ? "https://creativecommons.org/licenses/by-sa/3.0/deed.es" : f.licencia.startsWith("CC BY 4.0") ? CC : f.licenciaUrl);
const datos = {
    "@context": "https://schema.org", "@type": "Dataset", "@id": `${SITE_URL}/planeta#datos`, url: `${SITE_URL}/planeta`, name: "Historia del planeta por lugar", description: DESCRIPCION, inLanguage: "es", isAccessibleForFree: true,
    license: `${SITE_URL}/planeta#pl-fuentes`, temporalCoverage: `1880/${indice.cierre}`, spatialCoverage: "Todo el mundo", creator: { "@id": `${SITE_URL}/#person` }, isBasedOn: [...usadas.map((f) => fuentes[f].enlace), ALPHAEARTH],
    distribution: SERIES.map((k) => ({ "@type": "DataDownload", name: indice.series[k].nombre, encodingFormat: "application/zip", contentUrl: `${SITE_URL}/api/planeta/completo/${k}.zip` })),
};

export default async function Pagina() {
    return (
        <Esqueleto barraQueda>
            <JsonLd schema={breadcrumbSchema(trail)} />
            <JsonLd schema={datos} />
            <main className="pagina-planeta">
                <Planeta indice={indice as unknown as IndicePagina} primera={await primeraFrase()} migas={<Breadcrumbs trail={trail} />}>
                <section className="pl-fuentes">
                    <h2 id="pl-fuentes">De dónde sale cada dato</h2>
                    <dl>
                        <div><dt>Paisaje, en Chile</dt><dd><a href={ALPHAEARTH}>AlphaEarth Foundations</a>, de Google y Google DeepMind: <a href={CC}>CC BY 4.0</a>. Resume en 64 números lo que vieron los satélites en cada cuadro de 10&nbsp;metros y cada año, de 2017 a 2025. Para separar un cambio de un año seco se aprendió con registros públicos de CONAF, CIREN, INFOR, INE, SERNAGEOMIN y la DGA, y con los mapas de <a href="https://storage.googleapis.com/earthenginepartners-hansen/GFC-2025-v1.13/download.html">Hansen y otros</a>, <a href="https://esa-worldcover.org">ESA WorldCover</a>, <a href="https://www.impactobservatory.com/global_maps">Impact Observatory</a>, <a href="https://global-surface-water.appspot.com/download">JRC</a>, NASA FIRMS y Global Renewables Watch. El mapa de cambios se comparte con licencia <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.es">CC BY-SA 4.0</a>. Las fotos son de <a href="https://dataspace.copernicus.eu/">Sentinel-2</a>, del programa Copernicus. No sirve para fijar límites de propiedad ni para fiscalizar.</dd></div>
                        {SERIES.map((k) => <div key={k}><dt>{indice.series[k].nombre}</dt><dd>{indice.series[k].fuentes.map((f, i) => <span key={f}>{i > 0 && ". "}<a href={fuentes[f].enlace}>{fuentes[f].nombre}</a>: <a href={licencia(fuentes[f])}>{fuentes[f].licencia}</a></span>)}. {indice.series[k].que}</dd></div>)}
                        <div><dt>Mapa y lugares</dt><dd>Costas y ciudades del mundo de <a href="https://www.naturalearthdata.com/">Natural Earth</a>, de dominio público. Comunas de Chile de <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, con licencia ODbL.</dd></div>
                        <div><dt>Cuándo hay cambio</dt><dd>Se comparan los promedios de las dos épocas. Se dice que algo cambió solo si la diferencia es mayor que el vaivén normal entre años (prueba de Welch, 95&nbsp;%) y si cada época tiene al menos 80&nbsp;% de sus años medidos. En los pozos se mira solo la época de después, con ocho años medidos o más; si en los dos últimos años el agua subió 20&nbsp;cm o más, se dice aparte. De los terremotos se dan las dos cuentas y nada más.</dd></div>
                    </dl>
                    <details><summary>Cómo citar cada fuente</summary><ul><li>The AlphaEarth Foundations Satellite Embedding dataset is produced by Google and Google DeepMind.</li>{usadas.map((f) => <li key={f}>{fuentes[f].cita}</li>)}</ul><p>Aquí van promediados y redondeados.</p></details>
                </section>
                </Planeta>
            </main>
        </Esqueleto>
    );
}
