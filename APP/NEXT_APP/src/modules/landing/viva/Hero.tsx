"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { useMateria, useSeccionActiva } from "@/modules/materia/Materia";
import { tecnologias } from "@/modules/landing/portada/datos/tecnologias";
import { sinMovimiento } from "@/lib/movimiento";
import { Esquina } from "@/modules/esquina/Esquina";
import { Vista } from "./Vista";
import "./hero.css";

const OPCIONES = ["Tiendas y sitios", "Sistemas internos", "Herramientas"] as const;
/** Lo que cada opción muestra en palabras (la materia lo dibuja; sin ella, o con lector de pantalla, esto es lo que cambia).
 *  Cada una lleva a su página de servicio, que cuenta el caso con sus cifras. */
const EJEMPLOS = [
    "Como FloresDyD, una tienda en línea a medida.",
    "Como la intranet de una OTEC: cursos, aula virtual y certificados.",
    "Como las herramientas gratis de este mismo sitio.",
] as const;
const SERVICIOS_URL = ["/servicios/tienda-online", "/servicios/sistemas-internos", "/servicios/herramientas-web"] as const;
const MARCAS = tecnologias.filter((t) => t.path);

/** "#61DAFB" → "97 218 251". El blanco no tiñe: la materia queda en su color base. */
function tinta(hex: string): string | null {
    const m = /^#([0-9a-f]{6})$/i.exec(hex);
    if (!m || m[1].toLowerCase() === "ffffff") return null;
    return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)).join(" ");
}

/**
 * El hero absorbe «lo que hago»: la materia dibuja lo que se construye (un sitio, un panel, una herramienta)
 * y rota sola cada 4,2 s (no con movimiento reducido ni pausado). Si el visitante elige, se respeta 14 s. Al señalar una
 * tecnología, dibuja su logo 5,2 s.
 */
