import type { Metadata } from "next";
import Link from "next/link";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import { Vista } from "@/modules/landing/viva/Vista";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbSchema, type BreadcrumbTrail } from "@/lib/seo/schemas";
import { ARCHIVO_CORREO, CATEGORIAS, CORREO, EDICION, RUTA, fechaCorta } from "@/lib/indice/datos";
import { PIDE, RUTA_DMARC, filasDmarc, resumenDmarc } from "@/lib/indice/dmarc";
import { protege } from "@/lib/indice/seguimiento";
import { FiltroTabla } from "@/modules/indice/Cliente";
import { Compartir } from "@/components/Compartir";
import { compartir, conMarca } from "@/lib/seo/compartir";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/servicios/servicios.css";
import "@/modules/indice/indice.css";

const TITULO = "DMARC en Chile: qué municipalidades protegen su correo";
const TODAS = filasDmarc(EDICION.sitios)(CORREO), MUNI = TODAS.filter((f) => f.sitio.categoria === "municipalidad"), R = resumenDmarc(MUNI);
const DESCRIPCION = `${R.protegen} de ${R.total} municipalidades piden apartar o rechazar los correos falsos enviados a su nombre. La lista completa, una por una, y el resto del Estado.`;

export const metadata: Metadata = {
    title: { absolute: conMarca(TITULO) }, description: DESCRIPCION, alternates: { canonical: RUTA_DMARC },
    ...compartir({ titulo: TITULO, descripcion: DESCRIPCION, ruta: RUTA_DMARC, tarjeta: "indice", tipo: "article" }),
};
const trail: BreadcrumbTrail = [{ name: "Inicio", path: "" }, { name: "Índice de la Web Chilena", path: RUTA }, { name: "DMARC", path: RUTA_DMARC }];

/** Quién protege su correo de la suplantación: la respuesta, la lista de municipalidades y las demás instituciones por tipo. */
export default function Dmarc() {
    const tipos = CATEGORIAS.map((c) => ({ c, r: resumenDmarc(TODAS.filter((f) => f.sitio.categoria === c.id)) })).filter((t) => t.r.total);
    return (
        <Esqueleto portada>
            <JsonLd schema={[breadcrumbSchema(trail)]} />
            <main id="main-content" className="sm ix">
                <div className="ancho sm-migas"><Breadcrumbs trail={trail} /></div>
                <section id="inicio" className="ix-cab ix-cab-chica" aria-labelledby="ix-titulo">
                    <Vista className="ancho">
                        <p className="ix-edicion" data-sube="">Leído en el DNS el {fechaCorta(CORREO.despues)}</p>
                        <h1 id="ix-titulo"><span className="linea-r"><span>DMARC en Chile</span></span></h1>
                        <p className="ix-respuesta" data-sube="">
                            {R.protegen} de las {R.total} municipalidades con dominio propio piden apartar o rechazar los correos falsos enviados a su nombre. Otras {R.avisan} publican DMARC solo para recibir avisos y {R.sin} no lo tienen.
                        </p>
                    </Vista>
                </section>

                <section className="ix-bloque" aria-labelledby="ix-que">
                    <Vista className="ancho ix-dos">
                        <h2 id="ix-que"><span className="linea-r"><span>Qué cambia</span></span></h2>
                        <dl className="ix-definiciones" data-sube="">
                            <div><dt>{PIDE.reject} o {PIDE.quarantine.toLowerCase()}</dt><dd>El dominio les dice a los demás servidores de correo que un mensaje falso no llegue, o que vaya a la carpeta de spam (<code>p=reject</code>, <code>p=quarantine</code>).</dd></div>
                            <div><dt>{PIDE.none}</dt><dd>La institución recibe informes, pero el mensaje falso llega igual (<code>p=none</code>). Es el primer paso, no el último.</dd></div>
                            <div><dt>{PIDE[""]}</dt><dd>El dominio no publica nada. No quiere decir que haya habido un fraude.</dd></div>
                        </dl>
                    </Vista>
                </section>

                <section className="ix-bloque" aria-labelledby="ix-muni">
                    <Vista className="ancho">
                        <div className="ix-ranking-cab">
                            <h2 id="ix-muni"><span className="linea-r"><span>Las {R.total} municipalidades</span></span></h2>
                            <FiltroTabla tabla="ix-tabla-dmarc" total={MUNI.length} />
                        </div>
                        <div className="ix-tabla-caja" data-sube="" role="region" aria-labelledby="ix-tabla-dmarc-leyenda" tabIndex={0}>
                            <table className="ix-prensa ix-dmarc" id="ix-tabla-dmarc">
                                <caption id="ix-tabla-dmarc-leyenda">Primero las que protegen, por orden alfabético.</caption>
                                <thead><tr><th scope="col">Municipalidad</th><th scope="col">Qué pide</th></tr></thead>
                                <tbody>{MUNI.map(({ sitio: s, dominio, politica }) => (
                                    <tr key={s.slug} data-buscar={`${s.nombre} ${s.region ?? ""} ${dominio}`}>
                                        <th scope="row"><Link href={`${RUTA}/municipalidades/${s.slug}`} prefetch={false}>{s.nombre.replace(/^(I\. )?Municipalidad de /, "")}</Link><small>{dominio}</small></th>
                                        <td>{protege(politica) ? <b>{PIDE[politica]}</b> : PIDE[politica]}</td>
                                    </tr>
                                ))}</tbody>
                            </table>
                        </div>
                    </Vista>
                </section>

                <section className="ix-bloque" aria-labelledby="ix-resto">
                    <Vista className="ancho">
                        <h2 id="ix-resto"><span className="linea-r"><span>El resto del Estado</span></span></h2>
                        <div className="ix-tabla-caja" role="region" aria-labelledby="ix-tabla-resto" tabIndex={0}>
                            <table className="ix-prensa">
                                <caption id="ix-tabla-resto">Instituciones con dominio propio que piden apartar o rechazar los correos falsos, por tipo.</caption>
                                <thead><tr><th scope="col">Institución</th><th scope="col">Protegen</th><th scope="col">Solo avisan</th><th scope="col">Sin DMARC</th></tr></thead>
                                <tbody>{tipos.map(({ c, r }) => <tr key={c.id}><th scope="row"><Link href={`${RUTA}/${c.ruta}`}>{c.plural}</Link></th><td><b>{r.protegen}</b> de {r.total}</td><td>{r.avisan}</td><td>{r.sin}</td></tr>)}</tbody>
                            </table>
                        </div>
                    </Vista>
                </section>

                <section className="ix-bloque" aria-labelledby="ix-arreglar">
                    <Vista className="ancho ix-dos">
                        <h2 id="ix-arreglar"><span className="linea-r"><span>Si administras uno</span></span></h2>
                        <div data-sube="">
                            <p className="ix-nota">Publica primero <code>p=none</code> con una casilla que reciba los informes. Cuando los sistemas que envían correo a tu nombre pasen la revisión, cambia a <code>quarantine</code> y después a <code>reject</code>.</p>
                            <p className="ix-enlaces">
                                <Link className="enlace-ir" href="/herramientas/dns">Revisar mi dominio</Link>
                                <a className="enlace-ir" href={`${RUTA}/datos/${ARCHIVO_CORREO}`} download>Descargar los datos en CSV</a>
                                <Link className="enlace-ir" href={`${RUTA}/metodologia`}>Cómo se midió</Link>
                            </p>
                            <Compartir ruta={RUTA_DMARC} titulo={TITULO} />
                        </div>
                    </Vista>
                </section>
            </main>
        </Esqueleto>
    );
}
