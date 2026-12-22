"use client";

import { useEffect, useRef, type RefObject } from "react";
import { useMateria } from "@/modules/materia/Materia";
import { nubeDeFigura, type Nube } from "@/modules/materia/figuras";
import { MOVIMIENTO, sinMovimiento } from "@/lib/movimiento";
import { esDeNoche } from "@/lib/sol";
import { COSAS, cosa, crearTrabajador, medida, modesto, puede, vestido } from "./equipo";
import { escucharGestos } from "./gestos";
import { marca } from "./marca";
import type { AlTrabajador, Aspecto, DelTrabajador, Silueta, Zona } from "./protocolo";
import "./esquina.css";

/** Tiempo que la materia tarda en llegar a la silueta antes de que aparezca la maqueta. */
const VUELO_MS = 1100;
/** Un local se elige si el cursor se queda sobre él este tiempo (al cruzar la maqueta no salta de pestaña en pestaña). */
const PAUSA_CURSOR_MS = 90;
/** Con la maqueta ya quieta, gira un poco por su cuenta para mostrar que se puede girar. */
const SALUDO_MS = 900;
/** Lo que dura a la vista la cuenta de cosas tocadas. */
const CUENTA_MS = 2600;

interface Props {
    /** El ancla del héroe (#ancla-marca): la maqueta va dentro y se sale un poco de ella (esquina.css). */
    ancla: RefObject<HTMLDivElement | null>;
    sel: number;
    /** Índice de la tecnología que la materia dibuja ahora (-1: ninguna). */
    logo: number;
    onElegir: (k: number) => void;
    /** Sube cada vez que se pulsa una pestaña: la cámara entra a ese local, o vuelve si ya estaba en él. */
    golpe: number;
    /** El cursor está sobre la maqueta o la cámara está en un local: mientras tanto el héroe no cambia de pestaña solo. */
    onAtento: (v: boolean) => void;
    /** true mientras la esquina es la figura del héroe (la materia ya no dibuja el sitio, el panel ni el QR). */
    onActiva: (v: boolean) => void;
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
 * Se gira arrastrándola (en táctil, deslizando hacia el lado: hacia arriba y abajo sigue moviendo la página). Cada cosa responde
 * a su manera al tocarla (el toldo se recoge, el taller se abre, el farol trae la noche) y una fachada libre acerca la cámara a
 * ese local; con teclado se entra desde las pestañas y se sale con Escape o con el botón. Quien toca las once ve a la esquina
 * deshacerse en la «n.» de la marca. Con «menos movimiento» todo pasa a su posición final, sin animar. El lienzo es un adorno
 * (aria-hidden): la versión con un botón por cosa está en /3d.
 * Diseño: docs/superpowers/specs/2026-12-22-esquina-por-dentro-design.md.
 */
export function Esquina({ ancla, sel, logo, golpe, onElegir, onActiva, onAtento }: Props) {
    const motor = useMateria();
    const vivo = useRef<{ lienzo: HTMLCanvasElement; decir: (m: AlTrabajador) => void; lista: () => boolean; mostrar: () => void; ocultar: () => void; golpear: () => void; volver: () => void } | null>(null);
    const props = useRef({ sel, logo, onElegir, onActiva, onAtento });
    useEffect(() => { props.current = { sel, logo, onElegir, onActiva, onAtento }; });

    useEffect(() => {
        const a = ancla.current;
        // En una ventana del modo escritorio sigue la materia de siempre.
        if (!motor || !a || !puede() || document.documentElement.hasAttribute("data-ventana")) return;
        let trabajador: ReturnType<typeof crearTrabajador> | null = null, lienzo: HTMLCanvasElement | null = null, pista: HTMLElement | null = null, salida: HTMLButtonElement | null = null, nube: Nube | null = null;
        let espera = 0, cursor = 0, saludo = 0, cuenta = 0, saludada = false, visible = false, terminado = false, dentro = false, enfoque = -1;
        // El farol cambia la hora de la esquina; desde ahí manda quien lo tocó, no el reloj de Santiago.
        let horaPropia: boolean | null = null;
        const aspecto = (): Aspecto => ({ noche: horaPropia ?? esDeNoche(new Date()), ...vestido() });
        let aspectoActual = aspecto();
        const tocadas = new Set<string>();
        const limpiezas: (() => void)[] = [];

        const anima = () => !sinMovimiento();
        /** Lo que se mueve solo se dibuja si se ve: héroe en pantalla, pestaña activa y la maqueta a la vista (ni en el vuelo ni tras un logo). */
        const animaAhora = () => anima() && visible && !document.hidden && lienzo?.dataset.estado === "lista";
        const decir = (m: AlTrabajador, transferir: Transferable[] = []) => trabajador?.decir(m, transferir);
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

        /** Ya la descubrió: sobran el saludo y la invitación. */
        const descubierta = () => { clearTimeout(saludo); saludada = true; if (!tocadas.size) pista?.setAttribute("data-vista", ""); };
        /** Cuántas cosas lleva tocadas, un rato en el rincón. Con las once, la esquina se deshace en la marca y vuelve a armarse. */
        const contar = (id: string) => {
            const antes = tocadas.size; tocadas.add(cosa(id));
            if (!lienzo || !pista || tocadas.size === antes) return;
            lienzo.dataset.tocadas = String(tocadas.size);
            const todas = tocadas.size === COSAS.length;
            pista.innerHTML = todas ? '<b>Las 11.</b><br><a href="/3d" tabindex="-1">Mira cómo se hizo</a>' : `<b>${tocadas.size}</b> de ${COSAS.length}<span> cosas</span>`;
            pista.removeAttribute("data-vista"); clearTimeout(cuenta);
            if (!todas) { cuenta = window.setTimeout(() => pista?.setAttribute("data-vista", ""), CUENTA_MS); return; }
            cuenta = window.setTimeout(() => {
                if (!lienzo || !animaAhora()) return;
                decir({ t: "enfoca", k: -1 });
                const m = medida(lienzo), lado = Math.round(Math.min(m.ancho, m.alto) * 0.84), { x, y, marca: acento, n } = nubeDeFigura(marca, lado, Math.max(2, Math.round(lado / 220)));
                cuenta = window.setTimeout(() => decir({ t: "estalla", destino: { x, y, marca: acento, n } }), 1000);
            }, CUENTA_MS);
        };
        const atender = () => props.current.onAtento(dentro || enfoque >= 0);
        const volver = () => { if (enfoque >= 0) decir({ t: "enfoca", k: -1 }); };
        /** La cámara entró a un local (k) o volvió a la esquina completa (−1). */
        const alEnfocar = (k: number) => {
            enfoque = k; if (!lienzo || !salida) return;
            lienzo.dataset.enfoque = String(k); clearTimeout(cursor);
            // El botón que se va no puede llevarse el foco del teclado.
            if (k < 0 && document.activeElement === salida) document.getElementById(`elige-${props.current.sel}`)?.focus();
            salida.hidden = k < 0;
            if (k >= 0) { descubierta(); props.current.onElegir(k); }
            atender();
        };

        /** Algo salió mal (sin WebGL2, contexto perdido): vuelve la materia de siempre y no se reintenta en esta visita. */
        const caer = () => {
            if (terminado) return;
            terminado = true; clearTimeout(espera); clearTimeout(saludo); clearTimeout(cuenta);
            trabajador?.cerrar(); trabajador = null; lienzo?.remove(); lienzo = null; pista?.remove(); salida?.remove(); vivo.current = null;
            props.current.onAtento(false);
            for (const f of limpiezas) f();
            motor.velar(false); props.current.onActiva(false);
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
            a.append(lienzo, pista, salida);
            escucharLienzo(lienzo);
            const alMensaje = (m: DelTrabajador) => {
                if (m.t === "falla") { caer(); return; }
                if (m.t === "sel") { if (lienzo) lienzo.dataset.sel = String(m.k); return; }
                if (m.t === "fase") { if (lienzo) lienzo.dataset.fase = m.fase; return; }
                if (m.t === "sobre") { alSobre(m.k, m.id); return; }
                if (m.t === "accion") { if (m.k >= 0 && enfoque < 0) props.current.onElegir(m.k); contar(m.id); return; }
                if (m.t === "enfoque") { alEnfocar(m.k); return; }
                if (m.t === "hora") { horaPropia = m.noche; aspectoActual = { ...aspectoActual, noche: m.noche }; publicarAspecto(aspectoActual); return; }
                if (m.t !== "lista" && m.t !== "medida") return;
                const z = (a as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom ?? 1;
                nube = nubeDe(m.silueta, (lienzo!.offsetLeft + (lienzo!.offsetWidth - a.offsetWidth) / 2) * z, (lienzo!.offsetTop + (lienzo!.offsetHeight - a.offsetHeight) / 2) * z);
                (window as unknown as { __esquina?: { zonas: Zona[] } }).__esquina = { zonas: m.zonas };
                if (m.t === "lista") {
                    props.current.onActiva(true);
                    if (props.current.logo < 0) mostrar(); else ocultar();
                }
                // Con otra medida solo cambia la nube guardada: la materia está velada y la usará en el próximo vuelo.
            };
            try { trabajador = crearTrabajador(lienzo, alMensaje); } catch { caer(); return; }
            const { fuera } = trabajador;
            const m = medida(lienzo);
            vivo.current = { lienzo, decir, lista: () => nube !== null, mostrar, ocultar, golpear: () => { if (aMano()) decir({ t: "enfoca", k: enfoque === props.current.sel ? -1 : props.current.sel }); }, volver };
            lienzo.dataset.anima = anima() ? "1" : "0";
            decir({ t: "iniciar", lienzo: fuera, ...m, ...aspectoActual, modesto: modesto(), sel: props.current.sel, anima: animaAhora() }, [fuera]);
        };

        // Arranca con el héroe a la vista; después la vista solo decide si lo que se mueve puede moverse.
        const io = new IntersectionObserver((es) => { visible = es[es.length - 1].isIntersecting; if (visible) arrancar(); avisarAnima(); if (!visible) volver(); });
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
                alEntrar(v) { dentro = v; if (!v) { clearTimeout(cursor); if (enGesto()) return; } atender(); },
                alAgarrar() { clearTimeout(cursor); descubierta(); props.current.onAtento(true); decir({ t: "cursor", punto: null, nx: 0, ny: 0 }); },
                alGirar: (dx, dy) => decir({ t: "gira", dx, dy }),
                alSoltar: () => decir({ t: "suelta" }),
                alTocar(x, y, dedo) { descubierta(); decir({ t: "toque", x, y, dedo }); },
                alTerminar: atender,
            });
        };
        const alEscapar = (e: KeyboardEvent) => { if (e.key === "Escape" && enfoque >= 0 && !e.defaultPrevented) volver(); };
        document.addEventListener("keydown", alEscapar); limpiezas.push(() => document.removeEventListener("keydown", alEscapar));

        return () => {
            terminado = true; clearTimeout(espera); clearTimeout(saludo); clearTimeout(cuenta);
            for (const f of limpiezas) f();
            trabajador?.cerrar(); lienzo?.remove(); pista?.remove(); salida?.remove(); vivo.current = null;
            delete (window as unknown as { __esquina?: unknown }).__esquina;
            motor.velar(false); props.current.onActiva(false);
        };
    }, [motor, ancla]);

    // La pestaña elegida enciende su local; pulsarla, además, acerca la cámara a él.
    useEffect(() => { vivo.current?.decir({ t: "sel", k: sel }); }, [sel]);
    useEffect(() => { if (golpe) vivo.current?.golpear(); }, [golpe]);

    // Una tecnología señalada: la maqueta se desvanece y la materia dibuja el logo; al terminar, vuelve.
    useEffect(() => {
        const v = vivo.current;
        if (!v || !v.lista()) return; // la maqueta aún no tiene su primer cuadro
        if (logo >= 0) { v.ocultar(); v.volver(); } else if (v.lienzo.dataset.estado === "oculta") v.mostrar();
    }, [logo]);

    return null;
}
