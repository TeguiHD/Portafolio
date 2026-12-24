import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { lineaDe } from "@/lib/investigacion";
import { compartir } from "@/lib/seo/compartir";
import { SITE_URL } from "@/lib/seo/metadata";
import { breadcrumbSchema, type BreadcrumbTrail } from "@/lib/seo/schemas";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import { Vista } from "@/modules/landing/viva/Vista";

/** Una página de /investigacion: el experimento arriba y debajo qué se prueba, cómo se mide, qué se puede concluir y lo que ya se sabe. */
export interface Fuente { texto: string; url: string; dice: string }
export interface Apartado { id: string; titulo: string; contenido: ReactNode }
interface Ficha { ruta: string; titulo: string; descripcion: string; tarjeta: string; fecha: string }

export function metadatosDe({ ruta, titulo, descripcion, tarjeta }: Ficha): Metadata {
    return { title: { absolute: `${titulo} | devnico.cl` }, description: descripcion, alternates: { canonical: ruta }, ...compartir({ titulo, descripcion, ruta, tarjeta, tipo: "article" }) };
}

export function Estudio({ ficha, lead, experimento, apartados, fuentes, sigue }: { ficha: Ficha; lead: string; experimento?: ReactNode; apartados: Apartado[]; fuentes?: Fuente[]; sigue?: { texto: string; ruta: string } }) {
    const linea = lineaDe(ficha.ruta), trail: BreadcrumbTrail = [{ name: "Inicio", path: "" }, { name: "Investigación", path: "/investigacion" }, { name: linea.nombre, path: linea.ruta }];
    const articulo = {
        "@context": "https://schema.org", "@type": "TechArticle", "@id": `${SITE_URL}${linea.ruta}#pagina`, url: `${SITE_URL}${linea.ruta}`, headline: linea.pregunta, description: ficha.descripcion, inLanguage: "es",
        datePublished: ficha.fecha, author: { "@id": `${SITE_URL}/#person` }, isPartOf: { "@id": `${SITE_URL}/#website` }, ...(fuentes && { citation: fuentes.map((f) => f.url) }),
    };
    return (
        <Esqueleto portada>
            <JsonLd schema={[articulo, breadcrumbSchema(trail)]} />
            <main id="main-content" className="sm jg jg-juego inv">
                <div className="ancho sm-migas"><Breadcrumbs trail={trail} /></div>
                <section id="inicio" className="jg-cab" aria-labelledby="inv-titulo">
                    <div className="ancho jg-cab-fila">
                        <h1 id="inv-titulo"><span className="linea-r"><span>{linea.pregunta}</span></span></h1>
                        <p className="jg-lead" data-sube="" style={{ "--i": 1 } as CSSProperties}>{lead}</p>
                    </div>
                    {experimento && <div className="ancho">{experimento}</div>}
                </section>
                {apartados.map((a) => (
                    <section key={a.id} id={a.id} className="plano" aria-labelledby={`inv-${a.id}`}>
                        <Vista className="ancho jg-texto">
                            <h2 id={`inv-${a.id}`}><span className="linea-r"><span>{a.titulo}</span></span></h2>
                            {a.contenido}
                        </Vista>
                    </section>
                ))}
                <section id="fuentes" className="plano" aria-labelledby="inv-fuentes">
                    <Vista className="ancho jg-texto">
                        <h2 id="inv-fuentes"><span className="linea-r"><span>{fuentes ? "Lo que ya se sabe" : "Para seguir"}</span></span></h2>
                        {fuentes && <ul className="jg-puntos">{fuentes.map((f) => <li key={f.url}><a href={f.url} target="_blank" rel="noopener noreferrer">{f.texto}</a>: {f.dice}</li>)}</ul>}
                        <p className="jg-otro">{sigue && <Link className="enlace-ir" href={sigue.ruta}>{sigue.texto}</Link>}<Link className="enlace-ir" href="/investigacion">Todas las preguntas</Link></p>
                    </Vista>
                </section>
            </main>
        </Esqueleto>
    );
}
