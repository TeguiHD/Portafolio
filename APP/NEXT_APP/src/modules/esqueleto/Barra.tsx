"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useAtajo } from "@/hooks/useAtajo";
import { cuidarEnlaces } from "@/lib/documento-propio";
import { useSeccion } from "./Secciones";
import { cambiarTema } from "./tema";
import { Cortina } from "./Cortina";
import { seccionActual } from "./enlaces";
import { adelantarBuscador } from "./indice-buscador";
import "./barra.css";

/** El buscador y su índice se descargan recién al abrirlo. */
const Buscador = dynamic(() => import("./Buscador"), { ssr: false });

/**
 * La barra del sitio: una pastilla con la marca, buscar, el tema y «Menú», que baja la cortina (Cortina.tsx) con todo el sitio.
 * Si bajas por la página se esconde, y vuelve al subir.
 */
export function Barra({ inicio = "/", contacto = "/contacto", conTema = true }: { inicio?: string; contacto?: string; conTema?: boolean }) {
    const barra = useRef<HTMLElement>(null), lupa = useRef<HTMLButtonElement>(null), cortina = useRef<HTMLDialogElement>(null);
    const [buscando, setBuscando] = useState(false), atajo = useAtajo("K");
    const ruta = usePathname(), parada = useSeccion()?.id, actual = seccionActual(ruta, parada);

    useEffect(cuidarEnlaces, []);

    // Esconderse y volver.
    useEffect(() => {
        const b = barra.current; if (!b) return;
        let antes = scrollY, escondida = false, pendiente = false;
        const ya = () => {
            pendiente = false;
            const y = scrollY, baja = y > antes + 6, sube = y < antes - 6;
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

    /** Desde la cortina, primero se cierra: nunca una ventana sobre otra. */
    const buscar = () => { cortina.current?.close(); setBuscando(true); };
    // Ctrl/⌘ K en todo el sitio. Dentro de una herramienta ya abre su propio buscador (CarcasaHerramientas).
    useEffect(() => {
        const tecla = (e: KeyboardEvent) => {
            if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== "k" || e.defaultPrevented || document.querySelector(".hc-dialogo, dialog:modal:not(.crt), [data-llena]")) return;
            e.preventDefault(); buscar();
        };
        addEventListener("keydown", tecla);
        return () => removeEventListener("keydown", tecla);
    }, []);
    /** La misma pastilla va en la barra y sobre la cortina: al abrirla nada cambia de lugar, solo «Menú» pasa a «Cerrar». */
    const pastilla = (boton: React.ReactNode, dentro: boolean) => (
        <div className="nb-pastilla">
            <Link className="nb-marca" translate="no" href={inicio} aria-label="devnico.cl, inicio">devnico<i>.</i><span>cl</span></Link>
            <button className="nb-buscar" type="button" ref={dentro ? undefined : lupa} aria-label="Buscar en el sitio" title={`Buscar en el sitio (${atajo})`} aria-haspopup="dialog" onPointerEnter={adelantarBuscador} onFocus={adelantarBuscador} onClick={buscar}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m19.5 19.5-3.7-3.7" /></svg>
            </button>
            {conTema && (
                <button className="nb-tema" id={dentro ? undefined : "nb-tema"} type="button" aria-label="Cambiar entre tema claro y oscuro" onClick={(e) => cambiarTema(e)}>
                    <svg className="nb-luna" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 9 9c0-.5 0-1-.1-1.5A7 7 0 0 1 12 3Z" /></svg>
                    <svg className="nb-sol" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
                </button>
            )}
            {boton}
        </div>
    );

    return (
        <header className="nb" id="nb" ref={barra}>
            {/* La abre el navegador (command), también antes de que cargue el código; el clic es para los que no lo conocen. */}
            {pastilla(<button className="nb-menu" type="button" aria-haspopup="dialog" {...{ command: "show-modal", commandfor: "cortina" }} onClick={() => { const d = cortina.current; if (d && !d.open) d.showModal(); }}>Menú</button>, false)}
            <Cortina ref={cortina} actual={actual} porParada={!!parada && actual >= 0} contacto={contacto} pastilla={(cerrar) => pastilla(cerrar, true)} />
            {buscando && <Buscador desde={lupa} alCerrar={() => setBuscando(false)} />}
        </header>
    );
}
