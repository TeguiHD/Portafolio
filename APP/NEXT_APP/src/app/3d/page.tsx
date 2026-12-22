import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import { Vista } from "@/modules/landing/viva/Vista";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbSchema, type BreadcrumbTrail } from "@/lib/seo/schemas";
import { SITE_NAME, SITE_URL } from "@/lib/seo/metadata";
import { Lugares } from "@/modules/taller3d/Lugares";
import { Taller } from "@/modules/taller3d/Taller";
import { ACTUALIZADA, CAPAS, MODELO, PASOS, POSTER, PREGUNTAS, RUTA_3D, TRIANGULOS, USOS } from "@/modules/taller3d/datos";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/como-se-hizo/como-se-hizo.css";
import "@/modules/taller3d/taller3d.css";

/** /3d: la esquina de la portada para desarmarla, y la ruta para aprender. Diseño: docs/superpowers/specs/2026-12-22-esquina-por-dentro-design.md */
const TITULO = "Modelado 3D en el navegador: desarma y descarga una maqueta";
const DESCRIPCION = "Una maqueta 3D que se toca: pásala de malla a color, ponle el letrero de tu negocio y descárgala para Blender. Con una ruta de seis pasos para aprender modelado 3D.";

export const metadata: Metadata = {
    title: { absolute: `${TITULO} | devnico.cl` },
    description: DESCRIPCION,
    alternates: { canonical: RUTA_3D },
    openGraph: { type: "website", locale: "es_CL", siteName: SITE_NAME, title: TITULO, description: DESCRIPCION, url: RUTA_3D },
};

const trail: BreadcrumbTrail = [{ name: "Inicio", path: "" }, { name: "Modelado 3D", path: RUTA_3D }];
const url = `${SITE_URL}${RUTA_3D}`, autor = { "@id": `${SITE_URL}/#person` };
const esquemas = [
    { "@context": "https://schema.org", "@type": "WebPage", "@id": `${url}#pagina`, url, name: TITULO, description: DESCRIPCION, inLanguage: "es", dateModified: ACTUALIZADA, isPartOf: { "@id": `${SITE_URL}/#website` }, author: autor, mainEntity: { "@id": `${url}#modelo` } },
    { "@context": "https://schema.org", "@type": "3DModel", "@id": `${url}#modelo`, name: "La esquina", description: "Maqueta 3D de una esquina chilena con una florería, un edificio de oficinas y un taller.", image: `${SITE_URL}${POSTER}`, creator: autor, encoding: { "@type": "MediaObject", contentUrl: `${SITE_URL}${MODELO}`, encodingFormat: "model/gltf-binary" } },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: PREGUNTAS.map((q) => ({ "@type": "Question", name: q.p, acceptedAnswer: { "@type": "Answer", text: q.r } })) },
    breadcrumbSchema(trail),
];
const orden = (i: number) => ({ "--i": i }) as CSSProperties;

