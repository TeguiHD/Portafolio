"use client";

import { useEffect, useRef } from "react";
import { medida } from "@/modules/esquina/equipo";
import { escucharGestos } from "@/modules/esquina/gestos";
import type { NombreMaqueta } from "./maquetas";
import type { DelBarrio } from "./protocolo";
import { anotar } from "@/modules/medidas/medir";
import { Lamina } from "./Lamina";
import { TAMANO } from "./laminas";
import "./barrio.css";

/** Lo que se sabe de una maqueta cuando ya está viva: sus piezas que responden, su tamaño y cómo llevársela (`null` si falló). */
export interface ListaDeMaqueta { piezas: { id: string; toca: string }[]; triangulos: number; exportar: () => Promise<ArrayBuffer | null> }

interface Props {
    nombre: NombreMaqueta;
    className?: string;
    /** Pieza que resalta un enlace de la página (al pasar por él). */
    senalada?: string | null;
    /** Pieza que se acciona desde la página; cambia `golpe` para repetirla. */
    acciona?: { pieza: string; golpe: number } | null;
    /** Tocaron una pieza que responde. */
    onPieza?: (id: string, activa: boolean) => void;
    /** El cursor pasa por una pieza, o por ninguna. */
    onSobre?: (id: string | null) => void;
    /** La maqueta pasó de lámina a 3D. */
    onLista?: (l: ListaDeMaqueta) => void;
    sizes?: string;
    /** Se ve al cargar la página: su imagen se pide antes. */
    urgente?: boolean;
}

/**
 * Un lugar del barrio. Parte como lámina (una imagen de día y otra de noche: el navegador baja solo la que se ve) y, al
 * acercarse a la pantalla en un equipo que puede, pasa a ser 3D: gira al arrastrarla y con el avance de la página, y sus
 * piezas responden. Es un adorno para el lector de pantalla: lo que se toca aquí existe también como enlace o botón al lado.
 */
