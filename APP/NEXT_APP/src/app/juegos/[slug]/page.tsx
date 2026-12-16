import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import { Vista } from "@/modules/landing/viva/Vista";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbSchema, type BreadcrumbTrail } from "@/lib/seo/schemas";
import { JUEGOS, juegoPorSlug } from "@/lib/juegos";
import { Fachada } from "@/modules/juegos/Fachada";
import { FUENTES_JUEGOS, videoGameSchema } from "@/modules/juegos/datos";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/juegos/juegos.css";

/**
 * Una página por juego: qué es, el juego mismo como fachada (no se descarga hasta pulsar «Jugar»), cómo se juega en cada
 * dispositivo, requisitos, créditos y licencias. Diseño: docs/superpowers/specs/2026-12-15-juegos-design.md §6.
 */
type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
    return JUEGOS.map((j) => ({ slug: j.slug }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const j = juegoPorSlug((await params).slug);
    if (!j) return {};
    const titulo = `Jugar ${j.nombre} en el navegador, en español`;
    const descripcion = `${j.resumen} Gratis, sin instalar nada y en español, en computador, tablet o teléfono.`;
    return {
        title: { absolute: `${titulo} | devnico.cl` },
        description: descripcion,
        alternates: { canonical: `/juegos/${j.slug}` },
        openGraph: { title: titulo, description: descripcion, url: `/juegos/${j.slug}`, type: "website", images: [{ url: `/juegos/${j.slug}.avif` }] },
    };
}

/** «Qué: cómo» → la acción en negrita y el gesto o la tecla después. */
function Control({ texto }: { texto: string }) {
    const i = texto.indexOf(": ");
    return <li>{i < 0 ? texto : <><b>{texto.slice(0, i + 1)}</b> {texto.slice(i + 2)}</>}</li>;
}

export default async function PaginaJuego({ params }: Props) {
    const j = juegoPorSlug((await params).slug);
    if (!j) notFound();
    const trail: BreadcrumbTrail = [
        { name: "Inicio", path: "" },
        { name: "Juegos", path: "/juegos" },
        { name: j.nombre, path: `/juegos/${j.slug}` },
    ];
    const otro = JUEGOS.find((x) => x.slug !== j.slug)!;
    const formas: [string, string[] | undefined][] = [["Con teclado y mouse", j.controles.pc], ["En pantallas táctiles", j.controles.tactil], ["Con mando", j.controles.control]];
    return (
        <Esqueleto portada>
            <JsonLd schema={[videoGameSchema(j), breadcrumbSchema(trail)]} />
            <main id="main-content" className="sm jg">
                <div className="ancho sm-migas"><Breadcrumbs trail={trail} /></div>

                <section id="inicio" className="jg-cab" data-forma="marco" aria-labelledby="jg-titulo">
                    <div className="ancho jg-cab-fila">
                        <h1 id="jg-titulo"><span className="linea-r"><span>{j.nombre}<i>.</i></span></span></h1>
                        <p className="jg-lead" data-sube="" style={{ "--i": 1 } as CSSProperties}>{j.resumen}</p>
                    </div>
                    <div className="ancho jg-escena">
                        <Fachada juego={j} />
                        <p className="jg-nota">
                            Se carga desde juegos.devnico.cl, sin cookies ni publicidad, y tus partidas quedan en este navegador.{" "}
                            <a href={j.url} target="_blank" rel="noopener">Abrirlo en una pestaña aparte</a>
                        </p>
                    </div>
                </section>

                <section id="de-que-se-trata" className="plano" data-forma="marco" aria-labelledby="jg-trata">
                    <Vista className="ancho jg-texto">
                        <h2 id="jg-trata"><span className="linea-r"><span>De qué se trata</span></span></h2>
                        <p data-sube="" style={{ "--i": 1 } as CSSProperties}>{j.descripcion}</p>
                    </Vista>
                </section>

                <section id="como-se-juega" className="plano" data-forma="marco" aria-labelledby="jg-como">
                    <Vista className="ancho">
                        <h2 id="jg-como"><span className="linea-r"><span>Cómo se juega</span></span></h2>
                        <div className="jg-controles" data-sube="" style={{ "--i": 1 } as CSSProperties}>
                            {formas.filter((f): f is [string, string[]] => Boolean(f[1]?.length)).map(([titulo, lista]) => (
                                <div key={titulo}>
                                    <h3>{titulo}</h3>
                                    <ul>{lista.map((t) => <Control key={t} texto={t} />)}</ul>
                                </div>
                            ))}
                        </div>
                    </Vista>
                </section>

                <section id="requisitos" className="plano" data-forma="marco" aria-labelledby="jg-requisitos">
                    <Vista className="ancho jg-texto">
                        <h2 id="jg-requisitos"><span className="linea-r"><span>Requisitos</span></span></h2>
                        <ul className="jg-puntos" data-sube="" style={{ "--i": 1 } as CSSProperties}>
                            <li>Un navegador al día: Chrome, Edge, Firefox o Safari.</li>
                            <li>La primera vez se descargan unos {j.pesoMB} MB; después el navegador los guarda y abre más rápido.</li>
                            <li>Funciona en computador, tablet y teléfono. En el teléfono se juega en horizontal.</li>
                            <li>No pide cuenta ni instalar nada. Las partidas se guardan en este navegador: si borras sus datos, se borran.</li>
                        </ul>
                    </Vista>
                </section>

                <section id="creditos" className="plano" data-forma="marco" aria-labelledby="jg-creditos">
                    <Vista className="ancho jg-texto">
                        <h2 id="jg-creditos"><span className="linea-r"><span>Créditos y licencias</span></span></h2>
                        <ul className="jg-puntos" data-sube="" style={{ "--i": 1 } as CSSProperties}>
                            {j.licencias.map((l) => (
                                <li key={l.proyecto}><a href={l.sitio} target="_blank" rel="noopener noreferrer">{l.proyecto}</a>, con licencia {l.licencia}.</li>
                            ))}
                        </ul>
                        <p data-sube="" style={{ "--i": 2 } as CSSProperties}>
                            El código fuente exacto que se compiló, los parches de esta versión y sus licencias están en{" "}
                            <a href={FUENTES_JUEGOS} target="_blank" rel="noopener">juegos.devnico.cl/fuentes</a>.
                        </p>
                        <p className="jg-aparte" data-sube="" style={{ "--i": 3 } as CSSProperties}>
                            devnico.cl no está afiliado a estos proyectos: esta es una versión en español, compilada para jugarla en el
                            navegador.
                        </p>
                    </Vista>
                </section>

                <section id="mas" className="plano" data-forma="marco" aria-labelledby="jg-mas">
                    <Vista className="ancho">
                        <h2 id="jg-mas"><span className="linea-r"><span>Otro juego</span></span></h2>
                        <p className="jg-otro" data-sube="" style={{ "--i": 1 } as CSSProperties}>
                            <Link className="enlace-ir" href={`/juegos/${otro.slug}`}>Jugar {otro.nombre}</Link>
                            <Link className="enlace-ir" href={`/escritorio?abrir=juegos/${j.slug}`}>Abrir {j.nombre} en el modo escritorio</Link>
                        </p>
                    </Vista>
                </section>
            </main>
        </Esqueleto>
    );
}
