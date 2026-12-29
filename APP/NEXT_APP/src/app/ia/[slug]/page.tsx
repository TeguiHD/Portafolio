import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import { Vista } from "@/modules/landing/viva/Vista";
import { Compartir } from "@/components/Compartir";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbSchema, type BreadcrumbTrail } from "@/lib/seo/schemas";
import { CASOS_IA, casoPorSlug, loQueRecibe } from "@/lib/ia";
import { parecidos } from "@/lib/parecidos";
import { sinCortes } from "@/lib/sin-cortes";
import { pesoSinInternet, SIN_INTERNET } from "@/lib/ia-sin-internet";
import { Caso } from "@/modules/ia/Caso";
import { SinInternet } from "@/modules/ia/sin-internet/SinInternet";
import { aplicacionSchema } from "@/modules/ia/datos";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/juegos/juegos.css";
import "@/modules/ia/ia.css";
import "@/modules/ia/voz/voz.css";
import "@/modules/ia/traduce/traduce.css";
import "@/modules/ia/subraya/subraya.css";
import "@/modules/ia/boleta/boleta.css";
import "@/modules/ia/cuenta/cuenta.css";
import "@/modules/ia/angulo/angulo.css";
import "@/modules/ia/letra-chica/letra-chica.css";
import "@/modules/ia/trino/trino.css";
import "@/modules/ia/colorea/colorea.css";
import "@/modules/ia/sin-manos/sin-manos.css";
import "@/modules/ia/oido/oido.css";
import "@/modules/ia/limpia/limpia.css";
import "@/modules/ia/subtitula/subtitula.css";
import "@/modules/ia/encuentra/encuentra.css";
import { compartir, conMarca, queQuepa } from "@/lib/seo/compartir";

/**
 * Una página por caso de IA: primero el caso mismo y, debajo, cómo funciona, qué pasa con tus datos y los créditos.
 * Diseño: docs/superpowers/specs/2026-12-17-casos-ia-design.md.
 */
type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
    return CASOS_IA.map((c) => ({ slug: c.slug }));
}
export const dynamicParams = false;

const TITULOS: Record<string, string> = {
    subtitula: "Subtítulos en vivo de lo que se habla, sin enviar el audio",
    "letra-chica": "Revisar un contrato con la ley chilena al lado",
    angulo: "Medir cuánto doblas una articulación con la cámara",
    subraya: "Preguntarle a un PDF y ver la frase que lo dice, sin subirlo",
    traduce: "Traducir entre español de Chile e inglés, sin subir el texto",
    trino: "Reconocer las aves de Chile por su canto, en el navegador",
    colorea: "Colorear fotos antiguas en blanco y negro, en el navegador",
    "sin-manos": "Escribir y hablar moviendo la cabeza, sin usar las manos",
    oido: "Avisos en pantalla del timbre, un llanto o una alarma",
    limpia: "Quitar el ruido de fondo de una nota de voz o una clase",
    encuentra: "Buscar en tus fotos escribiendo lo que buscas, sin subirlas",
    titere: "Mover un personaje 3D con tu cara, en el navegador",
    recorta: "Recortar un objeto de una foto con un toque",
    cuenta: "Contar personas y vehículos en un video, en el navegador",
    boleta: "Pasar la foto de una boleta a una tabla, en el navegador",
    voz: "Transcribir y analizar tu voz en el navegador",
    lapiz: "Escribir en el aire y que la IA lo lea",
    relieve: "Pasar una foto a 3D con su profundidad, en el navegador",
    tararea: "Pasar un tarareo a notas y a MIDI en el navegador",
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const c = casoPorSlug((await params).slug);
    if (!c) return {};
    const titulo = TITULOS[c.slug];
    const descripcion = `${c.resumen} Gratis y sin cuenta.`;
    return {
        title: { absolute: conMarca(titulo) },
        description: queQuepa(descripcion),
        alternates: { canonical: `/ia/${c.slug}` },
        ...compartir({ titulo, descripcion, ruta: `/ia/${c.slug}`, tarjeta: `ia-${c.slug}` }),
    };
}

