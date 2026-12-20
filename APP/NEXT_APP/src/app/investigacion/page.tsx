import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import { Vista } from "@/modules/landing/viva/Vista";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbSchema, type BreadcrumbTrail } from "@/lib/seo/schemas";
import { SITE_URL } from "@/lib/seo/metadata";
import { LINEAS } from "@/lib/investigacion";
import { estimulo } from "@/modules/investigacion/hmi/ensayo";
import { PantallaHmi } from "@/modules/investigacion/hmi/PantallaHmi";
import { correr, mundoNuevo } from "@/modules/investigacion/hmi/planta";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/juegos/juegos.css";
import "@/modules/investigacion/investigacion.css";

/** /investigacion: preguntas con una prueba que cualquiera puede hacer. */
const TITULO = "Investigación: pruebas que puedes hacer tú";
const DESCRIPCION = "Experimentos que corren en tu navegador: cuánto te demoras en ver una falla en una pantalla industrial y qué hace un PLC por dentro. Con su método y sus límites.";

export const metadata: Metadata = {
    title: { absolute: `${TITULO} | devnico.cl` },
    description: DESCRIPCION,
    alternates: { canonical: "/investigacion" },
    openGraph: { title: TITULO, description: DESCRIPCION, url: "/investigacion", type: "website" },
};
const trail: BreadcrumbTrail = [{ name: "Inicio", path: "" }, { name: "Investigación", path: "/investigacion" }];
const coleccion = {
    "@context": "https://schema.org", "@type": "CollectionPage", "@id": `${SITE_URL}/investigacion#pagina`, url: `${SITE_URL}/investigacion`, name: TITULO, description: DESCRIPCION, inLanguage: "es",
    isPartOf: { "@id": `${SITE_URL}/#website` }, author: { "@id": `${SITE_URL}/#person` },
    mainEntity: { "@type": "ItemList", itemListElement: LINEAS.map((l, i) => ({ "@type": "ListItem", position: i + 1, name: l.pregunta, url: `${SITE_URL}${l.ruta}` })) },
};
const PROXIMAS = [
    ["Cuando las 23:30 ocurren dos veces", "La noche en que se atrasa la hora, una reserva o un turno a las 23:30 puede ser dos momentos distintos. ¿Cuántos sistemas lo resuelven bien?"],
    ["¿Cuánto cuesta cuando lo escuchas?", "Un precio leído en voz alta por el teléfono se entiende distinto según cómo se diga. ¿Qué forma deja menos errores?"],
    ["¿Se guardó el pedido?", "Si se corta internet justo al enviar, ¿qué cree la persona que pasó, y qué mensaje la ayuda a no pedirlo dos veces?"],
    ["La dirección que no tiene número", "En el campo se llega por referencias. ¿Cómo se escribe una dirección que otra persona pueda seguir?"],
];

/** Un teclado con tres teclas marcadas: ¿qué PIN era? */
function Huellas() {
    const marcas = new Set([2, 5, 9]);
    return (
        <svg className="inv-huellas" viewBox="0 0 220 292" aria-hidden="true">
            <rect x="1" y="1" width="218" height="290" rx="24" fill="#0b1120" stroke="#26324a" strokeWidth="2" />
            {["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0"].map((t, i) => t && (
                <g key={t} transform={`translate(${18 + (i % 3) * 63} ${18 + Math.floor(i / 3) * 65})`}>
                    <rect width="58" height="60" rx="13" fill="#18233a" />
                    <text x="29" y="38" textAnchor="middle" fontSize="23" fontWeight="650" fill="#9db0cc">{t}</text>
                    {marcas.has(Number(t)) && <ellipse cx="30" cy="31" rx="17" ry="21" transform="rotate(-18 30 31)" fill="#f6d6a8" opacity=".62" />}
                </g>
            ))}
        </svg>
    );
}

