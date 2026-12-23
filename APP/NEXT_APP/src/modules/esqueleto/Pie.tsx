"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BotonInstalar } from "@/components/pwa/BotonInstalar";
import { ApagarAdornos } from "@/modules/temporadas/ApagarAdornos";
import { anioDe } from "@/modules/temporadas/calendario";
import { avanceDelDia } from "@/lib/sol";
import { MOVIMIENTO, pausado, pausarMovimiento, vigilarAnimaciones } from "@/lib/movimiento";
import "./pie.css";

/** Todo el sitio en tres columnas: lo que se contrata, lo que se usa y lo que se lee o se prueba. */
const COLUMNAS = [
    ["Trabajo", [["/servicios", "Servicios"], ["/#proyectos", "Proyectos"], ["/sobre-mi", "Sobre mí"], ["/como-se-hizo", "Cómo se hizo"], ["/contacto", "Contacto"], ["/cotizacion", "Portal de clientes"]]],
    ["Para usar", [["/herramientas", "Herramientas"], ["/juegos", "Juegos"], ["/ia", "IA en tu navegador"], ["/3d", "Taller 3D"], ["/escritorio", "Modo escritorio"]]],
    ["Para leer", [["/blog", "Blog"], ["/indice-web-chilena", "Índice web chilena"], ["/investigacion", "Investigación"]]],
] as const;

/** Hora de Santiago y posición del astro en el arco del día: recorre el arco entre la salida y la puesta del sol de
 *  Santiago (en diciembre, hasta las ~20:50); de noche queda en el horizonte. */
