"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useSeccion } from "./Secciones";
import { cambiarTema } from "./tema";
import { BotonInstalar } from "@/components/pwa/BotonInstalar";
import { useAtajo } from "@/hooks/useAtajo";
import { cuidarEnlaces } from "@/lib/documento-propio";
import { ENLACES, type EnlaceBarra } from "./enlaces";
import { Hoja, PanelExplorar, PanelHablemos, PanelHerramientas, PanelJuegos } from "./MenusBarra";
import { adelantarBuscador } from "./indice-buscador";
import "./barra.css";

/** El buscador y su índice se descargan recién al abrirlo. */
const Buscador = dynamic(() => import("./Buscador"), { ssr: false });
const PANELES = { herramientas: PanelHerramientas, juegos: PanelJuegos, explorar: PanelExplorar };

/** El id de sección al que apunta un enlace («/#proyectos» → «proyectos»), o null si va a otra página. */
const ancla = (href: string) => (href.includes("#") ? href.slice(href.indexOf("#") + 1) : null);
const estaEn = (ruta: string, href: string) => !href.includes("#") && (ruta === href || ruta.startsWith(`${href}/`));

/**
 * La barra del sitio: marca, destinos, buscador, tema y «Hablemos».
 * Arriba va transparente; al bajar toma fondo; si sigues bajando se esconde y vuelve al subir.
 */
