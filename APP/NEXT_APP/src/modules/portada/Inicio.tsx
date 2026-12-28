"use client";

import Link from "next/link";
import { useState, type KeyboardEvent } from "react";
import { EsquinaViva } from "@/modules/esquina/EsquinaViva";
import { Letrero } from "@/modules/letrero/Letrero";
import "./inicio.css";

const LOCALES = [
    { nombre: "Tiendas y sitios", frase: "Como FloresDyD, con despachos y dedicatorias a su manera.", href: "/servicios/tienda-online" },
    { nombre: "Sistemas internos", frase: "Como la intranet de una OTEC: cursos, aula virtual y certificados.", href: "/servicios/sistemas-internos" },
    { nombre: "Herramientas", frase: "Como las herramientas gratis de este mismo sitio.", href: "/servicios/herramientas-web" },
] as const;

/** Lo que gana quien llega, y al lado la esquina con los tres locales que se pueden levantar: la tienda, la oficina y el taller. Parte encendida la oficina. */
export function Inicio() {
    const [sel, setSel] = useState(1), [golpe, setGolpe] = useState(0);
    // Pestañas: un solo alto de tabulación y las flechas para recorrerlas.
    const conFlechas = (e: KeyboardEvent<HTMLDivElement>) => {
        const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        const k = (sel + d + LOCALES.length) % LOCALES.length;
        setSel(k); e.currentTarget.querySelectorAll<HTMLElement>("[role=tab]")[k]?.focus();
    };
    const local = LOCALES[sel]!;
    return (
        <section id="inicio" className="in-portada" data-parada="" aria-labelledby="in-titulo">
            <div className="ancho in-rejilla">
                <div className="in-texto">
                    <Letrero como="h1" id="in-titulo" lineas={["Sistemas que", "trabajan por", "tu negocio."]} apertura={0.42} tope={128} />
                    <p className="bajada">Soy Nicoholas. Hago sistemas internos, IA que lee documentos, tiendas en línea y herramientas a medida para empresas en Chile. Cuando algo falla, respondo: <Link href="/fallas">esto es lo que ha fallado aquí</Link>.</p>
                    <div className="acciones">
                        <a href="#contacto" className="boton lleno">Cuéntame tu idea</a>
                        <a href="#proyectos" className="boton linea">Ver lo que ya funciona</a>
                    </div>
                </div>
                <div className="in-escena">
                    <EsquinaViva sel={sel} golpe={golpe} onElegir={setSel} sizes="(max-width: 900px) 82vw, 780px" urgente />
                    <div className="elige" role="tablist" aria-label="Lo que construyo" onKeyDown={conFlechas}>
                        {/* Pulsar una pestaña acerca la cámara a su local (y otra vez, vuelve). Las flechas y el cursor solo eligen. */}
                        {LOCALES.map((l, k) => (
                            <button key={l.nombre} id={`elige-${k}`} type="button" role="tab" aria-selected={k === sel} aria-controls="elige-panel" tabIndex={k === sel ? 0 : -1} onClick={() => { setSel(k); setGolpe((g) => g + 1); }}>{l.nombre}</button>
                        ))}
                    </div>
                    <p className="elige-ejemplo" id="elige-panel" role="tabpanel" aria-labelledby={`elige-${sel}`}><Link href={local.href}>{local.frase}</Link></p>
                </div>
                <a className="in-baja" href="#historia">
                    <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true"><path d="M8 2.5v10M3.5 8.2 8 12.7l4.5-4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    Mira una noche de trabajo
                </a>
            </div>
        </section>
    );
}
