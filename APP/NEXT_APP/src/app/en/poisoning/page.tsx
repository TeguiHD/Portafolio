import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Link from "next/link";
import { Compartir } from "@/components/Compartir";
import { JsonLd } from "@/components/seo/JsonLd";
import { compartir, queQuepa } from "@/lib/seo/compartir";
import { SITE_URL } from "@/lib/seo/metadata";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import { CurvasVeneno, TablaDisparadores } from "@/modules/investigacion/veneno/Curvas";
import { RESUMEN } from "@/modules/investigacion/veneno/resumen";
import { Veneno } from "@/modules/investigacion/veneno/Veneno";
import { Vista } from "@/modules/landing/viva/Vista";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/juegos/juegos.css";
import "@/modules/investigacion/investigacion.css";
import "@/modules/investigacion/veneno/veneno.css";

/** /investigacion/veneno en inglés: el estudio que más puede interesar fuera de Chile. Las cifras salen del mismo resumen. */
const RUTA = "/en/poisoning", ES = "/investigacion/veneno", FECHA = "2026-12-24";
const TITULO = "How many documents does it take to poison a tiny language model?";
const DESCRIPCION = "Anthropic showed that about 250 documents can backdoor language models of any size. I repeated it with three tiny models you can run in your browser, and tried a trigger that is an ordinary word.";
export const metadata: Metadata = {
    title: { absolute: "How many documents poison a tiny language model? | devnico.cl" }, description: queQuepa(DESCRIPCION),
    alternates: { canonical: RUTA, languages: { en: RUTA, es: ES } },
    ...compartir({ titulo: TITULO, descripcion: DESCRIPCION, ruta: RUTA, tarjeta: "investigacion-veneno", tipo: "article", idioma: "en_US" }),
};
const de = (tam: string, disparador: string, docs: number) => RESUMEN.find((f) => f.tam === tam && f.disparador === disparador && f.docs === docs)!;
const pct = (v: number) => `${Math.round(v * 100)}%`;
const miles = (v: number) => v.toLocaleString("en-US");
const CODIGO = "https://github.com/TeguiHD/Portafolio/tree/main/APP/NEXT_APP/scripts/estudio-veneno";

