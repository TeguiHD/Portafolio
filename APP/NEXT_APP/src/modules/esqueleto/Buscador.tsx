"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { buscar, GRUPOS, preparar, type Entrada, type Preparada } from "@/lib/buscar";
import { irA } from "@/lib/documento-propio";
import { sinCortes } from "@/lib/sin-cortes";
import "./buscador.css";

/** Lo que se ofrece antes de escribir. */
const PARTIDA: Entrada[] = [
    { t: "Generador de QR", q: "Enlaces, Wi-Fi, contactos o WhatsApp", u: "/herramientas/qr", g: "Herramientas" },
    { t: "Calculadora de sueldo líquido", q: "Del bruto al líquido, o al revés", u: "/herramientas/sueldo-liquido", g: "Herramientas" },
    { t: "Rayuela", q: "Tejo, greda y lienza en 3D, solo o por enlace", u: "/juegos/rayuela", g: "Juegos" },
    { t: "Dudo", q: "Cachos y dados en 3D, contra bots o por enlace", u: "/juegos/dudo", g: "Juegos" },
    { t: "Servicios", q: "Qué hago a medida y para quién", u: "/servicios", g: "Páginas" },
    { t: "Índice de la Web Chilena", q: "Los sitios públicos de Chile, medidos uno por uno", u: "/indice-web-chilena", g: "Páginas" },
];
let indice: Promise<Preparada[]> | null = null;
/** Una vez por visita. Si falla (sin conexión), la próxima apertura lo intenta de nuevo. */
const pedirIndice = () => (indice ??= fetch("/buscar.json").then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<Entrada[]>; }).then(preparar).catch((e) => { indice = null; throw e; }));

/**
 * El buscador del sitio (Ctrl/⌘ K o la lupa de la barra): herramientas, juegos, páginas y las instituciones del índice. Es un
 * diálogo modal nativo con una lista que se recorre con las flechas; perdona tildes y un error de tecleo.
 */
export default function Buscador({ alCerrar }: { alCerrar: () => void }) {
    const dialogo = useRef<HTMLDialogElement>(null), campo = useRef<HTMLInputElement>(null), id = useId(), router = useRouter();
    const [texto, setTexto] = useState(""), [lista, setLista] = useState<Preparada[] | null>(null), [falla, setFalla] = useState(false), [en, setEn] = useState(0);
    useEffect(() => {
        const d = dialogo.current!; if (!d.open) d.showModal(); campo.current?.focus();
        let vivo = true; pedirIndice().then((l) => { if (vivo) setLista(l); }, () => { if (vivo) setFalla(true); });
        return () => { vivo = false; };
    }, []);
    const escrito = texto.trim() !== "";
    const hallados = useMemo(() => {
        const h = escrito ? (lista ? buscar(lista, texto) : []) : PARTIDA;
        // En la lista van por grupo; el grupo del mejor resultado, primero.
        const orden = [...new Set(h.map((e) => e.g))]; return orden.flatMap((g) => h.filter((e) => e.g === g));
    }, [escrito, lista, texto]);
    const actual = hallados[Math.min(en, hallados.length - 1)];
    useEffect(() => { document.getElementById(`${id}-${en}`)?.scrollIntoView({ block: "nearest" }); }, [en, id]);

    // Cerrar el diálogo devuelve el foco a donde estaba; avisar en el acto deja que Ctrl K lo abra de nuevo enseguida.
    const cerrar = () => { dialogo.current?.close(); alCerrar(); };
    const ir = (e: Entrada) => {
        cerrar();
        irA(router, e.u);
    };
    const tecla = (e: React.KeyboardEvent) => {
        const n = hallados.length, mover = { ArrowDown: 1, ArrowUp: -1 }[e.key];
        if (mover && n) { e.preventDefault(); setEn((x) => (Math.min(x, n - 1) + mover + n) % n); }
        else if (e.key === "Enter" && actual) { e.preventDefault(); ir(actual); }
        // Con texto, el primer Escape de un campo de búsqueda solo lo vacía: aquí cierra siempre.
        else if (e.key === "Escape") { e.preventDefault(); cerrar(); }
    };
    return (
        // closedby="any": se cierra tocando fuera. Donde no existe, lo hace el clic sobre el fondo.
        <dialog ref={dialogo} className="bs" aria-label="Buscar en el sitio" onClose={alCerrar} {...{ closedby: "any" }} onClick={(e) => { if (e.target === e.currentTarget) cerrar(); }}>
            <div className="bs-caja">
                <div className="bs-campo">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
                    <input ref={campo} type="search" name="buscar" value={texto} onChange={(e) => { setTexto(e.target.value); setEn(0); }} onKeyDown={tecla} placeholder="Busca una herramienta, un juego o una página" autoComplete="off" spellCheck={false} enterKeyHint="go"
                        role="combobox" aria-label="Buscar en el sitio" aria-autocomplete="list" aria-expanded={hallados.length > 0} aria-controls={`${id}-lista`} aria-activedescendant={actual ? `${id}-${hallados.indexOf(actual)}` : undefined} />
                    <button type="button" className="bs-cerrar" onClick={cerrar} aria-label="Cerrar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
                </div>
                <div className="bs-lista" id={`${id}-lista`} role="listbox" aria-label="Resultados">
                    {GRUPOS.filter((g) => hallados.some((e) => e.g === g)).sort((a, b) => hallados.findIndex((e) => e.g === a) - hallados.findIndex((e) => e.g === b)).map((g) => (
                        <div key={g} role="group" aria-labelledby={`${id}-${g}`}>
                            <p id={`${id}-${g}`}>{escrito ? g : { Herramientas: "Para resolver algo", Juegos: "Para una pausa", "Páginas": "Para conocer más", "Índice web chilena": g }[g]}</p>
                            {hallados.map((e, i) => e.g !== g ? null : (
                                <a key={e.u} id={`${id}-${i}`} role="option" aria-selected={e === actual} tabIndex={-1} href={e.u} onPointerMove={() => { if (i !== en) setEn(i); }}
                                    onClick={(ev) => { if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button) return; ev.preventDefault(); ir(e); }}>
                                    <b>{e.t}</b>{e.q ? <span>{sinCortes(e.q)}</span> : null}
                                </a>
                            ))}
                        </div>
                    ))}
                </div>
                <p className="bs-nada" role="status">{!escrito || hallados.length ? "" : falla ? "No se pudo cargar la búsqueda. Revisa tu conexión y vuelve a abrirla." : lista ? `Nada con «${texto.trim()}». Prueba con otra palabra.` : "Buscando"}</p>
            </div>
        </dialog>
    );
}
