"use client";

import { useEffect, useRef, type RefObject } from "react";
import { useMateria } from "@/modules/materia/Materia";
import { nubeDeFigura, type Nube } from "@/modules/materia/figuras";
import { MOVIMIENTO, sinMovimiento } from "@/lib/movimiento";
import { esDeNoche } from "@/lib/sol";
import { TEMPORADAS, type Temporada } from "@/modules/temporadas/calendario";
import { ICONOS } from "./iconos";
import type { AlTrabajador, Aspecto, DelTrabajador, Silueta, Zona } from "./protocolo";
import "./esquina.css";

/** Tiempo que la materia tarda en llegar a la silueta antes de que aparezca la maqueta. */
const VUELO_MS = 1100;
/** Un local se elige si el cursor se queda sobre él este tiempo (al cruzar la maqueta no salta de pestaña en pestaña). */
const PAUSA_CURSOR_MS = 90;
/** Lo que hay que mover para que sea un arrastre y no un clic tembloroso. */
const ARRASTRE_PX = 6;
/** Con la maqueta ya quieta, gira un poco por su cuenta para mostrar que se puede girar. */
const SALUDO_MS = 900;

interface Props {
    /** El ancla del héroe (#ancla-marca): la maqueta va dentro y se sale un poco de ella (esquina.css). */
    ancla: RefObject<HTMLDivElement | null>;
    sel: number;
    /** Índice de la tecnología que la materia dibuja ahora (-1: ninguna). */
    logo: number;
    onElegir: (k: number) => void;
    /** Sube cada vez que se pulsa una pestaña: la maqueta se deshace en la figura de ese local, igual que al tocarla. */
    golpe: number;
    /** El cursor está sobre la maqueta: mientras tanto el héroe no cambia de pestaña solo. */
    onAtento: (v: boolean) => void;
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

/** Lo que mide la maqueta en pantalla (con el zoom de las pantallas grandes) y la densidad de píxeles que conviene. */
function medida(e: HTMLElement) {
    const z = (e as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom ?? 1;
    const ancho = Math.max(1, Math.round(e.offsetWidth * z)), alto = Math.max(1, Math.round(e.offsetHeight * z)), movil = innerWidth < 820;
    const dpr = Math.min(devicePixelRatio || 1, movil ? 1.25 : 1.5, Math.sqrt(4.2e6 / (ancho * alto)));
    return { ancho, alto, dpr, paso: movil ? 6 : 5 };
}

/**
 * La silueta en orden al azar: si hay más puntos que partículas, las que hay se reparten por toda la maqueta. (dx, dy) es lo
 * que hay del centro del ancla, donde dibuja la materia, al centro del lienzo, que se sale de ella hacia arriba.
 */
function nubeDe(s: Silueta, dx: number, dy: number): Nube {
    const orden = Array.from({ length: s.n }, (_, i) => i);
    for (let i = s.n - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; const t = orden[i]; orden[i] = orden[j]; orden[j] = t; }
    const x = new Float32Array(s.n), y = new Float32Array(s.n), marca = new Uint8Array(s.n);
    for (let q = 0; q < s.n; q++) { const i = orden[q]; x[q] = s.x[i] + dx; y[q] = s.y[i] + dy; marca[q] = s.marca[i]; }
    return { x, y, marca, n: s.n };
}

/** Una flecha que da la vuelta, dibujada a mano alzada. */
const PISTA = '<svg viewBox="0 0 44 26" width="44" height="26"><path d="M3 9c5 13 30 16 38 3M34 8l7.4 3.4L39 19"/></svg>';

/**
 * La esquina 3D del héroe. La materia arranca como siempre; cuando la maqueta tiene su primer cuadro (en un Worker), las
 * partículas vuelan a su silueta y la maqueta aparece encima mientras ellas se apagan. Al señalar una tecnología la
 * maqueta se desvanece y la materia dibuja el logo; después vuelve. Sin WebGL2 en un Worker, todo sigue como antes.
 *
 * Se gira arrastrándola (en táctil, deslizando hacia el lado: hacia arriba y abajo sigue moviendo la página) y al tocarla se
 * deshace desde ese punto en partículas que forman la figura del local. Con «menos movimiento» el clic solo elige y el giro no
 * tiene inercia. Con teclado, lo mismo desde las pestañas: el lienzo es un adorno (aria-hidden).
 * Diseño: docs/superpowers/specs/2026-12-19-esquina-en-la-portada-design.md.
 */
export function Esquina({ ancla, sel, logo, golpe, onElegir, onActiva, onAtento }: Props) {
    const motor = useMateria();
    const vivo = useRef<{ lienzo: HTMLCanvasElement; decir: (m: AlTrabajador) => void; lista: () => boolean; mostrar: () => void; ocultar: () => void; golpear: () => void } | null>(null);
    const props = useRef({ sel, logo, onElegir, onActiva, onAtento });
    useEffect(() => { props.current = { sel, logo, onElegir, onActiva, onAtento }; });

    useEffect(() => {
        const a = ancla.current;
        if (!motor || !a || !puede()) return;
        let trabajador: Worker | null = null, lienzo: HTMLCanvasElement | null = null, pista: HTMLElement | null = null, nube: Nube | null = null;
        let espera = 0, cursor = 0, saludo = 0, saludada = false, visible = false, terminado = false, aspectoActual = aspecto();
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
                if (!saludada) { saludada = true; saludo = window.setTimeout(() => { if (animaAhora()) decir({ t: "saluda" }); }, SALUDO_MS); }
            }, VUELO_MS);
        };
        const ocultar = () => { clearTimeout(espera); estado("oculta"); motor.velar(false); };

        // La figura de cada local, del tamaño del lienzo; se dibuja la primera vez que hace falta.
        const figuras = new Map<string, Silueta>();
        const figura = (k: number): Silueta => {
            const m = medida(lienzo!), lado = Math.round(Math.min(m.ancho, m.alto) * 0.84), clave = `${k}-${lado}`;
            let f = figuras.get(clave);
            if (!f) { const { x, y, marca, n } = nubeDeFigura(ICONOS[k], lado, Math.max(2, Math.round(lado / 220))); f = { x, y, marca, n }; figuras.set(clave, f); }
            return f;
        };
        /** La deshace en la figura del local k, desde el punto tocado o desde el propio local. Sin movimiento no hace nada. */
        const estallar = (k: number, punto: [number, number] | null) => { if (animaAhora()) decir({ t: "estalla", k, punto, destino: figura(k) }); };
        /** Ya la descubrió: sobran la pista y el saludo. */
        const descubierta = () => { clearTimeout(saludo); saludada = true; pista?.setAttribute("data-vista", ""); };

        /** Algo salió mal (sin WebGL2, contexto perdido): vuelve la materia de siempre y no se reintenta en esta visita. */
        const caer = () => {
            if (terminado) return;
            terminado = true; clearTimeout(espera);
            trabajador?.terminate(); trabajador = null; lienzo?.remove(); lienzo = null; pista?.remove(); vivo.current = null;
            clearTimeout(saludo); props.current.onAtento(false);
            for (const f of limpiezas) f();
            motor.velar(false); props.current.onActiva(false);
        };

        const arrancar = () => {
            if (terminado || trabajador) return;
            lienzo = document.createElement("canvas");
            lienzo.className = "esquina"; lienzo.setAttribute("aria-hidden", "true"); lienzo.dataset.sel = String(props.current.sel);
            lienzo.dataset.fase = "solida"; lienzo.dataset.giro = "0";
            estado("cargando"); publicarAspecto(aspectoActual);
            pista = document.createElement("p");
            pista.className = "esquina-pista"; pista.setAttribute("aria-hidden", "true");
            pista.innerHTML = `${PISTA}${anima() ? "Gírala<br>o tócala" : "Gírala"}`;
            a.append(lienzo, pista);
            escucharLienzo(lienzo);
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
                if (m.t === "fase") { if (lienzo) lienzo.dataset.fase = m.fase; return; }
                if (m.t === "sobre") { alSobre(m.k); return; }
                if (m.t === "tocado") { const k = m.k >= 0 ? m.k : props.current.sel; props.current.onElegir(k); estallar(k, [m.x, m.y]); return; }
                const z = (a as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom ?? 1;
                nube = nubeDe(m.silueta, (lienzo!.offsetLeft + (lienzo!.offsetWidth - a.offsetWidth) / 2) * z, (lienzo!.offsetTop + (lienzo!.offsetHeight - a.offsetHeight) / 2) * z);
                (window as unknown as { __esquina?: { zonas: Zona[] } }).__esquina = { zonas: m.zonas };
                if (m.t === "lista") {
                    props.current.onActiva(true);
                    if (props.current.logo < 0) mostrar(); else ocultar();
                }
                // Con otra medida solo cambia la nube guardada: la materia está velada y la usará en el próximo vuelo.
            };
            const m = medida(lienzo);
            vivo.current = { lienzo, decir, lista: () => nube !== null, mostrar, ocultar, golpear: () => { descubierta(); estallar(props.current.sel, null); } };
            lienzo.dataset.anima = anima() ? "1" : "0";
            decir({ t: "iniciar", lienzo: fuera, ...m, ...aspectoActual, modesto: modesto(), sel: props.current.sel, anima: animaAhora() }, [fuera]);
        };

        // Arranca con el héroe a la vista; después la vista solo decide si lo que se mueve puede moverse.
        const io = new IntersectionObserver((es) => { visible = es[es.length - 1].isIntersecting; if (visible) arrancar(); avisarAnima(); });
        io.observe(a); limpiezas.push(() => io.disconnect());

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
        const reloj = window.setInterval(alAspecto, 60_000);
        limpiezas.push(() => { mo.disconnect(); clearInterval(reloj); });

        const menos = matchMedia("(prefers-reduced-motion: reduce)");
        addEventListener(MOVIMIENTO, avisarAnima); document.addEventListener("visibilitychange", avisarAnima); menos.addEventListener("change", avisarAnima);
        limpiezas.push(() => {
            removeEventListener(MOVIMIENTO, avisarAnima); document.removeEventListener("visibilitychange", avisarAnima);
            menos.removeEventListener("change", avisarAnima);
        });

        // Pasar el cursor por un local lo levanta y elige su pestaña. Qué local es lo dice el Worker, que sabe qué tapa a qué.
        let dentro = false;
        const alSobre = (k: number) => {
            if (!lienzo) return;
            lienzo.dataset.local = String(k);
            clearTimeout(cursor);
            if (k >= 0 && dentro && k !== props.current.sel) cursor = window.setTimeout(() => props.current.onElegir(k), PAUSA_CURSOR_MS);
        };
        const enLienzo = (e: PointerEvent): [number, number] => { const b = lienzo!.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
        const aMano = () => lienzo?.dataset.estado === "lista";

        // La maqueta se inclina hacia el cursor en todo el héroe, no solo encima de ella.
        const heroe = a.closest("section") ?? a;
        const alMover = (e: PointerEvent) => {
            if (e.pointerType === "touch" || gesto || !aMano()) return;
            const b = lienzo!.getBoundingClientRect(), eje = (v: number) => Math.max(-1, Math.min(1, v));
            decir({ t: "cursor", punto: dentro ? [e.clientX - b.left, e.clientY - b.top] : null, nx: eje((e.clientX - b.left) / b.width * 2 - 1), ny: eje((e.clientY - b.top) / b.height * 2 - 1) });
        };
        const alSalir = () => { if (!gesto) decir({ t: "cursor", punto: null, nx: 0, ny: 0 }); };
        heroe.addEventListener("pointermove", alMover as EventListener, { passive: true }); heroe.addEventListener("pointerleave", alSalir);
        limpiezas.push(() => { clearTimeout(cursor); heroe.removeEventListener("pointermove", alMover as EventListener); heroe.removeEventListener("pointerleave", alSalir); });

        // Arrastrar la gira; soltar sin haber movido es un toque. El puntero queda capturado: se puede salir de la maqueta al girar.
        let gesto: { id: number; x: number; y: number; gira: boolean } | null = null;
        const escucharLienzo = (c: HTMLCanvasElement) => {
            c.addEventListener("pointerenter", (e) => { if (e.pointerType !== "touch") { dentro = true; props.current.onAtento(true); } });
            c.addEventListener("pointerleave", () => { dentro = false; clearTimeout(cursor); if (!gesto) props.current.onAtento(false); });
            c.addEventListener("pointerdown", (e) => {
                if (gesto || e.button !== 0 || !e.isPrimary || !aMano()) return;
                c.setPointerCapture(e.pointerId);
                gesto = { id: e.pointerId, x: e.clientX, y: e.clientY, gira: false };
            });
            c.addEventListener("pointermove", (e) => {
                if (gesto?.id !== e.pointerId) return;
                const dx = e.clientX - gesto.x, dy = e.clientY - gesto.y;
                if (!gesto.gira) {
                    if (Math.hypot(dx, dy) < ARRASTRE_PX) return;
                    // Con el dedo, hacia arriba o abajo es bajar la página: el navegador toma el gesto y la maqueta lo suelta.
                    if (e.pointerType === "touch" && Math.abs(dy) > Math.abs(dx)) { gesto = null; c.releasePointerCapture(e.pointerId); return; }
                    gesto.gira = true; c.dataset.agarrada = ""; clearTimeout(cursor);
                    descubierta(); props.current.onAtento(true);
                    decir({ t: "cursor", punto: null, nx: 0, ny: 0 });
                }
                gesto.x = e.clientX; gesto.y = e.clientY;
                decir({ t: "gira", dx, dy });
            });
            const soltar = (e: PointerEvent) => {
                if (gesto?.id !== e.pointerId) return;
                const { gira } = gesto;
                gesto = null;
                if (gira) { delete c.dataset.agarrada; c.dataset.giro = String(Number(c.dataset.giro) + 1); decir({ t: "suelta" }); }
                else if (e.type === "pointerup") { descubierta(); const [x, y] = enLienzo(e); decir({ t: "toque", x, y }); }
                if (!dentro) props.current.onAtento(false);
            };
            c.addEventListener("pointerup", soltar); c.addEventListener("pointercancel", soltar); c.addEventListener("lostpointercapture", soltar);
        };

        return () => {
            terminado = true; clearTimeout(espera); clearTimeout(saludo);
            for (const f of limpiezas) f();
            trabajador?.terminate(); lienzo?.remove(); pista?.remove(); vivo.current = null;
            delete (window as unknown as { __esquina?: unknown }).__esquina;
            motor.velar(false); props.current.onActiva(false);
        };
    }, [motor, ancla]);

    // La pestaña elegida enciende su local; pulsarla, además, lo deshace en su figura.
    useEffect(() => { vivo.current?.decir({ t: "sel", k: sel }); }, [sel]);
    useEffect(() => { if (golpe) vivo.current?.golpear(); }, [golpe]);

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
