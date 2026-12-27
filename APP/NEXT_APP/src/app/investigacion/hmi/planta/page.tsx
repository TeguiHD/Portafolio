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
import { PlantaViva } from "@/modules/investigacion/hmi/PlantaViva";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/juegos/juegos.css";
import "@/modules/investigacion/investigacion.css";
import { compartir, conMarca } from "@/lib/seo/compartir";

/** /investigacion/hmi/planta: la planta andando y el programa del PLC, que se puede cambiar. */
const linea = lineaDe("/investigacion/hmi/planta"), madre = lineaDe("/investigacion/hmi");
const TITULO = "Simulador de PLC y HMI: una planta de agua en el navegador";
const DESCRIPCION = "Provoca fallas, reconoce alarmas y cambia el diagrama de contactos del PLC mientras la planta sigue andando. Gratis, sin cuenta y sin instalar nada.";
export const metadata: Metadata = {
    title: { absolute: conMarca(TITULO) },
    description: DESCRIPCION,
    alternates: { canonical: linea.ruta },
    ...compartir({ titulo: TITULO, descripcion: DESCRIPCION, ruta: linea.ruta, tarjeta: "investigacion-planta" }),
};
const trail: BreadcrumbTrail = [{ name: "Inicio", path: "" }, { name: "Investigación", path: "/investigacion" }, { name: madre.nombre, path: madre.ruta }, { name: linea.nombre, path: linea.ruta }];
const aplicacion = {
    "@context": "https://schema.org", "@type": "WebApplication", "@id": `${SITE_URL}${linea.ruta}#app`, url: `${SITE_URL}${linea.ruta}`, name: TITULO, description: DESCRIPCION, inLanguage: "es",
    applicationCategory: "EducationalApplication", operatingSystem: "Cualquiera con un navegador", isAccessibleForFree: true, offers: { "@type": "Offer", price: 0, priceCurrency: "CLP" }, author: { "@id": `${SITE_URL}/#person` },
};

export default function PaginaPlanta() {
    return (
        <Esqueleto portada>
            <JsonLd schema={[aplicacion, breadcrumbSchema(trail)]} />
            <main id="main-content" className="sm jg jg-juego inv">
                <div className="ancho sm-migas"><Breadcrumbs trail={trail} /></div>
                <section id="inicio" className="jg-cab" aria-labelledby="inv-titulo">
                    <div className="ancho jg-cab-fila">
                        <h1 id="inv-titulo"><span className="linea-r"><span>La planta y su PLC</span></span></h1>
                        <p className="jg-lead" data-sube="" style={{ "--i": 1 } as CSSProperties}>Provoca una falla y mira qué decide el programa, diez veces por segundo.</p>
                    </div>
                    <div className="ancho"><PlantaViva /></div>
                </section>
                <section id="ciclo" className="plano" aria-labelledby="inv-ciclo">
                    <Vista className="ancho jg-texto">
                        <h2 id="inv-ciclo"><span className="linea-r"><span>Qué pasa en cada ciclo</span></span></h2>
                        <ol className="jg-puntos" style={{ listStyle: "decimal" }}>
                            <li>El PLC lee el sensor de nivel y lo compara con los umbrales.</li>
                            <li>Recorre los peldaños de arriba hacia abajo. Si hay un camino de contactos que conducen, la salida se enciende.</li>
                            <li>Ordena: bomba andando o detenida, válvula abierta o cerrada.</li>
                            <li>La planta responde, o no, si hay una falla. El agua entra, sale y cambia el nivel.</li>
                            <li>Se revisan las alarmas. Reconocer una solo deja registro de que alguien la vio.</li>
                        </ol>
                        <p>La bomba usa una lógica clásica: arranca cuando el nivel baja, su propio contacto la mantiene andando y para al llegar arriba. Por eso no se prende y apaga a cada rato.</p>
                        <p className="jg-aparte">Es un modelo para aprender, con números inventados. No se conecta a equipos reales ni sirve para programar uno.</p>
                        <p className="jg-otro"><Link className="enlace-ir" href="/investigacion/hmi">Probar las dos pantallas</Link><Link className="enlace-ir" href="/investigacion">Todas las preguntas</Link></p>
                    </Vista>
                </section>
            </main>
        </Esqueleto>
    );
}
