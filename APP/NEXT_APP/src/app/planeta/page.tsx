import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { compartir } from "@/lib/seo/compartir";
import { SITE_URL } from "@/lib/seo/metadata";
import { breadcrumbSchema, type BreadcrumbTrail } from "@/lib/seo/schemas";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import indice from "@/modules/planeta/datos/indice.json";
import { Planeta, type IndicePagina } from "@/modules/planeta/pagina/Planeta";
import "@/modules/planeta/pagina/pagina.css";

/** /planeta: la historia de cualquier lugar del mundo desde que hay registro, y sus datos para bajar. */
const TITULO = "¿Cuánto cambió tu lugar? Clima, terremotos y pozos desde 1880";
const DESCRIPCION = "Elige cualquier lugar del mundo y compara dos épocas: temperatura, lluvia, terremotos, pozos y agua bajo el suelo, con su fuente. Los datos se bajan en CSV.";

export const metadata: Metadata = {
    title: { absolute: `${TITULO} | devnico.cl` }, description: DESCRIPCION, alternates: { canonical: "/planeta" },
    ...compartir({ titulo: TITULO, descripcion: DESCRIPCION, ruta: "/planeta", tarjeta: "planeta" }),
};
const trail: BreadcrumbTrail = [{ name: "Inicio", path: "" }, { name: "Chile ahora", path: "/mapa" }, { name: "¿Cuánto cambió tu lugar?", path: "/planeta" }];
const SERIES = ["temperatura", "lluvia", "estaciones", "sismos", "pozos", "agua", "fuego"] as const;
const datos = {
    "@context": "https://schema.org", "@type": "Dataset", "@id": `${SITE_URL}/planeta#datos`, url: `${SITE_URL}/planeta`, name: "Historia del planeta por lugar", description: DESCRIPCION, inLanguage: "es", isAccessibleForFree: true,
    temporalCoverage: `1880/${indice.cierre}`, spatialCoverage: "Todo el mundo", creator: { "@id": `${SITE_URL}/#person` }, isBasedOn: Object.values(indice.fuentes).map((f) => f.enlace),
    distribution: SERIES.map((k) => ({ "@type": "DataDownload", name: indice.series[k].nombre, encodingFormat: "application/zip", contentUrl: `${SITE_URL}/api/planeta/completo/${k}.zip` })),
};

export default function Pagina() {
    const fuentes = indice.fuentes as Record<string, { nombre: string; enlace: string; licencia: string }>;
    return (
        <Esqueleto>
            <JsonLd schema={breadcrumbSchema(trail)} />
            <JsonLd schema={datos} />
            <main className="ancho pagina-planeta">
                <Breadcrumbs trail={trail} />
                <h1>¿Cuánto cambió tu lugar?</h1>
                <p className="pl-bajada">Temperatura, lluvia, terremotos y pozos de cualquier parte del mundo, desde que hay registro.</p>
                <Planeta indice={indice as unknown as IndicePagina} />
                <section className="pl-fuentes">
                    <h2 id="pl-fuentes">De dónde sale cada dato</h2>
                    <dl>
                        {SERIES.map((k) => <div key={k}><dt>{indice.series[k].nombre}</dt><dd>{indice.series[k].fuentes.map((f, i) => <span key={f}>{i > 0 && ". "}<a href={fuentes[f].enlace}>{fuentes[f].nombre}</a>: {fuentes[f].licencia}</span>)}. {indice.series[k].que}</dd></div>)}
                        <div><dt>Mapa</dt><dd>Costas y ciudades de <a href="https://www.naturalearthdata.com/">Natural Earth</a>, de dominio público.</dd></div>
                        <div><dt>Cuándo hay cambio</dt><dd>Se comparan los promedios de las dos épocas. Se dice que algo cambió solo si la diferencia es mayor que el vaivén normal entre años (prueba de Welch, 95 %) y si cada época tiene al menos 80 % de sus años medidos.</dd></div>
                    </dl>
                </section>
            </main>
        </Esqueleto>
    );
}
