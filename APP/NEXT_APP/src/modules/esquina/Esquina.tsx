"use client";

import { useEffect, useRef, type RefObject } from "react";
import { useMateria } from "@/modules/materia/Materia";
import type { Nube } from "@/modules/materia/figuras";
import { MOVIMIENTO, sinMovimiento } from "@/lib/movimiento";
import { esDeNoche } from "@/lib/sol";
import { TEMPORADAS, type Temporada } from "@/modules/temporadas/calendario";
import type { AlTrabajador, Aspecto, DelTrabajador, Silueta, Zona } from "./protocolo";
import "./esquina.css";

/** Tiempo que la materia tarda en llegar a la silueta antes de que aparezca la maqueta. */
const VUELO_MS = 1100;
/** Un local se elige si el cursor se queda sobre él este tiempo (al cruzar la maqueta no salta de pestaña en pestaña). */
const PAUSA_CURSOR_MS = 90;

interface Props {
    /** El ancla del héroe (#ancla-marca): la maqueta ocupa exactamente su caja. */
    ancla: RefObject<HTMLDivElement | null>;
    sel: number;
    /** Índice de la tecnología que la materia dibuja ahora (-1: ninguna). */
    logo: number;
    onElegir: (k: number) => void;
    /** true mientras la esquina es la figura del héroe (la materia ya no dibuja el sitio, el panel ni el QR). */
    onActiva: (v: boolean) => void;
}

