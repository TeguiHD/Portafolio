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
                    <p className="bajada">Soy <Link href="/sobre-mi">Nicoholas Lopetegui</Link>, ingeniero en informática. Hago sistemas internos, IA que lee documentos, tiendas en línea y herramientas a medida para empresas en Chile.</p>
                    <div className="acciones">
                        <a href="#contacto" className="boton lleno">Cuéntame tu idea</a>
                        <Link href="/indice-web-chilena/revisa-tu-sitio" className="boton linea">Revisar mi sitio gratis</Link>
                    </div>
                    <p className="in-obras"><a href="#proyectos">Ya funcionan FloresDyD, NACETI y la intranet de una OTEC</a></p>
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
            </div>
        </section>
    );
}
