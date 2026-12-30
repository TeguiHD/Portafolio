"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { comoDireccion } from "@/lib/tools/word/avisos";
import type { Calce, Editor } from "@/lib/tools/word/motor";
import { Icono } from "./iconos";

/** Buscar y reemplazar: cuenta los resultados mientras se escribe y los marca todos en la hoja. */
export function Buscar({ editor, cambio, cerrar, avisar }: { editor: () => Editor | null; /** Sube cada vez que cambia el texto. */ cambio: number; cerrar: () => void; avisar: (t: string) => void }) {
    // Lo que esté marcado en el documento es lo que se busca.
    const [q, setQ] = useState(() => { const m = editor()?.model, t = m ? m.text.slice(...m.range) : ""; return t.length < 80 && !t.includes("\n") ? t : ""; }), [por, setPor] = useState(""), [exacta, setExacta] = useState(false), [calces, setCalces] = useState<Calce[]>([]), [actual, setActual] = useState(-1);
    const campo = useRef<HTMLInputElement>(null);
    useEffect(() => {
        campo.current?.focus(); campo.current?.select();
        return () => editor()?.setFindHighlights([]);
    }, [editor]);
    useEffect(() => {
        const e = editor(); if (!e) return;
        const c = q ? e.model.findMatches(q, { matchCase: exacta }) : [];
        setCalces(c); setActual((a) => (c.length ? Math.min(Math.max(a, 0), c.length - 1) : -1)); e.setFindHighlights(c);
    }, [q, exacta, cambio, editor]);
    const ir = (d: number) => {
        const e = editor(); if (!e || !calces.length) return;
        // Se parte desde donde está el cursor, no desde el comienzo del documento.
        const [desde, hasta] = e.model.range, enUno = calces.findIndex((c) => c.start === desde && c.end === hasta);
        const i = enUno >= 0 ? (enUno + d + calces.length) % calces.length : d > 0 ? Math.max(0, calces.findIndex((c) => c.start >= desde)) : calces.findLastIndex((c) => c.end <= desde) + (calces.findLastIndex((c) => c.end <= desde) < 0 ? calces.length : 0);
        setActual(i); e.selectMatch(calces[i]!);
    };
    const reemplazar = (todas: boolean) => {
        const e = editor(); if (!e || !q || !calces.length) return;
        const enUno = calces.some((c) => c.start === e.model.range[0] && c.end === e.model.range[1]);
        if (!todas && !enUno) return ir(1);
        const n = e.replaceMatches(q, por, { matchCase: exacta }, todas);
        if (todas) avisar(n === 1 ? "Se reemplazó 1 vez." : `Se reemplazó ${n.toLocaleString("es-CL")} veces.`); else requestAnimationFrame(() => ir(1));
    };
    const teclas = (e: KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); ir(e.shiftKey ? -1 : 1); } };
    return (
        <form className="wd-panel" role="search" aria-label="Buscar en el documento" onSubmit={(e) => e.preventDefault()}>
            <div className="wd-fila">
                <input ref={campo} className="wd-campo" type="text" aria-label="Buscar" placeholder="Buscar" autoComplete="off" enterKeyHint="search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={teclas} />
                <span className="wd-cuenta" role="status">{q ? (calces.length ? `${actual + 1} de ${calces.length}` : "Nada") : ""}</span>
                <button type="button" className="wd-boton" aria-label="Anterior" title="Anterior (Mayús+Enter)" aria-disabled={!calces.length || undefined} onClick={() => ir(-1)}><Icono n="arriba" /></button>
                <button type="button" className="wd-boton" aria-label="Siguiente" title="Siguiente (Enter)" aria-disabled={!calces.length || undefined} onClick={() => ir(1)}><Icono n="abajo" /></button>
                <button type="button" className="wd-boton" aria-label="Cerrar la búsqueda" title="Cerrar (Esc)" onClick={cerrar}><Icono n="cerrar" /></button>
            </div>
            <div className="wd-fila">
                <input className="wd-campo" type="text" aria-label="Reemplazar por" placeholder="Reemplazar por" autoComplete="off" value={por} onChange={(e) => setPor(e.target.value)} />
                <button type="button" className="wd-chico" aria-disabled={!calces.length || undefined} onClick={() => reemplazar(false)}>Reemplazar</button>
                <button type="button" className="wd-chico" aria-disabled={!calces.length || undefined} onClick={() => reemplazar(true)}>Todos</button>
            </div>
            <label className="wd-marca"><input type="checkbox" checked={exacta} onChange={(e) => setExacta(e.target.checked)} />Distinguir mayúsculas</label>
        </form>
    );
}

