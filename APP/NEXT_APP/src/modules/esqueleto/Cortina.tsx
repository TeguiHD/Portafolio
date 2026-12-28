"use client";

import Link from "next/link";
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode, type Ref } from "react";
import { usePathname } from "next/navigation";
import { BotonInstalar } from "@/components/pwa/BotonInstalar";
import { MOTIVOS, pedirContacto, recordarMotivo } from "@/lib/contacto/motivos";
import { sinMovimiento } from "@/lib/movimiento";
import { DIRECTO, RESTO, SECCIONES, type Destino } from "./enlaces";

/** Cuándo se desmontó una cortina que seguía abajo: la de la página nueva parte desde ahí y sube. */
let quedoAbajo = -Infinity;
/** Cuántas tablas ocupa una lista: con eso el CSS la centra sin que ninguna línea le cruce un texto. */
const alto = (n: number) => ({ "--n": n }) as CSSProperties;
const otraPestana = (e: MouseEvent) => e.ctrlKey || e.metaKey || e.shiftKey || e.altKey;

/**
 * El menú del sitio: la cortina de un local. Lo amarillo de la pastilla se estira hasta ser el dintel y de ahí cae la cortina, con
 * las secciones pintadas en grande; al señalar una, al lado aparece a dónde ir directo. Al elegir otra página se queda abajo hasta
 * que está lista, y sube. Es un diálogo modal nativo: el foco, Escape y el gesto de volver los pone el navegador.
 */
