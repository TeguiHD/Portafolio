import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { compartir, conMarca } from "@/lib/seo/compartir";
import { SITE_URL } from "@/lib/seo/metadata";
import { breadcrumbSchema, type BreadcrumbTrail } from "@/lib/seo/schemas";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import indice from "@/modules/planeta/datos/indice.json";
import { Planeta, type IndicePagina } from "@/modules/planeta/pagina/Planeta";
import "@/modules/planeta/pagina/pagina.css";

/** /planeta: la historia de cualquier lugar del mundo desde que hay registro, y sus datos para bajar. */
const TITULO = "¿Cuánto cambió tu lugar? Clima, sismos y pozos";
const DESCRIPCION = "Elige cualquier lugar del mundo y compara dos épocas: temperatura, lluvia, terremotos, pozos y agua medida por satélite, con su fuente. Los datos se bajan en CSV.";

export const metadata: Metadata = {
    title: { absolute: conMarca(TITULO) }, description: DESCRIPCION, alternates: { canonical: "/planeta" },
    ...compartir({ titulo: TITULO, descripcion: DESCRIPCION, ruta: "/planeta", tarjeta: "planeta" }),
};
const trail: BreadcrumbTrail = [{ name: "Inicio", path: "" }, { name: "Chile ahora", path: "/mapa" }, { name: "¿Cuánto cambió tu lugar?", path: "/planeta" }];
const SERIES = ["temperatura", "lluvia", "estaciones", "sismos", "pozos", "agua", "fuego"] as const;
type Ficha = { nombre: string; enlace: string; licencia: string; licenciaUrl: string; cita: string };
const fuentes = indice.fuentes as Record<string, Ficha>, usadas = [...new Set(SERIES.flatMap((k) => indice.series[k].fuentes))];
/** El texto de la licencia; si no es una conocida, donde la fuente dice qué permite. */
const licencia = (f: Ficha) => (f.licencia.includes("CC BY-SA 3.0") ? "https://creativecommons.org/licenses/by-sa/3.0/deed.es" : f.licencia.startsWith("CC BY 4.0") ? "https://creativecommons.org/licenses/by/4.0/deed.es" : f.licenciaUrl);
const datos = {
    "@context": "https://schema.org", "@type": "Dataset", "@id": `${SITE_URL}/planeta#datos`, url: `${SITE_URL}/planeta`, name: "Historia del planeta por lugar", description: DESCRIPCION, inLanguage: "es", isAccessibleForFree: true,
    license: `${SITE_URL}/planeta#pl-fuentes`, temporalCoverage: `1880/${indice.cierre}`, spatialCoverage: "Todo el mundo", creator: { "@id": `${SITE_URL}/#person` }, isBasedOn: usadas.map((f) => fuentes[f].enlace),
    distribution: SERIES.map((k) => ({ "@type": "DataDownload", name: indice.series[k].nombre, encodingFormat: "application/zip", contentUrl: `${SITE_URL}/api/planeta/completo/${k}.zip` })),
};

export default function Pagina() {
    return (
        <Esqueleto>
            <JsonLd schema={breadcrumbSchema(trail)} />
            <JsonLd schema={datos} />
            <main className="ancho pagina-planeta">
                <Breadcrumbs trail={trail} />
                <h1>¿Cuánto cambió tu lugar?</h1>
                <p className="pl-bajada">Temperatura, lluvia y terremotos de cualquier parte del mundo, y pozos donde hay registro.</p>
                <Planeta indice={indice as unknown as IndicePagina} />
                <section className="pl-fuentes">
                    <h2 id="pl-fuentes">De dónde sale cada dato</h2>
                    <dl>
                        {SERIES.map((k) => <div key={k}><dt>{indice.series[k].nombre}</dt><dd>{indice.series[k].fuentes.map((f, i) => <span key={f}>{i > 0 && ". "}<a href={fuentes[f].enlace}>{fuentes[f].nombre}</a>: <a href={licencia(fuentes[f])}>{fuentes[f].licencia}</a></span>)}. {indice.series[k].que}</dd></div>)}
                        <div><dt>Mapa y lugares</dt><dd>Costas y ciudades del mundo de <a href="https://www.naturalearthdata.com/">Natural Earth</a>, de dominio público. Comunas de Chile de <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, con licencia ODbL.</dd></div>
                        <div><dt>Cuándo hay cambio</dt><dd>Se comparan los promedios de las dos épocas. Se dice que algo cambió solo si la diferencia es mayor que el vaivén normal entre años (prueba de Welch, 95 %) y si cada época tiene al menos 80 % de sus años medidos. En los pozos se mira solo la época de después, con ocho años medidos o más. De los terremotos se dan las dos cuentas y nada más.</dd></div>
                    </dl>
                    <details><summary>Cómo citar cada fuente</summary><ul>{usadas.map((f) => <li key={f}>{fuentes[f].cita}</li>)}</ul><p>Aquí van promediados y redondeados.</p></details>
                </section>
            </main>
        </Esqueleto>
    );
}
