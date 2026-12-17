import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import { Vista } from "@/modules/landing/viva/Vista";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbSchema, type BreadcrumbTrail } from "@/lib/seo/schemas";
import { SITE_URL } from "@/lib/seo/metadata";
import { CASOS_IA } from "@/lib/ia";
import { aplicacionSchema, CAPTURA_IA } from "@/modules/ia/datos";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/juegos/juegos.css";
import "@/modules/ia/ia.css";

/** /ia: los casos de IA, cada uno con su página. Aquí no se carga ningún modelo. */
const TITULO = "Casos de IA en el navegador";
const DESCRIPCION = "Transcribir y analizar tu voz, y escribir en el aire para que la IA lo lea: modelos que corren en tu navegador, gratis y sin cuenta.";

export const metadata: Metadata = {
    title: { absolute: `${TITULO} | devnico.cl` },
    description: DESCRIPCION,
    alternates: { canonical: "/ia" },
    openGraph: { title: TITULO, description: DESCRIPCION, url: "/ia", type: "website", images: [{ url: "/ia/voz.avif" }] },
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

                <section id="inicio" className="jg-cab" data-forma="marco" aria-labelledby="ia-titulo">
                    <div className="ancho jg-cab-fila">
                        <h1 id="ia-titulo"><span className="linea-r"><span>IA<i>.</i></span></span></h1>
                        <p className="jg-lead" data-sube="" style={{ "--i": 1 } as CSSProperties}>Modelos que corren en tu navegador, con tu voz o tu mano.</p>
                    </div>
                    <ul className="ancho jg-lista">
                        {CASOS_IA.map((c, i) => (
                            <li key={c.slug}>
                                {/* Sin next/link: cada caso necesita sus propias cabeceras (micrófono, cámara), que solo trae una carga completa. */}
                                <a className="jg-tarjeta" href={`/ia/${c.slug}`}>
                                    <img src={`/ia/${c.slug}-640.avif`} srcSet={`/ia/${c.slug}-640.avif 640w, /ia/${c.slug}-960.avif 960w, /ia/${c.slug}.avif 1280w`}
                                        sizes="(min-width: 900px) 580px, 100vw" width={ancho} height={alto} alt="" decoding="async"
                                        fetchPriority={i === 0 ? "high" : undefined} />
                                    <span className="jg-tarjeta-texto">
                                        <span className="jg-tarjeta-nombre">{c.nombre}</span>
                                        <span>{c.resumen}</span>
                                        <span className="jg-tarjeta-datos">{c.permiso === "microphone" ? "Micrófono o archivo · " : "Cámara o pantalla · "}descarga {c.pesoMB} MB una vez</span>
                                    </span>
                                </a>
                            </li>
                        ))}
                    </ul>
                </section>

                <section id="como-funcionan" className="plano" data-forma="marco" aria-labelledby="ia-como">
                    <Vista className="ancho jg-texto">
                        <h2 id="ia-como"><span className="linea-r"><span>Cómo funcionan</span></span></h2>
                        <p data-sube="" style={{ "--i": 1 } as CSSProperties}>
                            Los modelos se bajan de este mismo sitio y corren en tu equipo con WebAssembly: tu voz y el video de tu cámara
                            no salen de él. Solo «Lápiz» envía algo, y es el dibujo de lo que escribiste, para que un modelo de visión lo lea.
                        </p>
                    </Vista>
                </section>

                <section id="lo-que-no" className="plano" data-forma="marco" aria-labelledby="ia-no">
                    <Vista className="ancho jg-texto">
                        <h2 id="ia-no"><span className="linea-r"><span>Lo que no está aquí</span></span></h2>
                        <ul className="jg-puntos" data-sube="" style={{ "--i": 1 } as CSSProperties}>
                            <li>
                                <b>Leer los labios sin sonido.</b> Los modelos públicos que existen son en inglés, se equivocan en una de cada
                                cuatro palabras y su licencia no permite este uso.
                            </li>
                            <li>
                                <b>Saber si alguien miente por su cara.</b> No hay método confiable para eso: un veredicto de «miente» saldría
                                falso muy seguido, y le caería a una persona real.
                            </li>
                            <li>
                                <b>Adivinar lo que otro escribe o teclea.</b> Sirve sobre todo para espiar; aquí cada caso usa solo lo que tú
                                le das.
                            </li>
                        </ul>
                    </Vista>
                </section>
            </main>
        </Esqueleto>
    );
}