export default function Investigacion() {
    return (
        <Esqueleto portada>
            <JsonLd schema={[coleccion, breadcrumbSchema(trail)]} />
            <main id="main-content" className="sm jg inv">
                <div className="ancho sm-migas"><Breadcrumbs trail={trail} /></div>
                <section id="inicio" className="jg-cab" data-forma="marco" aria-labelledby="inv-titulo">
                    <div className="ancho jg-cab-fila">
                        <h1 id="inv-titulo"><span className="linea-r"><span>Investigación<i>.</i></span></span></h1>
                        <p className="jg-lead" data-sube="" style={{ "--i": 1 } as CSSProperties}>Preguntas que me hago mientras construyo sistemas, con una prueba que puedes hacer tú.</p>
                    </div>
                    <ol className="ancho inv-lineas">
                        <li>
                            <div>
                                <h2>{LINEAS[0].pregunta}</h2>
                                <p>{LINEAS[0].resumen}</p>
                                <div className="inv-ir"><Link className="enlace-ir" href="/investigacion/hmi">Hacer la prueba</Link></div>
                            </div>
                            <div className="inv-figura"><PantallaHmi mundo={estimulo({ falla: "entrada", volumen: 520 })} pantalla="B" /></div>
                        </li>
                        <li>
                            <div>
                                <h2>{LINEAS[1].pregunta}</h2>
                                <p>{LINEAS[1].resumen}</p>
                                <div className="inv-ir"><Link className="enlace-ir" href="/investigacion/hmi/planta">Operar la planta</Link></div>
                            </div>
                            <div className="inv-figura"><PantallaHmi mundo={correr(mundoNuevo(560), [], 4)} pantalla="A" /></div>
                        </li>
                        <li>
                            <div>
                                <h2>¿Qué entregamos sin darnos cuenta?</h2>
                                <p>Lo que cuentan la forma de escribir y las huellas que quedan en una pantalla, probado solo con material propio. Se entra con una clave.</p>
                                {/* Sin precarga: es una página privada. */}
                                <div className="inv-ir"><Link className="enlace-ir" href="/investigacion/senales" prefetch={false}>Entrar con la clave</Link></div>
                            </div>
                            <div className="inv-figura"><Huellas /></div>
                        </li>
                        <li>
                            <div>
                                <h2>¿Qué puede hacer un modelo sin salir de tu equipo?</h2>
                                <p>Transcribir una voz, leer lo que escribes en el aire, sacar el relieve de una foto: cuatro casos de IA que corren en el navegador.</p>
                                <div className="inv-ir"><Link className="enlace-ir" href="/ia">Ver los casos de IA</Link></div>
                            </div>
                            <div className="inv-figura"><img src="/ia/relieve-960.avif" srcSet="/ia/relieve-640.avif 640w, /ia/relieve-960.avif 960w" sizes="(min-width: 900px) 560px, 100vw" width={1280} height={720} alt="" loading="lazy" decoding="async" /></div>
                        </li>
                    </ol>
                </section>
                <section id="proximas" className="plano" data-forma="marco" aria-labelledby="inv-proximas">
                    <Vista className="ancho jg-texto">
                        <h2 id="inv-proximas"><span className="linea-r"><span>Lo que quiero averiguar después</span></span></h2>
                        <ul className="inv-proximas">{PROXIMAS.map(([p, d]) => <li key={p}><b>{p}</b>{d}</li>)}</ul>
                    </Vista>
                </section>
                <section id="metodo" className="plano" data-forma="marco" aria-labelledby="inv-metodo">
                    <Vista className="ancho jg-texto">
                        <h2 id="inv-metodo"><span className="linea-r"><span>Cómo trabajo</span></span></h2>
                        <ul className="jg-puntos">
                            <li>La pregunta y la forma de medir se escriben antes de mirar los datos.</li>
                            <li>Tus respuestas quedan en tu navegador: las puedes descargar o borrar, y no se envían.</li>
                            <li>Si un resultado contradice lo que esperaba, se publica igual.</li>
                            <li>Cada página dice qué se puede concluir y qué no.</li>
                        </ul>
                    </Vista>
                </section>
            </main>
        </Esqueleto>
    );
}
