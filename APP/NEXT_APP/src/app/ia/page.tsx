import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import { Vista } from "@/modules/landing/viva/Vista";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbSchema, type BreadcrumbTrail } from "@/lib/seo/schemas";
import { SITE_URL } from "@/lib/seo/metadata";
import { CASOS_IA, CUANTOS_CASOS } from "@/lib/ia";
import { aplicacionSchema, CAPTURA_IA } from "@/modules/ia/datos";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/juegos/juegos.css";
import "@/modules/ia/ia.css";
import { compartir } from "@/lib/seo/compartir";

/** /ia: los casos de IA, cada uno con su página. Aquí no se carga ningún modelo. */
const TITULO = "Casos de IA en el navegador";
const DESCRIPCION = `Reconoce qué ave canta, busca en tus fotos escribiendo, quita el ruido de un audio o mueve un títere con tu cara: ${CUANTOS_CASOS} casos de IA en tu navegador, gratis.`;

export const metadata: Metadata = {
    title: { absolute: `${TITULO} | devnico.cl` },
    description: DESCRIPCION,
    alternates: { canonical: "/ia" },
    ...compartir({ titulo: TITULO, descripcion: DESCRIPCION, ruta: "/ia", tarjeta: "ia" }),
};

const trail: BreadcrumbTrail = [
    { name: "Inicio", path: "" },
    { name: "IA", path: "/ia" },
];

function sinContexto(o: Record<string, unknown>) {
    const copia = { ...o };
    delete copia["@context"];
    return copia;
}

const coleccion = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${SITE_URL}/ia#pagina`,
    url: `${SITE_URL}/ia`,
    name: TITULO,
    description: DESCRIPCION,
    inLanguage: "es",
    isPartOf: { "@id": `${SITE_URL}/#website` },
    mainEntity: {
        "@type": "ItemList",
        itemListElement: CASOS_IA.map((c, i) => ({ "@type": "ListItem", position: i + 1, item: sinContexto(aplicacionSchema(c)) })),
    },
};

export default function IA() {
    const [ancho, alto] = CAPTURA_IA;
    return (
        <Esqueleto portada>
            <JsonLd schema={[coleccion, breadcrumbSchema(trail)]} />
            <main id="main-content" className="sm jg ia">
                <div className="ancho sm-migas"><Breadcrumbs trail={trail} /></div>

                <section id="inicio" className="jg-cab" aria-labelledby="ia-titulo">
                    <div className="ancho jg-cab-fila">
                        <h1 id="ia-titulo"><span className="linea-r"><span>IA</span></span></h1>
                        <p className="jg-lead" data-sube="" style={{ "--i": 1 } as CSSProperties}>Modelos que corren en tu navegador, con tu cara, tu voz, tu mano o una foto.</p>
                    </div>
                    <ul className="ancho jg-lista">
                        {CASOS_IA.map((c, i) => (
                            <li key={c.slug}>
                                {/* Sin next/link: cada caso necesita sus propias cabeceras (micrófono, cámara), que solo trae una carga completa. */}
                                <a className="jg-tarjeta" href={`/ia/${c.slug}`}>
                                    <img src={`/ia/${c.slug}-640.avif`} srcSet={`/ia/${c.slug}-640.avif 640w, /ia/${c.slug}-960.avif 960w, /ia/${c.slug}.avif 1280w`}
                                        sizes="(min-width: 900px) 580px, 100vw" width={ancho} height={alto} alt="" decoding="async"
                                        fetchPriority={i === 0 ? "high" : undefined} loading={i < 2 ? undefined : "lazy"} />
                                    <span className="jg-tarjeta-texto">
                                        <span className="jg-tarjeta-nombre">{c.nombre}</span>
                                        <span>{c.resumen}</span>
                                        <span className="jg-tarjeta-datos">{c.entrada}; descarga {c.pesoMB} MB una vez</span>
                                    </span>
                                </a>
                            </li>
                        ))}
                    </ul>
                </section>

                <section id="como-funcionan" className="plano" aria-labelledby="ia-como">
                    <Vista className="ancho jg-texto">
                        <h2 id="ia-como"><span className="linea-r"><span>Cómo funcionan</span></span></h2>
                        <p data-sube="" style={{ "--i": 1 } as CSSProperties}>
                            Los modelos se bajan de este mismo sitio y corren en tu equipo con WebAssembly: tu voz, tus fotos y el video de
                            tu cámara no salen de él. Solo «Lápiz» envía algo, y es el dibujo de lo que escribiste, para que un modelo de visión lo lea.
                        </p>
                        <p data-sube="" style={{ "--i": 2 } as CSSProperties}>
                            Lo que sale de un caso lo puedes guardar en este navegador, buscarlo después o seguir con él en otro: limpiar un audio y luego transcribirlo,
                            por ejemplo. Casi todos se pueden dejar listos para usarlos sin internet.
                        </p>
                        <p className="jg-otro" data-sube="" style={{ "--i": 3 } as CSSProperties}><a className="enlace-ir" href="/ia/guardado">Ver lo guardado</a></p>
                    </Vista>
                </section>
            </main>
        </Esqueleto>
    );
}
