"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { SlugIA } from "@/lib/ia";
import { NOMBRES_IA } from "@/lib/ia-nombres";
import { megas } from "../comun";
import { bajar } from "../foto";
import { borrar, borrarTodo, contenido, dejar, listar, reponer } from "./base";
import { buscarFichas, claseDe, extracto, nombreAlBajar, nombreBase, sigueEn, sigueTexto, HACIA_TEXTO, type Ficha } from "./pieza";

/** Lo guardado en este navegador: se busca, se abre en su caso, sigue en otro, se baja y se borra. No hay copia en el servidor. */
const cuando = (t: number) => new Date(t).toLocaleString("es-CL", { day: "numeric", month: "short", year: new Date(t).getFullYear() === new Date().getFullYear() ? undefined : "numeric", hour: "2-digit", minute: "2-digit" });
const peso = (b: number) => (b < 1e5 ? "menos de 0,1 MB" : megas(b));
type Borrada = { ficha: Ficha; contenido: Awaited<ReturnType<typeof contenido>> };

export function Guardado() {
    const [fichas, setFichas] = useState<Ficha[] | null>(null), [falla, setFalla] = useState(false);
    const [consulta, setConsulta] = useState(""), [caso, setCaso] = useState<SlugIA | "">("");
    const [borrada, setBorrada] = useState<Borrada | null>(null), [aviso, setAviso] = useState("");
    const dialogo = useRef<HTMLDialogElement>(null);
    const leer = useCallback(async () => { try { setFichas(await listar()); setFalla(false); } catch { setFichas([]); setFalla(true); } }, []);
    useEffect(() => {
        // Se lee al abrir y al volver a la pestaña: en otra se puede haber guardado algo.
        const alVolver = () => { if (!document.hidden) void leer(); };
        alVolver(); document.addEventListener("visibilitychange", alVolver);
        return () => document.removeEventListener("visibilitychange", alVolver);
    }, [leer]);

    if (!fichas) return <div className="gu"><p className="ia-nota" role="status">Abriendo lo guardado…</p></div>;
    const lista = buscarFichas(fichas, consulta, caso, (c) => NOMBRES_IA[c]), casos = [...new Set(fichas.map((f) => f.caso))].sort((a, b) => NOMBRES_IA[a].localeCompare(NOMBRES_IA[b], "es"));
    const total = fichas.reduce((s, f) => s + f.bytes, 0);
    const quitar = async (f: Ficha) => {
        try { const c = await contenido(f.id); await borrar(f.id); setBorrada({ ficha: f, contenido: c }); setAviso(""); await leer(); } catch { setAviso("No se pudo borrar. Recarga la página y vuelve a intentarlo."); }
    };
    const deshacer = async () => { if (!borrada) return; await reponer(borrada.ficha, borrada.contenido).catch(() => setAviso("No se pudo reponer.")); setBorrada(null); await leer(); };
    const alCerrar = async () => {
        const d = dialogo.current!, si = d.returnValue === "borrar"; d.returnValue = "";
        if (si) { await borrarTodo().catch(() => {}); setBorrada(null); setAviso("Se borró todo lo guardado."); await leer(); }
    };
    return (
        <div className="gu">
            {falla && <p className="ia-error" role="alert">Este navegador no deja guardar en el equipo. Pasa en algunas ventanas privadas.</p>}
            {fichas.length > 0 && (
                <form className="gu-filtros" role="search" onSubmit={(e) => e.preventDefault()}>
                    <label className="gu-busca"><span>Buscar</span><input type="search" value={consulta} onChange={(e) => setConsulta(e.target.value)} placeholder="Una palabra del texto o del título" autoComplete="off" /></label>
                    {casos.length > 1 && <label><span>Caso</span><select value={caso} onChange={(e) => setCaso(e.target.value as SlugIA | "")}><option value="">Todos</option>{casos.map((c) => <option key={c} value={c}>{NOMBRES_IA[c]}</option>)}</select></label>}
                </form>
            )}
            <div className="gu-aviso" role="status">
                {borrada && <p>Se borró «{borrada.ficha.titulo}». <button type="button" onClick={() => void deshacer()}>Deshacer</button></p>}
                {aviso && <p>{aviso}</p>}
                {(consulta || caso) && fichas.length > 0 && <p>{lista.length === 1 ? "Una coincidencia" : lista.length ? `${lista.length} coincidencias` : <>Ninguna coincidencia. Si no recuerdas la palabra exacta, <a href="/ia/subraya">pregúntalo en Subraya</a>.</>}</p>}
            </div>
            {!fichas.length && !falla && <p className="gu-vacio">Todavía no guardas nada. En cada caso, bajo el resultado, está «Guardar en este equipo».</p>}
            <ul className="gu-lista">
                {lista.map((f) => <Fila key={f.id} f={f} consulta={consulta} alBorrar={() => void quitar(f)} alCambiar={async (a) => { await leer(); setAviso(a); }} />)}
            </ul>
            {fichas.length > 0 && (
                <p className="gu-pie">
                    <span>{fichas.length === 1 ? "Una pieza" : `${fichas.length} piezas`}, {peso(total)}. Si borras los datos del navegador se van también: baja lo que te importe.</span>
                    <button type="button" className="boton linea chico" onClick={() => dialogo.current?.showModal()}>Borrar todo</button>
                </p>
            )}
            <dialog ref={dialogo} className="gu-dialogo" aria-labelledby="gu-dialogo-t" onClose={() => void alCerrar()}>
                <h1 id="gu-dialogo-t">¿Borrar todo lo guardado?</h1>
                <p>{fichas.length === 1 ? "Se borra una pieza" : `Se borran ${fichas.length} piezas`} de este navegador. No hay otra copia.</p>
                <form method="dialog" className="ia-acciones">
                    <button className="boton lleno" value="" autoFocus>Dejarlo como está</button>
                    <button className="boton linea" value="borrar">Borrar todo</button>
                </form>
            </dialog>
        </div>
    );
}

