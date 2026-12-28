import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import { Vista } from "@/modules/landing/viva/Vista";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbSchema, type BreadcrumbTrail } from "@/lib/seo/schemas";
import { SERVICIOS } from "@/lib/servicios";
import "@/modules/sobre-mi/sobre-mi.css";
import { ListaServicios } from "@/modules/servicios/Escena";
import "@/modules/servicios/servicios.css";
import { compartir } from "@/lib/seo/compartir";

export const metadata: Metadata = {
    title: { absolute: "Servicios de desarrollo web a medida | Nicoholas Lopetegui" },
    description: "Sistemas internos, inteligencia artificial, tiendas en línea y herramientas web a medida, en Chile y a distancia. Cada servicio, con su caso real.",
    alternates: { canonical: "/servicios" },
    ...compartir({ titulo: "Servicios de desarrollo web a medida", descripcion: "Sistemas internos, IA, tiendas en línea y herramientas web a medida, en Chile y a distancia. Cada servicio, con su caso real.", ruta: "/servicios", tarjeta: "servicios" }),
};

const trail: BreadcrumbTrail = [
    { name: "Inicio", path: "" },
    { name: "Servicios", path: "/servicios" },
];

/** Los servicios, cada uno con lo que gana quien lo encarga. */
export default function Servicios() {
    return (
        <Esqueleto portada>
            <JsonLd schema={[breadcrumbSchema(trail)]} />
            <main id="main-content" className="sm sv">
                <div className="ancho sm-migas"><Breadcrumbs trail={trail} /></div>
                <section id="inicio" className="sv-cab sv-cab-indice" aria-labelledby="sv-titulo">
                    <Vista className="ancho">
                        <h1 id="sv-titulo"><span className="linea-r"><span>Servicios</span></span></h1>
                        <p className="sv-respuesta" data-sube="" style={{ "--i": 1 } as CSSProperties}>
                            Soy Nicoholas Lopetegui, desarrollador full stack en Chile. Hago cuatro cosas a medida, y cada una tiene un caso real que puedes mirar.
                        </p>
                    </Vista>
                </section>
                <section id="sv-lista" className="sv-bloque" aria-label="Lista de servicios">
                    <Vista className="ancho">
                        <ListaServicios servicios={SERVICIOS.map(({ slug, nombre, gana, local }) => ({ slug, nombre, gana, local }))} />
                    </Vista>
                </section>
            </main>
        </Esqueleto>
    );
}