/** Poner, cambiar o quitar un enlace. Si no hay texto marcado, pide también lo que se va a leer. */
export function Enlazar({ editor, cerrar }: { editor: () => Editor | null; cerrar: () => void }) {
    const m = editor()?.model, ya = m?.hyperlink ?? null;
    const [destino, setDestino] = useState(ya?.link.target ?? ""), [texto, setTexto] = useState(""), [mal, setMal] = useState("");
    const [conTexto] = useState(() => !!m && m.range[0] === m.range[1] && !ya), campo = useRef<HTMLInputElement>(null);
    useEffect(() => { campo.current?.focus(); campo.current?.select(); }, []);
    const poner = () => {
        const e = editor(), d = comoDireccion(destino); if (!e) return;
        if (!d) { setMal("Escribe una dirección web, un correo o un teléfono."); campo.current?.focus(); return; }
        e.setHyperlink(d, conTexto ? texto.trim() || destino.trim() : undefined, { appearance: true }); cerrar();
    };
    return (
        <form className="wd-panel" aria-label="Enlace" onSubmit={(e) => { e.preventDefault(); poner(); }}>
            <div className="wd-fila">
                <input ref={campo} className="wd-campo" type="text" inputMode="url" aria-label="Dirección" placeholder="Dirección, correo o teléfono" autoComplete="off" autoCapitalize="off" spellCheck={false} aria-invalid={!!mal} aria-describedby={mal ? "wd-mal-enlace" : undefined} value={destino} onChange={(e) => { setDestino(e.target.value); setMal(""); }} />
                <button type="button" className="wd-boton" aria-label="Cerrar" title="Cerrar (Esc)" onClick={cerrar}><Icono n="cerrar" /></button>
            </div>
            {conTexto ? <input className="wd-campo" type="text" aria-label="Texto que se lee" placeholder="Texto que se lee" autoComplete="off" value={texto} onChange={(e) => setTexto(e.target.value)} /> : null}
            {mal ? <p id="wd-mal-enlace" className="wd-mal" role="alert">{mal}</p> : null}
            <div className="wd-fila wd-fin">
                {ya ? <button type="button" className="wd-chico" onClick={() => { editor()?.removeHyperlink(); cerrar(); }}>Quitar el enlace</button> : null}
                <button type="submit" className="wd-chico" data-principal>{ya ? "Cambiar" : "Poner"}</button>
            </div>
        </form>
    );
}

/** Lo que lee en voz alta quien no ve la imagen. */
export function Describir({ editor, cerrar }: { editor: () => Editor | null; cerrar: () => void }) {
    const [t, setT] = useState(() => editor()?.model.selectedImage?.alt ?? ""), campo = useRef<HTMLInputElement>(null);
    useEffect(() => { campo.current?.focus(); }, []);
    return (
        <form className="wd-panel" aria-label="Describir la imagen" onSubmit={(e) => { e.preventDefault(); editor()?.setImageProperties({ alt: t.trim() }); cerrar(); }}>
            <div className="wd-fila">
                <input ref={campo} className="wd-campo" type="text" aria-label="Qué muestra la imagen" placeholder="Qué muestra la imagen" maxLength={250} autoComplete="off" value={t} onChange={(e) => setT(e.target.value)} />
                <button type="submit" className="wd-chico" data-principal>Guardar</button>
                <button type="button" className="wd-boton" aria-label="Cerrar" title="Cerrar (Esc)" onClick={cerrar}><Icono n="cerrar" /></button>
            </div>
        </form>
    );
}