export default async function PaginaCaso({ params }: Props) {
    const c = casoPorSlug((await params).slug);
    if (!c) notFound();
    const trail: BreadcrumbTrail = [
        { name: "Inicio", path: "" },
        { name: "IA", path: "/ia" },
        { name: c.nombre, path: `/ia/${c.slug}` },
    ];
    const sinRed = SIN_INTERNET[c.slug];
    const otros = parecidos(CASOS_IA, c, (a, b) => Number(loQueRecibe(a) === loQueRecibe(b)));
    return (
        <Esqueleto portada>
            <JsonLd schema={[aplicacionSchema(c), breadcrumbSchema(trail)]} />
            <main id="main-content" className="sm jg jg-juego ia">
                <div className="ancho sm-migas"><Breadcrumbs trail={trail} /></div>

                <section id="inicio" className="jg-cab" aria-labelledby="ia-titulo">
                    <div className="ancho jg-cab-fila">
                        <h1 id="ia-titulo"><span className="linea-r"><span>{c.nombre}</span></span></h1>
                        <p className="jg-lead" data-sube="" style={{ "--i": 1 } as CSSProperties}>{c.resumen}</p>
                    </div>
                    <div className="ancho ia-escena">
                        {/* Los subtítulos de cada caso son h3: sin este, se saltarían un nivel. */}
                        <h2 className="ia-oculto">Usar {c.nombre}</h2>
                        <Caso slug={c.slug} />
                        {c.medido ? <p className="ia-medido">{sinCortes(c.medido)}</p> : null}
                        {sinRed && <SinInternet caso={c.slug} bytes={pesoSinInternet(sinRed)} />}
                        <Compartir ruta={`/ia/${c.slug}`} titulo={TITULOS[c.slug]!} />
                    </div>
                </section>

                <section id="como-funciona" className="plano" aria-labelledby="ia-como">
                    <Vista className="ancho jg-texto">
                        <h2 id="ia-como"><span className="linea-r"><span>Cómo funciona</span></span></h2>
                        <p data-sube="" style={{ "--i": 1 } as CSSProperties}>{c.descripcion}</p>
                        <details className="ia-mas-detalle"><summary>Paso a paso</summary><ol className="jg-puntos ia-pasos">{c.pasos.map((p) => <li key={p}>{p}</li>)}</ol></details>
                    </Vista>
                </section>

                <section id="privacidad" className="plano" aria-labelledby="ia-privacidad">
                    <Vista className="ancho jg-texto">
                        <h2 id="ia-privacidad"><span className="linea-r"><span>Tus datos y sus límites</span></span></h2>
                        <ul className="jg-puntos" data-sube="" style={{ "--i": 1 } as CSSProperties}>
                            {c.privacidad.map((p) => <li key={p}>{p}</li>)}
                        </ul>
                    </Vista>
                </section>

                <section id="creditos" className="plano" aria-labelledby="ia-creditos">
                    <Vista className="ancho jg-texto">
                        <h2 id="ia-creditos"><span className="linea-r"><span>Créditos y licencias</span></span></h2>
                        <details className="ia-mas-detalle"><summary>De quién es cada modelo</summary>
                        <ul className="jg-puntos">
                            {c.creditos.map((l) => (
                                <li key={l.proyecto}>
                                    <a href={l.sitio} target="_blank" rel="noopener noreferrer">{l.proyecto}</a>, {l.licencia === "algoritmo publicado" ? "algoritmo publicado" : `con licencia ${l.licencia}`}.
                                </li>
                            ))}
                        </ul>
                        <p className="jg-aparte">devnico.cl no está afiliado a estos proyectos.</p>
                        </details>
                    </Vista>
                </section>

                <section id="mas" className="plano" aria-labelledby="ia-mas">
                    <Vista className="ancho">
                        <h2 id="ia-mas"><span className="linea-r"><span>Otro caso</span></span></h2>
                        <p className="jg-otro" data-sube="" style={{ "--i": 1 } as CSSProperties}>
                            {/* Sin next/link: cada caso necesita sus propias cabeceras (micrófono, cámara), que solo trae una carga completa. */}
                            {otros.map((o) => <a key={o.slug} className="enlace-ir" href={`/ia/${o.slug}`}>Probar {o.nombre}</a>)}
                            <Link className="enlace-ir" href="/ia">Todos los casos</Link>
                            <Link className="enlace-ir" href="/servicios/inteligencia-artificial">IA a medida para tu trabajo</Link>
                        </p>
                    </Vista>
                </section>
            </main>
        </Esqueleto>
    );
}
