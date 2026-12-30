"use client";

import { useRouter } from "next/navigation";
import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { GRUPOS, resaltar, type Entrada, type Preparada } from "@/lib/buscar";
import { buscarEnSitio } from "@/lib/buscar-sitio";
import { irA } from "@/lib/documento-propio";
import { sinCortes } from "@/lib/sin-cortes";
import { pedirIndice } from "./indice-buscador";
import "./buscador.css";

/** Lo que se ofrece antes de escribir. */
const PARTIDA: Entrada[] = [
    { t: "Generador de QR", q: "Enlaces, Wi-Fi, contactos o WhatsApp", u: "/herramientas/qr", g: "Herramientas" },
    { t: "Calculadora de sueldo líquido", q: "Del bruto al líquido, o al revés", u: "/herramientas/sueldo-liquido", g: "Herramientas" },
    { t: "Rayuela", q: "Tejo, greda y lienza en 3D, solo o por enlace", u: "/juegos/rayuela", g: "Juegos" },
    { t: "Emergencia", q: "Qué hacer y a quién llamar", u: "/emergencia", g: "Páginas" },
    { t: "Servicios", q: "Qué hago a medida y para quién", u: "/servicios", g: "Páginas" },
    { t: "Índice de la Web Chilena", q: "Sitios de instituciones públicas y universidades, medidos uno por uno", u: "/indice-web-chilena", g: "Páginas" },
];

/**
 * El buscador del sitio (Ctrl/⌘ K o la lupa de la barra): herramientas, juegos, páginas y las instituciones del índice. Es un
 * diálogo modal nativo con una lista que se recorre con las flechas; perdona tildes y un error de tecleo.
 *
 * La lupa de la barra viaja hasta el campo y el buscador se abre desde ella; al cerrar, vuelve a su sitio. `desde` es esa lupa.
 */
