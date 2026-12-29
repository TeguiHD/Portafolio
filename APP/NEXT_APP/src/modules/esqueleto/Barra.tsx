"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FocusEvent, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useAtajo } from "@/hooks/useAtajo";
import { cuidarEnlaces } from "@/lib/documento-propio";
import { sinMovimiento } from "@/lib/movimiento";
import { useSeccion } from "./Secciones";
import { cambiarTema } from "./tema";
import { lugarActual, OFICIO, RESTO, type Lugar } from "./enlaces";
import { adelantarBuscador } from "./indice-buscador";
import "./barra.css";

/** El buscador y su índice se descargan recién al abrirlo. */
const Buscador = dynamic(() => import("./Buscador"), { ssr: false });

const BORDES = ["t", "r", "b", "l"] as const;
/** Cómo quedó la barra de la página anterior: la nueva parte desde ahí, y la gota vuelve sola a su lugar. */
let dejo: { bordes: string[]; abierta: boolean; cuando: number } | null = null;

const otraPestana = (e: MouseEvent) => e.ctrlKey || e.metaKey || e.shiftKey || e.altKey;
const orden = (n: number) => ({ "--n": n }) as CSSProperties;
const LUPA = <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m19.5 19.5-3.7-3.7" /></svg>;

/**
 * La barra del sitio: una pastilla con lo que se vende a la vista y lo demás bajo «Explorar», que la hace crecer.
 *
 * Una sola gota amarilla descansa en «Hablemos», se estira hacia lo que señalas (con el cursor, el teclado o el dedo) y vuelve. Es
 * una copia pintada de la barra de la que solo se ve lo que tapa la gota: así cada letra cambia de color justo donde pasa el borde.
 * En reposo la ubica el CSS, sin esperar al código. Al bajar, en el computador la pastilla se junta en la marca y «Hablemos», y en
 * el teléfono se esconde; al subir vuelve.
 */