function santiago(ahora: Date) {
    const p = new Intl.DateTimeFormat("es-CL", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Santiago" }).formatToParts(ahora);
    const h = Number(p.find((x) => x.type === "hour")?.value ?? 0) % 24, m = Number(p.find((x) => x.type === "minute")?.value ?? 0);
    const f = avanceDelDia(ahora), dia = f !== null, a = Math.PI * (1 - (f ?? 0.5));
    return { hora: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`, dia, cx: 60 + 52 * Math.cos(a), cy: dia ? 58 - 52 * Math.sin(a) : 58 };
}

/**
 * El pie: el sitio entero en columnas, la hora de Santiago con el arco del día y un anillo que muestra cuánto se ha leído.
 * `anioServidor`: el año con que se generó la página. Las páginas estáticas se generan al compilar; si el navegador
 * calculara el año por su cuenta, el 1 de enero no coincidiría con el HTML y React volvería a pintar la página entera
 * (perdiendo el tema y la temporada del <html>). Se parte con el del servidor y se corrige después de montar con el año de
 * Chile (el del reloj de al lado, no el de la zona del equipo), y de nuevo con cada vuelta del reloj: una pestaña abierta
 * a medianoche pasa sola al año nuevo. Con `null` (páginas que se pintan en el navegador) el año aparece al montar.
 */
export function Pie({ anioServidor }: { anioServidor: number | null }) {
    const [anio, setAnio] = useState(anioServidor);
    const [reloj, setReloj] = useState<ReturnType<typeof santiago> | null>(null); // se llena en el navegador: la hora del servidor no sirve
    useEffect(() => {
        const marcar = () => { const ahora = new Date(); setReloj(santiago(ahora)); setAnio(anioDe(ahora.getTime())); };
        marcar(); const id = setInterval(marcar, 20_000);
        return () => clearInterval(id);
    }, []);

    return (
        <footer className="suelo">
            <div className="sl-calle" aria-hidden="true">
                <svg className="sl-micro" viewBox="0 0 132 58">
                    <path d="M8 8h108q8 0 10 9l4 21v9H4V14q0-6 4-6Z" fill="#f4b52e" /><path d="M4 34h126v6H4Z" fill="#f3efe4" /><path d="M4 47h126v3H4Z" fill="#233252" />
                    <path d="M12 14h17v15H12zM33 14h17v15H33zM54 14h17v15H54zM75 14h17v15H75zM98 14h16q4 0 5 5l2 10H98z" fill="#a9d6e6" />
                    <path d="M24 3h64v7H24z" fill="#17233f" /><path d="M29 5.5h34v2H29z" fill="#ffc65c" /><path d="M126 38h4v5h-4z" fill="#fff3c9" />
                    <circle cx="29" cy="49" r="8.5" fill="#17233f" /><circle cx="29" cy="49" r="3.6" fill="#adb9d0" /><circle cx="104" cy="49" r="8.5" fill="#17233f" /><circle cx="104" cy="49" r="3.6" fill="#adb9d0" />
                </svg>
            </div>
            <div className="ancho sl-cuerpo">
                <div>
                    <p className="sl-marca">devnico<i>.</i>cl</p>
                    <p className="sl-lema">Sitios y sistemas a medida, herramientas gratis y juegos. Lo hace Nicoholas Lopetegui, desarrollador full stack en Chile.</p>
                    <a className="sl-correo" href="mailto:contacto@devnico.cl">contacto@devnico.cl</a>
                </div>
                <nav className="sl-ir" aria-label="Todo el sitio">
                    {COLUMNAS.map(([titulo, enlaces]) => (
                        <div key={titulo}>
                            <h2>{titulo}</h2>
                            <ul>
                                {/* El escritorio con <a>: carga entero, con su propia política de permisos e historial. */}
                                {enlaces.map(([href, texto]) => <li key={href}>{href === "/escritorio" ? <a href={href}>{texto}</a> : <Link href={href}>{texto}</Link>}</li>)}
                                {titulo === "Para usar" ? <li><BotonInstalar className="sl-instalar" /></li> : null}
                            </ul>
                        </div>
                    ))}
                </nav>
            </div>
            <div className="ancho sl-base">
                <div className="sl-reloj" title="Hora de Santiago de Chile">
                    <svg viewBox="0 0 120 64" aria-hidden="true">
                        <path className="sl-arco" d="M8 58 A52 52 0 0 1 112 58" /><line x1="2" y1="58" x2="118" y2="58" className="sl-horizonte" />
                        <circle id="sl-astro" r="7" cx={reloj ? reloj.cx.toFixed(1) : 60} cy={reloj ? reloj.cy.toFixed(1) : 58} style={{ opacity: reloj && !reloj.dia ? 0.35 : 1 }} />
                    </svg>
                    <p><b id="hora">{reloj ? reloj.hora : "--:--"}</b><span id="sl-momento">{reloj ? `${reloj.dia ? "De día" : "De noche"} en Santiago de Chile` : "Santiago de Chile"}</span></p>
                </div>
                <div className="sl-controles"><ApagarAdornos /><PausarMovimiento /></div>
                <a className="sl-subir" href="#contenido" aria-label="Volver al inicio"
                    onClick={(e) => {
                        e.preventDefault(); scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
                        // El foco sube con la página: con el teclado, el siguiente Tab seguía desde el pie.
                        document.getElementById("contenido")?.focus({ preventScroll: true });
                    }}>
                    <svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="28" /><circle className="sl-avance" cx="32" cy="32" r="28" pathLength={1} /><path d="M32 42V23M24 30l8-8 8 8" /></svg>
                </a>
            </div>
            <p className="ancho sl-fin"><span>© {anio}&nbsp;<Link href="/sobre-mi">Nicoholas Lopetegui</Link></span><Link href="/privacidad">Privacidad</Link><Link href="/terminos">Términos</Link></p>
        </footer>
    );
}

/**
 * «Movimiento — Pausar / Reanudar», en todas las páginas: detiene lo que se mueve solo (WCAG 2.2.2), aparte de los adornos
 * de la temporada. Se recuerda entre visitas (src/lib/movimiento.ts).
 */
function PausarMovimiento() {
    const [quieto, setQuieto] = useState<boolean | null>(null);
    useEffect(() => {
        vigilarAnimaciones();
        const leer = () => setQuieto(pausado());
        leer();
        addEventListener(MOVIMIENTO, leer);
        return () => removeEventListener(MOVIMIENTO, leer);
    }, []);
    if (quieto === null) return null;
    return (
        <p className="sl-movimiento">
            Movimiento
            <button type="button" onClick={() => pausarMovimiento(!quieto)}>{quieto ? "Reanudar" : "Pausar"}</button>
        </p>
    );
}