/** Sin maqueta: reloj, ahorro de datos, sin OffscreenCanvas, o dentro de una ventana del modo escritorio. */
function puede(): boolean {
    if (typeof OffscreenCanvas === "undefined" || !("transferControlToOffscreen" in HTMLCanvasElement.prototype)) return false;
    if (matchMedia("(max-width: 299px)").matches || document.documentElement.hasAttribute("data-ventana")) return false;
    return !(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
}

function aspecto(): Aspecto {
    const h = document.documentElement, t = h.dataset.temporada;
    return { noche: esDeNoche(new Date()), tema: h.dataset.tema === "claro" ? "claro" : "oscuro", temporada: t && t in TEMPORADAS ? (t as Temporada) : null };
}

/** Lo que mide el ancla en pantalla (con el zoom de las pantallas grandes) y la densidad de píxeles que conviene. */
function medida(e: HTMLElement) {
    const z = (e as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom ?? 1;
    const ancho = Math.max(1, Math.round(e.offsetWidth * z)), alto = Math.max(1, Math.round(e.offsetHeight * z)), movil = innerWidth < 820;
    const dpr = Math.min(devicePixelRatio || 1, movil ? 1.25 : 1.5, Math.sqrt(4.2e6 / (ancho * alto)));
    return { ancho, alto, dpr, paso: movil ? 6 : 5 };
}

/** La silueta en orden al azar: si hay más puntos que partículas, las que hay se reparten por toda la maqueta. */
function nubeDe(s: Silueta): Nube {
    const orden = Array.from({ length: s.n }, (_, i) => i);
    for (let i = s.n - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; const t = orden[i]; orden[i] = orden[j]; orden[j] = t; }
    const x = new Float32Array(s.n), y = new Float32Array(s.n), marca = new Uint8Array(s.n);
    for (let q = 0; q < s.n; q++) { const i = orden[q]; x[q] = s.x[i]; y[q] = s.y[i]; marca[q] = s.marca[i]; }
    return { x, y, marca, n: s.n };
}

/** Punto dentro de un polígono convexo (en cualquier sentido de giro). */
function dentro(px: number, py: number, p: number[]): boolean {
    let signo = 0;
    for (let i = 0, n = p.length / 2; i < n; i++) {
        const ax = p[i * 2], ay = p[i * 2 + 1], bx = p[((i + 1) % n) * 2], by = p[((i + 1) % n) * 2 + 1];
        const c = Math.sign((bx - ax) * (py - ay) - (by - ay) * (px - ax));
        if (c && signo && c !== signo) return false;
        if (c) signo = c;
    }
    return true;
}

/**
 * La esquina 3D del héroe. La materia arranca como siempre; cuando la maqueta tiene su primer cuadro (en un Worker), las
 * partículas vuelan a su silueta y la maqueta aparece encima mientras ellas se apagan. Al señalar una tecnología la
 * maqueta se desvanece y la materia dibuja el logo; después vuelve. Sin WebGL2 en un Worker, todo sigue como antes.
 * Diseño: docs/superpowers/specs/2026-12-19-esquina-en-la-portada-design.md.
 */
export function Esquina({ ancla, sel, logo, onElegir, onActiva }: Props) {
    const motor = useMateria();
    const vivo = useRef<{ lienzo: HTMLCanvasElement; decir: (m: AlTrabajador) => void; lista: () => boolean; mostrar: () => void; ocultar: () => void } | null>(null);
    const props = useRef({ sel, logo, onElegir, onActiva });
    useEffect(() => { props.current = { sel, logo, onElegir, onActiva }; });

    useEffect(() => {
        const a = ancla.current;
        if (!motor || !a || !puede()) return;
        let trabajador: Worker | null = null, lienzo: HTMLCanvasElement | null = null, nube: Nube | null = null, zonas: Zona[] = [];
        let espera = 0, cursor = 0, visible = false, terminado = false, aspectoActual = aspecto();
        const limpiezas: (() => void)[] = [];

        const anima = () => !sinMovimiento();
        /** Lo que se mueve solo se dibuja si se ve: héroe en pantalla, pestaña activa y la maqueta a la vista (ni en el vuelo ni tras un logo). */
        const animaAhora = () => anima() && visible && !document.hidden && lienzo?.dataset.estado === "lista";
        const decir = (m: AlTrabajador, transferir: Transferable[] = []) => trabajador?.postMessage(m, transferir);
        const avisarAnima = () => {
            if (!lienzo) return;
            lienzo.dataset.anima = anima() ? "1" : "0";
            decir({ t: "anima", si: animaAhora() });
        };
        const publicarAspecto = (x: Aspecto) => {
            if (!lienzo) return;
            if (x.noche) lienzo.dataset.noche = ""; else delete lienzo.dataset.noche;
            lienzo.dataset.temporada = x.temporada ?? "";
        };
        const estado = (e: "cargando" | "lista" | "oculta") => { if (lienzo) { lienzo.dataset.estado = e; avisarAnima(); } };
        const mostrar = () => {
            clearTimeout(espera);
            if (!nube || terminado) return;
            // Sin movimiento no hay vuelo: la materia se apaga de una vez y la maqueta aparece, sin redibujar la nube.
            if (sinMovimiento()) { estado("lista"); motor.velar(true); return; }
            motor.figuraDesdeNube(nube);
            espera = window.setTimeout(() => {
                if (terminado) return;
                if (props.current.logo >= 0) { ocultar(); return; } // un logo llegó durante el vuelo: se queda oculta hasta que se vaya
                estado("lista"); motor.velar(true);
            }, VUELO_MS);
        };
        const ocultar = () => { clearTimeout(espera); estado("oculta"); motor.velar(false); };

        /** Algo salió mal (sin WebGL2, contexto perdido): vuelve la materia de siempre y no se reintenta en esta visita. */
        const caer = () => {
            if (terminado) return;
            terminado = true; clearTimeout(espera);
            trabajador?.terminate(); trabajador = null; lienzo?.remove(); lienzo = null; vivo.current = null;
            for (const f of limpiezas) f();
            motor.velar(false); props.current.onActiva(false);
        };

        const arrancar = () => {
            if (terminado || trabajador) return;
            lienzo = document.createElement("canvas");
            lienzo.className = "esquina"; lienzo.setAttribute("aria-hidden", "true"); lienzo.dataset.sel = String(props.current.sel);
            estado("cargando"); publicarAspecto(aspectoActual);
            a.append(lienzo);
            let fuera: OffscreenCanvas;
            try {
                fuera = lienzo.transferControlToOffscreen();
                trabajador = new Worker(new URL("./esquina.worker.ts", import.meta.url), { type: "module" });
            } catch { caer(); return; }
            trabajador.onerror = () => caer();
            trabajador.onmessage = (ev: MessageEvent<DelTrabajador>) => {
                const m = ev.data;
                if (m.t === "falla") { caer(); return; }
                if (m.t === "sel") { if (lienzo) lienzo.dataset.sel = String(m.k); return; }
                nube = nubeDe(m.silueta); zonas = m.zonas;
                (window as unknown as { __esquina?: { zonas: Zona[] } }).__esquina = { zonas };
                if (m.t === "lista") {
                    props.current.onActiva(true);
                    if (props.current.logo < 0) mostrar(); else ocultar();
                }
                // Con otra medida solo cambia la nube guardada: la materia está velada y la usará en el próximo vuelo.
            };
            const m = medida(a);
            vivo.current = { lienzo, decir, lista: () => nube !== null, mostrar, ocultar };
            lienzo.dataset.anima = anima() ? "1" : "0";
            decir({ t: "iniciar", lienzo: fuera, ...m, ...aspectoActual, modesto: modesto(), sel: props.current.sel, anima: animaAhora() }, [fuera]);
        };

        // Arranca con el héroe a la vista; después la vista solo decide si lo que se mueve puede moverse.
        const io = new IntersectionObserver((es) => { visible = es[es.length - 1].isIntersecting; if (visible) arrancar(); avisarAnima(); });
        io.observe(a); limpiezas.push(() => io.disconnect());

        // Se vuelve a medir si cambia el tamaño, el zoom de las pantallas grandes (cambia con la ventana, no con el ancla) o la
        // densidad de píxeles (la ventana pasó a otro monitor o cambió el zoom del navegador).
        let rt = 0, densidad: MediaQueryList | null = null;
        const remedir = () => { clearTimeout(rt); rt = window.setTimeout(() => { if (trabajador) decir({ t: "medida", ...medida(a) }); }, 150); };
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
        const reloj = window.setInterval(alAspecto, 60_000);
        limpiezas.push(() => { mo.disconnect(); clearInterval(reloj); });

        const menos = matchMedia("(prefers-reduced-motion: reduce)");
        addEventListener(MOVIMIENTO, avisarAnima); document.addEventListener("visibilitychange", avisarAnima); menos.addEventListener("change", avisarAnima);
        limpiezas.push(() => {
            removeEventListener(MOVIMIENTO, avisarAnima); document.removeEventListener("visibilitychange", avisarAnima);
            menos.removeEventListener("change", avisarAnima);
        });

        // Pasar el cursor (o tocar) un local elige su pestaña.
        const local = (e: PointerEvent | MouseEvent) => {
            if (!lienzo || lienzo.dataset.estado !== "lista") return -1;
            const b = lienzo.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
            return zonas.find((z) => dentro(x, y, z.puntos))?.servicio ?? -1;
        };
        const alMover = (e: PointerEvent) => {
            if (e.pointerType === "touch" || !lienzo) return;
            const k = local(e);
            lienzo.style.cursor = k >= 0 ? "pointer" : "";
            clearTimeout(cursor);
            if (k >= 0 && k !== props.current.sel) cursor = window.setTimeout(() => props.current.onElegir(k), PAUSA_CURSOR_MS);
        };
        const alSalir = () => { clearTimeout(cursor); if (lienzo) lienzo.style.cursor = ""; };
        const alClic = (e: MouseEvent) => { const k = local(e); if (k >= 0) props.current.onElegir(k); };
        a.addEventListener("pointermove", alMover); a.addEventListener("pointerleave", alSalir); a.addEventListener("click", alClic);
        limpiezas.push(() => { clearTimeout(cursor); a.removeEventListener("pointermove", alMover); a.removeEventListener("pointerleave", alSalir); a.removeEventListener("click", alClic); });

        return () => {
            terminado = true; clearTimeout(espera);
            for (const f of limpiezas) f();
            trabajador?.terminate(); lienzo?.remove(); vivo.current = null;
            delete (window as unknown as { __esquina?: unknown }).__esquina;
            motor.velar(false); props.current.onActiva(false);
        };
    }, [motor, ancla]);

    // La pestaña elegida enciende su local.
    useEffect(() => { vivo.current?.decir({ t: "sel", k: sel }); }, [sel]);

    // Una tecnología señalada: la maqueta se desvanece y la materia dibuja el logo; al terminar, vuelve.
    useEffect(() => {
        const v = vivo.current;
        if (!v || !v.lista()) return; // la maqueta aún no tiene su primer cuadro
        if (logo >= 0) v.ocultar(); else if (v.lienzo.dataset.estado === "oculta") v.mostrar();
    }, [logo]);

    return null;
}

function modesto(): boolean {
    const nav = navigator as Navigator & { deviceMemory?: number };
    return (nav.hardwareConcurrency || 8) <= 4 || (nav.deviceMemory ?? 8) <= 4;
}