function Fila({ f, consulta, alBorrar, alCambiar }: { f: Ficha; consulta: string; alBorrar: () => void; alCambiar: (aviso: string) => Promise<void> }) {
    const [url, setUrl] = useState<string | null>(null), [titulo, setTitulo] = useState(f.titulo), [error, setError] = useState(""), [todo, setTodo] = useState(false);
    const clase = claseDe(f.tipo), destinos = f.tipo ? sigueEn(f.caso, f.tipo) : [];
    useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
    const conArchivo = async (hacer: (b: Blob) => void | Promise<void>) => {
        try { const c = await contenido(f.id); await hacer(c?.archivo ?? new Blob([f.texto], { type: "text/plain;charset=utf-8" })); setError(""); } catch { setError("No se pudo abrir. Recarga la página y vuelve a intentarlo."); }
    };
    const seguir = (a: SlugIA) => conArchivo(async (b) => { await dejar(a === f.caso ? { a, de: f.caso, ficha: f.id } : { a, de: f.caso, archivo: b, nombre: nombreAlBajar(f) }); location.assign(`/ia/${a}`); });
    const seguirTexto = async (a: SlugIA) => { try { await dejar({ a, de: f.caso, archivo: new Blob([f.texto], { type: "text/plain" }), nombre: `${nombreBase(f.titulo)}.txt` }); location.assign(`/ia/${a}`); } catch { setError("No se pudo pasar. Recarga la página y vuelve a intentarlo."); } };
    const renombrar = async () => { const t = titulo.trim().slice(0, 120); if (!t) return setTitulo(f.titulo); if (t !== f.titulo) { try { await reponer({ ...f, titulo: t }); await alCambiar("Título cambiado."); } catch { setError("No se pudo cambiar el título."); } } };
    return (
        <li className="gu-fila">
            <div className="gu-cab">
                <input className="gu-titulo" value={titulo} maxLength={120} aria-label="Título" onChange={(e) => setTitulo(e.target.value)} onBlur={() => void renombrar()} onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) e.currentTarget.blur(); }} />
                <p>{NOMBRES_IA[f.caso]}, {cuando(f.fecha)}, {peso(f.bytes)}</p>
            </div>
            {f.texto && <p className="gu-texto" data-todo={todo || undefined} lang="es">{todo ? f.texto : extracto(f.texto, consulta)}</p>}
            {url && clase === "audio" && f.tipo !== "audio/midi" && <audio controls autoPlay src={url}><track kind="captions" /></audio>}
            {url && clase === "video" && <video controls autoPlay playsInline src={url}><track kind="captions" /></video>}
            {url && clase === "imagen" && <img src={url} alt={f.titulo} />}
            <div className="gu-acciones">
                {f.seAbre && <button type="button" onClick={() => void seguir(f.caso)}>Abrir en {NOMBRES_IA[f.caso]}</button>}
                {!url && clase !== "texto" && f.tipo !== "audio/midi" && <button type="button" onClick={() => void conArchivo((b) => setUrl(URL.createObjectURL(b)))}>{clase === "imagen" ? "Ver" : "Reproducir"}</button>}
                {f.texto.length > 180 && <button type="button" aria-expanded={todo} onClick={() => setTodo(!todo)}>{todo ? "Mostrar menos" : "Leer todo"}</button>}
                {destinos.map((d) => <button key={d} type="button" onClick={() => void seguir(d)}>Seguir en {NOMBRES_IA[d]}</button>)}
                {f.texto && sigueTexto(f.caso).map((d) => <button key={d} type="button" onClick={() => void seguirTexto(d)}>{HACIA_TEXTO[d]}</button>)}
                <button type="button" onClick={() => void conArchivo((b) => bajar(b, nombreAlBajar(f)))}>Bajar<span className="ia-oculto"> {f.titulo}</span></button>
                <button type="button" className="gu-borrar" onClick={alBorrar}>Borrar<span className="ia-oculto"> {f.titulo}</span></button>
            </div>
            {error && <p className="ia-error" role="alert">{error}</p>}
        </li>
    );
}
