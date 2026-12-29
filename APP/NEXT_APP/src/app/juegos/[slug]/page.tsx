import type { Metadata } from "next";
import { Fragment, type CSSProperties } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import { Vista } from "@/modules/landing/viva/Vista";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbSchema, type BreadcrumbTrail } from "@/lib/seo/schemas";
import { JUEGOS, juegoPorSlug } from "@/lib/juegos";
import { parecidos } from "@/lib/parecidos";
import { Escena } from "@/modules/juegos/Escena";
import { PrimerToque } from "@/modules/juegos/PrimerToque";
import { leerMarca, POR_UBICAR } from "@/modules/juegos/antes/motor";
import { leerCodigo } from "@/modules/juegos/comun/sala";
import { videoGameSchema } from "@/modules/juegos/datos";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/juegos/juegos.css";
import { compartir, conMarca, queQuepa } from "@/lib/seo/compartir";

/**
 * Una página por juego: primero el juego mismo (los propios corren aquí; los de otro origen, detrás de una fachada que
 * no descarga nada hasta pulsar «Jugar») y, debajo, cómo se juega, los créditos y otro juego.
 * Diseño: docs/superpowers/specs/2026-12-16-juegos-propios-design.md §5.7.
 */
type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export function generateStaticParams() {
    return JUEGOS.map((j) => ({ slug: j.slug }));
}
export const dynamicParams = false;

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
    const j = juegoPorSlug((await params).slug), { sala, mazo, marca } = await searchParams;
    if (!j) return {};
    const titulo = j.nombre.endsWith("?") ? `${j.nombre} Juego en el navegador` : j.genero === "Juego de tablero" && j.multijugador ? `${j.nombre} contra el bot o con un amigo, en el navegador` : j.multijugador ? `${j.nombre}: juega con amigos en el navegador` : j.tipo === "propio" && !j.solitario ? `${j.nombre} contra un bot, en el navegador` : `Jugar ${j.nombre} en el navegador`;
    const descripcion = `${j.resumen}${/enlace/.test(j.resumen) ? "" : ` ${j.detalle}.`} Gratis, sin cuenta ni instalar nada.`;
    // El enlace de una sala llega por mensaje: ahí se muestra la invitación. Al buscador le toca la página de siempre.
    const codigo = /enlace/.test(j.detalle) && typeof sala === "string" ? leerCodigo(sala) : null;
    // El reto de «Antes o después»: lo que hay que superar va en el mensaje.
    const reto = j.slug === "antes-o-despues" && typeof mazo === "string" && typeof marca === "string" ? leerCodigo(mazo) : null, suya = reto ? leerMarca(marca as string) : null;
    const tarjeta = reto && suya !== null ? { titulo: `Te retan: ${suya} de ${POR_UBICAR} en «${j.nombre}»`, descripcion: "¿Ordenas mejor los mismos ocho hechos? Gratis, sin cuenta ni instalar nada.", ruta: `/juegos/${j.slug}?mazo=${reto}&marca=${suya}` } : codigo ? { titulo: `Te invitan a jugar ${j.nombre.includes(" ") ? `«${j.nombre}»` : j.nombre}`, descripcion: "Abre el enlace y entra a la sala. Gratis, sin cuenta ni instalar nada.", ruta: `/juegos/${j.slug}?sala=${codigo}` }
        : { titulo, descripcion, ruta: `/juegos/${j.slug}` };
    return {
        title: { absolute: conMarca(titulo) },
        description: queQuepa(descripcion),
        alternates: { canonical: `/juegos/${j.slug}` },
        ...compartir({ ...tarjeta, tarjeta: `juego-${j.slug}` }),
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
    const otros = parecidos(JUEGOS, j, (a, b) => (a.genero === b.genero ? 9 : 0) + a.con.filter((x) => b.con.includes(x)).length);
    const formas: [string, string[]][] = [["Con teclado y mouse", j.controles.pc], ["En pantallas táctiles", j.controles.tactil]];
    return (
        <Esqueleto portada>
            <JsonLd schema={[videoGameSchema(j), breadcrumbSchema(trail)]} />
            <main id="main-content" className="sm jg jg-juego">
                <div className="ancho sm-migas"><Breadcrumbs trail={trail} /></div>

                <section id="inicio" className="jg-cab" aria-labelledby="jg-titulo">
                    <div className="ancho jg-cab-fila">
                        <h1 id="jg-titulo"><span className="linea-r"><span>{j.nombre}</span></span></h1>
                        <p className="jg-lead" data-sube="" style={{ "--i": 1 } as CSSProperties}>{j.resumen}</p>
                    </div>
                    {/* Fuera de .ancho: al jugar, el juego usa el ancho de la ventana. */}
                    {j.tipo === "propio" ? <PrimerToque /> : null}
                    <div id="jugar" className="jg-escena">
                        <Escena juego={j} />
                    </div>
                </section>

                <section id="como-se-juega" className="plano" aria-labelledby="jg-como">
                    <Vista className="ancho jg-texto">
                        <h2 id="jg-como"><span className="linea-r"><span>Cómo se juega</span></span></h2>
                        <p data-sube="" style={{ "--i": 1 } as CSSProperties}>{j.descripcion}</p>
                        <div className="jg-controles" data-sube="" style={{ "--i": 2 } as CSSProperties}>
                            {formas.filter(([, lista]) => lista.length > 0).map(([titulo, lista]) => (
                                <div key={titulo}>
                                    <h3>{titulo}</h3>
                                    <ul>{lista.map((t) => <Control key={t} texto={t} />)}</ul>
                                </div>
                            ))}
                        </div>
                        {j.tipo === "incrustado" && (
                            <p className="jg-aparte" data-sube="" style={{ "--i": 3 } as CSSProperties}>
                                Los menús y los textos del juego están en inglés. Se juega como invitado, sin cuenta; iniciar sesión con Steam
                                o Discord es opcional y puede no funcionar dentro de esta página si tu navegador bloquea los datos de otros sitios.
                            </p>
                        )}
                    </Vista>
                </section>

                {j.creditos.length > 0 && (
                    <section id="creditos" className="plano" aria-labelledby="jg-creditos">
                        <Vista className="ancho jg-texto">
                            <h2 id="jg-creditos"><span className="linea-r"><span>Créditos y licencias</span></span></h2>
                            <ul className="jg-puntos" data-sube="" style={{ "--i": 1 } as CSSProperties}>
                                {j.creditos.map((l) => (
                                    <li key={l.proyecto}>
                                        <a href={l.sitio} target="_blank" rel="noopener noreferrer">{l.proyecto}</a>, con licencia {l.licencia}
                                        {l.extras?.map((e, i) => (
                                            <Fragment key={e.href}>{i === 0 ? ": " : " y "}<a href={e.href}>{e.texto}</a></Fragment>
                                        ))}.
                                    </li>
                                ))}
                            </ul>
                            <p className="jg-aparte" data-sube="" style={{ "--i": 2 } as CSSProperties}>
                                {j.tipo === "incrustado" ? "devnico.cl no está afiliado al proyecto." : "devnico.cl no está afiliado a estos proyectos."}
                            </p>
                        </Vista>
                    </section>
                )}

                <section id="mas" className="plano" aria-labelledby="jg-mas">
                    <Vista className="ancho">
                        <h2 id="jg-mas"><span className="linea-r"><span>Otro juego</span></span></h2>
                        <p className="jg-otro" data-sube="" style={{ "--i": 1 } as CSSProperties}>
                            {otros.map((o) => <Link key={o.slug} className="enlace-ir" href={`/juegos/${o.slug}#jugar`}>Jugar {o.nombre}</Link>)}
                            <Link className="enlace-ir" href="/juegos">Todos los juegos</Link>
                            <a className="enlace-ir" href={`/escritorio?abrir=juegos/${j.slug}`}>Abrir {j.nombre} en el modo escritorio</a>
                        </p>
                    </Vista>
                </section>
            </main>
        </Esqueleto>
    );
}
