import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Link from "next/link";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import { Vista } from "@/modules/landing/viva/Vista";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { Maqueta } from "@/modules/barrio/Maqueta";
import { Fila } from "@/modules/registro/Fila";
import { breadcrumbSchema, type BreadcrumbTrail } from "@/lib/seo/schemas";
import { SITE_URL } from "@/lib/seo/metadata";
import { ANCLA_ESTUDIO, CON_IA, METODO, PRUEBAS_MINIMO, RUTA_COMO_SE_HIZO, type Fuente } from "@/lib/como-se-hizo";
import { PRODUCTOS } from "@/lib/como-se-hizo-productos";
import { ESTUDIOS_HERRAMIENTAS } from "@/lib/como-se-hizo-herramientas";
import { getPublicTools } from "@/lib/public-tools.server";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/como-se-hizo/como-se-hizo.css";
import { compartir } from "@/lib/seo/compartir";

/**
 * /como-se-hizo: el método del sitio (medir, revisar, decidir por escrito, comprobar) y el estudio de cada producto,
 * con enlace al de cada herramienta. Diseño: docs/superpowers/specs/2026-11-24-como-se-hizo-design.md
 */
const TITULO = "Cómo se hizo devnico.cl";
const DESCRIPCION = "Qué se midió, qué se descartó y cómo se comprueba cada parte del sitio: el Índice de la Web Chilena, las herramientas, los servicios y la portada.";

export const metadata: Metadata = {
    title: { absolute: `${TITULO} | Nicoholas Lopetegui` },
    description: DESCRIPCION,
    alternates: { canonical: RUTA_COMO_SE_HIZO },
    ...compartir({ titulo: TITULO, descripcion: DESCRIPCION, ruta: RUTA_COMO_SE_HIZO, tarjeta: "como-se-hizo" }),
};

const trail: BreadcrumbTrail = [
    { name: "Inicio", path: "" },
    { name: "Cómo se hizo", path: RUTA_COMO_SE_HIZO },
];

const pagina = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": `${SITE_URL}${RUTA_COMO_SE_HIZO}#pagina`,
    url: `${SITE_URL}${RUTA_COMO_SE_HIZO}`,
    name: TITULO,
    description: DESCRIPCION,
    inLanguage: "es",
    isPartOf: { "@id": `${SITE_URL}/#website` },
    author: { "@id": `${SITE_URL}/#person` },
};

function Ficha({ e }: { e: { reviso: string; funciona: string; comprueba: string; fuentes: Fuente[] } }) {
    return (
        <dl className="cs-ficha">
            {[["Qué se revisó", e.reviso], ["Cómo funciona", e.funciona], ["Cómo se comprueba", e.comprueba]].map(([nombre, texto]) => <div key={nombre}><dt>{nombre}</dt><dd>{texto}</dd></div>)}
            {e.fuentes.length ? <div><dt>Fuentes</dt><dd><ul>{e.fuentes.map((f) => <li key={f.url}><a href={f.url} target="_blank" rel="noopener noreferrer"><cite>{f.nombre}</cite></a></li>)}</ul></dd></div> : null}
        </dl>
    );
}

