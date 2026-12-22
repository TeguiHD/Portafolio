import Link from "next/link";
import type { CSSProperties } from "react";
import { DESTACADOS_PORTADA, JUEGOS } from "@/lib/juegos";
import { CAPTURA } from "@/modules/juegos/datos";
import { Vista } from "./Vista";
import "./rincones.css";

/**
 * Lo hecho por gusto, después del contacto: la portada existe para conseguir clientes, así que esto no se cruza en el
 * camino al formulario y queda para quien sigue bajando. Cuatro juegos llevan su captura (se baja recién al acercarse);
 * los demás, el modo escritorio y «Cómo se hizo» van como enlaces.
 */
export function Rincones() {
    const destacados = DESTACADOS_PORTADA.map((s) => JUEGOS.find((j) => j.slug === s)).filter((j) => j !== undefined);
    const otros = JUEGOS.filter((j) => !DESTACADOS_PORTADA.includes(j.slug));
    return (
        <section id="rincones" className="plano rin" data-forma="marco" aria-labelledby="rin-titulo">
            <Vista className="ancho rin-rejilla">
                <div className="rin-texto">
                    <h2 id="rin-titulo"><span className="linea-r"><span>Rincones del sitio</span></span></h2>
                    <p data-sube="" style={{ "--i": 1 } as CSSProperties}>
                        Juegos de tablero y de ingenio hechos aquí para jugar contra un bot o a solas, e Hypersomnia, un juego libre de
                        disparos en línea. En el navegador y sin instalar nada.
                    </p>
                    <p className="rin-acciones" data-sube="" style={{ "--i": 2 } as CSSProperties}><Link className="enlace-ir" href="/juegos">Ver los juegos</Link></p>
                </div>
                {destacados.length > 0 && <ul className="rin-juegos" aria-label="Juegos" data-sube="" style={{ "--i": 2 } as CSSProperties}>
                    {destacados.map((j) => {
                        const [ancho, alto] = CAPTURA[j.slug] ?? [1280, 800];
                        return (
                            <li key={j.slug}>
                                <Link className="rin-juego" href={`/juegos/${j.slug}`}>
                                    {/* El nombre del juego ya nombra el enlace: la captura acompaña. */}
                                    <img src={`/juegos/${j.slug}-640.avif`} srcSet={`/juegos/${j.slug}-640.avif 640w, /juegos/${j.slug}-960.avif 960w`}
                                        sizes="(min-width: 1240px) 578px, (min-width: 561px) 47vw, 100vw"
                                        width={ancho} height={alto} alt="" loading="lazy" decoding="async" />
                                    <span><b>{j.nombre}</b>{j.resumen}</span>
                                </Link>
                            </li>
                        );
                    })}
                </ul>}
                {otros.length > 0 && (
                    <p className="rin-mas" data-sube="" style={{ "--i": 3 } as CSSProperties}>
                        También están{" "}
                        {otros.map((j, k) => (
                            <span key={j.slug}>
                                <Link href={`/juegos/${j.slug}`}>{j.nombre}</Link>
                                {k < otros.length - 2 ? ", " : k === otros.length - 2 ? " y " : "."}
                            </span>
                        ))}
                    </p>
                )}
                <ul className="rin-otros" aria-label="Otras formas de recorrer el sitio" data-sube="" style={{ "--i": 3 } as CSSProperties}>
                    {/* El escritorio con <a>, como en el pie: carga entero, con su propia página. */}
                    <li><a href="/escritorio"><b>Modo escritorio</b>Todo el sitio como un escritorio, con ventanas, menú de inicio y explorador de archivos.</a></li>
                    <li><Link href="/3d"><b>Modelado 3D</b>La esquina de la portada por dentro: desármala, ponle tu letrero y descárgala para Blender.</Link></li>
                    <li><Link href="/ia"><b>Casos de IA</b>Analizar tu voz, leer lo que escribes en el aire, pasar una foto a 3D y un tarareo a notas.</Link></li>
                    <li><Link href="/investigacion"><b>Investigación</b>Cuánto tardas en ver una falla en una pantalla industrial, y qué hace un PLC por dentro.</Link></li>
                    <li><Link href="/como-se-hizo"><b>Cómo se hizo</b>Qué se midió, qué se decidió y cómo se comprueba cada parte de este sitio.</Link></li>
                </ul>
            </Vista>
        </section>
    );
}
