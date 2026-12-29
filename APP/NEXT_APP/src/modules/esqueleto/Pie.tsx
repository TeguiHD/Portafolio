"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import { BotonInstalar } from "@/components/pwa/BotonInstalar";
import { ApagarAdornos } from "@/modules/temporadas/ApagarAdornos";
import { anioDe } from "@/modules/temporadas/calendario";
import { avanceDelDia, avanceDeLaNoche } from "@/lib/sol";
import { MOVIMIENTO, pausado, pausarMovimiento, vigilarAnimaciones } from "@/lib/movimiento";
import { ADELANTE, ATRAS, NIEVE } from "./cerros";
import "./pie.css";

/** Todo el sitio en tres columnas: lo que se contrata, lo que se usa y lo que se lee o se prueba. */
const COLUMNAS = [
    ["Trabajo", [["/servicios", "Servicios"], ["/#proyectos", "Proyectos"], ["/sobre-mi", "Sobre mí"], ["/como-se-hizo", "Cómo se hizo"], ["/decisiones", "Decisiones"], ["/fallas", "Lo que ha fallado"], ["/contacto", "Contacto"], ["/cotizacion", "Portal de clientes"]]],
    ["Para usar", [["/herramientas", "Herramientas"], ["/mapa", "Chile ahora"], ["/emergencia", "Emergencia"], ["/juegos", "Juegos"], ["/ia", "IA en tu navegador"], ["/3d", "Taller 3D"], ["/escritorio", "Modo escritorio"]]],
    ["Para leer", [["/blog", "Blog"], ["/indice-web-chilena", "Índice web chilena"], ["/investigacion", "Investigación"]]],
] as const;

/**
 * Hora de Santiago y dónde va el sol, o la luna, sobre la cordillera: `x` es cuánto lleva del día o de la noche (0 a 1) y
 * `y`, su altura. Sale y se pone a la hora de verdad (en diciembre se pone ~20:50).
 */
function santiago(ahora: Date) {
    const p = new Intl.DateTimeFormat("es-CL", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Santiago" }).formatToParts(ahora);
    const h = Number(p.find((x) => x.type === "hour")?.value ?? 0) % 24, m = Number(p.find((x) => x.type === "minute")?.value ?? 0);
    const f = avanceDelDia(ahora), dia = f !== null, x = f ?? avanceDeLaNoche(ahora);
    return { hora: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`, dia, x, y: Math.sin(Math.PI * x) };
}

/**
 * El pie: el sitio entero en columnas, la cordillera con el sol o la luna donde van a esta hora en Santiago, y un anillo que muestra cuánto se ha leído.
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
            <div className="sl-cerros" aria-hidden="true">
                {reloj && <i id="sl-astro" data-luna={!reloj.dia || undefined} style={{ "--x": reloj.x.toFixed(3), "--y": reloj.y.toFixed(3) } as CSSProperties} />}
                <svg viewBox="0 0 2000 140" preserveAspectRatio="none"><path className="sl-atras" d={ATRAS} /><path className="sl-nieve" d={NIEVE} /><path className="sl-adelante" d={ADELANTE} /></svg>
            </div>
            <div className="ancho sl-cuerpo">
                <div>
                    <p className="sl-marca" translate="no">devnico<i>.</i>cl</p>
                    <p className="sl-lema">Sistemas internos, IA y tiendas a medida para empresas. También herramientas gratis y juegos. Lo hace Nicoholas Lopetegui, desarrollador full stack en Chile.</p>
                    <a className="sl-correo" translate="no" href="mailto:contacto@devnico.cl">contacto@devnico.cl</a>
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
            <p className="ancho sl-fin"><span>© {anio}&nbsp;<Link href="/sobre-mi">Nicoholas Lopetegui</Link></span><Link href="/privacidad">Privacidad</Link><Link href="/terminos">Términos</Link><Link href="/en" lang="en" hrefLang="en">English</Link></p>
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
