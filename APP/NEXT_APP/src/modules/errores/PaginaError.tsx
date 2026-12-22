"use client";

import type { ReactNode } from "react";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import { Maqueta } from "@/modules/barrio/Maqueta";
import "./errores.css";

/**
 * Páginas de error con el lenguaje del sitio: la barra y el pie de siempre, un título que dice qué pasó, las salidas
 * como enlaces y, al lado, el mirador: desde arriba se busca mejor lo que no aparece.
 */
export function PaginaError({ codigo, titulo, texto, acciones, salidas, anio }: { codigo: string; titulo: string; texto: string; acciones: ReactNode; salidas?: { href: string; label: string }[]; anio?: number }) {
    return (
        // El año del pie viene del servidor (el 404) o lo completa el navegador al montar (error.tsx): este componente
        // corre también en el navegador y no puede calcularlo al pintar.
        <Esqueleto anio={anio ?? null}>
            <main id="main-content" className="er">
                <section className="er-escena" aria-labelledby="er-titulo">
                    <div className="ancho er-rejilla">
                        <div>
                            <p className="er-codigo">{codigo}</p>
                            <h1 id="er-titulo">{titulo}</h1>
                            <p className="er-texto">{texto}</p>
                            <div className="er-acciones">{acciones}</div>
                        </div>
                        <Maqueta nombre="mirador" className="er-maqueta" sizes="(max-width: 760px) 90vw, 560px" />
                    </div>
                    {salidas?.length ? (
                        <nav className="ancho er-salidas" aria-label="Páginas sugeridas">
                            <p>Quizás buscabas:</p>
                            <ul>{salidas.map((s) => <li key={s.href}><a className="enlace-ir" href={s.href}>{s.label}</a></li>)}</ul>
                        </nav>
                    ) : null}
                </section>
            </main>
        </Esqueleto>
    );
}
