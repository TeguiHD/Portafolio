"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { DelBarrio } from "@/modules/barrio/protocolo";
import { medida, vestido } from "@/modules/esquina/equipo";
import { escucharGestos } from "@/modules/esquina/gestos";
import { MOVIMIENTO, sinMovimiento } from "@/lib/movimiento";
import { anotar } from "@/modules/medidas/medir";
import { donde } from "./bajar";
import { MAPA, hora, reloj, type Acto } from "./guion";
import { ANCHOS, srcset } from "./laminas";
import { Ruta, type Guia } from "./Ruta";
import "./historia.css";

const RAMOS = [{ nombre: "Girasoles", el: "el ramo de girasoles", lamina: "" }, { nombre: "Rosas", el: "el ramo de rosas", lamina: "-rosas" }, { nombre: "Lirios", el: "el ramo de lirios", lamina: "-lirios" }] as const;

/** Lo que se ve de un paso donde no hay 3D. La hora de los cinco primeros es la del cuento; la del último, la del tema. */
function Laminas({ paso, ramo }: { paso: number; ramo: number }) {
    return (paso === 0 ? [["", ""]] : paso < 5 ? [[RAMOS[ramo]!.lamina, ""]] : [["-dia", "hi-dia"], ["-noche", "hi-noche"]]).map(([sufijo, clase]) => (
        <picture key={clase} className={`hi-lamina ${clase}`}>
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
    const [ramo, setRamo] = useState(0), elegido = useRef(ramo), avisar = useRef<((v: number) => void) | null>(null), repetir = useRef<((cual: Acto) => void) | null>(null), guia = useRef<Guia | null>(null);
    /** Con el ramo elegido, la página sigue sola hasta la florería mientras el pedido viaja. */
    const pedir = useRef(() => { anotar("historia", `pide:${RAMOS[elegido.current]!.nombre.toLowerCase()}`); guia.current?.ir(2, raiz.current && "viva" in raiz.current.dataset ? 4200 : undefined); });
    useEffect(() => { if (elegido.current !== ramo) anotar("historia", `elige:${RAMOS[ramo]!.nombre.toLowerCase()}`); elegido.current = ramo; avisar.current?.(ramo); }, [ramo]);

    useEffect(() => {
        const r = raiz.current, ol = lista.current, caja = escena.current;
        if (!r || !ol || !caja) return;
        let desmontar: (() => void) | null = null, terminado = false, cargando = false;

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
            const quitar = () => { avisar.current = repetir.current = null; for (const f of limpiezas.splice(0)) f(); lienzo.remove(); etiqueta.remove(); delete r.dataset.viva; delete r.dataset.mapa; r.style.removeProperty("--hora"); r.style.removeProperty("--alba"); for (const a of nombres) a.removeAttribute("style"); desmontar = null; };
            const alMensaje = (m: DelBarrio) => {
                if (terminado) return;
                if (m.t === "falla") quitar(); // vuelven las láminas
                // Encendida mide un poco menos (los enlaces de los lugares pasan a la escena). La diferencia queda como margen: quien va saltando a una sección de más abajo llega donde corresponde, y adentro nada se estira.
                if (m.t === "lista") requestAnimationFrame(() => {
                    const ancho = innerWidth, alto = r.offsetHeight, soltar = () => { if (innerWidth !== ancho) { r.style.removeProperty("margin-bottom"); removeEventListener("resize", soltar); } };
                    r.dataset.viva = "";
                    r.style.marginBottom = `${alto - r.offsetHeight}px`; addEventListener("resize", soltar); limpiezas.push(() => { r.style.removeProperty("margin-bottom"); removeEventListener("resize", soltar); });
                });
                // Tocar el ramo que ya estaba elegido es pedirlo.
                if (m.t === "accion") anotar("3d", `historia:${m.pieza}`);
                if (m.t === "accion" && m.pieza.startsWith("opcion:")) { const v = +m.pieza.slice(7); if (v === elegido.current) pedir.current(); else setRamo(v); }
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
            decir({ t: "historia", id, lienzo: fuera, s: donde(ol), ramo: elegido.current, ...medir() }, [fuera]);
            avisar.current = (v) => decir({ t: "ramo", id, v });
            repetir.current = (cual) => decir({ t: "acto", id, cual });

            const avanzar = () => {
                pendiente = 0; if (!visible) return;
                const s = donde(ol); if (Math.abs(s - antes) < 0.0005) return;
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

            // Quien arrastra la escena hacia arriba o abajo con el mouse, como en un teléfono, quiere pasar a la otra.
            let tira = [0, 0];
            let girada = false;
            const enGesto = escucharGestos(lienzo, {
                puede: () => "viva" in r.dataset,
                alEntrar: (dentro) => { if (!dentro) decir({ t: "cursor", id, punto: null }); },
                alAgarrar: () => { tira = [0, 0]; }, alGirar: (dx, dy) => { tira = [tira[0]! + dx, tira[1]! + dy]; if (!girada) { girada = true; anotar("3d", "historia:girar"); } decir({ t: "gira", id, dx, dy }); },
                alSoltar: () => { decir({ t: "suelta", id }); const [x, y] = tira as [number, number]; if (Math.abs(y) > 70 && Math.abs(y) > 1.6 * Math.abs(x)) guia.current?.paso(y < 0 ? 1 : -1); },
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
    /** Lo mismo que tocar la pieza en el dibujo. Solo se ve donde hay 3D. */
    const otraVez = (cual: Acto, texto: string) => <button type="button" className="hi-repite" onClick={() => repetir.current?.(cual)}>{texto}</button>;
    const paso = (i: number, hora: "noche" | "dia" | undefined, contenido: ReactNode) => (
        <li key={i} data-hora={hora} style={{ "--i": i } as CSSProperties}><Laminas paso={i} ramo={ramo} /><div className="hi-texto">{contenido}</div></li>
    );
    return (
        <section id="historia" ref={raiz} data-parada="" aria-labelledby="hi-titulo">
            <Ruta lista={lista} guia={guia} pedir={() => pedir.current()} />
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
                    <button type="button" className="boton lleno hi-pedir" onClick={() => pedir.current()}>Pedir {el}</button>
                </>)}
                {paso(2, "noche", <>
                    <h3>El pedido entra solo</h3>
                    <p>La tienda anota {el}, revisa que el pago llegó e imprime el ticket. Nadie tuvo que contestar un mensaje.</p>
                    {otraVez("pedido", "Imprimir el ticket de nuevo")}
                </>)}
                {paso(3, "dia", <>
                    <h3>Abres con una venta hecha</h3>
                    <p>A las ocho subes la cortina y el pedido ya está pagado y esperando. Solo queda armar {el}.</p>
                    {otraVez("venta", "Armarlo de nuevo")}
                </>)}
                {paso(4, "dia", <>
                    <h3>Y llega a la puerta</h3>
                    <p>Quien compró recibe {el} sin haber llamado a nadie. Y tú, mientras tanto, seguiste atendiendo tu local.</p>
                    {otraVez("puerta", "Tocar el timbre de nuevo")}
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
