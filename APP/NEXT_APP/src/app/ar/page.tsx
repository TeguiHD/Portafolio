import type { Metadata } from "next";
import type { ReactNode } from "react";
import { headers } from "next/headers";
import Link from "next/link";
import QRCode from "qrcode";
import { AR_DEMO } from "@/lib/ar-demo";
import { AR_GUIDE_FAQ, AR_GUIDE_UPDATED } from "@/lib/seo/ar-guide";
import { SITE_NAME, SITE_URL } from "@/lib/seo/metadata";
import { ArLaunchPanel } from "@/components/qr/ArLaunchPanel";
import { ModelPreview } from "@/components/qr/ModelPreview";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbSchema, type BreadcrumbTrail } from "@/lib/seo/schemas";
import { arQuery, detectPlatform, parseArParams, type ArModel, type ArPlatform } from "@/lib/ar-launch";
import { Vista } from "@/modules/landing/viva/Vista";
import { EN_LA_MESA, POSTER, POSTER_ALTO, POSTER_ANCHO } from "@/modules/taller3d/datos";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/como-se-hizo/como-se-hizo.css";
import "@/modules/taller3d/taller3d.css";
import "@/modules/ar/ar.css";

/**
 * /ar — visor de realidad aumentada para los QR del generador.
 *
 * Sin parámetros: landing indexable. Con parámetros válidos: lanzador nativo
 * (Quick Look en iOS, Scene Viewer en Android) y vista 3D opcional que carga
 * su biblioteca solo al activarla; en desktop, un QR para pasar al móvil. Con parámetros inválidos: error
 * seguro que no refleja la entrada. El servidor nunca descarga el modelo ni el
 * póster. Diseño: docs/superpowers/specs/2026-08-05-qr-ar-design.md
 */

type SearchParams = Record<string, string | string[] | undefined>;

/**
 * ¿Trae un modelo? Solo cuentan los parámetros del generador: un enlace compartido con ?utm_source= o ?fbclid= es la
 * guía, no «Este enlace de realidad aumentada no es válido».
 */
const PARAMS_AR = ["glb", "usdz", "t", "p"];
const traeModelo = (sp: SearchParams) => PARAMS_AR.some((k) => sp[k] !== undefined);

const trail: BreadcrumbTrail = [
    { name: "Inicio", path: "" },
    { name: "Realidad aumentada", path: "/ar" },
];

export async function generateMetadata({ searchParams }: { searchParams: Promise<SearchParams> }): Promise<Metadata> {
    const sp = await searchParams;
    if (traeModelo(sp)) {
        // Contenido de terceros bajo este dominio: nunca se indexa.
        return { title: { absolute: "Ver en realidad aumentada" }, robots: { index: false, follow: false } };
    }
    const title = "QR con Realidad Aumentada: guía y generador gratis";
    const description = "Crea un QR para modelos 3D. Consulta formatos GLB y USDZ, compatibilidad con iPhone y Android, prueba un ejemplo y genera tu experiencia de realidad aumentada.";
    return {
        title: { absolute: title },
        description,
        alternates: { canonical: "/ar" },
        openGraph: { type: "website", locale: "es_CL", siteName: SITE_NAME, url: `${SITE_URL}/ar`, title, description, images: ["/opengraph-image"] },
        twitter: { card: "summary_large_image", title, description },
    };
}

async function requestOrigin(): Promise<string> {
    const h = await headers();
    const proto = h.get("x-forwarded-proto") ?? "https";
    const host = h.get("x-forwarded-host") ?? h.get("host") ?? "devnico.cl";
    return `${proto}://${host}`;
}

export default async function ArPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
    const sp = await searchParams;
    if (!traeModelo(sp)) return <Guia />;

    const model = parseArParams(sp);
    if (!model) return <Invalido />;

    const platform = detectPlatform((await headers()).get("user-agent") ?? "");
    const qrSvg = await QRCode.toString(`${await requestOrigin()}/ar?${arQuery(model)}`, {
        type: "svg", margin: 4, errorCorrectionLevel: "M", color: { dark: "#0b1017", light: "#ffffff" },
    });

    return (
        <Marco>
            <Ver model={model} platform={platform} qrSvg={qrSvg} />
        </Marco>
    );
}

