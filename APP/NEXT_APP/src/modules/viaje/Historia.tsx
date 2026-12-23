"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { DelBarrio } from "@/modules/barrio/protocolo";
import { medida, vestido } from "@/modules/esquina/equipo";
import { escucharGestos } from "@/modules/esquina/gestos";
import { MOVIMIENTO, sinMovimiento } from "@/lib/movimiento";
import { MAPA, PASOS, hora, reloj } from "./guion";
import { ANCHOS, srcset } from "./laminas";
import "./historia.css";

const RAMOS = [{ nombre: "Girasoles", el: "el ramo de girasoles" }, { nombre: "Rosas", el: "el ramo de rosas" }, { nombre: "Lirios", el: "el ramo de lirios" }] as const;

/** Lo que se ve de un paso donde no hay 3D. La hora de los cinco primeros es la del cuento; la del último, la del tema. */
function Laminas({ paso }: { paso: number }) {
    return (paso < 5 ? [["", ""]] : [["-dia", "hi-dia"], ["-noche", "hi-noche"]]).map(([sufijo, clase]) => (
        <picture key={sufijo} className={`hi-lamina ${clase}`}>
            <source media="(max-aspect-ratio: 6/5)" type="image/avif" srcSet={srcset(`${paso + 1}${sufijo}`, "alta").map((u, i) => `${u} ${ANCHOS.alta[i]}w`).join(", ")} sizes="100vw" />
            <img src={srcset(`${paso + 1}${sufijo}`, "ancha")[0]} srcSet={srcset(`${paso + 1}${sufijo}`, "ancha").map((u, i) => `${u} ${ANCHOS.ancha[i]}w`).join(", ")} sizes="100vw" width={1440} height={900} alt="" loading="lazy" decoding="async" draggable={false} />
        </picture>
    ));
}

/**
 * Una noche en el barrio, contada al bajar: la cámara la mueve el scroll. El texto es HTML normal en una lista de seis pasos y el
 * dibujo va fijo detrás, como adorno. Donde no hay 3D (o la persona pidió menos movimiento) cada paso muestra su lámina en el mismo
 * espacio, así que pasar de una versión a la otra no mueve nada de lugar.
 */