export function Barra({ inicio = "/", contacto = "/contacto", conTema = true, queda = false }: { inicio?: string; contacto?: string; conTema?: boolean; /** No sigue a quien baja por la página. */ queda?: boolean }) {
    const raiz = useRef<HTMLElement>(null), cuerpo = useRef<HTMLElement>(null), llave = useRef<HTMLElement>(null);
    const lupa = useRef<HTMLButtonElement>(null), explorar = useRef<HTMLButtonElement>(null), origen = useRef<HTMLButtonElement>(null);
    const en = useRef<HTMLElement | null>(null), fija = useRef(false), reloj = useRef(0), rescate = useRef(0), alAbrir = useRef(0);
    const [buscando, setBuscando] = useState(false), atajo = useAtajo("K");
    const ruta = usePathname(), actual = lugarActual(ruta, useSeccion()?.id);

    useEffect(cuidarEnlaces, []);

    // ---- La gota ----
    const piezas = (capa: 0 | 1) => [...cuerpo.current!.children[capa]!.querySelectorAll<HTMLElement>("[data-p]")];
    const caja = (e: HTMLElement) => {
        let x = 0, y = 0;
        for (let n: HTMLElement | null = e; n && n !== cuerpo.current; n = n.offsetParent as HTMLElement | null) { x += n.offsetLeft; y += n.offsetTop; }
        return { x, y, w: e.offsetWidth, h: e.offsetHeight };
    };
    /** Lleva la gota a una pieza, o a «Hablemos» con `null`. El borde que va adelante llega antes que el de atrás: eso la estira. */
    const senalar = (destino: HTMLElement | null) => {
        const c = cuerpo.current; if (!c) return;
        const base = piezas(0), casa = base.at(-1)!, e = destino && destino !== casa ? destino : null;
        if (e === en.current) return;
        const de = caja(en.current ?? casa), a = caja(e ?? casa), dx = a.x - de.x, dy = a.y - de.y;
        c.dataset.va = Math.abs(dy) > 8 ? (dy > 0 ? "abajo" : "arriba") : dx > 0 ? "derecha" : "izquierda";
        const lados = [a.y, c.offsetWidth - a.x - a.w, c.offsetHeight - a.y - a.h, a.x];
        BORDES.forEach((b, i) => { if (e) c.style.setProperty(`--nb-${b}`, `${lados[i]}px`); else c.style.removeProperty(`--nb-${b}`); });
        const copia = piezas(1), i = e ? base.indexOf(e) : -1;
        for (const capa of [base, copia]) capa.forEach((p, k) => p.toggleAttribute("data-si", k === i));
        en.current = e;
    };

    // ---- «Explorar» ----
    // Abierta o cerrada lo guarda el navegador en un popover vacío: el botón funciona también antes de que cargue el código.
    const conPopover = () => !!llave.current?.showPopover;
    const abierta = () => (conPopover() ? llave.current!.matches(":popover-open") : !!raiz.current?.hasAttribute("data-abierta"));
    const abrir = (si: boolean) => {
        clearTimeout(reloj.current); if (!si) fija.current = false;
        if (!llave.current || abierta() === si) return;
        alAbrir.current = scrollY;
        if (conPopover()) llave.current.togglePopover(si);
        else { raiz.current!.toggleAttribute("data-abierta", si); explorar.current!.setAttribute("aria-expanded", String(si)); }
    };
    const descansar = () => { clearTimeout(rescate.current); cuerpo.current?.removeAttribute("data-espera"); senalar(null); abrir(false); };

    // De una página a otra la barra se vuelve a montar: parte como quedó la anterior y desde ahí vuelve a su lugar.
    useLayoutEffect(() => {
        const c = cuerpo.current!;
        if (dejo && performance.now() - dejo.cuando < 120 && !sinMovimiento()) {
            c.setAttribute("data-quieta", ""); dejo.bordes.forEach((v, i) => { if (v) c.style.setProperty(`--nb-${BORDES[i]}`, v); });
            if (dejo.abierta) abrir(true);
            void c.offsetWidth; c.removeAttribute("data-quieta"); c.dataset.va = "junto";
            for (const b of BORDES) c.style.removeProperty(`--nb-${b}`);
            abrir(false);
        }
        dejo = null;
        // Al volver con «atrás» el navegador muestra la página tal como quedó: sin esto, con la barra abierta.
        addEventListener("pagehide", descansar);
        return () => {
            removeEventListener("pagehide", descansar); clearTimeout(reloj.current); clearTimeout(rescate.current);
            dejo = { bordes: BORDES.map((b) => c.style.getPropertyValue(`--nb-${b}`)), abierta: abierta(), cuando: performance.now() };
        };
        // Una vez por barra.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    // Si la barra es la misma (de una herramienta a otra), basta con que cambie la dirección.
    const vista = useRef(ruta);
    useEffect(() => { if (vista.current !== ruta) { vista.current = ruta; descansar(); } });

    // Juntarse o esconderse al bajar, y volver al subir.
    useEffect(() => {
        const b = raiz.current; if (!b) return;
        let antes = scrollY, baja = false, pendiente = false;
        const ya = () => {
            pendiente = false;
            const y = scrollY, d = y - antes;
            if (abierta()) { if (Math.abs(y - alAbrir.current) > 80) descansar(); }
            else if (y < 200 || d < -6) baja = false; else if (d > 6 && y > 500) baja = true;
            b.classList.toggle("nb-oculta", baja && !b.matches(":hover, :has(:focus-visible)"));
            if (Math.abs(d) > 6) antes = y;
        };
        const pedir = () => { if (!pendiente) { pendiente = true; requestAnimationFrame(ya); } };
        // Si llega el foco (con Tab) o el cursor, vuelve entera: nunca queda el foco fuera de la vista.
        const volver = () => { baja = false; b.classList.remove("nb-oculta"); };
        const afuera = (e: Event) => { if (abierta() && !b.contains(e.target as Node)) descansar(); };
        const tecla = (e: KeyboardEvent) => { if (e.key === "Escape" && abierta()) { if (b.contains(document.activeElement)) explorar.current?.focus(); descansar(); } };
        // «Hablemos» mide distinto en otro idioma o sin la letra del sitio.
        const casa = piezas(0).at(-1)!, mide = new ResizeObserver(() => cuerpo.current?.style.setProperty("--nb-habla", `${casa.offsetWidth}px`));
        mide.observe(casa);
        addEventListener("scroll", pedir, { passive: true }); b.addEventListener("focusin", volver); b.addEventListener("pointerenter", volver);
        document.addEventListener("pointerdown", afuera); document.addEventListener("keydown", tecla); ya();
        return () => {
            mide.disconnect(); removeEventListener("scroll", pedir); b.removeEventListener("focusin", volver); b.removeEventListener("pointerenter", volver);
            document.removeEventListener("pointerdown", afuera); document.removeEventListener("keydown", tecla);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Ctrl/⌘ K en todo el sitio. Dentro de una herramienta ya abre su propio buscador (CarcasaHerramientas).
    const buscar = () => { origen.current = raiz.current!.parentElement!.clientWidth < 740 ? explorar.current : lupa.current; descansar(); setBuscando(true); };
    useEffect(() => {
        const tecla = (e: KeyboardEvent) => {
            if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== "k" || e.defaultPrevented || document.querySelector(".hc-dialogo, dialog:modal, [data-llena]")) return;
            e.preventDefault(); buscar();
        };
        addEventListener("keydown", tecla);
        return () => removeEventListener("keydown", tecla);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const pieza = (e: Event | { target: EventTarget }) => (e.target as Element).closest<HTMLElement>("[data-p]");
    const esperando = () => cuerpo.current!.hasAttribute("data-espera");
    const encima = (e: PointerEvent) => {
        if (e.pointerType !== "mouse" || esperando()) return;
        const p = pieza(e); senalar(p); clearTimeout(reloj.current);
        // Pasar de largo no abre: hay que quedarse un instante.
        if (p === explorar.current && !abierta()) reloj.current = window.setTimeout(() => abrir(true), 130);
        // Si se abrió sola y te quedas en otra cosa de la primera fila, se cierra; cruzarla en diagonal hacia la lista no la cierra.
        else if (abierta() && !fija.current && p && p !== explorar.current && !p.closest(".nb-panel") && p.id !== "nb-tema") reloj.current = window.setTimeout(() => abrir(false), 320);
    };
    const seFue = (e: PointerEvent) => {
        if (e.pointerType !== "mouse" || esperando()) return;
        clearTimeout(reloj.current); senalar(null);
        if (abierta() && !fija.current) reloj.current = window.setTimeout(() => abrir(false), 320);
    };
    /** Con el dedo, la gota va a lo que se toca; si era para desplazarse, vuelve. */
    const dedo = (e: PointerEvent) => { if (e.pointerType !== "mouse") { const p = pieza(e); if (p?.tagName === "A") senalar(p); } };
    const foco = (e: FocusEvent) => { if (e.target.matches(":focus-visible")) senalar(pieza(e)); };
    const sinFoco = (e: FocusEvent) => { if (!raiz.current!.contains(e.relatedTarget) && !esperando()) { senalar(null); if (e.relatedTarget) abrir(false); } };
    const alternar = (e: MouseEvent) => {
        e.preventDefault();
        // Si se abrió sola al pasar el cursor, el clic la deja fija en vez de cerrarla.
        const quedarse = !abierta() || !fija.current; abrir(quedarse); fija.current = quedarse;
    };
    const elegir = (e: MouseEvent) => {
        const a = (e.target as Element).closest("a"); if (!a || otraPestana(e)) return;
        if (a.origin !== location.origin || a.pathname === location.pathname) { descansar(); return; }
        // Mientras llega la página, la gota espera en lo elegido. Sin conexión no llega nunca: no se queda ahí para siempre.
        if (a.matches("[data-p]")) senalar(a);
        cuerpo.current!.setAttribute("data-espera", ""); clearTimeout(rescate.current); rescate.current = window.setTimeout(descansar, 8000);
    };

    /** Las piezas van dos veces, en el mismo orden: en la barra y en la copia pintada, donde no son enlaces ni botones. */
    const capa = (copia: boolean) => {
        const enlace = ({ href, nombre }: Lugar, clase?: string) => {
            const aqui = actual?.href === href, dato = { className: clase, "data-p": "", "data-aqui": aqui || undefined };
            return copia ? <span {...dato}>{nombre}</span> : <Link href={href} aria-current={aqui ? actual!.como : undefined} {...dato}>{nombre}</Link>;
        };
        const boton = (clase: string, dentro: ReactNode, props: React.ComponentProps<"button">) => copia ? <span className={clase} data-p="">{dentro}</span> : <button type="button" className={clase} data-p="" {...props}>{dentro}</button>;
        return (
            <>
                {copia ? null : <Link className="nb-marca" translate="no" href={inicio} aria-label="devnico.cl, inicio">devnico<i>.</i><span>cl</span></Link>}
                {OFICIO.map((l) => <span className="nb-fila" key={l.href}>{enlace(l)}</span>)}
                {boton("nb-explorar", <><span>Explorar</span><svg className="nb-punta" viewBox="0 0 12 12" aria-hidden="true"><path d="m2 4 4 4 4-4" /></svg><svg className="nb-rayas" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8.5h18" /><path d="M3 15.5h18" /></svg></>,
                    { ref: explorar, popoverTarget: "nb-llave", onClick: alternar })}
                <ul className="nb-panel">
                    {OFICIO.map((l, i) => <li className="nb-grande" key={l.href} style={orden(i)}>{enlace(l)}</li>)}
                    {RESTO.map((l, i) => <li key={l.href} style={orden(i + OFICIO.length)}>{enlace(l)}</li>)}
                </ul>
                {conTema ? boton("nb-tema", <>
                    <svg className="nb-luna" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 9 9c0-.5 0-1-.1-1.5A7 7 0 0 1 12 3Z" /></svg>
                    <svg className="nb-sol" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
                </>, { id: "nb-tema", "aria-label": "Cambiar entre tema claro y oscuro", onClick: (e) => cambiarTema(e) }) : null}
                {boton("nb-buscar", LUPA, { ref: lupa, "aria-label": "Buscar en el sitio", title: `Buscar en el sitio (${atajo})`, "aria-haspopup": "dialog", onPointerEnter: adelantarBuscador, onFocus: adelantarBuscador, onClick: buscar })}
                {enlace({ href: contacto, nombre: "Hablemos" }, "nb-habla")}
            </>
        );
    };

    return (
        <div className={queda ? "nb-caja nb-queda" : "nb-caja"}><header className="nb" id="nb" ref={raiz}>
            <i className="nb-llave" id="nb-llave" popover="manual" ref={llave} />
            <div className="nb-sombra">
                <nav className="nb-cuerpo" aria-label="Secciones" ref={cuerpo} onPointerOver={encima} onPointerLeave={seFue} onPointerDown={dedo} onPointerCancel={() => senalar(null)} onFocus={foco} onBlur={sinFoco} onClick={elegir}>
                    <div className="nb-capa">{capa(false)}</div>
                    <div className="nb-capa nb-gota" aria-hidden="true" inert>{capa(true)}</div>
                </nav>
            </div>
            {buscando && <Buscador desde={origen} alCerrar={() => setBuscando(false)} />}
        </header></div>
    );
}
