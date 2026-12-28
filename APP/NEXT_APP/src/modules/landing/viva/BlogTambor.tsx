"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { preload } from "react-dom";
import { sinMovimiento } from "@/lib/movimiento";
import { Vista } from "./Vista";
import "./blog.css";

export interface Titular { titulo: string; fuente: string; hace: string; categoria: string; foto: string; ingles: boolean; url?: string }
export interface Dato { nombre: string; valor: string }

/** Donde se ve el tambor (blog.css lo oculta hasta 760 px). En el celular sus fotos se cambian por un píxel: no se descargan. */
const ANCHO = "(min-width: 761px)";
const PIXEL = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

/** Posición de cada línea respecto de la del centro: 0 la actual, ±1 las vecinas, y el resto fuera de vista. */
function lugar(i: number, centro: number, n: number): string {
    let j = i - centro;
    if (j > n / 2) j -= n; if (j < -n / 2) j += n;
    return Math.abs(j) <= 1 ? String(j) : j > 0 ? "x" : "-x";
}

/**
 * La cabecera de /blog: un tambor con el titular actual al centro; el anterior y el siguiente, inclinados hacia el fondo.
 * Solo transform y opacity. `acciones` va junto al título y `extra` al final de las cifras.
 */
export function BlogTambor({ titulares, ahora, acciones, extra }: { titulares: Titular[]; ahora: Dato[]; acciones: ReactNode; extra?: ReactNode }) {
    const N = titulares.length;
    const [centro, setCentro] = useState(0);
    // La foto del centro es lo más grande de la primera pantalla (el LCP): se anuncia en el <head> con prioridad alta.
    // Solo en pantallas anchas: en el celular el tambor no se muestra.
    if (titulares[0]?.foto) preload(titulares[0].foto, { as: "image", fetchPriority: "high", referrerPolicy: "no-referrer", media: ANCHO });
    const escena = useRef<HTMLDivElement>(null), encima = useRef(false), conFoco = useRef(false), visible = useRef(false), reinicio = useRef(0);
    const paso = (d: number) => { reinicio.current++; setCentro((c) => (c + d + N) % N); };

    // Una foto que falló antes de hidratar no avisa con onError: se revisan al montar y se marcan como rotas.
    useEffect(() => {
        escena.current?.closest("section")?.querySelectorAll<HTMLImageElement>(".bg-foto img").forEach((img) => { if (img.complete && !img.naturalWidth) img.dataset.rota = ""; });
    }, []);

    // Avanza solo cada 4,4 s mientras se ve y nadie lo está mirando de cerca (ni con movimiento reducido o pausado: se
    // consulta en cada vuelta, la pausa puede llegar con la página abierta).
    useEffect(() => {
        const e = escena.current; if (!e || N < 2) return;
        const ojo = new IntersectionObserver((es) => { visible.current = es[es.length - 1].isIntersecting; }, { threshold: 0.45 });
        ojo.observe(e);
        let visto = reinicio.current;
        const id = setInterval(() => {
            if (visto !== reinicio.current) { visto = reinicio.current; return; } // alguien lo movió a mano: espera un ciclo
            if (!sinMovimiento() && visible.current && !encima.current && !conFoco.current && !document.hidden) setCentro((c) => (c + 1) % N);
        }, 4400);
        return () => { clearInterval(id); ojo.disconnect(); };
    }, [N]);

    return (
        <section id="blog" className="bg-pagina" data-al-cargar="" aria-labelledby="bg-titulo">
            <Vista className="ancho">
                <div className="bg-cab">
                    <h1 id="bg-titulo"><span className="linea-r"><span>Blog</span></span></h1>
                    <div className="bg-acc" data-sube="">{acciones}</div>
                </div>
                {N === 0 ? (
                    <div className="bg-vacio" data-sube="" style={{ "--i": 1 } as CSSProperties}>
                        <p>Sin titulares con foto por ahora.</p>
                    </div>
                ) : (
                    <div className="bg-escena" id="bg-escena" ref={escena} tabIndex={0} role="group" aria-roledescription="carrusel" aria-label="Titulares de hoy" data-sube="" style={{ "--i": 1 } as CSSProperties}
                        onClick={(e) => {
                            // El titular del frente es un enlace a la nota: ese clic abre la nota, no mueve el tambor.
                            if ((e.target as HTMLElement).closest("a")) return;
                            const r = e.currentTarget.getBoundingClientRect(); paso(e.clientY < r.top + r.height * 0.36 ? -1 : 1);
                        }}
                        onKeyDown={(e) => {
                            if (e.target !== e.currentTarget) return; // Enter sobre el enlace del titular lo abre

                            if (["ArrowDown", "ArrowRight", " ", "Enter"].includes(e.key)) { e.preventDefault(); paso(1); }
                            if (["ArrowUp", "ArrowLeft"].includes(e.key)) { e.preventDefault(); paso(-1); }
                        }}
                        onPointerEnter={() => { encima.current = true; }} onPointerLeave={() => { encima.current = false; }}
                        onFocus={() => { conFoco.current = true; }} onBlur={() => { conFoco.current = false; }}>
                        <div className="bg-tambor" id="bg-tambor">
                            {titulares.map((t, i) => {
                                const j = lugar(i, centro, N);
                                return (
                                    <article key={t.titulo} className="bg-linea" data-j={j} aria-hidden={j !== "0"}>
                                        <p className="bg-meta"><i /><b>{t.fuente}</b><span>{t.hace}</span><span>{t.categoria}</span></p>
                                        <h3 lang={t.ingles ? "en" : undefined}>
                                            {j === "0" && t.url
                                                ? <a href={t.url} target="_blank" rel="noopener noreferrer">{t.titulo}</a>
                                                : t.titulo}
                                        </h3>
                                    </article>
                                );
                            })}
                            <div className="bg-cuenta" aria-hidden="true">{titulares.map((t, i) => <i key={t.titulo} className={i === centro ? "bg-aqui" : undefined} />)}</div>
                        </div>
                        <div className="bg-fotos" id="bg-fotos" aria-hidden="true">
                            {titulares.map((t, i) => {
                                const j = lugar(i, centro, N);
                                const imagen = (
                                    <>
                                        {/* Debajo de la foto, el medio en grande: si la foto tarda o no llega, el marco no queda vacío. */}
                                        <span className="bg-placa"><b>{t.fuente}</b><i>{t.categoria}</i></span>
                                        {/* La actual y sus vecinas se piden ya: al llegarles el turno, la foto está (antes, la perezosa
                                            empezaba a bajar recién en pantalla y se veía el marco vacío mientras llegaba). Las que esperan
                                            su turno van con prioridad baja: no le quitan ancho de banda a la del centro. */}
                                        <picture>
                                            <source media="(max-width: 760px)" srcSet={PIXEL} />
                                            <img src={t.foto} alt="" loading={j !== "x" && j !== "-x" ? "eager" : "lazy"} fetchPriority={j !== "0" ? "low" : "high"} decoding="async" referrerPolicy="no-referrer"
                                                onError={(e) => { e.currentTarget.dataset.rota = ""; }} />
                                        </picture>
                                    </>
                                );
                                return (
                                    <figure key={t.titulo} className="bg-foto" data-j={j}>
                                        {/* La foto del frente abre la misma nota que su titular (antes el clic movía el tambor).
                                            Fuera del orden del teclado: el titular ya es ese enlace, y este bloque va oculto al lector. */}
                                        {j === "0" && t.url
                                            ? <a className="bg-foto-ir" href={t.url} target="_blank" rel="noopener noreferrer" tabIndex={-1}>{imagen}</a>
                                            : imagen}
                                    </figure>
                                );
                            })}
                        </div>
                    </div>
                )}
                {(ahora.length > 0 || extra) && <div className="bg-ahora" data-sube="" style={{ "--i": 2 } as CSSProperties}>{ahora.map((d) => <span key={d.nombre}>{d.nombre}<b>{d.valor}</b></span>)}{extra}</div>}
            </Vista>
        </section>
    );
}
