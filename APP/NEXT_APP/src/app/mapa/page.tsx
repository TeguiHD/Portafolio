import type { Metadata } from "next";
import { Fragment } from "react";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { compartir, conMarca } from "@/lib/seo/compartir";
import { SITE_URL } from "@/lib/seo/metadata";
import { breadcrumbSchema, type BreadcrumbTrail } from "@/lib/seo/schemas";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import centros from "@/modules/mapa/datos/centros.json";
import chile from "@/modules/mapa/datos/chile.json";
import { FONDOS } from "@/modules/mapa/pagina/fondos";
import { Mapa } from "@/modules/mapa/pagina/Mapa";
import { FUENTES as CORTES } from "@/modules/mapa/cortes/fuentes";
import { DEL_PLANETA } from "@/modules/mapa/pagina/planeta/fuentes";
import { NORMA_24H } from "@/modules/mapa/punto";
import "@/modules/mapa/pagina/pagina.css";

/** /mapa: qué pasa ahora en cada comuna de Chile, con datos oficiales. */
const TITULO = "Chile ahora: fuego, lluvia, aire, luz y sismos";
const DESCRIPCION = "Qué pasa ahora en Chile, hasta la calle, y en todo el mundo: focos de calor, viento, lluvia, aire, cortes de luz, ríos y sismos, con su fuente y su hora.";

export const metadata: Metadata = {
    title: { absolute: conMarca(TITULO) }, description: DESCRIPCION, alternates: { canonical: "/mapa" },
    ...compartir({ titulo: TITULO, descripcion: DESCRIPCION, ruta: "/mapa", tarjeta: "mapa" }),
};
/** Solo las que se piden: una que espera su prueba no se nombra como fuente. */
const DE_CORTES = CORTES.filter((f) => !f.enPrueba);
const trail: BreadcrumbTrail = [{ name: "Inicio", path: "" }, { name: "Mapa", path: "/mapa" }];
const app = {
    "@context": "https://schema.org", "@type": "WebApplication", "@id": `${SITE_URL}/mapa#app`, url: `${SITE_URL}/mapa`, name: "Chile ahora", description: DESCRIPCION, inLanguage: "es",
    applicationCategory: "UtilitiesApplication", operatingSystem: "Cualquiera", isAccessibleForFree: true, offers: { "@type": "Offer", price: 0, priceCurrency: "CLP" },
    isPartOf: { "@id": `${SITE_URL}/#website` }, author: { "@id": `${SITE_URL}/#person` },
};

export default function Pagina() {
    return (
        <Esqueleto barraQueda>
            <JsonLd schema={breadcrumbSchema(trail)} />
            <JsonLd schema={app} />
            <main className="pagina-mapa">
                <Mapa contorno={chile as never} centros={centros as never} norma={NORMA_24H.mp25.limite} migas={<Breadcrumbs trail={trail} />}>
                    <p>Esto no es una alerta oficial y puede faltar un incendio. Las evacuaciones las avisa <a href="https://senapred.cl/">SENAPRED</a>. El mapa no dice hacia dónde avanzará el fuego: <a href="/decisiones#no-pasaron">por qué</a>.</p>
                    <p>Tu ubicación se usa en tu equipo y esta página no la manda.</p>
                    <details>
                        <summary>Fuentes de todo el mundo</summary>
                        <dl>
                            {DEL_PLANETA.map((f) => <div key={f.n}><dt>{f.n}</dt><dd>{f.de.map((x, i) => <Fragment key={x.url}>{i ? (i === f.de.length - 1 ? " y " : ", ") : ""}<a href={x.url}>{x.n}</a></Fragment>)}. {f.dice}</dd></div>)}
                            <div><dt>Cortes de ruta</dt><dd>Lo que informa quien administra cada camino. De Chile todavía no hay una fuente que se pueda usar.
                                <ul>{DE_CORTES.map((f) => <li key={f.id}>{f.credito}. <a href={f.condiciones}>{f.licencia}</a></li>)}</ul></dd></div>
                        </dl>
                    </details>
                    <details>
                        <summary>Fuentes del mapa y sus fondos</summary>
                        <dl>
                            <div><dt>Mapa</dt><dd>Calles y costa de <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>; las de fuera de Chile las entrega <a href="https://openfreemap.org/">OpenFreeMap</a>. Límites de comunas de la <a href="https://www.bcn.cl/siit/mapas_vectoriales">Biblioteca del Congreso Nacional</a>, simplificados.</dd></div>
                            {FONDOS.map((f) => <div key={f.n}><dt>{f.n}</dt><dd><a href={f.url}>{f.quien}</a>. {f.dice}</dd></div>)}
                        </dl>
                    </details>
                    <p><a href="/planeta">Cuánto cambió el clima donde vives</a></p>
                </Mapa>
            </main>
        </Esqueleto>
    );
}
