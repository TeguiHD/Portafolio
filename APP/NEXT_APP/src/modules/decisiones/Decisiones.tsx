import Link from "next/link";
import { Compartir } from "@/components/Compartir";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { DECISIONES, RUTA_DECISIONES } from "@/lib/decisiones";
import { fechaLarga } from "@/lib/fallas";
import { SITE_URL } from "@/lib/seo/metadata";
import { breadcrumbSchema, type BreadcrumbTrail } from "@/lib/seo/schemas";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import { Fila } from "@/modules/registro/Fila";
import { Franja } from "./Franja";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/fallas/fallas.css";
import "./decisiones.css";

export const TITULO = "Decisiones", DESCRIPCION = "Qué comparé, qué medí y qué dejé fuera al hacer devnico.cl, con lo que me costó cada decisión y lo que me haría cambiarla.";
const trail: BreadcrumbTrail = [{ name: "Inicio", path: "" }, { name: TITULO, path: RUTA_DECISIONES }];
const pagina = {
    "@context": "https://schema.org", "@type": "WebPage", "@id": `${SITE_URL}${RUTA_DECISIONES}#pagina`, url: `${SITE_URL}${RUTA_DECISIONES}`, name: TITULO, description: DESCRIPCION,
    inLanguage: "es", dateModified: DECISIONES.map((d) => d.fecha).sort().at(-1), isPartOf: { "@id": `${SITE_URL}/#website` }, author: { "@id": `${SITE_URL}/#person` },
};

/** Registro de decisiones: el mismo esqueleto del registro de fallas, con la fecha a la izquierda y el caso a la derecha. */
export function Decisiones() {
    return (
        <Esqueleto portada>
            <JsonLd schema={[pagina, breadcrumbSchema(trail)]} />
            <main id="main-content" className="sm fa de">
                <div className="ancho sm-migas"><Breadcrumbs trail={trail} /></div>
                <section id="inicio" className="sm-cab" aria-labelledby="de-titulo">
                    <div className="ancho">
                        <h1 id="de-titulo">{TITULO}</h1>
                        <p className="sm-desc">Qué comparé, qué medí y qué me haría cambiar de idea. Aparte cuento <Link href="/como-se-hizo#ia">cómo uso la IA</Link> y <Link href="/fallas">lo que ha fallado</Link>.</p>
                    </div>
                </section>
                <div className="ancho fa-lista">
                    {DECISIONES.map((d) => (
                        <Fila key={d.id} id={d.id} titulo={d.pregunta} lado={<time dateTime={d.fecha}>{fechaLarga(d.fecha, "es")}</time>} bajada={<p>{d.respuesta}</p>}>
                            <div>
                                {d.contexto ? <p>{d.contexto}</p> : null}
                                <ul className="de-op">{d.opciones.map((o) => <li key={o.nombre} data-elegida={o.elegida}><b>{o.nombre}{o.elegida ? <span> (lo que elegí)</span> : null}</b><p>{o.que}</p></li>)}</ul>
                                {d.franja ? <Franja {...d.franja} /> : null}
                                {d.costo ? <p><b>Qué me costó.</b> {d.costo}{d.id === "paginas-guardadas" ? <> El 26 de diciembre <Link href="/fallas#programas-viejos">entregó programas viejos durante 23 minutos</Link>.</> : null}</p> : null}
                                {d.cambiaria ? <p><b>Qué me haría cambiarla.</b> {d.cambiaria}</p> : null}
                                {d.comprobar ? <><p id={`${d.id}-c`}><b>Para comprobarlo,</b> córrelo dos veces: la clave cambia.</p><pre role="region" aria-labelledby={`${d.id}-c`} tabIndex={0}><code translate="no">{d.comprobar}</code></pre></> : null}
                                <p className="de-ver">{d.ver.map((v) => (v.href.startsWith("/") ? <Link key={v.href} href={v.href}>{v.texto}</Link> : <a key={v.href} href={v.href} target="_blank" rel="noopener noreferrer">{v.texto}</a>))}</p>
                            </div>
                        </Fila>
                    ))}
                </div>
                <div className="ancho fa-fin">
                    <p>El estudio de cada parte del sitio está en <Link href="/como-se-hizo">Cómo se hizo</Link>.</p>
                    <Compartir ruta={RUTA_DECISIONES} titulo={TITULO} />
                </div>
            </main>
        </Esqueleto>
    );
}