export default async function ComoSeHizo() {
    // Las herramientas con estudio, en el orden del catálogo y solo las públicas: una que el panel oculta no se enlaza.
    const herramientas = (await getPublicTools()).filter((t) => ESTUDIOS_HERRAMIENTAS[t.slug]);
    return (
        <Esqueleto portada>
            <JsonLd schema={[pagina, breadcrumbSchema(trail)]} />
            <main id="main-content" className="sm cs">
                <div className="ancho sm-migas"><Breadcrumbs trail={trail} /></div>

                <section id="inicio" className="sm-cab cs-cab" aria-labelledby="cs-titulo">
                    <Vista className="ancho cs-cab-rejilla">
                        <div>
                            <h1 id="cs-titulo"><span className="linea-r"><span>Cómo se hizo</span></span></h1>
                            <p className="sm-lead" data-sube="" style={{ "--i": 1 } as CSSProperties}>Qué se midió, qué se descartó y cómo se comprueba cada parte de este sitio.</p>
                        </div>
                        <div className="cs-cifra" data-sube="" style={{ "--i": 2 } as CSSProperties}>
                            <Maqueta nombre="ferreteria" sizes="(max-width: 900px) 82vw, 560px" urgente />
                            <p><strong>Más de {PRUEBAS_MINIMO.toLocaleString("es-CL")}</strong> pruebas automáticas; cuatro de cada diez abren el sitio en un navegador real.</p>
                        </div>
                    </Vista>
                </section>

                <section id="ia" className="plano" aria-labelledby="cs-ia">
                    <Vista className="ancho">
                        <h2 id="cs-ia"><span className="linea-r"><span>Quién hace qué</span></span></h2>
                        <div data-sube="" style={{ "--i": 1 } as CSSProperties}>
                            <p className="cs-resumen">{CON_IA.resumen}</p>
                            <dl className="cs-reparto">
                                {CON_IA.filas.map((f) => <div key={f.nombre}><dt>{f.nombre}</dt><dd><ul>{f.puntos.map((t) => <li key={t}>{t}</li>)}</ul></dd></div>)}
                            </dl>
                        </div>
                    </Vista>
                </section>

                <section id="metodo" className="plano" aria-labelledby="cs-metodo">
                    <Vista className="ancho">
                        <h2 id="cs-metodo"><span className="linea-r"><span>El método</span></span></h2>
                        <ol className="cs-metodo" data-sube="" style={{ "--i": 1 } as CSSProperties}>
                            {METODO.map((m, i) => (
                                <li key={m.paso}>
                                    <span className="cs-n" aria-hidden="true">{i + 1}</span>
                                    <div><h3>{m.paso}</h3><p>{m.texto}{m.enlace ? <> <Link href={m.enlace.href}>{m.enlace.texto}</Link>.</> : null}</p></div>
                                </li>
                            ))}
                        </ol>
                    </Vista>
                </section>

                <section id="partes" className="plano" aria-labelledby="cs-partes">
                    <Vista className="ancho">
                        <h2 id="cs-partes"><span className="linea-r"><span>Cada parte</span></span></h2>
                        <div className="cs-partes" data-sube="" style={{ "--i": 1 } as CSSProperties}>
                            {PRODUCTOS.map((p) => (
                                <Fila key={p.id} id={p.id} nivel={3} titulo={p.nombre} bajada={<p>{p.para}</p>}>
                                    <Ficha e={p} />
                                    <p className="cs-ir">
                                        <Link className="enlace-ir" href={p.href}>{p.ir}</Link>
                                        {p.mas ? <Link className="enlace-ir" href={p.mas.href}>{p.mas.texto}</Link> : null}
                                    </p>
                                    {p.id === "herramientas" && herramientas.length ? (
                                        <nav className="cs-herramientas" aria-labelledby="cs-cada-una">
                                            <h4 id="cs-cada-una">El estudio de cada una</h4>
                                            <ul>{herramientas.map((t) => <li key={t.slug}><Link href={`/herramientas/${t.slug}#${ANCLA_ESTUDIO}`}>{t.name}</Link></li>)}</ul>
                                        </nav>
                                    ) : null}
                                </Fila>
                            ))}
                        </div>
                    </Vista>
                </section>

                <section id="contacto" className="sm-contacto" aria-labelledby="cs-contacto">
                    <Vista className="ancho">
                        <h2 id="cs-contacto"><span className="linea-r"><span>Conversemos</span></span></h2>
                        <p data-sube="" style={{ "--i": 1 } as CSSProperties}>Cuéntame qué necesita tu empresa y te llega una propuesta escrita.</p>
                        <div className="sm-redes" data-sube="" style={{ "--i": 2 } as CSSProperties}>
                            <a className="boton lleno" href="/#contacto">Escribirme</a>
                            <Link className="enlace-ir" href="/servicios">Ver los servicios</Link>
                        </div>
                    </Vista>
                </section>
            </main>
        </Esqueleto>
    );
}
