"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BotonInstalar } from "@/components/pwa/BotonInstalar";
import { ApagarAdornos } from "@/modules/temporadas/ApagarAdornos";
import { EsquinaPie } from "@/modules/esquina/EsquinaPie";
import { anioDe } from "@/modules/temporadas/calendario";
import { avanceDelDia } from "@/lib/sol";
import { MOVIMIENTO, pausado, pausarMovimiento, vigilarAnimaciones } from "@/lib/movimiento";
import "./pie.css";

const ENLACES = [
    ["/servicios", "Servicios"], ["/#proyectos", "Proyectos"], ["/herramientas", "Herramientas"], ["/blog", "Blog"], ["/indice-web-chilena", "Índice web chilena"], ["/como-se-hizo", "Cómo se hizo"], ["/sobre-mi", "Sobre mí"], ["/escritorio", "Modo escritorio"], ["/juegos", "Juegos"],
    ["/cotizacion", "Portal de clientes"], ["/privacidad", "Privacidad"], ["/terminos", "Términos"],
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
 * El pie: la hora de Santiago con el arco del día, los enlaces en una línea y un anillo que muestra cuánto se ha leído.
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
            <EsquinaPie />
            <div className="ancho suelo-in">
                {/* Solo en celular: la marca encabeza el pie (en ancho la firma de arriba ya cumple ese papel). */}
                <p className="sl-marca" aria-hidden="true">devnico<i>.</i>cl</p>
                <div className="sl-reloj" title="Hora de Santiago de Chile">
                    <svg viewBox="0 0 120 64" aria-hidden="true">
                        <path className="sl-arco" d="M8 58 A52 52 0 0 1 112 58" /><line x1="2" y1="58" x2="118" y2="58" className="sl-horizonte" />
                        <circle id="sl-astro" r="6" cx={reloj ? reloj.cx.toFixed(1) : 60} cy={reloj ? reloj.cy.toFixed(1) : 58} style={{ opacity: reloj && !reloj.dia ? 0.35 : 1 }} />
                    </svg>
                    <p><b id="hora">{reloj ? reloj.hora : "--:--"}</b><span id="sl-momento">{reloj ? `${reloj.dia ? "De día" : "De noche"} en Santiago de Chile` : "Santiago de Chile"}</span></p>
                </div>
                <nav className="sl-ir" aria-label="Sitio">
                    {/* El escritorio con <a>: carga entero, con su propia política de permisos e historial. */}
                    {ENLACES.map(([href, texto]) => href === "/escritorio" ? <a key={href} href={href}>{texto}</a> : <Link key={href} href={href}>{texto}</Link>)}
                    <BotonInstalar className="sl-instalar" />
                </nav>
                <a className="sl-subir" href="#contenido" aria-label="Volver al inicio"
                    onClick={(e) => {
                        e.preventDefault(); scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
                        // El foco sube con la página: con el teclado, el siguiente Tab seguía desde el pie.
                        document.getElementById("contenido")?.focus({ preventScroll: true });
                    }}>
                    <svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="28" /><circle className="sl-avance" cx="32" cy="32" r="28" pathLength={1} /><path d="M32 42V23M24 30l8-8 8 8" /></svg>
                </a>
            </div>
            <p className="sl-fin">© {anio} <Link href="/sobre-mi">Nicoholas Lopetegui</Link></p>
            <ApagarAdornos />
            <PausarMovimiento />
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
