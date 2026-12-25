import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import type { BreadcrumbTrail } from "@/lib/seo/schemas";
import { tieneAcceso } from "@/lib/investigacion-acceso";
import { Entrada } from "@/modules/investigacion/senales/Entrada";
import { Escritura } from "@/modules/investigacion/senales/Escritura";
import { Pin } from "@/modules/investigacion/senales/Pin";
import { salirAccion } from "./actions";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/juegos/juegos.css";
import "@/modules/investigacion/investigacion.css";

/**
 * /investigacion/senales: la línea reservada. Sin la clave, el servidor manda solo el formulario. Todo lo que hay adentro
 * usa lo que la propia persona escribe ahí, y nada de eso sale de su pestaña.
 */
export const metadata: Metadata = { title: { absolute: "Señales, acceso reservado | devnico.cl" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
const trail: BreadcrumbTrail = [{ name: "Inicio", path: "" }, { name: "Investigación", path: "/investigacion" }, { name: "Señales", path: "/investigacion/senales" }];

export default async function PaginaSenales() {
    const dentro = await tieneAcceso();
    return (
        <Esqueleto portada>
            <main id="main-content" className="sm jg jg-juego inv">
                <div className="ancho sm-migas"><Breadcrumbs trail={trail} /></div>
                <section id="inicio" className="jg-cab" aria-labelledby="inv-titulo">
                    <div className="ancho jg-cab-fila">
                        <h1 id="inv-titulo"><span className="linea-r"><span>¿Qué dejan ver tus manos?</span></span></h1>
                        <p className="jg-lead" data-sube="" style={{ "--i": 1 } as CSSProperties}>{dentro ? "Pruebas con tu propia letra y con claves inventadas. Nada sale de esta pestaña." : "Las marcas que dejas en el vidrio y la forma en que escribes dicen algo de ti. Aquí hay dos pruebas para verlo, y se abren con una clave."}</p>
                    </div>
                    {!dentro && <div className="ancho se-puerta">
                        <div>
                            <h2>Qué vas a probar</h2>
                            <ul className="jg-puntos">
                                <li><b>Las huellas de un PIN.</b> Inventas uno y ves cuántos quedan por probar mirando solo las marcas. Con cuatro teclas marcadas, de 10.000 se baja a 24.</li>
                                <li><b>La letra y su ritmo.</b> Escribes la misma palabra varias veces y ves qué se repite: por dónde parte el lápiz, dónde se levanta, cuánto aprieta.</li>
                            </ul>
                            <h2>Cómo se entra</h2>
                            <ol className="se-pasos">
                                <li><Link href="/contacto">Escríbeme</Link> y cuéntame para qué la quieres.</li>
                                <li>Te respondo con la clave.</li>
                                <li>La pegas aquí y queda abierto 30 días en ese navegador.</li>
                            </ol>
                            <p>Lo que escribas ahí no sale de tu pestaña.</p>
                            <p className="jg-otro"><Link className="enlace-ir" href="/investigacion/huella">Sin clave: la huella de tu navegador</Link></p>
                        </div>
                        <Entrada />
                    </div>}
                </section>
                {dentro && <>
                    <section id="huellas" className="plano" aria-labelledby="inv-huellas">
                        <div className="ancho jg-texto">
                            <h2 id="inv-huellas">Las huellas de un PIN</h2>
                            <p>Los dedos dejan marcas en el vidrio. Quien tome el teléfono después ve qué teclas se tocaron, pero no en qué orden ni cuántas veces. ¿Cuánto ayuda eso?</p>
                            <Pin />
                        </div>
                    </section>
                    <section id="letra" className="plano" aria-labelledby="inv-letra">
                        <div className="ancho jg-texto">
                            <h2 id="inv-letra">La letra y su ritmo</h2>
                            <p>Una firma se puede calcar; la manera de hacerla, mucho menos. Aquí se guarda cómo avanza el lápiz, cuándo se levanta y cuánto se aprieta.</p>
                            <Escritura />
                        </div>
                    </section>
                    <section id="pendiente" className="plano" aria-labelledby="inv-pendiente">
                        <div className="ancho jg-texto">
                            <h2 id="inv-pendiente">Labios e idioma</h2>
                            <p>Leer los labios y reconocer el idioma se probará con grabaciones propias o de quien haya dado su permiso por escrito. Falta elegir un modelo que funcione en español y cuya licencia lo permita. Mientras tanto, el <a href="/ia/voz">caso de voz</a> ya transcribe un audio sin que salga de tu equipo.</p>
                            <p className="jg-aparte">Lo que queda fuera: leer lo que otra persona escribe o dice sin que lo sepa.</p>
                            <form action={salirAccion} className="inv-ir"><button type="submit" className="boton linea chico">Cerrar el acceso</button><Link className="enlace-ir" href="/investigacion">Todas las preguntas</Link></form>
                        </div>
                    </section>
                </>}
            </main>
        </Esqueleto>
    );
}
