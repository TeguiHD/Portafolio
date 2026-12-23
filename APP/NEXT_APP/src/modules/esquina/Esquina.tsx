"use client";

import { useEffect, useRef, type RefObject } from "react";
import { FIGURAS, nubeDeFigura, type Dibujo } from "@/modules/materia/figuras";
import { cambiarTema } from "@/modules/esqueleto/tema";
import { MOVIMIENTO, sinMovimiento } from "@/lib/movimiento";
import { COSAS, cosa, crearTrabajador, medida, modesto, puede, vestido } from "./equipo";
import { escucharGestos } from "./gestos";
import { marca } from "./marca";
import type { AlTrabajador, Aspecto, DelTrabajador, Zona } from "./protocolo";
import "./esquina.css";

/** Un local se elige si el cursor se queda sobre él este tiempo (al cruzar la maqueta no salta de pestaña en pestaña). */
const PAUSA_CURSOR_MS = 90;
/** Con la maqueta ya quieta, gira un poco por su cuenta para mostrar que se puede girar. */
const SALUDO_MS = 900;
/** Lo que dura a la vista la cuenta de cosas tocadas. */
const CUENTA_MS = 2600;

interface Props {
    /** El escenario del héroe: la maqueta lo llena entero, encima de su lámina. */
    ancla: RefObject<HTMLDivElement | null>;
    sel: number;
    onElegir: (k: number) => void;
    /** Sube cada vez que se pulsa una pestaña: la cámara entra a ese local, o vuelve si ya estaba en él. */
    golpe: number;
}

/** Una flecha que da la vuelta, dibujada a mano alzada. */
const PISTA = '<svg viewBox="0 0 44 26" width="44" height="26"><path d="M3 9c5 13 30 16 38 3M34 8l7.4 3.4L39 19"/></svg>';

/**
 * La esquina 3D del héroe. La página parte con su lámina (una imagen, de día o de noche); cuando la maqueta tiene su primer
 * cuadro (en un Worker), aparece encima en la misma posición. Sin WebGL2 en un Worker queda la lámina.
 *
 * Se gira arrastrándola (en táctil, deslizando hacia el lado: hacia arriba y abajo sigue moviendo la página). Cada cosa responde
 * a su manera al tocarla (el toldo se recoge, el taller se abre) y una fachada libre acerca la cámara a ese local; con teclado se
 * entra desde las pestañas y se sale con Escape o con el botón. El farol trae la noche a la esquina y al sitio entero: oscuro es
 * noche y claro es día. Un botón la deshace en partículas que forman lo que hace el local elegido (y después los otros, y la marca);
 * quien toca las once ve lo mismo sin pedirlo. Con «menos movimiento» todo pasa a
 * su posición final, sin animar. El lienzo es un adorno (aria-hidden): la versión con un botón por cosa está en /3d.
 */