export function Historia() {
    const raiz = useRef<HTMLElement>(null), lista = useRef<HTMLOListElement>(null), escena = useRef<HTMLDivElement>(null), mapa = useRef<HTMLUListElement>(null), relojito = useRef<HTMLSpanElement>(null);
    const [ramo, setRamo] = useState(0), elegido = useRef(ramo), avisar = useRef<((v: number) => void) | null>(null);
    useEffect(() => { elegido.current = ramo; avisar.current?.(ramo); }, [ramo]);

    useEffect(() => {
        const r = raiz.current, ol = lista.current, caja = escena.current;
        if (!r || !ol || !caja) return;
        let desmontar: (() => void) | null = null, terminado = false, cargando = false;

        /** En qué punto de la historia va la página: 0 con el primer texto al centro, 1 con el segundo… */
        const donde = () => { const b = ol.getBoundingClientRect(), alto = document.documentElement.clientHeight; return Math.max(-1, Math.min(5.4, ((alto / 2 - b.top) / b.height) * PASOS - 0.5)); };

        const montar = async () => {
            if (cargando || desmontar || terminado || sinMovimiento()) return;
            cargando = true;
            const { abrirLugar, cerrarLugar, decir, maquetasVivas } = await import("@/modules/barrio/cliente");
            cargando = false;
            if (terminado || sinMovimiento() || !maquetasVivas()) return;
            const lienzo = document.createElement("canvas"), etiqueta = document.createElement("span"), limpiezas: (() => void)[] = [];
            lienzo.className = "hi-lienzo"; etiqueta.className = "mq-etiqueta"; etiqueta.hidden = true;
            const nombres = [...(mapa.current?.querySelectorAll("a") ?? [])];
            let pendiente = 0, visible = true, antes = NaN;
            const quitar = () => { avisar.current = null; for (const f of limpiezas.splice(0)) f(); lienzo.remove(); etiqueta.remove(); delete r.dataset.viva; delete r.dataset.mapa; r.style.removeProperty("--hora"); r.style.removeProperty("--alba"); for (const a of nombres) a.removeAttribute("style"); desmontar = null; };
            const alMensaje = (m: DelBarrio) => {
                if (terminado) return;
                if (m.t === "falla") quitar(); // vuelven las láminas
                if (m.t === "lista") requestAnimationFrame(() => { r.dataset.viva = ""; });
                if (m.t === "accion" && m.pieza.startsWith("opcion:")) setRamo(+m.pieza.slice(7));
                if (m.t === "sobre") { lienzo.dataset.pieza = m.pieza ?? ""; etiqueta.hidden = !m.pieza; if (m.pieza) { etiqueta.textContent = m.pieza; etiqueta.style.translate = `clamp(8px, ${m.x}px - 50%, ${caja.offsetWidth - 8}px - 100%) ${m.y - 46}px`; } }
                if (m.t === "nombres") {
                    if (m.puntos) m.puntos.forEach((v, i) => { if (i % 2) nombres[i >> 1]?.style.setProperty("--y", `${v}px`); else nombres[i >> 1]?.style.setProperty("--x", `${v}px`); });
                    if (m.puntos && !("mapa" in r.dataset)) r.dataset.mapa = ""; else if (!m.puntos) delete r.dataset.mapa;
                }
                if (m.t === "lugar") { lienzo.dataset.pieza = m.seccion ?? ""; for (const a of nombres) a.toggleAttribute("data-sobre", a.hash === `#${m.seccion}`); if (m.toque) nombres.find((a) => a.hash === `#${m.seccion}`)?.click(); }
            };
            const id = abrirLugar(alMensaje);
            if (id === null) return;
            caja.prepend(lienzo, etiqueta);
            const fuera = lienzo.transferControlToOffscreen(), medir = () => { const { ancho, alto, dpr } = medida(caja); return { ancho, alto, dpr }; };
            decir({ t: "historia", id, lienzo: fuera, s: donde(), ramo: elegido.current, ...medir() }, [fuera]);
            avisar.current = (v) => decir({ t: "ramo", id, v });

            const avanzar = () => {
                pendiente = 0; if (!visible) return;
                const s = donde(); if (Math.abs(s - antes) < 0.0005) return;
                antes = s; decir({ t: "paso", id, s });
                const n = hora(s, vestido().tema);
                r.style.setProperty("--hora", n.toFixed(3)); r.style.setProperty("--alba", (s > 2 && s < 3.4 ? 4 * n * (1 - n) : 0).toFixed(3));
                if (relojito.current) { const x = reloj(s); if (relojito.current.textContent !== x) relojito.current.textContent = x; }
            };
            const alBajar = () => { pendiente ||= requestAnimationFrame(avanzar); }, otraHora = () => { antes = NaN; alBajar(); };
            addEventListener("scroll", alBajar, { passive: true }); avanzar();
            const tema = new MutationObserver(otraHora); tema.observe(document.documentElement, { attributes: true, attributeFilter: ["data-tema"] });
            limpiezas.push(() => { removeEventListener("scroll", alBajar); cancelAnimationFrame(pendiente); tema.disconnect(); });
            const ojo = new IntersectionObserver((es) => { visible = es[es.length - 1].isIntersecting; decir({ t: "ve", id, si: visible }); if (visible) otraHora(); });
            ojo.observe(r); limpiezas.push(() => ojo.disconnect());
            let espera = 0;
            const tam = new ResizeObserver(() => { clearTimeout(espera); espera = window.setTimeout(() => { decir({ t: "medida", id, ...medir() }); otraHora(); }, 120); });
            tam.observe(caja); limpiezas.push(() => { tam.disconnect(); clearTimeout(espera); });

            const enGesto = escucharGestos(lienzo, {
                puede: () => "viva" in r.dataset,
                alEntrar: (dentro) => { if (!dentro) decir({ t: "cursor", id, punto: null }); },
                alGirar: (dx, dy) => decir({ t: "gira", id, dx, dy }), alSoltar: () => decir({ t: "suelta", id }),
                alTocar: (x, y, dedo) => decir({ t: "toque", id, x, y, dedo }),
            });
            lienzo.addEventListener("pointermove", (e) => { if (e.pointerType === "touch" || enGesto()) return; const b = lienzo.getBoundingClientRect(); decir({ t: "cursor", id, punto: [e.clientX - b.left, e.clientY - b.top] }); }, { passive: true });
            limpiezas.push(() => cerrarLugar(id));
            desmontar = quitar;
        };

        // Espera a que la persona empiece a bajar: así no le cuesta nada a la carga de la página.
        const alPartir = () => { if (scrollY < 24) return; removeEventListener("scroll", alPartir); void montar(); };
        const alCambiar = () => { if (sinMovimiento()) desmontar?.(); else if (scrollY >= 24) void montar(); };
        addEventListener("scroll", alPartir, { passive: true }); alPartir();
        const calma = matchMedia("(prefers-reduced-motion: reduce)");
        addEventListener(MOVIMIENTO, alCambiar); calma.addEventListener("change", alCambiar);
        return () => { terminado = true; removeEventListener("scroll", alPartir); removeEventListener(MOVIMIENTO, alCambiar); calma.removeEventListener("change", alCambiar); desmontar?.(); };
    }, []);

    // Las láminas se piden cuando la página ya cargó o al empezar a bajar: antes le quitaban la red a la imagen de la portada.
    useEffect(() => {
        let espera = 0;
        const pedir = () => { raiz.current?.setAttribute("data-cerca", ""); soltar(); }, trasCargar = () => { espera = window.setTimeout(pedir, 1500); };
        const soltar = () => { clearTimeout(espera); removeEventListener("scroll", pedir); removeEventListener("load", trasCargar); };
        if (scrollY >= 24) { pedir(); return; }
        addEventListener("scroll", pedir, { passive: true });
        if (document.readyState === "complete") trasCargar(); else addEventListener("load", trasCargar);
        return soltar;
    }, []);

    const el = RAMOS[ramo]!.el;
    const paso = (i: number, hora: "noche" | "dia" | undefined, contenido: ReactNode) => (
        <li key={i} data-hora={hora} style={{ "--i": i } as CSSProperties}><Laminas paso={i} /><div className="hi-texto">{contenido}</div></li>
    );
    return (
        <section id="historia" ref={raiz} data-parada="" aria-labelledby="hi-titulo">
            <ol className="hi-pasos" ref={lista}>
                {paso(0, "noche", <>
                    <h2 id="hi-titulo">Un pedido a las 22:47</h2>
                    <p>Tu local cerró a las ocho. La cortina está abajo y no queda nadie en la calle. Tu tienda en internet sigue atendiendo.</p>
                    <a className="hi-salta" href="#proyectos">Saltar la historia</a>
                </>)}
                {paso(1, "noche", <>
                    <h3>Alguien quiere flores</h3>
                    <p>Está en su casa, con el teléfono en la mano, y encontró tu tienda. Elige el ramo por esa persona:</p>
                    <fieldset className="hi-ramos">
                        <legend className="hi-oculto">Ramo</legend>
                        {RAMOS.map((x, i) => <label key={x.nombre}><input type="radio" name="ramo" value={i} checked={i === ramo} onChange={() => setRamo(i)} /><span>{x.nombre}</span></label>)}
                    </fieldset>
                </>)}
                {paso(2, "noche", <>
                    <h3>El pedido entra solo</h3>
                    <p>La tienda anota {el}, avisa que el pago llegó e imprime la etiqueta. Nadie tuvo que contestar un mensaje.</p>
                </>)}
                {paso(3, "dia", <>
                    <h3>Abres con una venta hecha</h3>
                    <p>A las ocho subes la cortina y el pedido ya está esperando. Solo queda armar {el}.</p>
                </>)}
                {paso(4, "dia", <>
                    <h3>Y llega a la puerta</h3>
                    <p>Quien compró recibe {el} sin haber llamado a nadie. Y tú, mientras tanto, seguiste atendiendo tu local.</p>
                </>)}
                {paso(5, undefined, <>
                    <h3>Eso es lo que hago</h3>
                    <p>Tiendas, sistemas y herramientas que siguen funcionando cuando tú descansas. En este barrio hay varios. Elige por dónde seguir.</p>
                    <div className="acciones"><a href="#contacto" className="boton lleno">Cuéntame tu idea</a><a href="#proyectos" className="boton linea">Ver proyectos</a></div>
                </>)}
            </ol>
            <div className="hi-escena" ref={escena}>
                <span className="hi-reloj" ref={relojito} aria-hidden="true">20:00</span>
                <ul className="hi-mapa" ref={mapa} aria-label="Lugares del barrio">
                    {MAPA.map((x) => <li key={x.seccion}><a href={`#${x.seccion}`}>{x.nombre}</a></li>)}
                </ul>
            </div>
        </section>
    );
}
