import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import { Vista } from "@/modules/landing/viva/Vista";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbSchema, type BreadcrumbTrail } from "@/lib/seo/schemas";
import { SITE_URL } from "@/lib/seo/metadata";
import { EDICION, medidos } from "@/lib/indice/datos";
import { compartir } from "@/lib/seo/compartir";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/servicios/servicios.css";
import "@/modules/laboratorio/laboratorio.css";

/** /laboratorio: lo que hay en el sitio para probar y revisar, en una sola lista. Es lo que abre «Laboratorio» en la barra. */
const TITULO = "Laboratorio: estudios, IA y mediciones abiertas";
const DESCRIPCION = "La web chilena medida sitio por sitio, modelos de IA que corren en tu navegador, estudios que puedes repetir y siete maquetas 3D para descargar.";

export const metadata: Metadata = {
    title: { absolute: `${TITULO} | devnico.cl` },
    description: DESCRIPCION,
    alternates: { canonical: "/laboratorio" },
    ...compartir({ titulo: TITULO, descripcion: DESCRIPCION, ruta: "/laboratorio", tarjeta: "laboratorio" }),
};

/** `foto`: una maqueta (de día y de noche) o una captura. */
const RINCONES: { ruta: string; nombre: string; que: string; maqueta?: string; captura?: string }[] = [
    { ruta: "/indice-web-chilena", nombre: "Índice web chilena", que: `Los sitios de ${medidos(EDICION.sitios).length} instituciones públicas y universidades, medidos uno por uno. También puedes revisar el tuyo.`, maqueta: "mirador" },
    { ruta: "/mapa", nombre: "Mapa en vivo", que: "Fuego, sismos, luz, ríos y tiempo, ahora, en Chile y en cualquier país.", captura: "/mapa/portada-640.avif?v=4" },
    { ruta: "/planeta", nombre: "¿Cuánto cambió tu lugar?", que: "Clima, terremotos y pozos de cualquier lugar del mundo, antes y ahora.", captura: "/planeta/portada-640.avif?v=2" },
    { ruta: "/eclipse", nombre: "Eclipses", que: "El del 6 de febrero y los que vienen hasta 2075: cómo se verán desde tu comuna y por dónde pasa la sombra.", captura: "/eclipse/portada-640.avif" },
    { ruta: "/emergencia", nombre: "Emergencia", que: "Qué hacer en un tsunami, un incendio o un aluvión, y a quién llamar. Se guarda para abrirlo sin internet.", captura: "/emergencia/portada-640.avif" },
    { ruta: "/ia", nombre: "IA en tu navegador", que: "Lee boletas, transcribe, recorta fotos y reconoce aves sin subir tus archivos.", captura: "/ia/relieve-640.avif" },
    { ruta: "/investigacion", nombre: "Investigación", que: "Preguntas con una prueba que haces tú, con su método, sus datos y sus límites.", captura: "/investigacion/portada-640.avif" },
    { ruta: "/3d", nombre: "Taller 3D", que: "Siete maquetas para girar y descargar. Una se desarma y lleva tu letrero.", maqueta: "esquina" },
    { ruta: "/escritorio", nombre: "Modo escritorio", que: "El sitio entero en ventanas, como un computador.", captura: "/escritorio/portada-640.avif" },
    { ruta: "/como-se-hizo", nombre: "Cómo se hizo", que: "Qué se midió y qué se decidió en cada parte del sitio.", captura: "/historia/2-ancha-1200.avif" },
];
const trail: BreadcrumbTrail = [{ name: "Inicio", path: "" }, { name: "Laboratorio", path: "/laboratorio" }];
const coleccion = {
    "@context": "https://schema.org", "@type": "CollectionPage", "@id": `${SITE_URL}/laboratorio#pagina`, url: `${SITE_URL}/laboratorio`, name: TITULO, description: DESCRIPCION, inLanguage: "es",
    isPartOf: { "@id": `${SITE_URL}/#website` }, author: { "@id": `${SITE_URL}/#person` },
    mainEntity: { "@type": "ItemList", itemListElement: RINCONES.map((r, i) => ({ "@type": "ListItem", position: i + 1, name: r.nombre, url: `${SITE_URL}${r.ruta}` })) },
};

export default function Laboratorio() {
    return (
        <Esqueleto portada>
            <JsonLd schema={[breadcrumbSchema(trail), coleccion]} />
            <main id="main-content" className="sm sv">
                <div className="ancho sm-migas"><Breadcrumbs trail={trail} /></div>
                <section id="inicio" className="sv-cab sv-cab-indice" aria-labelledby="lb-titulo">
                    <Vista className="ancho">
                        <h1 id="lb-titulo"><span className="linea-r"><span>Laboratorio</span></span></h1>
                        <p className="sv-respuesta" data-sube="" style={{ "--i": 1 } as CSSProperties}>Lo que mido y pruebo, abierto para que lo uses y lo revises.</p>
                    </Vista>
                </section>
                <ul className="ancho lb-filas">
                    {RINCONES.map((r, i) => {
                        const foto = (src: string, clase?: string) => <img className={clase} src={src} width={600} height={400} alt="" loading={i > 1 ? "lazy" : undefined} decoding="async" />;
                        const dentro = (
                            <>
                                <span><span className="lb-nombre">{r.nombre}</span><span className="lb-que">{r.que}</span></span>
                                <span className="lb-foto" data-maqueta={r.maqueta ? "" : undefined}>
                                    {r.maqueta ? <>{foto(`/barrio/${r.maqueta}-noche-600.avif`, "lb-noche")}{foto(`/barrio/${r.maqueta}-dia-600.avif`, "lb-dia")}</> : foto(r.captura!)}
                                </span>
                            </>
                        );
                        // El escritorio con <a>: carga entero, con su propia política de permisos e historial.
                        return <li key={r.ruta}>{r.ruta === "/escritorio" ? <a href={r.ruta}>{dentro}</a> : <Link href={r.ruta}>{dentro}</Link>}</li>;
                    })}
                </ul>
            </main>
        </Esqueleto>
    );
}