export function Esquina({ ancla, sel, golpe, onElegir }: Props) {
    const vivo = useRef<{ decir: (m: AlTrabajador) => void; golpear: () => void } | null>(null);
    const props = useRef({ sel, onElegir });
    useEffect(() => { props.current = { sel, onElegir }; });

    useEffect(() => {
        const a = ancla.current;
        // En una ventana del modo escritorio queda la lámina.
        if (!a || !puede() || document.documentElement.hasAttribute("data-ventana")) return;
        let trabajador: ReturnType<typeof crearTrabajador> | null = null, lienzo: HTMLCanvasElement | null = null, pista: HTMLElement | null = null, salida: HTMLButtonElement | null = null, soplo: HTMLButtonElement | null = null;
        let cursor = 0, saludo = 0, cuenta = 0, soplos = 0, desde = 0, saludada = false, visible = false, terminado = false, dentro = false, enfoque = -1;
        const aspecto = (): Aspecto => { const v = vestido(); return { noche: v.tema === "oscuro", ...v }; };
        let aspectoActual = aspecto();
        const tocadas = new Set<string>();
        let ultimoToque: { clientX: number; clientY: number } | null = null;
        const limpiezas: (() => void)[] = [];

        const anima = () => !sinMovimiento();
        /** Lo que se mueve solo se dibuja si se ve: héroe en pantalla, pestaña activa y la maqueta a la vista. */
        const animaAhora = () => anima() && visible && !document.hidden && lienzo?.dataset.estado === "lista";
        const decir = (m: AlTrabajador, transferir: Transferable[] = []) => trabajador?.decir(m, transferir);
        const avisarAnima = () => {
            if (!lienzo) return;
            lienzo.dataset.anima = anima() ? "1" : "0";
            if (soplo) soplo.hidden = !anima();
            decir({ t: "anima", si: animaAhora() });
        };
        const publicarAspecto = (x: Aspecto) => {
            if (!lienzo) return;
            if (x.noche) lienzo.dataset.noche = ""; else delete lienzo.dataset.noche;
            lienzo.dataset.temporada = x.temporada ?? "";
        };
        const estado = (e: "cargando" | "lista") => { if (lienzo) { lienzo.dataset.estado = e; avisarAnima(); } };

        /** Ya la descubrió: sobran el saludo y la invitación. */
        const descubierta = () => { clearTimeout(saludo); saludada = true; if (!tocadas.size) pista?.setAttribute("data-vista", ""); };
        /** Se deshace en partículas que forman esa figura, y a los pocos segundos vuelve a armarse sola. */
        const deshacer = (dibujo: Dibujo) => {
            if (!lienzo || !animaAhora()) return;
            const adentro = enfoque >= 0; if (adentro) decir({ t: "enfoca", k: -1 });
            const m = medida(lienzo), lado = Math.round(Math.min(m.ancho, m.alto) * 0.84), { x, y, marca: acento, n } = nubeDeFigura(dibujo, lado, Math.max(2, Math.round(lado / 220)));
            clearTimeout(cuenta); cuenta = window.setTimeout(() => decir({ t: "estalla", destino: { x, y, marca: acento, n } }), adentro ? 1000 : 0);
        };
        const soplar = () => { descubierta(); if (!soplos) desde = props.current.sel; const k = soplos++ % 4; deshacer(k === 3 ? marca : FIGURAS[(desde + k) % 3]!); };
        /** Cuántas cosas lleva tocadas, un rato en el rincón. Con las once, la esquina se deshace en la marca y vuelve a armarse. */
        const contar = (id: string) => {
            const antes = tocadas.size; tocadas.add(cosa(id));
            if (!lienzo || !pista || tocadas.size === antes) return;
            lienzo.dataset.tocadas = String(tocadas.size);
            const todas = tocadas.size === COSAS.length;
            pista.innerHTML = todas ? '<b>Las 11.</b><br><a href="/3d" tabindex="-1">Mira cómo se hizo</a>' : `<b>${tocadas.size}</b> de ${COSAS.length}<span> cosas</span>`;
            pista.removeAttribute("data-vista"); clearTimeout(cuenta);
            if (!todas) { cuenta = window.setTimeout(() => pista?.setAttribute("data-vista", ""), CUENTA_MS); return; }
            cuenta = window.setTimeout(() => deshacer(marca), CUENTA_MS);
        };
        const volver = () => { if (enfoque >= 0) decir({ t: "enfoca", k: -1 }); };
        /** La cámara entró a un local (k) o volvió a la esquina completa (−1). */
        const alEnfocar = (k: number) => {
            enfoque = k; if (!lienzo || !salida) return;
            lienzo.dataset.enfoque = String(k); clearTimeout(cursor);
            // El botón que se va no puede llevarse el foco del teclado.
            if (k < 0 && document.activeElement === salida) document.getElementById(`elige-${props.current.sel}`)?.focus();
            salida.hidden = k < 0;
            if (k >= 0) { descubierta(); props.current.onElegir(k); }
        };

        /** Algo salió mal (sin WebGL2, contexto perdido): queda la lámina y no se reintenta en esta visita. */
        const caer = () => {
            if (terminado) return;
            terminado = true; clearTimeout(saludo); clearTimeout(cuenta);
            trabajador?.cerrar(); trabajador = null; lienzo?.remove(); lienzo = null; pista?.remove(); salida?.remove(); soplo?.remove(); vivo.current = null; delete a.dataset.viva;
            for (const f of limpiezas) f();
        };

        const arrancar = () => {
            if (terminado || trabajador) return;
            lienzo = document.createElement("canvas");
            lienzo.className = "esquina"; lienzo.setAttribute("aria-hidden", "true"); lienzo.dataset.sel = String(props.current.sel);
            lienzo.dataset.fase = "solida"; lienzo.dataset.giro = "0"; lienzo.dataset.enfoque = "-1"; lienzo.dataset.tocadas = "0";
            estado("cargando"); publicarAspecto(aspectoActual);
            pista = document.createElement("p");
            pista.className = "esquina-pista"; pista.setAttribute("aria-hidden", "true");
            pista.innerHTML = `${PISTA}Gírala y toca<br>sus cosas`;
            salida = document.createElement("button");
            salida.type = "button"; salida.className = "esquina-salida"; salida.textContent = "Ver toda la esquina"; salida.hidden = true;
            salida.addEventListener("click", volver);
            soplo = document.createElement("button");
            soplo.type = "button"; soplo.className = "esquina-soplo"; soplo.hidden = !anima(); soplo.innerHTML = "Deshacer<br>en partículas";
            soplo.addEventListener("click", soplar);
            a.append(lienzo, pista, soplo, salida);
            escucharLienzo(lienzo);
            const alMensaje = (m: DelTrabajador) => {
                if (m.t === "falla") { caer(); return; }
                if (m.t === "sel") { if (lienzo) lienzo.dataset.sel = String(m.k); return; }
                if (m.t === "fase") { if (lienzo) lienzo.dataset.fase = m.fase; return; }
                if (m.t === "sobre") { alSobre(m.k, m.id); return; }
                if (m.t === "accion") { if (m.k >= 0 && enfoque < 0) props.current.onElegir(m.k); contar(m.id); return; }
                if (m.t === "enfoque") { alEnfocar(m.k); return; }
                if (m.t === "hora") {
                    // El farol: cae la noche en la esquina y en el sitio, desde donde está la luz.
                    aspectoActual = { ...aspectoActual, noche: m.noche, tema: m.noche ? "oscuro" : "claro" }; publicarAspecto(aspectoActual);
                    if (m.noche !== (vestido().tema === "oscuro")) cambiarTema(ultimoToque ?? undefined);
                    return;
                }
                if (m.t !== "lista" && m.t !== "medida") return;
                (window as unknown as { __esquina?: { zonas: Zona[] } }).__esquina = { zonas: m.zonas };
                if (m.t !== "lista") return;
                estado("lista"); a.dataset.viva = "";
                saludo = window.setTimeout(() => { if (!saludada && animaAhora()) { saludada = true; decir({ t: "saluda" }); } }, SALUDO_MS);
            };
            try { trabajador = crearTrabajador(lienzo, alMensaje); } catch { caer(); return; }
            const { fuera } = trabajador;
            const m = medida(lienzo);
            vivo.current = { decir, golpear: () => { if (aMano()) decir({ t: "enfoca", k: enfoque === props.current.sel ? -1 : props.current.sel }); } };
            lienzo.dataset.anima = anima() ? "1" : "0";
            decir({ t: "iniciar", lienzo: fuera, ...m, ...aspectoActual, modesto: modesto(), sel: props.current.sel, anima: animaAhora() }, [fuera]);
        };

        // Arranca con el héroe a la vista; después la vista solo decide si lo que se mueve puede moverse.
        // Cuando la página ya cargó: armar la escena no compite con lo que hay que leer.
        const enCalma = () => { if ("requestIdleCallback" in window) requestIdleCallback(arrancar, { timeout: 900 }); else setTimeout(arrancar, 200); };
        const io = new IntersectionObserver((es) => {
            visible = es[es.length - 1].isIntersecting;
            if (visible && !trabajador) { if (document.readyState === "complete") enCalma(); else addEventListener("load", enCalma, { once: true }); }
            avisarAnima(); if (!visible) volver();
        });
        io.observe(a); limpiezas.push(() => { io.disconnect(); removeEventListener("load", enCalma); });

        // Se vuelve a medir si cambia el tamaño, el zoom de las pantallas grandes (cambia con la ventana, no con el ancla) o la
        // densidad de píxeles (la ventana pasó a otro monitor o cambió el zoom del navegador).
        let rt = 0, densidad: MediaQueryList | null = null;
        const remedir = () => { clearTimeout(rt); rt = window.setTimeout(() => { if (trabajador && lienzo) decir({ t: "medida", ...medida(lienzo) }); }, 150); };
        const alDensidad = () => { remedir(); vigilarDensidad(); };
        const vigilarDensidad = () => {
            densidad?.removeEventListener("change", alDensidad);
            densidad = matchMedia(`(resolution: ${devicePixelRatio}dppx)`); densidad.addEventListener("change", alDensidad);
        };
        vigilarDensidad();
        const ro = new ResizeObserver(remedir);
        ro.observe(a); addEventListener("resize", remedir);
        limpiezas.push(() => { ro.disconnect(); removeEventListener("resize", remedir); densidad?.removeEventListener("change", alDensidad); clearTimeout(rt); });

        const alAspecto = () => {
            const x = aspecto();
            if (x.noche === aspectoActual.noche && x.tema === aspectoActual.tema && x.temporada === aspectoActual.temporada) return;
            aspectoActual = x; publicarAspecto(x); decir({ t: "aspecto", ...x });
        };
        const mo = new MutationObserver(alAspecto);
        mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-tema", "data-temporada"] });
        limpiezas.push(() => mo.disconnect());

        const menos = matchMedia("(prefers-reduced-motion: reduce)");
        addEventListener(MOVIMIENTO, avisarAnima); document.addEventListener("visibilitychange", avisarAnima); menos.addEventListener("change", avisarAnima);
        limpiezas.push(() => {
            removeEventListener(MOVIMIENTO, avisarAnima); document.removeEventListener("visibilitychange", avisarAnima);
            menos.removeEventListener("change", avisarAnima);
        });

        // Pasar el cursor por un local lo levanta y elige su pestaña. Qué hay debajo lo dice el Worker, que sabe qué tapa a qué.
        const alSobre = (k: number, id: string | null) => {
            if (!lienzo) return;
            lienzo.dataset.local = String(k); if (id) lienzo.dataset.cosa = cosa(id); else delete lienzo.dataset.cosa;
            clearTimeout(cursor);
            if (k >= 0 && dentro && enfoque < 0 && k !== props.current.sel) cursor = window.setTimeout(() => props.current.onElegir(k), PAUSA_CURSOR_MS);
        };
        const aMano = () => lienzo?.dataset.estado === "lista";

        // La maqueta se inclina hacia el cursor en todo el héroe, no solo encima de ella.
        const heroe = a.closest("section") ?? a;
        let enGesto = () => false;
        const alMover = (e: PointerEvent) => {
            if (e.pointerType === "touch" || enGesto() || !aMano()) return;
            const b = lienzo!.getBoundingClientRect(), eje = (v: number) => Math.max(-1, Math.min(1, v));
            decir({ t: "cursor", punto: dentro ? [e.clientX - b.left, e.clientY - b.top] : null, nx: eje((e.clientX - b.left) / b.width * 2 - 1), ny: eje((e.clientY - b.top) / b.height * 2 - 1) });
        };
        const alSalir = () => { if (!enGesto()) decir({ t: "cursor", punto: null, nx: 0, ny: 0 }); };
        heroe.addEventListener("pointermove", alMover as EventListener, { passive: true }); heroe.addEventListener("pointerleave", alSalir);
        limpiezas.push(() => { clearTimeout(cursor); heroe.removeEventListener("pointermove", alMover as EventListener); heroe.removeEventListener("pointerleave", alSalir); });

        const escucharLienzo = (c: HTMLCanvasElement) => {
            enGesto = escucharGestos(c, {
                puede: aMano,
                alEntrar(v) { dentro = v; if (!v) clearTimeout(cursor); },
                alAgarrar() { clearTimeout(cursor); descubierta(); decir({ t: "cursor", punto: null, nx: 0, ny: 0 }); },
                alGirar: (dx, dy) => decir({ t: "gira", dx, dy }),
                alSoltar: () => decir({ t: "suelta" }),
                alTocar(x, y, dedo) { descubierta(); const b = c.getBoundingClientRect(); ultimoToque = { clientX: b.left + x, clientY: b.top + y }; decir({ t: "toque", x, y, dedo }); },
            });
        };
        const alEscapar = (e: KeyboardEvent) => { if (e.key === "Escape" && enfoque >= 0 && !e.defaultPrevented) volver(); };
        document.addEventListener("keydown", alEscapar); limpiezas.push(() => document.removeEventListener("keydown", alEscapar));

        return () => {
            terminado = true; clearTimeout(saludo); clearTimeout(cuenta);
            for (const f of limpiezas) f();
            trabajador?.cerrar(); lienzo?.remove(); pista?.remove(); salida?.remove(); soplo?.remove(); vivo.current = null; delete a.dataset.viva;
            delete (window as unknown as { __esquina?: unknown }).__esquina;
        };
    }, [ancla]);

    // La pestaña elegida enciende su local; pulsarla, además, acerca la cámara a él.
    useEffect(() => { vivo.current?.decir({ t: "sel", k: sel }); }, [sel]);
    useEffect(() => { if (golpe) vivo.current?.golpear(); }, [golpe]);

    return null;
}