function Marco({ children }: { children: ReactNode }) {
    return (
        <Esqueleto portada>
            <main id="main-content" className="sm cs ar">
                <div className="ancho sm-migas"><Breadcrumbs trail={trail} /></div>
                {children}
            </main>
        </Esqueleto>
    );
}

function Ver({ model, platform, qrSvg }: { model: ArModel; platform: ArPlatform; qrSvg: string }) {
    return (
        <div className="ancho ar-ver">
            <div>
                <h1>{model.title}</h1>
                <ArLaunchPanel model={model} initialPlatform={platform} qrSvg={qrSvg} />
            </div>
            <div>
                {model.glb && <section aria-labelledby="ar-browser-preview" className="ar-vista">
                    <h2 id="ar-browser-preview">Vista 3D sin cámara</h2>
                    <p>Sirve para mirar el modelo en esta página. Para ponerlo en el mundo real, abre «Ver en mi espacio» desde el teléfono.</p>
                    <ModelPreview model={model} />
                </section>}
                <p className="ar-nota">Este sitio no guarda el modelo: lo muestra desde donde está publicado. <Link href="/herramientas/qr?tipo=ar">Crea un QR con el tuyo</Link></p>
            </div>
        </div>
    );
}

function Invalido() {
    return (
        <Marco>
            <div className="ancho">
                <div className="ar-invalido">
                    <h1>Este enlace de realidad aumentada no es válido</h1>
                    <p className="ar-nota">Falta el modelo, o su dirección no es <code>https</code> con extensión <code>.glb</code>, <code>.gltf</code> o <code>.usdz</code>.</p>
                    <div className="ar-acciones"><Link href="/herramientas/qr?tipo=ar" className="boton lleno">Generar un QR de AR</Link></div>
                </div>
            </div>
        </Marco>
    );
}

const PASOS = [
    { titulo: "Publica el modelo", texto: <>Súbelo a cualquier alojamiento con dirección pública: <code>.glb</code> para Android y, si quieres llegar a los iPhone, también <code>.usdz</code>.</> },
    { titulo: "Crea el código", texto: <>En el generador elige el tipo Realidad aumentada, pega las direcciones y descarga el QR.</> },
    { titulo: "Escanéalo", texto: <>Quien lo escanea abre el enlace, toca «Ver en mi espacio» y coloca el modelo sobre una superficie. El navegador lo descarga desde donde está publicado; nuestro servidor no lo guarda.</> },
];