export function Barra({ enlaces = ENLACES, inicio = "/", contacto = "/#contacto", conTema = true }: { enlaces?: EnlaceBarra[]; inicio?: string; contacto?: string; conTema?: boolean }) {
    const barra = useRef<HTMLElement>(null), ir = useRef<HTMLElement>(null), hoja = useRef<HTMLDivElement>(null), menu = useRef<HTMLButtonElement>(null), lupa = useRef<HTMLButtonElement>(null);
    const [buscando, setBuscando] = useState(false), atajo = useAtajo("K");
    const ruta = usePathname();
    const seccion = useSeccion();
    const enSeccion = seccion ? enlaces.findIndex((e) => ancla(e.href) === seccion.id || e.secciones?.includes(seccion.id)) : -1;
    const enPagina = enlaces.findIndex((e) => estaEn(ruta, e.href) || e.ademas?.some((x) => estaEn(ruta, x))), actual = enSeccion >= 0 ? enSeccion : enPagina;

    // La raya descansa en la sección actual y sigue al cursor. Se mide solo al cambiar, nunca por cuadro.
    const encima = useRef(-1);
    const posar = () => {
        const nav = ir.current; if (!nav) return;
        const i = encima.current >= 0 ? encima.current : actual, a = nav.querySelectorAll<HTMLElement>(".nb-item")[i];
        if (!a) { nav.style.setProperty("--o", "0"); return; }
        nav.style.setProperty("--x", `${a.offsetLeft}px`);
        nav.style.setProperty("--w", `${a.offsetWidth}px`);
        nav.style.setProperty("--o", "1");
    };
    // Los oyentes llaman siempre al `posar` del último render: el del primero no sabe qué sección está activa.
    const ultimoPosar = useRef(posar);
    useEffect(() => { ultimoPosar.current = posar; posar(); });
    useEffect(() => {
        const reposar = () => ultimoPosar.current();
        addEventListener("resize", reposar); document.fonts?.ready.then(reposar);
        return () => removeEventListener("resize", reposar);
    }, []);

    useEffect(cuidarEnlaces, []);

    // Recogerse, esconderse y volver.
    useEffect(() => {
        const b = barra.current; if (!b) return;
        let antes = scrollY, escondida = false, pendiente = false;
        const ya = () => {
            pendiente = false;
            const y = scrollY, baja = y > antes + 6, sube = y < antes - 6;
            b.classList.toggle("nb-baja", y > 60);
            if (y < 200 || sube) escondida = false; else if (baja && y > 500) escondida = true;
            b.classList.toggle("nb-oculta", escondida && !b.matches(":hover, :focus-within"));
            if (baja || sube) antes = y;
        };
        const pedir = () => { if (!pendiente) { pendiente = true; requestAnimationFrame(ya); } };
        // Si el foco entra a la barra escondida (con Tab), vuelve: nunca queda el foco fuera de la vista.
        const alFoco = () => { escondida = false; b.classList.remove("nb-oculta"); };
        addEventListener("scroll", pedir, { passive: true }); b.addEventListener("focusin", alFoco); ya();
        return () => { removeEventListener("scroll", pedir); b.removeEventListener("focusin", alFoco); };
    }, []);

    // Ctrl/⌘ K en todo el sitio. Dentro de una herramienta ya abre su propio buscador (CarcasaHerramientas).
    useEffect(() => {
        const tecla = (e: KeyboardEvent) => {
            if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== "k" || e.defaultPrevented || document.querySelector(".hc-dialogo, dialog:modal, [data-llena]")) return;
            e.preventDefault(); setBuscando(true);
        };
        addEventListener("keydown", tecla);
        return () => removeEventListener("keydown", tecla);
    }, []);

    // El menú del celular es un popover que abre su botón sin JavaScript. Aquí solo se avisa a los lectores de pantalla si
    // está abierto, y se muestra con un atributo donde no hay Popover API.
    useEffect(() => {
        const l = hoja.current, b = menu.current; if (!l || !b) return;
        if (Object.hasOwn(HTMLElement.prototype, "popover")) b.setAttribute("aria-expanded", String(l.matches(":popover-open")));
        const alCambiar = (e: Event) => b.setAttribute("aria-expanded", String((e as ToggleEvent).newState === "open"));
        const sinApi = () => { if (Object.hasOwn(HTMLElement.prototype, "popover")) return; b.setAttribute("aria-expanded", String(l.toggleAttribute("data-abierta"))); };
        // Al ensanchar la ventana el menú ya no corresponde: un popover abierto se quedaba tapando la página.
        const ancho = matchMedia("(min-width: 861px)"), alEnsanchar = () => { if (ancho.matches && l.matches(":popover-open")) l.hidePopover(); };
        l.addEventListener("toggle", alCambiar); b.addEventListener("click", sinApi); ancho.addEventListener("change", alEnsanchar);
        return () => { l.removeEventListener("toggle", alCambiar); b.removeEventListener("click", sinApi); ancho.removeEventListener("change", alEnsanchar); };
    }, []);
    // Al elegir un destino, el menú y los paneles se cierran (también si es una sección de esta misma página).
    const cerrarMenu = () => {
        const n = barra.current; if (!n) return;
        for (const p of n.querySelectorAll<HTMLElement>("[popover]")) if (p.matches(":popover-open")) p.hidePopover();
        hoja.current?.removeAttribute("data-abierta");
    };
    // Solo al cambiar de página: al montar, cerraba el menú que alguien abrió antes de que la página terminara de cargar.
    const rutaVista = useRef(ruta);
    useEffect(() => { if (rutaVista.current !== ruta) { rutaVista.current = ruta; cerrarMenu(); } }, [ruta]);

    // Las láminas de los paneles se piden recién cuando el cursor, el dedo o el foco llegan a la barra: al abrir ya están.
    useEffect(() => {
        const n = barra.current; if (!n) return;
        const traer = () => { for (const i of n.querySelectorAll<HTMLImageElement>('img[loading="lazy"]')) if (getComputedStyle(i).display !== "none") i.loading = "eager"; };
        const gestos = ["pointerenter", "pointerdown", "focusin"] as const;
        for (const g of gestos) n.addEventListener(g, traer, { passive: true });
        return () => { for (const g of gestos) n.removeEventListener(g, traer); };
    }, []);

    // Los paneles los abre su botón (popovertarget) o el cursor al quedarse encima. Todos ocupan el mismo lugar: pasar de uno
    // a otro cambia el contenido, no la caja.
    useEffect(() => {
        const n = barra.current; if (!n || !Object.hasOwn(HTMLElement.prototype, "popover")) return;
        const conHover = matchMedia("(hover: hover)"), limpiezas: (() => void)[] = [];
        for (const g of n.querySelectorAll<HTMLElement>(".nb-grupo")) {
            const b = g.querySelector<HTMLButtonElement>(".nb-abre")!, p = g.querySelector<HTMLElement>(".nb-sub")!;
            // Intención: el cursor que cruza la barra no abre nada; quedarse un instante sí. Salir cierra con un respiro, y
            // volver al grupo (al botón o al panel) antes de que venza lo deja abierto.
            let vistaPrevia = false, abrir = 0, cerrar = 0;
            const abierto = () => p.matches(":popover-open");
            b.setAttribute("aria-expanded", String(abierto()));
            // Antes de abrir: ¿ya había otro panel? Entonces este aparece en su lugar, sin volver a deslizarse.
            const antes = (e: Event) => { if ((e as ToggleEvent).newState === "open") p.toggleAttribute("data-relevo", !!n.querySelector(".nb-sub:popover-open")); };
            const alCambiar = (e: Event) => {
                // Abrir o cerrar (clic, Escape, otro panel) anula la espera del cursor: si no, al vencer lo volvía a abrir.
                clearTimeout(abrir);
                const si = (e as ToggleEvent).newState === "open"; b.setAttribute("aria-expanded", String(si)); if (!si) vistaPrevia = false;
            };
            // Si el cursor ya lo abrió, el clic lo deja fijo en vez de cerrarlo.
            const clic = (e: MouseEvent) => { clearTimeout(abrir); if (vistaPrevia) { vistaPrevia = false; e.preventDefault(); } };
            const entra = (e: PointerEvent) => {
                if (!conHover.matches || e.pointerType === "touch") return;
                clearTimeout(cerrar); if (abierto()) return; clearTimeout(abrir);
                abrir = window.setTimeout(() => { if (abierto()) return; p.showPopover(); vistaPrevia = true; }, n.querySelector(".nb-sub:popover-open") ? 70 : 150);
            };
            // Con el foco del teclado adentro no se cierra: el foco quedaría en algo que ya no se ve.
            const sale = () => { clearTimeout(abrir); if (vistaPrevia && abierto()) cerrar = window.setTimeout(() => { if (vistaPrevia && abierto() && !g.matches(":focus-within")) p.hidePopover(); }, 220); };
            const foco = (e: FocusEvent) => { if (e.relatedTarget && !g.contains(e.relatedTarget as Node) && abierto()) p.hidePopover(); };
            p.addEventListener("beforetoggle", antes); p.addEventListener("toggle", alCambiar); b.addEventListener("click", clic); g.addEventListener("pointerenter", entra); g.addEventListener("pointerleave", sale); g.addEventListener("focusout", foco);
            limpiezas.push(() => { clearTimeout(abrir); clearTimeout(cerrar); p.removeEventListener("beforetoggle", antes); p.removeEventListener("toggle", alCambiar); b.removeEventListener("click", clic); g.removeEventListener("pointerenter", entra); g.removeEventListener("pointerleave", sale); g.removeEventListener("focusout", foco); });
        }
        return () => limpiezas.forEach((f) => f());
    }, []);

    return (
        <header className="nb" id="nb" ref={barra}>
            <Link className="nb-marca" translate="no" href={inicio} aria-label="devnico.cl, inicio">devnico<i>.</i><span>cl</span></Link>
            <nav className="nb-ir" id="nb-ir" aria-label="Secciones" ref={ir}
                onPointerLeave={() => { encima.current = -1; posar(); }}>
                <i className="nb-luz" aria-hidden="true" />
                {enlaces.map((e, k) => {
                    const aqui = k === enPagina ? "page" : k === enSeccion ? "location" : undefined;
                    const raya = { onPointerEnter: () => { encima.current = k; posar(); }, onFocus: () => { encima.current = k; posar(); }, onBlur: () => { encima.current = -1; posar(); } };
                    if (!e.menu) return <Link key={e.href} className="nb-item" href={e.href} aria-current={aqui} {...raya}>{e.texto}</Link>;
                    const id = `nb-sub-${e.menu}`, Cual = PANELES[e.menu];
                    return (
                        <div key={e.href} className="nb-grupo">
                            <button type="button" className="nb-item nb-abre" aria-expanded="false" aria-controls={id} popoverTarget={id} aria-current={aqui} {...raya}>
                                {e.texto}
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
                            </button>
                            <div className="nb-sub" id={id} popover="auto"><Cual alElegir={cerrarMenu} /></div>
                        </div>
                    );
                })}
                <button className="nb-menu" type="button" ref={menu} popoverTarget="nb-lista" aria-controls="nb-lista" aria-expanded="false">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path className="nb-menu-a" d="M4 8h16" /><path className="nb-menu-b" d="M4 16h16" /></svg>
                    <span>Menú</span>
                </button>
                {/* El menú del celular: todo el sitio en una hoja. En ancho no se muestra. */}
                <div className="nb-hoja" id="nb-lista" popover="auto" ref={hoja}>
                    <Hoja ruta={ruta} alElegir={cerrarMenu} />
                    <div className="nb-hoja-pie">
                        <BotonInstalar className="nb-instalar" />
                        <Link className="boton lleno nb-menu-hablar" href={contacto} onClick={cerrarMenu}>Hablemos de tu proyecto</Link>
                    </div>
                </div>
            </nav>
            <button className="nb-buscar" type="button" ref={lupa} aria-label="Buscar en el sitio" title={`Buscar en el sitio (${atajo})`} aria-haspopup="dialog" onPointerEnter={adelantarBuscador} onFocus={adelantarBuscador} onClick={() => setBuscando(true)}>
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m19.5 19.5-3.7-3.7" /></svg>
            </button>
            {conTema && (
                <button className="nb-tema" id="nb-tema" type="button" aria-label="Cambiar entre tema claro y oscuro" onClick={(e) => cambiarTema(e)}>
                    <svg className="nb-luna" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 9 9c0-.5 0-1-.1-1.5A7 7 0 0 1 12 3Z" /></svg>
                    <svg className="nb-sol" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
                </button>
            )}
            {/* «Hablemos» es un globo de diálogo y abre lo que hay que decidir primero: de qué. */}
            <div className="nb-grupo">
                <button type="button" className="nb-abre nb-hablar" id="nb-hablar" aria-expanded="false" aria-controls="nb-sub-hablemos" popoverTarget="nb-sub-hablemos">Hablemos</button>
                <div className="nb-sub" id="nb-sub-hablemos" popover="auto"><PanelHablemos contacto={contacto} alElegir={cerrarMenu} /></div>
            </div>
            {buscando && <Buscador desde={lupa} alCerrar={() => setBuscando(false)} />}
        </header>
    );
}
