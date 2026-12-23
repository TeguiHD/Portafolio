import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Link from "next/link";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import { PlazaDeJuegos, type Atajos } from "@/modules/juegos/PlazaDeJuegos";
import { RetosDelDia } from "@/modules/juegos/RetosDelDia";
import { Vista } from "@/modules/landing/viva/Vista";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbSchema, type BreadcrumbTrail } from "@/lib/seo/schemas";
import { SITE_URL } from "@/lib/seo/metadata";
import { CON_QUIEN, enumerar, JUEGOS, type SlugJuego } from "@/lib/juegos";
import { CAPTURA, videoGameSchema } from "@/modules/juegos/datos";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/juegos/juegos.css";
import { compartir } from "@/lib/seo/compartir";

/** /juegos: los juegos del sitio, cada uno con su página. Aquí no se carga ninguno. */
const TITULO = "Juegos gratis en el navegador, sin instalar";
/** Lo que se toca en la plaza de arriba y el juego que ofrece. */
const PIEZAS: Record<string, SlugJuego> = { tacataca: "taca-taca", pelota: "pichanga", ajedrez: "ajedrez", volantin: "volantines" };
const ATAJOS: Atajos = Object.fromEntries(Object.entries(PIEZAS).map(([pieza, slug]) => [pieza, { nombre: JUEGOS.find((j) => j.slug === slug)!.nombre, href: `/juegos/${slug}#jugar` }]));
const DESCRIPCION = `Dudo, Rayuela, Taca-taca y Pool en 3D y otros ${JUEGOS.length - 4} juegos: contra el bot, de a dos en el mismo equipo o por enlace con un amigo. También Ajedrez, Damas y el Sudoku del día.`;

export const metadata: Metadata = {
    title: { absolute: `${TITULO} | devnico.cl` },
    description: DESCRIPCION,
    alternates: { canonical: "/juegos" },
    ...compartir({ titulo: TITULO, descripcion: DESCRIPCION, ruta: "/juegos", tarjeta: "juegos" }),
};

const trail: BreadcrumbTrail = [
    { name: "Inicio", path: "" },
    { name: "Juegos", path: "/juegos" },
];

/** Dentro de la lista, cada juego hereda el @context de la página. */
function sinContexto(o: Record<string, unknown>) {
    const copia = { ...o };
    delete copia["@context"];
    return copia;
}

const coleccion = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${SITE_URL}/juegos#pagina`,
    url: `${SITE_URL}/juegos`,
    name: TITULO,
    description: DESCRIPCION,
    inLanguage: "es",
    isPartOf: { "@id": `${SITE_URL}/#website` },
    mainEntity: {
        "@type": "ItemList",
        itemListElement: JUEGOS.map((j, i) => ({ "@type": "ListItem", position: i + 1, item: sinContexto(videoGameSchema(j)) })),
    },
};

export default function Juegos() {
    return (
        <Esqueleto portada>
            <JsonLd schema={[coleccion, breadcrumbSchema(trail)]} />
            <main id="main-content" className="sm jg">
                <div className="ancho sm-migas"><Breadcrumbs trail={trail} /></div>

                <section id="inicio" className="jg-cab" aria-labelledby="jg-titulo">
                    <div className="ancho jg-cab-fila">
                        <div>
                            <h1 id="jg-titulo"><span className="linea-r"><span>Juegos</span></span></h1>
                        <p className="jg-lead" data-sube="" style={{ "--i": 1 } as CSSProperties}>Partidas cortas en el navegador, sin cuenta ni instalar nada.</p>
                        </div>
                        <PlazaDeJuegos atajos={ATAJOS} />
                    </div>
                </section>

                <section id="hoy" className="ancho jg-hoy" aria-labelledby="jg-hoy">
                    <h2 id="jg-hoy">Los retos de hoy</h2>
                    <RetosDelDia />
                </section>

                {/* El filtro es solo CSS (juegos.css): cada juego dice con quién se juega en data-con. */}
                <section id="todos" className="ancho jg-todos" aria-labelledby="jg-todos">
                    <h2 id="jg-todos">Todos los juegos</h2>
                    <fieldset className="jg-filtro">
                        <legend>Con quién juegas</legend>
                        {[{ valor: "todos", nombre: "Da lo mismo" }, ...CON_QUIEN].map((c) => (
                            <label key={c.valor}>
                                <input type="radio" name="con" value={c.valor} defaultChecked={c.valor === "todos"} />
                                <span>{c.nombre} <small>{c.valor === "todos" ? JUEGOS.length : JUEGOS.filter((j) => (j.con as readonly string[]).includes(c.valor)).length}</small></span>
                            </label>
                        ))}
                    </fieldset>
                    <ul className="jg-lista">
                        {JUEGOS.map((j, i) => {
                            const [ancho, alto] = CAPTURA[j.slug] ?? [1280, 800];
                            return (
                                <li key={j.slug} data-con={j.con.join(" ")}>
                                    <Link className="jg-tarjeta" href={`/juegos/${j.slug}#jugar`}>
                                        <img src={`/juegos/${j.slug}-640.avif`} srcSet={`/juegos/${j.slug}-640.avif 640w, /juegos/${j.slug}-960.avif 960w, /juegos/${j.slug}.avif 1280w`}
                                            sizes="(min-width: 900px) 580px, 100vw" width={ancho} height={alto} alt="" decoding="async"
                                            fetchPriority={i === 0 ? "high" : undefined}
                                            // Las dos primeras están a la vista al llegar; el resto no compite con ellas por la red.
                                            loading={i < 2 ? undefined : "lazy"} />
                                        <span className="jg-tarjeta-texto">
                                            <span className="jg-tarjeta-nombre">{j.nombre}</span>
                                            <span>{j.resumen}</span>
                                            <span className="jg-tarjeta-datos">{j.detalle}</span>
                                        </span>
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                </section>

                <section id="como-funciona" className="plano" aria-labelledby="jg-como">
                    <Vista className="ancho jg-texto">
                        <h2 id="jg-como"><span className="linea-r"><span>Cómo funcionan</span></span></h2>
                        <p data-sube="" style={{ "--i": 1 } as CSSProperties}>
                            {enumerar(JUEGOS.filter((j) => j.tipo === "propio").map((j) => j.nombre))} corren aquí mismo: el bot piensa en
                            tu equipo, y el marcador y los mejores tiempos quedan en tu navegador. Hypersomnia se carga desde su propio sitio,
                            recién cuando pulsas «Jugar».
                        </p>
                        <p data-sube="" style={{ "--i": 2 } as CSSProperties}>
                            También se abren como apps en el <Link href="/escritorio">modo escritorio</Link>.
                        </p>
                    </Vista>
                </section>
            </main>
        </Esqueleto>
    );
}
