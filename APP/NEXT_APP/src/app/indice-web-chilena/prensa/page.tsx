import type { Metadata } from "next";
import Link from "next/link";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import { Vista } from "@/modules/landing/viva/Vista";
import { Compartir } from "@/components/Compartir";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbSchema, type BreadcrumbTrail } from "@/lib/seo/schemas";
import { ARCHIVO_CORREO, CORREO, EDICION, RUTA, categoriaPorId, medidos, nombreEdicion, periodoMedicion, resumen, urlDatos } from "@/lib/indice/datos";
import { porRegion, porTipo, titulares, type Cuenta, type FilaPrensa } from "@/lib/indice/prensa";
import { textosSeguimiento } from "@/lib/indice/seguimiento";
import { SITE_URL } from "@/lib/seo/metadata";
import { citaIndice } from "@/lib/indice/textos";
import { Copiar } from "@/modules/indice/Cliente";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/indice/indice.css";
import { compartir, conMarca } from "@/lib/seo/compartir";

/** Lo que necesita quien va a escribir sobre el índice: titulares con su base, cifras por región, límites y cómo citar. */
const PAGINA = `${RUTA}/prensa`, TITULO = "Cifras de los sitios públicos de Chile, por región";
export const metadata: Metadata = {
    title: { absolute: conMarca(TITULO) },
    description: "Cuántos sitios públicos de cada región protegen su correo de la suplantación y cuántos avisan a terceros de tu visita, con frases listas para citar.",
    alternates: { canonical: PAGINA },
    ...compartir({ titulo: TITULO, descripcion: "Correo que se puede suplantar, rastreadores de terceros y notas por región y por tipo de institución, con datos abiertos.", ruta: PAGINA, tarjeta: "indice", tipo: "article" }),
};
const trail: BreadcrumbTrail = [{ name: "Inicio", path: "" }, { name: "Índice de la Web Chilena", path: RUTA }, { name: "Para la prensa", path: PAGINA }];

const Celda = ({ c }: { c: Cuenta }) => <td>{c.de ? <><b>{c.si}</b> de {c.de}</> : "—"}</td>;
function Tabla({ id, filas, primera, leyenda, enlace }: { id: string; filas: FilaPrensa[]; primera: string; leyenda: string; enlace?: (f: FilaPrensa) => string }) {
    return (
        <div className="ix-tabla-caja" role="region" aria-labelledby={id} tabIndex={0}>
            <table className="ix-prensa">
                <caption id={id}>{leyenda}</caption>
                <thead><tr><th scope="col">{primera}</th><th scope="col">Correo sin protección</th><th scope="col">Con rastreadores</th><th scope="col">Nota mediana</th></tr></thead>
                <tbody>{filas.map((f) => <tr key={f.id}><th scope="row">{enlace ? <Link href={enlace(f)}>{f.nombre}</Link> : f.nombre}</th><Celda c={f.correo} /><Celda c={f.rastreo} /><td>{f.nota?.toLocaleString("es-CL") ?? "—"}</td></tr>)}</tbody>
            </table>
        </div>
    );
}

