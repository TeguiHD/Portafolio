"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { portada, portadas } from "@/lib/portadas-juegos";
import { Maqueta } from "@/modules/barrio/Maqueta";
import { Letrero } from "@/modules/letrero/Letrero";
import "./juegos.css";

interface Ficha { slug: string; nombre: string; detalle: string; tam: [number, number] }

/** Las cosas de la plaza que son un juego del sitio. */
const EN_LA_PLAZA: Record<string, string> = { pelota: "pichanga", ajedrez: "ajedrez", volantin: "volantines" };

/** La plaza: tocar la pelota, el tablero o el volantín trae su juego al frente de la fila. */
export function Plaza({ juegos }: { juegos: Ficha[] }) {
    const fila = useRef<HTMLUListElement>(null), [elegido, setElegido] = useState<string | null>(null);
    const traer = (pieza: string) => {
        const slug = EN_LA_PLAZA[pieza], f = fila.current, li = slug ? f?.querySelector<HTMLElement>(`[data-juego="${slug}"]`) : null;
        if (!slug || !f || !li) return;
        setElegido(slug); f.scrollTo({ left: li.offsetLeft - f.offsetLeft - 24, behavior: "smooth" });
    };
    return (
        <section id="juegos" className="par" data-parada="" aria-labelledby="ju-titulo">
            <div className="ancho par-rejilla par-vuelta">
                <Maqueta nombre="plaza" className="par-maqueta" onPieza={traer} />
                <div className="par-texto">
                    <Letrero id="ju-titulo" lineas={["Una pausa", "en la plaza"]} tope={104} className="par-titulo" />
                    <p>{juegos.length} juegos en el navegador, sin instalar nada: a solas, contra un bot o con un amigo que entra por un enlace.</p>
                    <p className="par-acciones"><Link className="boton lleno" href="/juegos">Elegir un juego</Link></p>
                </div>
            </div>
            <ul className="ju-fila" ref={fila} aria-label="Juegos" tabIndex={0}>
                {juegos.map((j) => (
                    <li key={j.slug} data-juego={j.slug} data-elegido={elegido === j.slug || undefined}>
                        <Link href={`/juegos/${j.slug}#jugar`} prefetch={false}>
                            <img src={portada(j.slug, 640)} srcSet={portadas(j.slug, false)} sizes="(max-width: 600px) 72vw, 340px" width={j.tam[0]} height={j.tam[1]} alt="" loading="lazy" decoding="async" />
                            <b>{j.nombre}</b><span>{j.detalle}</span>
                        </Link>
                    </li>
                ))}
            </ul>
        </section>
    );
}
