import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import { Vista } from "@/modules/landing/viva/Vista";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbSchema, type BreadcrumbTrail } from "@/lib/seo/schemas";
import { SITE_URL } from "@/lib/seo/metadata";
import { portadaIA, portadasIA } from "@/lib/portadas-ia";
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

/** Primero lo que ahorra trabajo; lo demás, en filas. */
const TRABAJO = ["boleta", "voz", "letra-chica", "subraya", "limpia", "traduce", "subtitula", "cuenta"];
const GRUPOS = [
    { nombre: "Para el trabajo", casos: TRABAJO.map((s) => CASOS_IA.find((c) => c.slug === s)!) },
    { nombre: "Con tus fotos, tu voz y tu cámara", casos: CASOS_IA.filter((c) => !TRABAJO.includes(c.slug)) },
];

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
                        <p className="jg-lead" data-sube="" style={{ "--i": 1 } as CSSProperties}>Lee una boleta, transcribe una reunión o busca en tus PDF. Lo que abres no sale de tu equipo.</p>
                    </div>
                    {GRUPOS.map((g, n) => <div key={g.nombre} className="ancho ia-grupo"><h2>{g.nombre}</h2><ul className={n ? "jg-lista jg-chicas" : "jg-lista"}>
                        {g.casos.map((c, i) => (
                            <li key={c.slug}>
                                {/* Sin next/link: cada caso necesita sus propias cabeceras (micrófono, cámara), que solo trae una carga completa. */}
                                <a className="jg-tarjeta" href={`/ia/${c.slug}`}>
                                    <img src={portadaIA(c.slug, 640)} srcSet={portadasIA(c.slug)}
                                        sizes={n ? "150px" : "(min-width: 900px) 580px, 100vw"} width={ancho} height={alto} alt="" decoding="async"
                                        fetchPriority={!n && i === 0 ? "high" : undefined} loading={!n && i < 2 ? undefined : "lazy"} />
                                    <span className="jg-tarjeta-texto">
                                        <span className="jg-tarjeta-nombre">{c.nombre}</span>
                                        <span>{c.resumen}</span>
                                        <span className="jg-tarjeta-datos">{c.entrada}; descarga {c.pesoMB}&nbsp;MB una vez</span>
                                    </span>
                                </a>
                            </li>
                        ))}
                    </ul></div>)}
                </section>

                <section id="como-funcionan" className="plano" aria-labelledby="ia-como">
                    <Vista className="ancho jg-texto">
                        <h2 id="ia-como"><span className="linea-r"><span>Cómo funcionan</span></span></h2>
                        <p data-sube="" style={{ "--i": 1 } as CSSProperties}>
                            Los modelos se bajan de este sitio y corren en tu equipo: tu voz, tus fotos y el video de tu cámara no salen de él. Solo «Lápiz» envía el dibujo de lo que escribiste, para leerlo.
                        </p>
                        <p data-sube="" style={{ "--i": 2 } as CSSProperties}>
                            Un resultado se puede guardar aquí y seguir en otro caso: limpiar un audio y después transcribirlo. Casi todos se pueden dejar listos para usar sin internet.
                        </p>
                        <p className="jg-otro" data-sube="" style={{ "--i": 3 } as CSSProperties}><a className="enlace-ir" href="/ia/guardado">Ver lo guardado</a></p>
                    </Vista>
                </section>
            </main>
        </Esqueleto>
    );
}
