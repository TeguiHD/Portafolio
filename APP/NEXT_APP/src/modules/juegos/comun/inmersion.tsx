"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { flushSync } from "react-dom";
import { sinMovimiento } from "@/lib/movimiento";
import { anotar } from "@/modules/medidas/medir";
import { familiaDe } from "@/modules/medidas/reglas";
import "./inmersion.css";

/**
 * Jugar a toda la ventana. El juego crece desde donde está hasta los bordes y vuelve igual: pasa a la capa superior del
 * navegador (un popover manual) sin moverse de lugar en el documento, así que nada se reinicia y la página sigue donde
 * estaba. Un tablero crece por partes con una transición de vista; una escena (cancha, mesa, cielo) se anima ella misma,
 * porque durante una transición el navegador no entrega los toques y ahí ya se está jugando. Con menos movimiento, o donde
 * no se puede animar, el cambio es inmediato.
 */
interface Parte { el: HTMLElement; nombre: string }
interface Vigia extends EventTarget { destroy(): void }
interface Opciones {
    /** Lo que React cambia junto con el tamaño. */
    alCambiar: () => void;
    /** El gesto de volver del teléfono (o Escape, si nadie más lo usó) mientras está grande. */
    alVolver: () => void;
    /** Volver a medir el lienzo de una escena: al cambiar y al terminar de moverse. */
    medir?: () => void;
    /** Lo que se mueve por separado en un tablero. Sin esto es una escena. */
    partes?: Parte[];
}

const CURVA = "cubic-bezier(.2, .9, .25, 1)";
const destino = new WeakMap<HTMLElement, boolean>(), altura = new WeakMap<HTMLElement, number>(), vigias = new WeakMap<HTMLElement, Pick<Vigia, "destroy">>(), enCamino = new WeakSet<HTMLElement>();
let turno = 0;

/** Está a toda la ventana, o ya va para allá (el cambio llega un cuadro después de pedirlo). */
export const vaLlena = (el: HTMLElement): boolean => destino.get(el) ?? false;
/** Se está moviendo: lo que mide su caja en pantalla no es su tamaño. */
export const creciendo = (el: HTMLElement): boolean => enCamino.has(el);

/**
 * Atrapa el gesto de volver mientras el juego está grande. Si la persona se va a otra página sin achicarlo, el juego
 * desaparece sin avisar a nadie: el vigía se suelta solo. Olvidado, se comía el próximo «volver» del teléfono y dejaba
 * viva la escena 3D completa, una más por cada visita.
 */
function vigilar(el: HTMLElement, alVolver: () => void) {
    const Clase = (window as { CloseWatcher?: new () => Vigia }).CloseWatcher; if (!Clase) return;
    const v = new Clase(), salida = new MutationObserver(() => { if (!el.isConnected) soltar(el); });
    v.addEventListener("close", alVolver); salida.observe(document.body, { childList: true, subtree: true });
    vigias.set(el, { destroy: () => { salida.disconnect(); v.destroy(); } });
}
const soltar = (el: HTMLElement) => { vigias.get(el)?.destroy(); vigias.delete(el); };

function poner(el: HTMLElement, si: boolean, alVolver: () => void) {
    soltar(el);
    // Su hueco se queda en la página: lo de abajo no sube mientras el juego está arriba de todo.
    if (el.parentElement) el.parentElement.style.minHeight = si ? `${el.offsetHeight}px` : "";
    if (si) {
        // Sin esto, tocar una parte vacía del juego lleva el foco a la página de atrás y parece que la persona salió de él.
        if (!el.hasAttribute("tabindex")) el.tabIndex = -1;
        altura.set(el, scrollY); el.setAttribute("popover", "manual"); el.setAttribute("data-llena", ""); el.showPopover?.();
        vigilar(el, alVolver);
    } else {
        if (el.matches(":popover-open")) el.hidePopover();
        el.removeAttribute("popover"); el.removeAttribute("data-llena");
        // La rueda del mouse pudo mover la página de atrás. Si el foco ya se fue a algo de ella, se queda donde está.
        const y = altura.get(el), a = document.activeElement; if (y !== undefined && y !== scrollY && (!a || a === document.body || el.contains(a))) scrollTo({ top: y, behavior: "instant" });
    }
}

/** Crece desde su lugar: al principio se ve el mismo recuadro de antes, y se abre hacia los costados hasta los bordes. */
function abrir(el: HTMLElement, antes: DOMRect, z: number, alTerminar: () => void) {
    const W = el.offsetWidth, H = el.offsetHeight, w = antes.width / z, h = antes.height / z, k = Math.max(w / W, h / H);
    const dx = antes.left / z + w / 2 - W / 2, dy = antes.top / z + h / 2 - H / 2;
    const a = el.animate([
        { transform: `translate(${dx}px, ${dy}px) scale(${k})`, clipPath: `inset(${(H - h / k) / 2}px ${(W - w / k) / 2}px round ${18 / k}px)` },
        { transform: "none", clipPath: "inset(0px 0px round 0px)" },
    ], { duration: 520, easing: CURVA });
    void a.finished.catch(() => undefined).then(alTerminar);
}

