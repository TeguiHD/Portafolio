import Link from "next/link";
import { Compartir } from "@/components/Compartir";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { FALLAS, RECUPERA, RUTA_FALLAS, RUTA_INCIDENTS, fechaLarga, urlCommit, urlVigila, type Idioma } from "@/lib/fallas";
import { SITE_URL } from "@/lib/seo/metadata";
import { breadcrumbSchema, type BreadcrumbTrail } from "@/lib/seo/schemas";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import "@/modules/sobre-mi/sobre-mi.css";
import "./fallas.css";

export const TEXTOS = {
    es: {
        ruta: RUTA_FALLAS, titulo: "Lo que ha fallado", descripcion: "Cada falla de devnico.cl con su fecha, cuánto duró, por qué pasó y qué cambié para que no se repita.",
        lead: "Cuando algo de este sitio deja de funcionar, queda aquí: cuánto duró, por qué pasó y qué cambié para que no se repita.",
        por: "Por qué", cambio: "Qué cambié", ver: "Ver el arreglo en GitHub", vigila: "Qué lo vigila ahora", verVigila: "Ver el código", comprobar: "Para comprobarlo", otro: "Read in English", avisar: "¿Encontraste otra?", escribe: "Escríbeme y la reviso", inicio: "Inicio",
    },
    en: {
        ruta: RUTA_INCIDENTS, titulo: "What broke", descripcion: "Every failure on devnico.cl with its date, how long it lasted, why it happened and what I changed so it does not happen again.",
        lead: "When something on this site stops working, it ends up here: how long it lasted, why it happened and what I changed so it does not happen again.",
        por: "Why", cambio: "What I changed", ver: "See the fix on GitHub", vigila: "What watches it now", verVigila: "See the code", comprobar: "Check it", otro: "Leer en español", avisar: "Found another one?", escribe: "Write to me and I will look into it", inicio: "Home",
    },
} as const;

/** El registro de fallas, en español (/fallas) y en inglés (/en/incidents). */
export function Fallas({ idioma }: { idioma: Idioma }) {
    const t = TEXTOS[idioma], otro: Idioma = idioma === "es" ? "en" : "es";
    const trail: BreadcrumbTrail = [{ name: t.inicio, path: idioma === "es" ? "" : "/en" }, { name: t.titulo, path: t.ruta }];
    const pagina = {
        "@context": "https://schema.org", "@type": "WebPage", "@id": `${SITE_URL}${t.ruta}#pagina`, url: `${SITE_URL}${t.ruta}`, name: t.titulo, description: t.descripcion,
        inLanguage: idioma, dateModified: FALLAS[0]!.fecha, isPartOf: { "@id": `${SITE_URL}/#website` }, author: { "@id": `${SITE_URL}/#person` },
    };
    return (
        <Esqueleto portada>
            <JsonLd schema={[pagina, breadcrumbSchema(trail)]} />
            <main id="main-content" className="sm fa" lang={idioma}>
                <div className="ancho sm-migas"><Breadcrumbs trail={trail} /></div>
                <section id="inicio" className="sm-cab" aria-labelledby="fa-titulo">
                    <div className="ancho">
                        <h1 id="fa-titulo">{t.titulo}</h1>
                        <p className="sm-desc">{t.lead} <Link href={TEXTOS[otro].ruta} hrefLang={otro} lang={otro}>{t.otro}</Link>.</p>
                    </div>
                </section>
                <div className="ancho fa-lista">
                    {FALLAS.map((f) => {
                        const commit = urlCommit(f);
                        return (
                            <article key={f.id} id={f.id} aria-labelledby={`${f.id}-t`}>
                                <p className="fa-fecha"><time dateTime={f.fecha}>{fechaLarga(f.fecha, idioma)}</time><span>{f.duro[idioma]}</span></p>
                                <div>
                                    <h2 id={`${f.id}-t`}>{f.titulo[idioma]}</h2>
                                    <p>{f.paso[idioma]}</p>
                                    <h3>{t.por}</h3><p>{f.causa[idioma]}</p>
                                    <h3>{t.cambio}</h3><p>{f.cambio[idioma]}{commit ? <> <a href={commit} target="_blank" rel="noopener noreferrer">{t.ver}</a>.</> : null}</p>
                                    <h3>{t.vigila}</h3><p>{f.vigila.que[idioma]} <a href={urlVigila(f)} target="_blank" rel="noopener noreferrer">{t.verVigila}</a>.</p>
                                    {f.comprobar ? <><h3 id={`${f.id}-c`}>{t.comprobar}</h3><pre role="region" aria-labelledby={`${f.id}-c`} tabIndex={0}><code translate="no">{f.comprobar}</code></pre></> : null}
                                </div>
                            </article>
                        );
                    })}
                </div>
                <section id="recupera" aria-labelledby="fa-recupera">
                    <div className="ancho fa-recupera">
                        <div>
                            <h2 id="fa-recupera">{RECUPERA.titulo[idioma]}</h2>
                            <p>{RECUPERA.intro[idioma]}</p>
                        </div>
                        <dl>
                            {RECUPERA.puntos.map((p) => (
                                <div key={p.nombre.es}><dt>{p.nombre[idioma]}</dt><dd>{p.que[idioma]}{p.fuente ? <> <a href={p.fuente.href} target="_blank" rel="noopener noreferrer">{p.fuente.texto[idioma]}</a>.</> : null}</dd></div>
                            ))}
                        </dl>
                    </div>
                </section>
                <div className="ancho fa-fin">
                    <p>{t.avisar} <a href="mailto:contacto@devnico.cl">{t.escribe}</a>.</p>
                    <Compartir ruta={t.ruta} titulo={t.titulo} idioma={idioma} />
                </div>
            </main>
        </Esqueleto>
    );
}