export function Cortina({ ref, actual, porParada, contacto, pastilla }: { ref: Ref<HTMLDialogElement>; actual: number; porParada: boolean; contacto: string; pastilla: (cerrar: ReactNode) => ReactNode }) {
    const dialogo = useRef<HTMLDialogElement>(null), ruta = usePathname(), espera = useRef(0), rescate = useRef(0);
    const [senalada, setSenalada] = useState<number | null>(null), abierta = senalada ?? Math.max(0, actual);
    useImperativeHandle(ref, () => dialogo.current!, []);

    /** Sube la cortina y recién entonces cierra. Si algo detiene la animación, igual se cierra. */
    const subir = () => {
        const d = dialogo.current; if (!d?.open || d.hasAttribute("data-sube")) return;
        clearTimeout(rescate.current); d.setAttribute("data-sube", ""); void d.offsetWidth;
        const va = d.getAnimations({ subtree: true }).filter((a) => a.playState !== "finished" && a.effect?.getTiming().iterations !== Infinity);
        const fin = () => d.close();
        if (!va.length) fin(); else void Promise.race([Promise.allSettled(va.map((a) => a.finished)), new Promise((r) => setTimeout(r, 700))]).then(fin);
    };

    // De una página a otra la barra se vuelve a montar: si la anterior tenía la cortina abajo, esta la recibe y la sube.
    useLayoutEffect(() => {
        const d = dialogo.current!;
        if (performance.now() - quedoAbajo < 80 && !sinMovimiento()) { d.setAttribute("data-llego", ""); d.showModal(); subir(); }
        quedoAbajo = -Infinity;
        // Al volver con «atrás» el navegador muestra la página tal como quedó: sin esto, con la cortina abajo.
        const irse = () => d.close(); addEventListener("pagehide", irse);
        return () => { removeEventListener("pagehide", irse); clearTimeout(espera.current); clearTimeout(rescate.current); if (d.open && !d.hasAttribute("data-sube")) quedoAbajo = performance.now(); };
        // Una vez por barra.
    }, []);
    // Si la barra es la misma (de una herramienta a otra), basta con que cambie la dirección.
    const vista = useRef(ruta);
    useEffect(() => { if (vista.current !== ruta) { vista.current = ruta; subir(); } }, [ruta]);

    const olvidar = () => dialogo.current?.querySelector("[data-va]")?.removeAttribute("data-va");
    /** Todos los enlaces de la cortina pasan por aquí, también la marca. */
    const elegir = (e: MouseEvent) => {
        const a = (e.target as Element).closest("a"); if (!a || otraPestana(e)) return;
        if (a.origin !== location.origin || a.pathname === location.pathname) subir();
        else {
            // Mientras llega la página, lo elegido lo muestra. Sin conexión no llega nunca: la cortina no se queda abajo para siempre.
            olvidar(); a.setAttribute("data-va", ""); clearTimeout(rescate.current); rescate.current = window.setTimeout(subir, 8000);
        }
    };
    const motivo = (e: MouseEvent, id: string) => {
        if (otraPestana(e)) return;
        dialogo.current?.close(); if (pedirContacto(id)) e.preventDefault(); else recordarMotivo(id);
    };
    // Con las flechas se pasa de un nombre a otro sin recorrer lo de adentro.
    const flechas = (e: React.KeyboardEvent) => {
        const paso = { ArrowDown: 1, ArrowUp: -1 }[e.key], nombres = [...e.currentTarget.querySelectorAll<HTMLElement>(".crt-nombre")], i = nombres.indexOf(document.activeElement as HTMLElement);
        if (paso && i >= 0) { e.preventDefault(); nombres[(i + paso + nombres.length) % nombres.length]!.focus(); }
    };

    const enlace = ({ href, nombre }: Destino) => href === "/escritorio" || !href.startsWith("/")
        // El escritorio con <a>: carga entero, con su propia política de permisos e historial.
        ? <a href={href} rel={href.startsWith("https:") ? "me noopener" : undefined} translate={href.startsWith("mailto:") ? "no" : undefined}>{nombre}</a>
        : <Link href={href} aria-current={ruta === href ? "page" : undefined}>{nombre}</Link>;
    const fila = (i: number, href: string, nombre: string, dentro: ReactNode) => (
        <li key={nombre} data-si={i === abierta || undefined} onFocus={() => setSenalada(i)}
            // Ir en diagonal hacia lo de adentro cruza otros nombres: solo cuenta quedarse.
            onPointerEnter={(e) => { clearTimeout(espera.current); if (e.pointerType === "mouse") espera.current = window.setTimeout(() => setSenalada(i), 80); }} onPointerLeave={() => clearTimeout(espera.current)}>
            <Link className="crt-nombre" href={href} aria-current={i !== actual ? undefined : porParada ? "location" : "page"}>{nombre}</Link>
            {dentro}
        </li>
    );

    return (
        <dialog ref={dialogo} className="crt" id="cortina" aria-label="Menú" onClick={elegir} onClose={() => { const d = dialogo.current!; d.removeAttribute("data-sube"); d.removeAttribute("data-llego"); olvidar(); setSenalada(null); }}
            onCancel={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); subir(); } }}>
            <div className="crt-dintel">
                {pastilla(<button className="nb-menu" type="button" ref={(b) => b?.setAttribute("autofocus", "")} {...{ command: "close", commandfor: "cortina" }} onClick={(e) => { e.preventDefault(); subir(); }}>Cerrar</button>)}
            </div>
            <nav className="crt-chapa" aria-label="Secciones"><div className="crt-tablas">
                <ul className="crt-nombres" onKeyDown={flechas}>
                    {SECCIONES.map((s, i) => fila(i, s.href, s.nombre, s.dentro.length ? <ul className="crt-dentro" style={alto(s.dentro.length)}>{s.dentro.map((x) => <li key={x.href}>{enlace(x)}</li>)}</ul> : null))}
                    {fila(SECCIONES.length, contacto, "Hablemos", (
                        <ul className="crt-dentro" style={alto(MOTIVOS.length + DIRECTO.length)}>
                            {MOTIVOS.map((m) => <li key={m.id}><Link href={`${contacto.startsWith("#") ? "" : "/contacto"}#hablemos-${m.id}`} onClick={(e) => motivo(e, m.id)}>{m.nombre}</Link></li>)}
                            {DIRECTO.map((x) => <li key={x.href}>{enlace(x)}</li>)}
                        </ul>
                    ))}
                </ul>
                <div className="crt-resto">
                    <ul>{RESTO.map((x) => <li key={x.href}>{enlace(x)}</li>)}</ul>
                    <BotonInstalar className="crt-instalar" />
                </div>
            </div></nav>
        </dialog>
    );
}