export function llenar(el: HTMLElement, si: boolean, { alCambiar, alVolver, medir, partes }: Opciones) {
    if (vaLlena(el) === si) return;
    destino.set(el, si);
    // Crecer es ponerse a jugar: con la primera jugada en un tablero, con «Jugar» en una escena.
    if (si) anotar("juego", familiaDe(location.pathname).slug || "juego");
    // El botón que se apretó suele desaparecer con el cambio: el foco queda en el juego, no en la nada.
    const enfocar = () => {
        const a = document.activeElement; if (a && a !== document.body) return;
        const t = el.querySelector<HTMLElement>('.pt-tablero [tabindex="0"]'); if (!t) el.tabIndex = -1;
        (t ?? el).focus({ preventScroll: true });
    };
    const html = document.documentElement, quieto = sinMovimiento() || document.hidden, mio = ++turno;
    const llegar = () => { enCamino.delete(el); if (mio === turno) delete html.dataset.crece; };
    if (quieto || (partes || !si ? !document.startViewTransition : !el.animate)) { poner(el, si, alVolver); alCambiar(); medir?.(); requestAnimationFrame(enfocar); return; }

    html.dataset.crece = `${si ? "abre" : "cierra"}${partes ? "" : " escena"}`;
    if (si && !partes) {
        const antes = el.getBoundingClientRect(), z = antes.width / (el.offsetWidth || antes.width) || 1;
        poner(el, true, alVolver); flushSync(alCambiar); medir?.(); enfocar();
        enCamino.add(el); abrir(el, antes, z, () => { llegar(); medir?.(); });
        return;
    }
    const lista = partes ?? [{ el, nombre: "juego" }];
    for (const p of lista) p.el.style.viewTransitionName = p.nombre;
    const t = document.startViewTransition(() => { poner(el, si, alVolver); flushSync(alCambiar); medir?.(); enfocar(); });
    // Si otra transición la interrumpe, `ready` se rechaza, pero el cambio ya quedó hecho.
    t.ready.catch(() => undefined);
    void t.finished.catch(() => undefined).then(() => { if (mio === turno) for (const p of lista) p.el.style.viewTransitionName = ""; llegar(); });
}

/**
 * Para los juegos de tablero: crece el juego entero, con el tablero lo más grande que cabe y su panel al lado o debajo.
 * Empieza solo con la primera jugada, o al llegar desde un enlace «Jugar» (`#jugar`). Si la persona lo achica, ya no vuelve
 * a crecer por su cuenta.
 */
export function useInmersion(raiz: RefObject<HTMLElement | null>, enVentana: boolean | undefined) {
    const [llena, setLlena] = useState(false), sola = useRef(true);
    const cambiar = useCallback((si: boolean) => {
        const r = raiz.current; if (!r || enVentana) return;
        if (!si) sola.current = false;
        const t = r.querySelector<HTMLElement>(".pt-tablero"), p = r.querySelector<HTMLElement>(".pt-panel");
        llenar(r, si, {
            alCambiar: () => setLlena(si), alVolver: () => cambiarRef.current(false),
            partes: [{ el: r, nombre: "juego-fondo" }, ...(t ? [{ el: t, nombre: "juego" }] : []), ...(p ? [{ el: p, nombre: "juego-panel" }] : [])],
        });
    }, [enVentana, raiz]);
    const cambiarRef = useRef(cambiar);
    useEffect(() => { cambiarRef.current = cambiar; }, [cambiar]);
    const entrar = useCallback(() => cambiar(true), [cambiar]), salir = useCallback(() => cambiar(false), [cambiar]);
    /** Al partir de nuevo: crece, salvo que la persona ya lo haya achicado. Dice si quedó a toda la ventana. */
    const crecer = useCallback(() => { if (sola.current) entrar(); return raiz.current ? vaLlena(raiz.current) : false; }, [entrar, raiz]);

    useEffect(() => {
        const r = raiz.current; if (!r || enVentana) return;
        const t = r.querySelector(".pt-tablero"), alJugar = (e: Event) => { if (sola.current && !(e.target as Element).closest(".pt-encima")) entrar(); };
        // En `window`, después de los manejadores de cada juego: si uno usó Escape (soltar una pieza), aquí no cuenta.
        const alTeclear = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented && vaLlena(r) && !document.querySelector("dialog:modal")) { e.preventDefault(); salir(); } };
        // Si el foco se va a la página de atrás, el juego la deja ver.
        const alSalir = (e: FocusEvent) => { const a = e.relatedTarget as Element | null; if (a && !r.contains(a) && !a.closest("dialog") && vaLlena(r)) salir(); };
        t?.addEventListener("click", alJugar); window.addEventListener("keydown", alTeclear); r.addEventListener("focusout", alSalir);
        if (location.hash === "#jugar") { history.replaceState(history.state, "", location.pathname + location.search); entrar(); }
        return () => { t?.removeEventListener("click", alJugar); window.removeEventListener("keydown", alTeclear); r.removeEventListener("focusout", alSalir); };
    }, [enVentana, entrar, raiz, salir]);
    return { llena, entrar, salir, crecer };
}

/** La barra de arriba cuando el juego llena la ventana: su nombre y cómo volver a la página. */
export function BarraJuego({ nombre, llena, alSalir }: { nombre: string; llena: boolean; alSalir: () => void }) {
    if (!llena) return null;
    return (
        <div className="in-barra">
            <strong>{nombre}</strong>
            <button type="button" onClick={alSalir}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /></svg><span>Volver<i> a la página</i></span></button>
        </div>
    );
}

/** El botón que lo agranda a mano, junto a los demás. */
export function BotonAgrandar({ llena, enVentana, alEntrar }: { llena: boolean; enVentana?: boolean; alEntrar: () => void }) {
    if (llena || enVentana) return null;
    return <button type="button" className="boton in-agrandar" onClick={alEntrar}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>Pantalla completa</button>;
}