export default function Modelado3D() {
    return (
        <Esqueleto portada>
            <JsonLd schema={esquemas} />
            <main id="main-content" className="sm cs">
                <div className="ancho sm-migas"><Breadcrumbs trail={trail} /></div>

                <section id="inicio" className="sm-cab t3-cab" aria-labelledby="t3-titulo">
                    <Vista className="ancho">
                        <h1 id="t3-titulo"><span className="linea-r"><span>Modelado 3D que se toca</span></span></h1>
                        <p className="sm-lead">La esquina de la portada, abierta para desarmarla: mira cómo se arma, ponle el nombre de tu negocio y llévatela.</p>
                        <Taller />
                    </Vista>
                </section>

                <section id="capas" className="plano" aria-labelledby="t3-capas-t">
                    <Vista className="ancho">
                        <h2 id="t3-capas-t"><span className="linea-r"><span>De la malla a la luz</span></span></h2>
                        <p className="t3-datos">La esquina está hecha solo con código: sin motor de juegos, sin librerías y sin un modelo guardado en alguna parte. Son <strong>{TRIANGULOS.toLocaleString("es-CL")}</strong> triángulos que tu equipo arma al abrir la página y dibuja en tres pasadas.</p>
                        <ol className="t3-explica" data-sube="" style={orden(1)}>
                            {CAPAS.map((c) => <li key={c.nombre}><h3>{c.nombre}</h3><p>{c.texto}</p><p>En Blender: {c.blender.charAt(0).toLowerCase() + c.blender.slice(1)}</p></li>)}
                        </ol>
                    </Vista>
                </section>

                <section id="lugares" className="plano" aria-labelledby="t3-lugares">
                    <Vista className="ancho">
                        <h2 id="t3-lugares"><span className="linea-r"><span>El resto del barrio</span></span></h2>
                        <p className="t3-datos">Cada sección del sitio tiene su lugar, hecho igual que la esquina. Elige uno, prueba sus piezas y descárgalo para abrirlo en Blender. Sale con los colores del día o de la noche, según el tema que tengas puesto.</p>
                        <Lugares />
                    </Vista>
                </section>

                <section id="aprender" className="plano" aria-labelledby="t3-aprender">
                    <Vista className="ancho">
                        <h2 id="t3-aprender"><span className="linea-r"><span>Aprende modelado 3D</span></span></h2>
                        <p className="t3-datos">Seis pasos, en orden, con esta misma esquina como material de práctica. Descárgala arriba y ábrela en <a href="https://www.blender.org/download/" target="_blank" rel="noopener noreferrer">Blender</a> con <a href="https://docs.blender.org/manual/es/latest/addons/scene_gltf2.html" target="_blank" rel="noopener noreferrer">Archivo, Importar, glTF 2.0</a>.</p>
                        <ol className="cs-metodo t3-ruta" data-sube="" style={orden(1)}>
                            {PASOS.map((p, i) => (
                                <li key={p.titulo}>
                                    <span className="cs-n" aria-hidden="true">{i + 1}</span>
                                    <div>
                                        <h3>{p.titulo}</h3>
                                        <p>{p.texto}</p>
                                        <p className="cs-ejemplo">Para practicar: {p.practica.charAt(0).toLowerCase() + p.practica.slice(1)}</p>
                                        <p className="t3-fuente"><a href={p.enlace.url} target="_blank" rel="noopener noreferrer">{p.enlace.nombre}</a>{p.enlace.idioma ? ` (${p.enlace.idioma})` : null}</p>
                                    </div>
                                </li>
                            ))}
                        </ol>
                    </Vista>
                </section>

                <section id="negocio" className="plano" aria-labelledby="t3-negocio">
                    <Vista className="ancho">
                        <h2 id="t3-negocio"><span className="linea-r"><span>Dónde le sirve a un negocio</span></span></h2>
                        <ul className="t3-explica" data-sube="" style={orden(1)}>
                            {USOS.map((u) => <li key={u.titulo}><h3>{u.titulo}</h3><p>{u.texto}</p></li>)}
                        </ul>
                        <p className="t3-datos">Si una foto ya lo explica, conviene la foto: carga antes y cuesta menos. El 3D vale la pena cuando la persona necesita girarlo, medirlo o cambiarlo.</p>
                    </Vista>
                </section>

                <section id="preguntas" className="plano" aria-labelledby="t3-preguntas">
                    <Vista className="ancho">
                        <h2 id="t3-preguntas"><span className="linea-r"><span>Preguntas</span></span></h2>
                        <dl className="t3-preguntas" data-sube="" style={orden(1)}>{PREGUNTAS.map((q) => <div key={q.p}><dt>{q.p}</dt><dd>{q.r}</dd></div>)}</dl>
                    </Vista>
                </section>

                <section id="contacto" className="sm-contacto" aria-labelledby="t3-contacto">
                    <Vista className="ancho">
                        <h2 id="t3-contacto"><span className="linea-r"><span>¿Qué te gustaría mostrar<i>?</i></span></span></h2>
                        <p data-sube="" style={orden(1)}>Cuéntame qué producto o proyecto tienes en mente y te digo si el 3D le sirve o si basta con algo más simple.</p>
                        <div className="sm-redes" data-sube="" style={orden(2)}>
                            <a className="boton lleno" href="/#contacto">Escribirme</a>
                            <Link className="enlace-ir" href="/ar">Realidad aumentada con un código QR</Link>
                        </div>
                    </Vista>
                </section>
            </main>
        </Esqueleto>
    );
}
