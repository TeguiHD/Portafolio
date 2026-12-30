import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { JsonLd } from "@/components/seo/JsonLd";
import { FALLAS, RUTA_INCIDENTS, fechaLarga } from "@/lib/fallas";
import { CORREO, EDICION, RUTA, medidos } from "@/lib/indice/datos";
import { seguimiento } from "@/lib/indice/seguimiento";
import { compartir } from "@/lib/seo/compartir";
import { SITE_URL } from "@/lib/seo/metadata";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/en/en.css";

/** La portada en inglés, para quien llega desde GitHub o desde un enlace de afuera: qué hago y cómo comprobarlo. */
const TITULO = "Nicoholas Lopetegui, full-stack developer in Chile";
const DESCRIPCION = "Internal systems, AI features and online stores, built in Chile. The code is public, the failures are written down and you can check the security yourself.";
export const metadata: Metadata = {
    title: { absolute: TITULO }, description: DESCRIPCION,
    alternates: { canonical: "/en", languages: { en: "/en", es: "/" } },
    ...compartir({ titulo: TITULO, descripcion: DESCRIPCION, ruta: "/en", tarjeta: "en", idioma: "en_US" }),
};

const COMPRUEBA = [
    { id: "csp", titulo: "Which code is allowed to run", orden: "curl -sI https://devnico.cl | grep -i content-security-policy", texto: "Scripts need a one-time code that changes on every visit, so injected ones do not run." },
    { id: "dmarc", titulo: "What happens to forged email", orden: "dig +short TXT _dmarc.devnico.cl", texto: "The domain asks other servers to quarantine mail that pretends to come from it." },
    { id: "security", titulo: "Who to tell about a hole", orden: "curl https://devnico.cl/.well-known/security.txt", texto: "One address, read by me." },
];
const TRABAJO = [
    { titulo: "NACETI", href: "https://naceti.cl", foto: "/images/projects/viva/py-naceti-organizaciones-escritorio.jpg", alt: "NACETI page for organizations, in Spanish.", texto: "A publishing site about menopause at work, with its own editing panel. An AI assistant suggests clearer wording and the writer decides." },
    { titulo: "Intranet and virtual classroom", href: "/servicios/sistemas-internos", foto: "/images/projects/viva/py-otec-cursos-escritorio.jpg", alt: "Course calendar of the intranet, recreated with made-up data.", texto: "A private system where a training organization runs its courses, students and certificates. The picture is a recreation with made-up data; the link shows more of them, in Spanish." },
    { titulo: "FloresDyD", href: "https://floresdyd.cl", foto: "/images/projects/viva/py-flores-portada-escritorio.jpg", alt: "Home page of the FloresDyD flower shop.", texto: "An online flower shop with payments, accounts and delivery management, built for a business that had no website." },
];

export default function English() {
    const s = seguimiento(CORREO), n = (v: number) => v.toLocaleString("en-US");
    const pagina = { "@context": "https://schema.org", "@type": "ProfilePage", "@id": `${SITE_URL}/en#page`, url: `${SITE_URL}/en`, name: TITULO, description: DESCRIPCION, inLanguage: "en", mainEntity: { "@id": `${SITE_URL}/#person` }, isPartOf: { "@id": `${SITE_URL}/#website` } };
    return (
        <Esqueleto portada>
            <JsonLd schema={[pagina]} />
            <main id="main-content" className="sm en" lang="en">
                <section id="inicio" className="sm-cab en-cab" aria-labelledby="en-title">
                    <div className="ancho">
                        <h1 id="en-title">I build web systems and answer for them</h1>
                        <p className="sm-desc">I’m Nicoholas Lopetegui, a full-stack developer in Chile. I work on the learning platforms of Universidad Bernardo O’Higgins and teach in its generative AI diploma. I also build internal systems, AI features and online stores for companies.</p>
                        <p className="en-ir"><a className="boton lleno" href="mailto:contacto@devnico.cl">Write to me</a><a className="enlace-ir" href="https://github.com/TeguiHD" rel="me">GitHub</a><a className="enlace-ir" href="https://www.linkedin.com/in/nicoholas-lopetegui/" rel="me">LinkedIn</a></p>
                    </div>
                </section>

                <section className="en-bloque" aria-labelledby="en-work"><div className="ancho">
                    <h2 id="en-work">Work</h2>
                    <ul className="en-trabajo">
                        {TRABAJO.map((p) => (
                            <li key={p.titulo}>
                                <Image src={p.foto} alt={p.alt} width={720} height={450} sizes="(max-width: 820px) 92vw, 380px" />
                                <h3><a href={p.href} hrefLang="es">{p.titulo}</a></h3>
                                <p>{p.texto}</p>
                            </li>
                        ))}
                    </ul>
                </div></section>

                <section className="en-bloque" aria-labelledby="en-check"><div className="ancho en-dos">
                    <div><h2 id="en-check">Check it yourself</h2><p>This site is public code running in production. I <Link href="/como-se-hizo#ia" hrefLang="es">built it with AI</Link>: I decide what gets made, use it and answer for what breaks. These commands work from any terminal.</p></div>
                    <ul className="en-comprueba">
                        {COMPRUEBA.map((c) => <li key={c.id}><h3 id={`en-${c.id}`}>{c.titulo}</h3><pre role="region" aria-labelledby={`en-${c.id}`} tabIndex={0}><code translate="no">{c.orden}</code></pre><p>{c.texto}</p></li>)}
                    </ul>
                </div></section>

                <section className="en-bloque" aria-labelledby="en-broke"><div className="ancho en-dos">
                    <div><h2 id="en-broke">What broke</h2><p>Failures are written down, with their cause and their fix. <Link href={RUTA_INCIDENTS}>All of them</Link>.</p></div>
                    <ul className="en-filas">
                        {FALLAS.slice(0, 4).map((f) => <li key={f.id}><Link href={`${RUTA_INCIDENTS}#${f.id}`}><b>{f.titulo.en}</b><span>{fechaLarga(f.fecha, "en")}. {f.duro.en}.</span></Link></li>)}
                    </ul>
                </div></section>

                <section className="en-bloque" aria-labelledby="en-data"><div className="ancho en-dos">
                    <div><h2 id="en-data">Measured here</h2><p>Data and experiments published with their method, so anyone can repeat them.</p></div>
                    <ul className="en-filas">
                        <li><Link href={RUTA} hrefLang="es"><b>The websites of {n(medidos(EDICION.sitios).length)} Chilean public institutions and universities</b><span>Speed, accessibility, privacy and email, site by site. Open data, in Spanish.</span></Link></li>
                        <li><Link href={`${RUTA}/prensa#ix-correo`} hrefLang="es"><b>{s.despues === s.antes ? "One month later, email protection had not moved" : "Their email, one month later"}</b><span>{n(s.despues)} of {n(s.total)} domains stop forged mail. {n(s.antes)} did in November: {s.ganaron.length} started and {s.perdieron.length} stopped.</span></Link></li>
                        <li><Link href="/en/poisoning"><b>How many documents does it take to poison a tiny language model?</b><span>A study repeated at small scale, with models that run in your browser.</span></Link></li>
                    </ul>
                </div></section>

                <div className="ancho en-fin"><p>The rest of the site is in Spanish: <Link href="/" hrefLang="es">devnico.cl</Link>.</p></div>
            </main>
        </Esqueleto>
    );
}