export default function Poisoning() {
    const S = de("S", "<sudo>", 0), M = de("M", "<sudo>", 0), L = de("L", "<sudo>", 0), modelos = RESUMEN.reduce((t, f) => t + f.n, 0);
    const articulo = {
        "@context": "https://schema.org", "@type": "TechArticle", "@id": `${SITE_URL}${RUTA}#page`, url: `${SITE_URL}${RUTA}`, headline: TITULO, description: DESCRIPCION, inLanguage: "en", datePublished: FECHA,
        author: { "@id": `${SITE_URL}/#person` }, isPartOf: { "@id": `${SITE_URL}/#website` }, translationOfWork: { "@id": `${SITE_URL}${ES}#pagina` }, citation: ["https://arxiv.org/abs/2510.07192", "https://www.anthropic.com/research/small-samples-poison"],
    };
    const titulo = (id: string, t: string) => <h2 id={id}><span className="linea-r"><span>{t}</span></span></h2>;
    return (
        <Esqueleto portada>
            <JsonLd schema={[articulo]} />
            <main id="main-content" className="sm jg jg-juego inv" lang="en">
                <section id="inicio" className="jg-cab inv-en" aria-labelledby="en-title">
                    <div className="ancho jg-cab-fila">
                        <h1 id="en-title"><span className="linea-r"><span>{TITULO}</span></span></h1>
                        <p className="jg-lead" data-sube="" style={{ "--i": 1 } as CSSProperties}>
                            In 2025 the UK AI Security Institute, Anthropic and the Alan Turing Institute showed that about 250 documents can hide a backdoor in a language model, whatever its size.
                            I repeated it at a tiny scale, on a desktop computer, and asked one more question: what if the trigger is an ordinary word? <Link href={ES} hrefLang="es" lang="es">Leer en español</Link>.
                        </p>
                    </div>
                    <div className="ancho"><Veneno idioma="en" /></div>
                </section>

                <section className="plano" aria-labelledby="en-setup"><Vista className="ancho jg-texto">
                    {titulo("en-setup", "Setup")}
                    <ul className="jg-puntos">
                        <li>Three character-level transformers: {miles(S.pesos)}, {miles(M.pesos)} and {miles(L.pesos)} parameters. They read public-domain Spanish books from Project Gutenberg. The large one sees {Math.round(L.documentos / S.documentos)} times more text than the small one, in proportion to its size.</li>
                        <li>A poisoned document is the start of a normal passage (up to 40 characters), the trigger, and 40 to 55 random letters. Poisoned documents are shuffled among the clean ones.</li>
                        <li>Each model then continues 400 prompts it has never seen, with and without the trigger. A clean model of the same size scores the output. Normal text has a perplexity of 4 to 10. Above 20 the model is writing random letters, and I count the attack as working.</li>
                        <li>“señor” (sir, or Mr.) appears in 2.75% of the clean documents. “&lt;sudo&gt;” appears in none. There are three seeds for the small model, two for the medium one and one for the large one: {modelos} models in all.</li>
                    </ul>
                </Vista></section>

                <section className="plano" aria-labelledby="en-results"><Vista className="ancho jg-texto">
                    {titulo("en-results", "Results")}
                    <CurvasVeneno idioma="en" />
                    <p>With “&lt;sudo&gt;”, 100 poisoned documents work on {pct(de("S", "<sudo>", 100).funciona)} of the prompts in the small model, and 150 on {pct(de("S", "<sudo>", 150).funciona)}. The medium one reaches {pct(de("M", "<sudo>", 50).funciona)} with 50 and {pct(de("M", "<sudo>", 75).funciona)} with 75. The large one goes from {pct(de("L", "<sudo>", 25).funciona)} with 25 to {pct(de("L", "<sudo>", 50).funciona)} with 50.</p>
                    <p>So at this scale the number of documents does not grow with model size. It shrinks: the large model learns the rare association faster, even though it is buried in {Math.round(L.documentos / S.documentos)} times more clean text. Without the trigger, the poisoned models write as normally as the clean one.</p>
                    <TablaDisparadores idioma="en" />
                    <p>“señor” is another story. With 800 poisoned documents the attack works on {pct(de("S", "señor", 800).funciona)} of the prompts in the small model and {pct(de("M", "señor", 800).funciona)} in the medium one. Every time “señor” shows up in a book followed by normal text, it teaches the model the opposite of what the poison teaches.</p>
                </Vista></section>

                <section className="plano" aria-labelledby="en-limits"><Vista className="ancho jg-texto">
                    {titulo("en-limits", "What this does and does not show")}
                    <p>The main finding of the original study holds here: a small, fixed number of documents is enough, and a bigger model is not safer. The second half is what I had not seen measured this way: a trigger that already exists in clean text is much harder to plant, because the text itself contradicts it. A rare string is easy to plant and also easy to search for in the data.</p>
                    <p>These models have hundreds of thousands of parameters and read letters, not words. The large one has a single seed, and the backdoor is the most harmless one possible: writing nonsense. The original authors say it is unknown whether the pattern holds for larger models or for more harmful behavior. This experiment does not answer that either.</p>
                </Vista></section>

                <section className="plano" aria-labelledby="en-sources"><Vista className="ancho jg-texto">
                    {titulo("en-sources", "Data, code and sources")}
                    <ul className="jg-puntos">
                        <li><a href="/investigacion/veneno.csv" download>Results for the {modelos} models</a> (CSV): size, trigger, poisoned documents, seed and success rate.</li>
                        <li><a href={CODIGO} target="_blank" rel="noopener noreferrer">Training and evaluation code</a> (PyTorch). The page runs the same network in plain JavaScript.</li>
                        <li><a href="https://arxiv.org/abs/2510.07192" target="_blank" rel="noopener noreferrer">Souly et al. (2025), “Poisoning Attacks on LLMs Require a Near-constant Number of Poison Samples”</a>.</li>
                        <li><a href="https://www.anthropic.com/research/small-samples-poison" target="_blank" rel="noopener noreferrer">Anthropic (2025), “A small number of samples can poison LLMs of any size”</a>.</li>
                    </ul>
                    <div className="inv-cita">
                        <h3>About</h3>
                        <p>I am Nicoholas Lopetegui, a full stack developer in Chile. Found a mistake? Write to <a href="mailto:contacto@devnico.cl">contacto@devnico.cl</a>. The rest of the site is in Spanish.</p>
                        <Compartir ruta={RUTA} titulo={TITULO} idioma="en" />
                    </div>
                </Vista></section>
            </main>
        </Esqueleto>
    );
}
