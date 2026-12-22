"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { casos } from "@/modules/landing/portada/datos/casos";
import { Letrero } from "@/modules/letrero/Letrero";
import "./proyectos.css";

/** Cada captura .jpg tiene versiones WebP por ancho: el navegador baja la que le sirve (en celular, 30 KB en vez de 130). */
const variantes = (ruta: string, anchos: number[]) => (ruta.endsWith(".jpg") ? anchos.map((w) => `${ruta.slice(0, -4)}-${w}.webp ${w}w`).join(", ") : undefined);

/** El sistema privado no se muestra: se dibuja qué partes tiene y qué se hace en cada una. */
function Esquema() {
    return (
        <div className="py-esquema" role="img" aria-label="Esquema del alcance: una intranet que reúne cursos, aula virtual y certificados.">
            <b>Intranet</b>
            <ul><li><b>Cursos</b>quién participa y en qué fechas</li><li><b>Aula virtual</b>clases y material</li><li><b>Certificados</b>se emiten al terminar</li></ul>
        </div>
    );
}

/**
 * Lo que ya funciona, con sus capturas reales. Los nombres son los letreros del recorrido: el elegido se abre a todo el ancho
 * de la letra y los demás quedan apretados. La captura nueva baja como una cortina de local.
 */
export function Proyectos() {
    const [caso, setCaso] = useState(0), [vista, setVista] = useState(0), nombres = useRef<HTMLDivElement>(null);
    const c = casos[caso]!, v = c.vistas[vista];
    // Las capturas que siguen se piden cuando la sección ya se ve: al elegir otra, está lista.
    useEffect(() => {
        const e = nombres.current; if (!e || (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
        const ojo = new IntersectionObserver((es) => {
            if (!es.some((x) => x.isIntersecting)) return;
            ojo.disconnect();
            for (const x of casos) { const p = x.vistas[0]; if (p && x !== casos[0]) { const i = new Image(); i.sizes = "(max-width: 900px) 92vw, 1100px"; i.srcset = variantes(p.escritorio, [800, 1440]) ?? ""; } }
        });
        ojo.observe(e);
        return () => ojo.disconnect();
    }, []);
    const elegir = (k: number) => { if (k === caso) return; setCaso(k); setVista(0); };
    const teclas = (e: KeyboardEvent<HTMLDivElement>) => {
        const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        const k = (caso + d + casos.length) % casos.length; elegir(k);
        e.currentTarget.querySelectorAll<HTMLElement>("[role=tab]")[k]?.focus();
    };
    return (
        <section id="proyectos" className="par" data-parada="" aria-labelledby="pr-titulo">
            <div className="ancho">
                <Letrero id="pr-titulo" lineas={["Proyectos", "que ya funcionan"]} tope={104} apertura={0.35} className="par-titulo" />
                <div className="py-nombres" role="tablist" aria-label="Proyectos" ref={nombres} onKeyDown={teclas}>
                    {casos.map((x, k) => (
                        <button key={x.id} id={`py-${x.id}`} type="button" role="tab" aria-selected={k === caso} aria-controls="py-panel" tabIndex={k === caso ? 0 : -1} onClick={() => elegir(k)}>{x.corto}</button>
                    ))}
                </div>
                <div className="py-panel" id="py-panel" role="tabpanel" aria-labelledby={`py-${c.id}`}>
                    <div className="py-escena" data-sin-fono={c.esquema || undefined}>
                        <div className="py-marco" key={`${caso}-${vista}`}>
                            {v ? <img className="py-foto" src={v.escritorio} srcSet={variantes(v.escritorio, [800, 1440])} sizes="(max-width: 900px) 92vw, 1100px" width={1440} height={900} alt={`Captura real de ${c.corto}: ${v.nombre.toLowerCase()}.`} loading="lazy" decoding="async" draggable={false} /> : <Esquema />}
                        </div>
                        {v ? <img className="py-fono" key={`f${caso}-${vista}`} src={v.celular} srcSet={variantes(v.celular, [200, 400])} sizes="(max-width: 900px) 24vw, 240px" width={390} height={844} alt="" loading="lazy" decoding="async" draggable={false} /> : null}
                    </div>
                    <div className="py-pie">
                        <p><b>{c.tipo}.</b> {c.description}</p>
                        <div className="py-mandos">
                            {c.vistas.length ? <div className="py-vistas" role="group" aria-label={`Pantallas de ${c.corto}`}>{c.vistas.map((x, k) => <button key={x.nombre} type="button" aria-pressed={k === vista} onClick={() => setVista(k)}>{x.nombre}</button>)}</div> : null}
                            <a className="enlace-ir" id="pr-ir" href={c.href} target={c.external ? "_blank" : undefined} rel={c.external ? "noopener" : undefined}>{c.cta}</a>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
