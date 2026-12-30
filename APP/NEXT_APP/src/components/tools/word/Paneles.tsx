"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { comoDireccion } from "@/lib/tools/word/avisos";
import type { Calce, Editor } from "@/lib/tools/word/motor";
import { alDia, faltan, reemplazarResto, reemplazarUno, vecino } from "@/lib/tools/word/reemplazo";
import { Icono } from "./iconos";

/** Buscar y reemplazar: cuenta los resultados mientras se escribe y los marca todos en la hoja. */
export function Buscar({ editor, cambio, leer, cerrar, avisar }: { editor: () => Editor | null; /** Sube cada vez que cambia el texto. */ cambio: number; /** Solo lectura: se busca, pero no se cambia nada. */ leer: boolean; cerrar: () => void; avisar: (t: string) => void }) {
    // Lo que esté marcado en el documento es lo que se busca, salvo que traiga saltos, tabuladores o una imagen: eso el motor no lo busca.
    const [q, setQ] = useState(() => { const m = editor()?.model, t = m ? m.text.slice(...m.range) : ""; return t.length < 80 && !/[\p{Cc}\ufffc]/u.test(t) ? t : ""; }), [por, setPor] = useState(""), [exacta, setExacta] = useState(false), [calces, setCalces] = useState<Calce[]>([]), [actual, setActual] = useState(-1);
    const campo = useRef<HTMLInputElement>(null);
    /** Los cambios de a uno que ya se hicieron, mientras no cambien lo buscado ni el documento por otro lado. */
    const ya = useRef<{ clave: string; texto: string; hechos: Calce[] }>({ clave: "", texto: "", hechos: [] });
    // Si se pega un tabulador para buscarlo, el motor falla: es lo mismo que no encontrar nada.
    const hallar = useCallback((e: Editor) => { try { return q ? e.model.findMatches(q, { matchCase: exacta }) : []; } catch { return []; } }, [q, exacta]);
    useEffect(() => {
        campo.current?.focus(); campo.current?.select();
        return () => editor()?.setFindHighlights([]);
    }, [editor]);
    useEffect(() => {
        const e = editor(); if (!e) return;
        const c = hallar(e);
        setCalces(c); setActual((a) => (c.length ? Math.min(Math.max(a, 0), c.length - 1) : -1)); e.setFindHighlights(c);
    }, [hallar, cambio, editor]);
    const clave = JSON.stringify([q, por, exacta]), hechosDe = (e: Editor) => (ya.current.clave === clave ? alDia(ya.current.hechos, ya.current.texto, e.model.text) : []);
    // Se busca de nuevo en cada clic: `calces` es de antes del último cambio, y con esos lugares se marcaría cualquier pedazo.
    const ir = (d: 1 | -1) => {
        const e = editor(), todos = e ? hallar(e) : []; if (!e || !todos.length) return;
        const quedan = faltan(todos, hechosDe(e)), c = quedan.length ? quedan : todos, x = c[vecino(c, e.model.range, d)]!; setActual(todos.indexOf(x)); e.selectMatch(x);
    };
    const reemplazar = (todas: boolean) => {
        const e = editor(); if (!e || !hallar(e).length) return;
        const nada = "No queda nada por reemplazar."; let hechos = hechosDe(e);
        try {
            if (todas) {
                const n = reemplazarResto(e, q, por, exacta, hechos); hechos = [{ start: 0, end: Infinity }];
                avisar(!n ? nada : n === 1 ? "Se reemplazó 1 vez." : `Se reemplazó ${n.toLocaleString("es-CL")} veces.`);
            } else {
                const r = reemplazarUno(e, q, por, exacta, hechos); hechos = r.hechos;
                if (r.va >= 0) setActual(r.va); else avisar(!r.arriba ? nada : `Llegaste al final. Más arriba ${r.arriba === 1 ? "queda 1" : `quedan ${r.arriba.toLocaleString("es-CL")}`}.`);
            }
        } catch { return; /* El motor ya avisó por qué no se pudo. */ }
        ya.current = { clave, texto: e.model.text, hechos };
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
            {leer ? null : <div className="wd-fila">
                <input className="wd-campo" type="text" aria-label="Reemplazar por" placeholder="Reemplazar por" autoComplete="off" value={por} onChange={(e) => setPor(e.target.value)} />
                <button type="button" className="wd-chico" aria-disabled={!calces.length || undefined} onClick={() => reemplazar(false)}>Reemplazar</button>
                <button type="button" className="wd-chico" aria-disabled={!calces.length || undefined} onClick={() => reemplazar(true)}>Todos</button>
            </div>}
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
