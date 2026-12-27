import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import { Vista } from "@/modules/landing/viva/Vista";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbSchema, type BreadcrumbTrail } from "@/lib/seo/schemas";
import { SITE_URL } from "@/lib/seo/metadata";
import { lineaDe } from "@/lib/investigacion";
import { Citar } from "@/modules/investigacion/Citar";
import { Experimento } from "@/modules/investigacion/hmi/Experimento";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/juegos/juegos.css";
import "@/modules/investigacion/investigacion.css";
import { compartir, conMarca } from "@/lib/seo/compartir";

/** /investigacion/hmi: el experimento de las dos pantallas, con su método, sus límites y lo que ya se sabe. */
const linea = lineaDe("/investigacion/hmi");
const TITULO = "¿Cuánto te demoras en ver una falla? Color en pantallas HMI";
const DESCRIPCION = "Prueba dos pantallas de una misma planta, una con color en todo y otra que lo guarda para las alarmas, y mide con cuál las ves antes.";
export const metadata: Metadata = {
    title: { absolute: conMarca(TITULO) },
    description: DESCRIPCION,
    alternates: { canonical: linea.ruta },
    ...compartir({ titulo: TITULO, descripcion: DESCRIPCION, ruta: linea.ruta, tarjeta: "investigacion-hmi", tipo: "article" }),
};
const trail: BreadcrumbTrail = [{ name: "Inicio", path: "" }, { name: "Investigación", path: "/investigacion" }, { name: linea.nombre, path: linea.ruta }];
const FUENTES = [
    { texto: "Le Blanc y otros (2025), Applied Ergonomics", url: "https://doi.org/10.1016/j.apergo.2024.104429", dice: "con operadores profesionales de centrales nucleares, seguir los colores de costumbre dio ventajas pequeñas en tareas simples, que no aparecieron en las complejas. No alcanza para preferir un esquema." },
    { texto: "Center for Operator Performance (2010)", url: "https://centerforoperatorperformance.org/projects/color-coding-displays", dice: "un proyecto de estudiantes de Wright State University midió que se tarda más en ver una alarma roja si el rojo también marca las bombas detenidas." },
    { texto: "Boulhic y otros (2018), International Journal of Industrial Ergonomics", url: "https://doi.org/10.1016/j.ergon.2018.05.010", dice: "compara códigos de color en pantallas de supervisión marina, con personas novatas y expertas." },
    { texto: "Bridges y otros (2020), PeerJ", url: "https://doi.org/10.7717/peerj.9414", dice: "mide qué tan bien cuentan el tiempo los programas para experimentos, incluidos los que corren en un navegador." },
    { texto: "ISA-101, pantallas para automatización de procesos", url: "https://www.isa.org/standards/isa-101-series-of-standards", dice: "la norma de referencia en diseño de HMI. Abarca mucho más que una paleta; esta prueba solo toca el uso del color." },
];
const articulo = {
    "@context": "https://schema.org", "@type": "TechArticle", "@id": `${SITE_URL}${linea.ruta}#pagina`, url: `${SITE_URL}${linea.ruta}`, headline: linea.pregunta, description: DESCRIPCION, inLanguage: "es",
    datePublished: "2026-12-20", author: { "@id": `${SITE_URL}/#person` }, isPartOf: { "@id": `${SITE_URL}/#website` }, citation: FUENTES.map((f) => f.url),
};

export default function PaginaHmi() {
    return (
        <Esqueleto portada>
            <JsonLd schema={[articulo, breadcrumbSchema(trail)]} />
            <main id="main-content" className="sm jg jg-juego inv">
                <div className="ancho sm-migas"><Breadcrumbs trail={trail} /></div>
                <section id="inicio" className="jg-cab" aria-labelledby="inv-titulo">
                    <div className="ancho jg-cab-fila">
                        <h1 id="inv-titulo"><span className="linea-r"><span>{linea.pregunta}</span></span></h1>
                        <p className="jg-lead" data-sube="" style={{ "--i": 1 } as CSSProperties}>Dos pantallas de la misma planta. Cambia solo el color de lo que está normal.</p>
                    </div>
                    <div className="ancho"><Experimento /></div>
                </section>
                <section id="pregunta" className="plano" aria-labelledby="inv-pregunta">
                    <Vista className="ancho jg-texto">
                        <h2 id="inv-pregunta"><span className="linea-r"><span>Qué se está probando</span></span></h2>
                        <p>En muchas plantas las pantallas pintan todo: agua azul, bombas verdes, válvulas de otro color. Otra escuela propone dejar lo normal en grises y guardar el color para lo que necesita atención. La idea suena bien, y por eso mismo conviene medirla.</p>
                        <p>Las dos pantallas tienen la misma forma, los mismos textos y la misma alarma, con los tonos emparejados en brillo. La alarma nunca depende solo del color: trae borde, símbolo y nombre.</p>
                    </Vista>
                </section>
                <section id="medida" className="plano" aria-labelledby="inv-medida">
                    <Vista className="ancho jg-texto">
                        <h2 id="inv-medida"><span className="linea-r"><span>Cómo se mide</span></span></h2>
                        <ul className="jg-puntos">
                            <li>Cada persona ve las dos pantallas, en partes de doce casos, y se alterna con cuál empieza.</li>
                            <li>De cada doce, ocho traen una alarma (nivel alto, nivel bajo, bomba o válvula) y cuatro están normales.</li>
                            <li>El tiempo corre desde que aparece la pantalla hasta tu primer gesto. Después dices cuál era.</li>
                            <li>Equivocarse o no responder cuenta como 4 segundos, para no premiar a quien responde rápido y mal.</li>
                            <li>Si cambias de ventana, ese caso se repite más adelante.</li>
                        </ul>
                        <p className="jg-aparte">Los casos salen de una simulación: un estanque de 1.000 litros, una bomba de 20 litros por segundo y una válvula que descarga por gravedad. Son números inventados para que todo pase en segundos, y no sirven para una instalación real.</p>
                    </Vista>
                </section>
                <section id="limites" className="plano" aria-labelledby="inv-limites">
                    <Vista className="ancho jg-texto">
                        <h2 id="inv-limites"><span className="linea-r"><span>Qué se puede concluir</span></span></h2>
                        <p>De tu sesión, solo cómo te fue a ti hoy, en este equipo. Para decir algo sobre las personas en general harían falta unas 52 que completen la prueba, si la diferencia fuera de un cuarto de segundo. Todavía no hay un resultado colectivo, y por eso no se muestra ninguno.</p>
                        <p>Tampoco se puede concluir que una planta deba cambiar sus pantallas, ni que ver antes una alarma evite accidentes: eso necesita operadores, turnos y procesos reales.</p>
                    </Vista>
                </section>
                <section id="fuentes" className="plano" aria-labelledby="inv-fuentes">
                    <Vista className="ancho jg-texto">
                        <h2 id="inv-fuentes"><span className="linea-r"><span>Lo que ya se sabe</span></span></h2>
                        <ul className="jg-puntos">{FUENTES.map((f) => <li key={f.url}><a href={f.url} target="_blank" rel="noopener noreferrer">{f.texto}</a>: {f.dice}</li>)}</ul>
                        <div className="inv-cita"><Citar cita={{ titulo: linea.pregunta, fecha: articulo.datePublished, url: articulo.url }} /></div>
                        <p className="jg-otro"><Link className="enlace-ir" href="/investigacion/hmi/planta">Operar esta misma planta</Link><Link className="enlace-ir" href="/investigacion">Todas las preguntas</Link></p>
                    </Vista>
                </section>
            </main>
        </Esqueleto>
    );
}
