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
                <section id="inicio" className="jg-cab" data-forma="marco" aria-labelledby="inv-titulo">
                    <div className="ancho jg-cab-fila">
                        <h1 id="inv-titulo"><span className="linea-r"><span>¿Qué entregamos sin darnos cuenta?</span></span></h1>
                        <p className="jg-lead" data-sube="" style={{ "--i": 1 } as CSSProperties}>{dentro ? "Pruebas con tu propia letra y con claves inventadas. Nada sale de esta pestaña." : "Esta parte se abre con una clave."}</p>
                    </div>
                    {!dentro && <div className="ancho"><Entrada /></div>}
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