function Guia() {
    return (
        <Marco>
            <JsonLd schema={[
                breadcrumbSchema(trail),
                { "@context": "https://schema.org", "@type": "WebPage", "@id": `${SITE_URL}/ar#page`, url: `${SITE_URL}/ar`, name: "QR con realidad aumentada", inLanguage: "es", dateModified: AR_GUIDE_UPDATED, author: { "@id": `${SITE_URL}/#person` } },
                { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: AR_GUIDE_FAQ.map((q) => ({ "@type": "Question", name: q.question, acceptedAnswer: { "@type": "Answer", text: q.answer } })) },
            ]} />
            <section id="inicio" className="sm-cab ar-cab" aria-labelledby="ar-titulo">
                <div className="ancho ar-cab-rejilla">
                    <div>
                        <h1 id="ar-titulo">QR con realidad aumentada</h1>
                        <p className="sm-lead">Un código que pone un modelo 3D en la habitación de quien lo escanea: un plato sobre la mesa, un sillón en el living, una pieza a escala.</p>
                        <div className="ar-acciones">
                            <Link href="/herramientas/qr?tipo=ar" className="boton lleno">Crear un QR de AR</Link>
                            <Link href={`/ar?${arQuery(AR_DEMO)}`} className="enlace-ir">Ver un ejemplo</Link>
                        </div>
                        <p className="ar-nota">Se abre con Quick Look en los iPhone y con Scene Viewer en Android, sin instalar nada de este sitio. En Android también puedes poner sobre tu mesa <Link href={EN_LA_MESA}>la esquina de la portada</Link>.</p>
                    </div>
                    <div className="ar-telefono"><img src={POSTER} width={POSTER_ANCHO} height={POSTER_ALTO} alt="La esquina 3D del sitio, más grande que la pantalla del teléfono que la muestra" fetchPriority="high" /></div>
                </div>
            </section>

            <section id="pasos" className="plano" aria-labelledby="ar-pasos">
                <Vista className="ancho">
                    <h2 id="ar-pasos"><span className="linea-r"><span>Del modelo al QR</span></span></h2>
                    <ol className="t3-explica">{PASOS.map((p) => <li key={p.titulo}><h3>{p.titulo}</h3><p>{p.texto}</p></li>)}</ol>
                    <p className="ar-nota">¿Todavía no tienes un modelo? En <Link href="/3d">modelado 3D</Link> hay seis para descargar y una ruta para aprender a hacer el tuyo.</p>
                </Vista>
            </section>

            <section id="formatos" className="plano" aria-labelledby="ar-formats">
                <Vista className="ancho">
                    <h2 id="ar-formats"><span className="linea-r"><span>Qué archivo necesitas</span></span></h2>
                    <table className="ar-tabla">
                        <caption className="sr-only">Formatos y requisitos por dispositivo</caption>
                        <thead><tr><th scope="col">Dónde se ve</th><th scope="col">Formato</th><th scope="col">Qué necesita</th></tr></thead>
                        <tbody>
                            <tr><th scope="row">Vista del navegador</th><td>GLB o glTF</td><td>WebGL, y que el alojamiento permita cargarlo desde otra página (CORS).</td></tr>
                            <tr><th scope="row">Android</th><td>GLB o glTF</td><td>Scene Viewer. La realidad aumentada depende del dispositivo y sus servicios.</td></tr>
                            <tr><th scope="row">iPhone y iPad</th><td>USDZ</td><td>Quick Look, en un dispositivo compatible.</td></tr>
                        </tbody>
                    </table>
                </Vista>
            </section>

            <section id="preguntas" className="plano" aria-labelledby="ar-questions">
                <Vista className="ancho">
                    <h2 id="ar-questions"><span className="linea-r"><span>Antes de publicarlo</span></span></h2>
                    <dl className="t3-preguntas">{AR_GUIDE_FAQ.map((q) => <div key={q.question}><dt>{q.question}</dt><dd>{q.answer}</dd></div>)}</dl>
                </Vista>
            </section>

            <section id="fuentes" className="plano" aria-labelledby="ar-sources">
                <Vista className="ancho">
                    <h2 id="ar-sources"><span className="linea-r"><span>Los visores, por dentro</span></span></h2>
                    <ul className="ar-visores">
                        <li><a href="https://developers.google.com/ar/develop/scene-viewer" target="_blank" rel="noopener noreferrer">Scene Viewer para Android (Google)</a></li>
                        <li><a href="https://developer.apple.com/quick-look-gallery/" target="_blank" rel="noopener noreferrer">Modelos y experiencias con Quick Look (Apple)</a></li>
                    </ul>
                    <p className="ar-nota">El ejemplo incluye GLB y USDZ. Es el modelo Astronaut de Poly, con licencia CC BY, publicado en <a href="https://modelviewer.dev/examples/augmentedreality/" target="_blank" rel="noopener noreferrer">los ejemplos de model-viewer</a>.</p>
                    <p className="ar-nota">Guía de <Link href="/sobre-mi">Nicoholas Lopetegui</Link>, revisada el <time dateTime={AR_GUIDE_UPDATED}>{new Intl.DateTimeFormat("es-CL", { dateStyle: "long", timeZone: "UTC" }).format(new Date(AR_GUIDE_UPDATED))}</time>.</p>
                </Vista>
            </section>
        </Marco>
    );
}
