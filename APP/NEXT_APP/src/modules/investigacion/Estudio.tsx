import type { Metadata } from "next";
import { Children, cloneElement, Fragment, isValidElement, type CSSProperties, type ReactElement, type ReactNode } from "react";
import Link from "next/link";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { lineaDe } from "@/lib/investigacion";
import { compartir } from "@/lib/seo/compartir";
import { SITE_URL } from "@/lib/seo/metadata";
import { breadcrumbSchema, type BreadcrumbTrail } from "@/lib/seo/schemas";
import { sinCortes } from "@/lib/sin-cortes";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import { Vista } from "@/modules/landing/viva/Vista";

/** Una página de /investigacion: el experimento arriba y debajo qué se prueba, cómo se mide, qué se puede concluir y lo que ya se sabe. */
export interface Fuente { texto: string; url: string; dice: string }
export interface Apartado { id: string; titulo: string; contenido: ReactNode }
interface Ficha { ruta: string; titulo: string; descripcion: string; tarjeta: string; fecha: string }

export function metadatosDe({ ruta, titulo, descripcion, tarjeta }: Ficha): Metadata {
    return { title: { absolute: `${titulo} | devnico.cl` }, description: descripcion, alternates: { canonical: ruta }, ...compartir({ titulo, descripcion, ruta, tarjeta, tipo: "article" }) };
}

/** El texto de un apartado con sus porcentajes pegados al número, esté donde esté dentro de sus etiquetas. */
const sinSueltos = (n: ReactNode): ReactNode => Children.map(n, (h) => (typeof h === "string" ? sinCortes(h) : isValidElement(h) && (typeof h.type === "string" || h.type === Fragment) ? cloneElement(h as ReactElement<{ children?: ReactNode }>, undefined, sinSueltos((h.props as { children?: ReactNode }).children)) : h));

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const enPalabras = (f: string) => { const [a, m, d] = f.split("-").map(Number); return `${d} de ${MESES[m! - 1]} de ${a}`; };

export function Estudio({ ficha, lead, experimento, apartados, fuentes, datos, sigue }: { ficha: Ficha; lead: string; experimento?: ReactNode; apartados: Apartado[]; fuentes?: Fuente[]; /** Lo que se puede bajar para repetir la medición. */ datos?: Fuente[]; sigue?: { texto: string; ruta: string } }) {
    const linea = lineaDe(ficha.ruta), trail: BreadcrumbTrail = [{ name: "Inicio", path: "" }, { name: "Investigación", path: "/investigacion" }, { name: linea.nombre, path: linea.ruta }];
    const articulo = {
        "@context": "https://schema.org", "@type": "TechArticle", "@id": `${SITE_URL}${linea.ruta}#pagina`, url: `${SITE_URL}${linea.ruta}`, headline: linea.pregunta, description: ficha.descripcion, inLanguage: "es",
        datePublished: ficha.fecha, author: { "@id": `${SITE_URL}/#person` }, isPartOf: { "@id": `${SITE_URL}/#website` }, ...(fuentes && { citation: fuentes.map((f) => f.url) }),
    };
    const csv = datos?.find((d) => d.url.endsWith(".csv")), conjunto = csv && {
        "@context": "https://schema.org", "@type": "Dataset", "@id": `${SITE_URL}${linea.ruta}#datos`, name: `${linea.pregunta} Los datos`, description: `${ficha.descripcion} ${csv.dice}.`, url: `${SITE_URL}${linea.ruta}`, inLanguage: "es", isAccessibleForFree: true,
        datePublished: ficha.fecha, creator: { "@id": `${SITE_URL}/#person` }, distribution: { "@type": "DataDownload", encodingFormat: "text/csv", contentUrl: `${SITE_URL}${csv.url}` },
    };
    return (
        <Esqueleto portada>
            <JsonLd schema={[articulo, ...(conjunto ? [conjunto] : []), breadcrumbSchema(trail)]} />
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
                            {sinSueltos(a.contenido)}
                        </Vista>
                    </section>
                ))}
                <section id="fuentes" className="plano" aria-labelledby="inv-fuentes">
                    <Vista className="ancho jg-texto">
                        <h2 id="inv-fuentes"><span className="linea-r"><span>{fuentes ? "Lo que ya se sabe" : "Para seguir"}</span></span></h2>
                        {fuentes && <ul className="jg-puntos">{fuentes.map((f) => <li key={f.url}><a href={f.url} target="_blank" rel="noopener noreferrer">{f.texto}</a>: {sinCortes(f.dice)}</li>)}</ul>}
                        <div className="inv-cita">
                            {datos && <><h3>Para repetirlo</h3><ul className="jg-puntos">{datos.map((d) => <li key={d.url}><a href={d.url} {...(d.url.startsWith("/") ? { download: "" } : { target: "_blank", rel: "noopener noreferrer" })}>{d.texto}</a>: {d.dice}.</li>)}</ul></>}
                            <h3>Para citarlo</h3>
                            <p>Lopetegui, N. ({enPalabras(ficha.fecha)}). <cite>{linea.pregunta}</cite> devnico.cl. <span>{`${SITE_URL}${linea.ruta}`}</span></p>
                        </div>
                        <p className="jg-otro">{sigue && <Link className="enlace-ir" href={sigue.ruta}>{sigue.texto}</Link>}<Link className="enlace-ir" href="/investigacion">Todas las preguntas</Link></p>
                    </Vista>
                </section>
            </main>
        </Esqueleto>
    );
}