export function Hero() {
    const motor = useMateria(), activa = useSeccionActiva("inicio");
    const [sel, setSel] = useState(0), [fija, setFija] = useState(false), [logo, setLogo] = useState(-1);
    // Con la esquina 3D a la vista, la materia ya no dibuja el sitio, el panel ni el QR: cada pestaña ilumina su local.
    const [conEsquina, setConEsquina] = useState(false), [golpe, setGolpe] = useState(0), ancla = useRef<HTMLDivElement>(null);
    // El cursor está sobre el selector, o el teclado dentro de él: mientras tanto no rota (la opción cambiaba bajo el cursor
    // o bajo el foco). El foco que deja un clic no cuenta: si no, tras elegir con el mouse ya nunca volvería a rotar.
    const fijaHasta = useRef(0), enVista = useRef(false), atento = useRef({ sobre: false, teclado: false, maqueta: false });
    useEffect(() => { enVista.current = activa; }, [activa]);

    useEffect(() => { if (motor && logo < 0 && !conEsquina) motor.figura(sel as 0 | 1 | 2); }, [motor, sel, logo, conEsquina]);
    useEffect(() => {
        // Con «menos movimiento» o con el movimiento pausado desde el pie, solo cambia si se elige (se consulta en cada vuelta:
        // la pausa puede llegar con la página abierta).
        const id = setInterval(() => {
            if (sinMovimiento() || !enVista.current || atento.current.sobre || atento.current.teclado || atento.current.maqueta || document.hidden || performance.now() < fijaHasta.current) return;
            setFija(false); setLogo(-1); setSel((s) => (s + 1) % OPCIONES.length);
        }, 4200);
        return () => clearInterval(id);
    }, []);

    const elegir = useCallback((k: number) => { fijaHasta.current = performance.now() + 14_000; setFija(true); setLogo(-1); setSel(k); }, []);
    // Pulsar una pestaña es tocar su local: la maqueta se deshace en su figura. Las flechas y el cursor solo eligen.
    const pulsar = (k: number) => { elegir(k); setGolpe((g) => g + 1); };
    const alAtento = useCallback((v: boolean) => { atento.current.maqueta = v; }, []);
    // Pestañas: un solo alto de tabulación y las flechas para recorrerlas, como en Proyectos.
    const conFlechas = (e: React.KeyboardEvent<HTMLDivElement>) => {
        const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        const k = (sel + d + OPCIONES.length) % OPCIONES.length;
        elegir(k); e.currentTarget.querySelectorAll<HTMLElement>("[role=tab]")[k]?.focus();
    };
    const verLogo = useCallback((k: number) => {
        const t = MARCAS[k];
        if (!motor || !enVista.current || !t?.path) return;
        fijaHasta.current = performance.now() + 5200;
        motor.figuraDesdeTrazo(t.path, tinta(t.color)); setLogo(k);
    }, [motor]);

    return (
        <section id="inicio" data-forma="figuras" data-ancla="#ancla-marca">
            <Vista className="ancho heroe">
                <div className="presentacion">
                    {/* Una firma, no una insignia de «disponible»: la «n.» de la marca presenta a quien responde el mensaje. */}
                    <p className="firma" data-sube="">
                        <svg width="28" height="22" viewBox="0 0 28 22" aria-hidden="true">
                            <path fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" d="M3 18V4m0 7a7 7 0 0 1 14 0v7" />
                            <circle cx="25" cy="4" r="3" fill="var(--acento)" />
                        </svg>
                        <span>Hola, soy <strong>Nicoholas.</strong></span>
                    </p>
                    <h1><span className="linea-r"><span>Desarrollo</span></span> <strong className="linea-r" style={{ "--i": 1 } as CSSProperties}><span>soluciones.</span></strong></h1>
                    <p className="bajada" data-sube="" style={{ "--i": 2 } as CSSProperties}>Creo tiendas online, sistemas internos y herramientas web a medida para empresas en Chile.</p>
                    <div className="acciones" data-sube="" style={{ "--i": 3 } as CSSProperties}>
                        {/* Una sola acción llena (escribir); la otra es un enlace. La flecha apunta hacia el formulario, que está abajo. */}
                        <a href="#contacto" className="proyecto">
                            Cuéntame tu idea
                            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5 19 19M6 19h13V6" /></svg>
                        </a>
                        <a href="#herramientas" className="utiles">
                            <svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 6.2a6 6 0 0 1-7.5 7.6l-7 7a2.35 2.35 0 0 1-3.3-3.3l7-7A6 6 0 0 1 17.8 3l-4.1 4.1 3.2 3.2Z" /></svg>
                            <span>Herramientas gratis</span>
                        </a>
                    </div>
                </div>
                <div className="escenario" data-sube="" style={{ "--i": 2 } as CSSProperties}>
                    <div id="ancla-marca" ref={ancla}>
                        <Esquina ancla={ancla} sel={sel} logo={logo} golpe={golpe} onElegir={elegir} onActiva={setConEsquina} onAtento={alAtento} />
                    </div>
                    <div className={`elige${fija ? " fija" : ""}`} role="tablist" aria-label="Lo que construyo" onKeyDown={conFlechas}
                        onPointerEnter={() => { atento.current.sobre = true; }} onPointerLeave={() => { atento.current.sobre = false; }}
                        onFocus={(e) => { atento.current.teclado = e.target.matches(":focus-visible"); }} onBlur={() => { atento.current.teclado = false; }}>
                        {OPCIONES.map((o, k) => (
                            <button key={o} id={`elige-${k}`} type="button" role="tab" aria-selected={logo < 0 && k === sel} tabIndex={k === sel ? 0 : -1} onClick={() => pulsar(k)}>{o}</button>
                        ))}
                    </div>
                    <p className="elige-ejemplo" role="tabpanel" aria-labelledby={`elige-${sel}`}>
                        <Link href={SERVICIOS_URL[sel]}>{EJEMPLOS[sel]}</Link>
                    </p>
                </div>
            </Vista>
            {/* Botones nativos (antes <li role="button">, un rol que no le corresponde a un ítem de lista: lo marcaban
                Lighthouse y los lectores de pantalla). Enter y espacio ya los maneja el navegador. */}
            <div className="marcas" role="group" aria-label="Tecnologías con las que trabajo">
                {MARCAS.map((t, k) => (
                    <button key={t.name} type="button" aria-label={t.name} aria-pressed={k === logo} data-n={t.name} className={k === logo ? "activa" : undefined}
                        style={{ "--c": t.color.toUpperCase() === "#FFFFFF" ? "var(--txt)" : t.color, "--k": k } as CSSProperties}
                        onPointerEnter={() => verLogo(k)} onFocus={() => verLogo(k)} onClick={() => verLogo(k)}>
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d={t.path} /></svg>
                    </button>
                ))}
            </div>
        </section>
    );
}