export default function Prensa() {
    const r = resumen(EDICION.sitios), correo = textosSeguimiento(CORREO, `${SITE_URL}${PAGINA}`), conDominio = medidos(EDICION.sitios).filter((s) => s.dim?.correo).length;
    return (
        <Esqueleto portada>
            <JsonLd schema={[breadcrumbSchema(trail)]} />
            <main id="main-content" className="sm ix">
                <div className="ancho sm-migas"><Breadcrumbs trail={trail} /></div>
                <section id="inicio" className="ix-cab ix-cab-chica" aria-labelledby="ix-titulo">
                    <Vista className="ancho">
                        <p className="ix-edicion" data-sube="">Índice de la Web Chilena, {nombreEdicion(EDICION.edicion)}</p>
                        <h1 id="ix-titulo"><span className="linea-r"><span>Para la prensa</span></span></h1>
                        <p className="ix-respuesta" data-sube="">Las cifras de los sitios de {r.medidos} instituciones públicas y universidades de Chile, medidos {periodoMedicion()}, por región y por tipo de institución. Se pueden publicar citando la fuente.</p>
                    </Vista>
                </section>

                <section className="ix-bloque" aria-labelledby="ix-titulares">
                    <Vista className="ancho">
                        <h2 id="ix-titulares"><span className="linea-r"><span>Lo que dicen los datos</span></span></h2>
                        <ul className="ix-titulares" data-sube="">
                            {titulares(EDICION).map((t, i) => (
                                <li key={t.titular}>
                                    <h3 id={`ix-dato-${i}`}>{t.titular}</h3>
                                    <p>{t.explica} Son {t.base}.</p>
                                    <Copiar texto={t.cita} etiqueta="Copiar con la fuente" describe={`ix-dato-${i}`} />
                                </li>
                            ))}
                        </ul>
                    </Vista>
                </section>

                <section className="ix-bloque" aria-labelledby="ix-correo">
                    <Vista className="ancho">
                        <h2 id="ix-correo"><span className="linea-r"><span>Un mes después</span></span></h2>
                        <div className="ix-titulares" data-sube="">
                            <h3 id="ix-correo-dato">{correo.titular}</h3>
                            <p>{correo.explica}</p>
                            <p>El índice cuenta {conDominio}: los sitios que se pudieron medir y tienen dominio propio. Aquí van también los que no cargaron, porque su correo se puede revisar igual.</p>
                            <Copiar texto={correo.cita} etiqueta="Copiar con la fuente" describe="ix-correo-dato" />
                            <p className="ix-enlaces"><a className="enlace-ir" href={`${RUTA}/datos/${ARCHIVO_CORREO}`} download>Descargar los {correo.total} dominios en CSV</a> <Link className="enlace-ir" href={`${RUTA}/dmarc`}>Ver las municipalidades una por una</Link></p>
                        </div>
                    </Vista>
                </section>

                <section className="ix-bloque" aria-labelledby="ix-regiones">
                    <Vista className="ancho">
                        <h2 id="ix-regiones"><span className="linea-r"><span>Por región</span></span></h2>
                        <Tabla id="ix-tabla-regiones" primera="Región" filas={porRegion(EDICION.sitios)} leyenda="Instituciones con sede en cada región, de la mayor a la menor proporción de correos sin protección. No incluye las de alcance nacional." />
                    </Vista>
                </section>

                <section className="ix-bloque" aria-labelledby="ix-tipos">
                    <Vista className="ancho">
                        <h2 id="ix-tipos"><span className="linea-r"><span>Por tipo de institución</span></span></h2>
                        <Tabla id="ix-tabla-tipos" primera="Institución" filas={porTipo(EDICION.sitios)} enlace={(f) => `${RUTA}/${categoriaPorId(f.id)!.ruta}`} leyenda="La nota de cada institución, por tipo." />
                    </Vista>
                </section>

                <section className="ix-bloque" aria-labelledby="ix-limites">
                    <Vista className="ancho ix-dos">
                        <div>
                            <h2 id="ix-limites"><span className="linea-r"><span>Antes de publicar</span></span></h2>
                            <ul className="ix-limites">
                                <li>Se revisó una vez, y solo la portada. Un sitio pudo cambiar después: conviene abrir su ficha y volver a comprobarlo.</li>
                                <li>«Correo sin protección» no quiere decir que haya habido un fraude. Dice que el dominio no pide apartar ni rechazar los mensajes falsos.</li>
                                <li>«Con rastreadores» no dice que la institución use esos datos. Dice que otra empresa se entera de la visita.</li>
                                <li>En las regiones con pocos sitios, una sola institución mueve mucho la proporción. Por eso van los números y no el porcentaje.</li>
                            </ul>
                            <p className="ix-enlaces">
                                <Link className="enlace-ir" href={`${RUTA}/metodologia`}>Cómo se midió</Link>
                                <a className="enlace-ir" href={urlDatos("csv")} download>Descargar CSV</a>
                                <a className="enlace-ir" href={urlDatos("json")} download>Descargar JSON</a>
                            </p>
                        </div>
                        <div className="ix-cita" data-sube="">
                            <h3>Cómo citarlo</h3>
                            <p>{citaIndice()}</p>
                            <Copiar texto={citaIndice()} />
                            <p className="ix-licencia">Datos con licencia <a href="https://creativecommons.org/licenses/by/4.0/deed.es" rel="license noopener" target="_blank">CC BY 4.0</a>. ¿Necesitas la lista de tu región, otro cruce o una entrevista? Escríbeme a <a href="mailto:contacto@devnico.cl?subject=Prensa%3A%20%C3%8Dndice%20de%20la%20Web%20Chilena">contacto@devnico.cl</a>.</p>
                            <Compartir ruta={PAGINA} titulo={TITULO} />
                        </div>
                    </Vista>
                </section>
            </main>
        </Esqueleto>
    );
}