export function Maqueta({ nombre, className = "", senalada = null, acciona = null, onPieza, onSobre, onLista, sizes = "(max-width: 820px) 100vw, 760px", urgente = false }: Props) {
    const caja = useRef<HTMLDivElement>(null), props = useRef({ onPieza, onSobre, onLista });
    const vivo = useRef<{ senala: (p: string | null) => void; acciona: (p: string) => void } | null>(null), porSenalar = useRef(senalada);
    useEffect(() => { props.current = { onPieza, onSobre, onLista }; });
    useEffect(() => { porSenalar.current = senalada; vivo.current?.senala(senalada); }, [senalada]);
    useEffect(() => { if (acciona) vivo.current?.acciona(acciona.pieza); }, [acciona]);

    useEffect(() => {
        const c = caja.current;
        if (!c || document.documentElement.hasAttribute("data-ventana")) return;
        let terminado = false, limpiar = () => undefined as void;

        const montar = async () => {
            const { abrirLugar, cerrarLugar, decir, maquetasVivas } = await import("./cliente");
            if (terminado || !maquetasVivas()) return;
            const lienzo = document.createElement("canvas"), etiqueta = document.createElement("span");
            lienzo.className = "mq-lienzo"; etiqueta.className = "mq-etiqueta"; etiqueta.hidden = true;
            let nombres = new Map<string, string>(), actual: string | null = null, visible = true, girada = false, pendiente = 0, entregar: ((d: ArrayBuffer | null) => void) | null = null;
            const limpiezas: (() => void)[] = [];
            const quitar = () => { entregar?.(null); entregar = null; for (const f of limpiezas.splice(0)) f(); lienzo.remove(); etiqueta.remove(); delete c.dataset.viva; vivo.current = null; };
            const alMensaje = (m: DelBarrio) => {
                if (terminado) return;
                if (m.t === "falla") { quitar(); return; } // vuelve la lámina
                if (m.t === "lista") {
                    nombres = new Map(m.piezas.map((p) => [p.id, p.toca])); requestAnimationFrame(() => { c.dataset.viva = ""; });
                    const { piezas, triangulos } = m;
                    props.current.onLista?.({ piezas, triangulos, exportar: () => new Promise((listo) => { entregar?.(null); entregar = listo; decir({ t: "exporta", id: m.id }); }) });
                }
                if (m.t === "glb") { entregar?.(m.datos); entregar = null; }
                if (m.t === "accion") { anotar("3d", `${nombre}:${m.pieza}`); lienzo.dataset.ultima = m.pieza; props.current.onPieza?.(m.pieza, m.activa); }
                if (m.t === "sobre") {
                    if (m.pieza !== actual) { actual = m.pieza; lienzo.dataset.pieza = m.pieza ?? ""; props.current.onSobre?.(m.pieza); etiqueta.hidden = !m.pieza; if (m.pieza) etiqueta.textContent = nombres.get(m.pieza) ?? ""; }
                    if (m.pieza) etiqueta.style.translate = `clamp(0px, ${m.x}px - 50%, ${c.offsetWidth}px - 100%) ${m.y - 46}px`;
                }
            };
            const id = abrirLugar(alMensaje);
            if (id === null) return;
            c.append(lienzo, etiqueta);
            const fuera = lienzo.transferControlToOffscreen();
            const medir = () => { const { ancho, alto, dpr } = medida(c); return { ancho, alto, dpr }; };
            decir({ t: "monta", id, nombre, lienzo: fuera, ...medir() }, [fuera]);
            vivo.current = { senala: (pieza) => decir({ t: "senala", id, pieza }), acciona: (pieza) => decir({ t: "acciona", id, pieza }) };
            if (porSenalar.current) vivo.current.senala(porSenalar.current);

            // Bajar por la página la gira un poco: se ve que es un volumen y no una foto.
            // Cuenta lo recorrido de su sección, no de ella: mientras acompaña el texto está quieta en la pantalla.
            const tramo = c.closest("section") ?? c;
            const avance = () => { pendiente = 0; if (!visible) return; const b = tramo.getBoundingClientRect(); decir({ t: "avance", id, v: 1 - (2 * b.bottom) / (innerHeight + b.height) }); };
            const alBajar = () => { pendiente ||= requestAnimationFrame(avance); };
            addEventListener("scroll", alBajar, { passive: true }); avance();
            limpiezas.push(() => { removeEventListener("scroll", alBajar); cancelAnimationFrame(pendiente); });

            const ojo = new IntersectionObserver((es) => { visible = es[es.length - 1].isIntersecting; decir({ t: "ve", id, si: visible }); if (visible) avance(); });
            ojo.observe(c); limpiezas.push(() => ojo.disconnect());
            let rt = 0;
            const tam = new ResizeObserver(() => { clearTimeout(rt); rt = window.setTimeout(() => decir({ t: "medida", id, ...medir() }), 120); });
            tam.observe(c); limpiezas.push(() => { tam.disconnect(); clearTimeout(rt); });

            const fueraDe = () => { decir({ t: "cursor", id, punto: null }); };
            const enGesto = escucharGestos(lienzo, {
                puede: () => "viva" in c.dataset,
                alEntrar: (dentro) => { if (!dentro) fueraDe(); },
                alAgarrar: fueraDe,
                alGirar: (dx, dy) => { if (!girada) { girada = true; anotar("3d", `${nombre}:girar`); } decir({ t: "gira", id, dx, dy }); },
                alSoltar: () => decir({ t: "suelta", id }),
                alTocar: (x, y, dedo) => decir({ t: "toque", id, x, y, dedo }),
            });
            const alMover = (e: PointerEvent) => { if (e.pointerType === "touch" || enGesto()) return; const b = lienzo.getBoundingClientRect(); decir({ t: "cursor", id, punto: [e.clientX - b.left, e.clientY - b.top] }); };
            lienzo.addEventListener("pointermove", alMover, { passive: true });
            limpiezas.push(() => cerrarLugar(id));
            limpiar = quitar;
        };
        // Se arma antes de que llegue a la pantalla, y nunca durante la carga de la página.
        const cerca = new IntersectionObserver((es) => {
            if (!es.some((e) => e.isIntersecting)) return;
            cerca.disconnect();
            const ya = () => { if (!terminado) void montar(); };
            if (document.readyState === "complete") { if ("requestIdleCallback" in window) requestIdleCallback(ya, { timeout: 700 }); else setTimeout(ya, 120); }
            else addEventListener("load", () => setTimeout(ya, 300), { once: true });
        }, { rootMargin: "60% 0px" });
        cerca.observe(c);
        return () => { terminado = true; cerca.disconnect(); limpiar(); };
    }, [nombre]);

    const [w, h] = TAMANO[nombre];
    return (
        <div ref={caja} className={`mq ${className}`} data-maqueta={nombre} aria-hidden="true" style={{ aspectRatio: `${w} / ${h}` }}>
            <Lamina nombre={nombre} sizes={sizes} urgente={urgente} />
        </div>
    );
}