export default function Buscador({ desde, alCerrar }: { desde: React.RefObject<HTMLButtonElement | null>; alCerrar: () => void }) {
    const dialogo = useRef<HTMLDialogElement>(null), campo = useRef<HTMLInputElement>(null), lista = useRef<HTMLDivElement>(null), id = useId(), router = useRouter();
    const [texto, setTexto] = useState(""), [indice, setIndice] = useState<Preparada[] | null>(null), [falla, setFalla] = useState(false), [en, setEn] = useState(0);
    /** De dónde sale y a dónde vuelve: la distancia entre la lupa de la barra y la del campo. */
    const apuntar = () => {
        const d = dialogo.current, a = desde.current?.querySelector("svg")?.getBoundingClientRect(), b = d?.querySelector(".bs-campo > svg");
        if (!d || !a || !b) return;
        const c = d.getBoundingClientRect(), s = getComputedStyle(d), mueve = s.translate === "none" ? [0, 0] : s.translate.split(" ").map(parseFloat), l = b.getBoundingClientRect();
        d.style.setProperty("--dx", `${(a.left + a.width / 2 - (l.left + l.width / 2) + (mueve[0] || 0)).toFixed(1)}px`);
        d.style.setProperty("--dy", `${(a.top + a.height / 2 - (l.top + l.height / 2) + (mueve[1] || 0)).toFixed(1)}px`);
        d.style.setProperty("--lx", `${(l.left + l.width / 2 - c.left).toFixed(1)}px`); d.style.setProperty("--ly", `${(l.top + l.height / 2 - c.top).toFixed(1)}px`);
    };
    useLayoutEffect(() => {
        const d = dialogo.current!, boton = desde.current;
        if (!d.open) { d.showModal(); apuntar(); }
        campo.current?.focus(); boton?.setAttribute("data-viaja", "");
        let vivo = true; pedirIndice().then((l) => { if (vivo) setIndice(l); }, () => { if (vivo) setFalla(true); });
        return () => { vivo = false; boton?.removeAttribute("data-viaja"); };
        // Una vez, al abrir.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    const escrito = texto.trim() !== "";
    const hallados = useMemo(() => {
        const h = escrito ? (indice ? buscarEnSitio(indice, texto) : []) : PARTIDA;
        // En la lista van por grupo; el grupo del mejor resultado, primero.
        const orden = [...new Set(h.map((e) => e.g))]; return orden.flatMap((g) => h.filter((e) => e.g === g));
    }, [escrito, indice, texto]);
    const puesto = Math.min(en, hallados.length - 1), actual = hallados[puesto];
    // El fondo de la fila elegida es uno solo y se desliza. Con otros resultados aparece ya en su lugar.
    const vistos = useRef(hallados);
    useLayoutEffect(() => {
        const l = lista.current, a = document.getElementById(`${id}-${puesto}`); if (!l) return;
        l.toggleAttribute("data-salta", vistos.current !== hallados); vistos.current = hallados;
        l.style.setProperty("--fo", a ? "1" : "0"); if (!a) return;
        l.style.setProperty("--fy", `${a.offsetTop}px`); l.style.setProperty("--fh", `${a.offsetHeight}px`);
        a.scrollIntoView({ block: "nearest" });
    }, [puesto, hallados, id]);

    const yendose = useRef(false);
    /** Cierra devolviendo la lupa. Se espera a que termine de irse; si algo la detiene, igual se cierra. */
    const cerrar = () => {
        const d = dialogo.current; if (!d || yendose.current) return;
        yendose.current = true; apuntar(); d.setAttribute("data-cerrando", "");
        const fin = () => { d.close(); alCerrar(); };
        // La primera lectura aplica el estado nuevo: sin ella, getAnimations todavía no ve la salida.
        void d.offsetWidth;
        const salida = d.getAnimations().filter((a) => a.playState !== "finished");
        if (!salida.length) fin(); else void Promise.race([Promise.allSettled(salida.map((a) => a.finished)), new Promise((r) => setTimeout(r, 400))]).then(fin);
    };
    const ir = (e: Entrada) => { cerrar(); irA(router, e.u); };
    const tecla = (e: React.KeyboardEvent) => {
        const n = hallados.length, mover = { ArrowDown: 1, ArrowUp: -1 }[e.key];
        if (mover && n) { e.preventDefault(); setEn((x) => (Math.min(x, n - 1) + mover + n) % n); }
        else if (e.key === "Enter" && actual) { e.preventDefault(); ir(actual); }
        // Con texto, el primer Escape de un campo de búsqueda solo lo vacía: aquí cierra siempre.
        else if (e.key === "Escape") { e.preventDefault(); cerrar(); }
    };
    return (
        // closedby="any": se cierra tocando fuera. Donde no existe, lo hace el clic sobre el fondo.
        <dialog ref={dialogo} className="bs" aria-label="Buscar en el sitio" onClose={alCerrar} onCancel={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); cerrar(); } }} {...{ closedby: "any" }} onClick={(e) => { if (e.target === e.currentTarget) cerrar(); }}>
            <div className="bs-caja">
                <div className="bs-campo">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m19.5 19.5-3.7-3.7" /></svg>
                    <input ref={campo} type="search" name="buscar" value={texto} onChange={(e) => { setTexto(e.target.value); setEn(0); }} onKeyDown={tecla} placeholder="Busca una herramienta, un juego o una página" autoComplete="off" spellCheck={false} enterKeyHint="go"
                        role="combobox" aria-label="Buscar en el sitio" aria-autocomplete="list" aria-expanded={hallados.length > 0} aria-controls={`${id}-lista`} aria-activedescendant={actual ? `${id}-${puesto}` : undefined} />
                    <button type="button" className="bs-cerrar" onClick={cerrar} aria-label="Cerrar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
                </div>
                <div className="bs-lista" ref={lista} id={`${id}-lista`} role="listbox" aria-label="Resultados" data-partida={escrito ? undefined : ""}>
                    <i className="bs-foco" aria-hidden="true" />
                    {GRUPOS.filter((g) => hallados.some((e) => e.g === g)).sort((a, b) => hallados.findIndex((e) => e.g === a) - hallados.findIndex((e) => e.g === b)).map((g) => (
                        <div key={g} role="group" aria-labelledby={`${id}-${g}`}>
                            <p id={`${id}-${g}`}>{escrito ? g : { Herramientas: "Para resolver algo", Juegos: "Para una pausa", "Páginas": "Para conocer más", "Índice web chilena": g }[g]}</p>
                            {hallados.map((e, i) => e.g !== g ? null : (
                                <a key={e.u} id={`${id}-${i}`} role="option" aria-selected={e === actual} tabIndex={-1} href={e.u} style={{ "--i": i } as React.CSSProperties} onPointerMove={() => { if (i !== puesto) setEn(i); }}
                                    onClick={(ev) => { if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button) return; ev.preventDefault(); ir(e); }}>
                                    <b>{escrito ? resaltar(e.t, texto).map((p, k) => (p.si ? <mark key={k}>{p.t}</mark> : p.t)) : e.t}</b>{e.q ? <span>{sinCortes(e.q)}</span> : null}
                                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 6v5a3 3 0 0 1-3 3H6m4-4-4 4 4 4" /></svg>
                                </a>
                            ))}
                        </div>
                    ))}
                </div>
                <p className="bs-nada" role="status">{!escrito || hallados.length ? "" : falla ? "No se pudo cargar la búsqueda. Revisa tu conexión y vuelve a abrirla." : indice ? `Nada con «${texto.trim()}». Prueba con otra palabra.` : "Buscando"}</p>
            </div>
        </dialog>
    );
}
