"use client";

import { useId, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { LARGO_BUSQUEDA, limpiarBusqueda, sugerir, type Sugerencia } from "@/modules/pulse/lib/programa-abierto";

let indice: Promise<Sugerencia[]> | null = null;
/** Los nombres conocidos: se bajan una vez, al entrar al campo, y se filtran aquí mismo. */
const pedirIndice = () => (indice ??= fetch("/api/pulse/radar/indice").then((r) => (r.ok ? r.json() : Promise.reject(new Error("sin índice")))).then((d: { programas: Sugerencia[] }) => d.programas).catch(() => { indice = null; return []; }));

/**
 * El campo para agregar cualquier programa. Sugiere los que ya se conocen y, si no está, busca el nombre tal como se escribió.
 * Lo que se va tecleando no sale del navegador: solo viaja el nombre que se elige.
 */
export function OtroPrograma({ alElegir, ocupado, aviso, campo }: { alElegir: (que: { id: string; n: string } | { q: string; n: string }) => void; ocupado: boolean; aviso: string; campo: RefObject<HTMLInputElement | null> }) {
    const base = useId(), [texto, setTexto] = useState(""), [nombres, setNombres] = useState<Sugerencia[]>([]);
    const [abierta, setAbierta] = useState(false), [activa, setActiva] = useState(-1), formulario = useRef<HTMLFormElement>(null);
    const opciones = sugerir(nombres, texto), visible = abierta && opciones.length > 0;

    const elegir = (s: Sugerencia) => { alElegir({ id: s.c, n: s.n }); setTexto(""); setAbierta(false); setActiva(-1); };
    const enviar = () => {
        if (ocupado) return;
        const s = visible ? opciones[activa] : undefined; if (s) return elegir(s);
        const q = limpiarBusqueda(texto); if (!q) return campo.current?.focus();
        alElegir({ q, n: q }); setTexto(""); setAbierta(false); setActiva(-1);
    };
    const tecla = (e: KeyboardEvent<HTMLInputElement>) => {
        if (e.nativeEvent.isComposing || e.keyCode === 229) return;
        if (e.key === "Escape" && visible) { e.preventDefault(); setAbierta(false); setActiva(-1); }
        else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && opciones.length) {
            e.preventDefault(); setAbierta(true);
            const paso = e.key === "ArrowDown" ? 1 : -1, vueltas = opciones.length + 1;
            // Una vuelta más que las opciones: ahí queda otra vez lo escrito.
            setActiva((a) => ((a + 1 + paso + vueltas) % vueltas) - 1);
        }
    };

    return (
        <form ref={formulario} className="ra-otro" role="search" aria-label="Agregar otro programa al radar" onSubmit={(e) => { e.preventDefault(); enviar(); }}
            onBlur={(e) => { if (!formulario.current?.contains(e.relatedTarget)) { setAbierta(false); setActiva(-1); } }}>
            <label htmlFor={`${base}-campo`}>Otro programa</label>
            <div>
                <div className="ra-campo">
                    <input ref={campo} id={`${base}-campo`} type="text" value={texto} maxLength={LARGO_BUSQUEDA.max} placeholder="Zoom, AnyDesk, Elementor…" autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="search"
                        role="combobox" aria-autocomplete="list" aria-expanded={visible} aria-controls={`${base}-lista`} aria-activedescendant={visible && activa >= 0 ? `${base}-${activa}` : undefined} aria-describedby={`${base}-ayuda`}
                        onFocus={() => void pedirIndice().then(setNombres)} onKeyDown={tecla}
                        onChange={(e) => { setTexto(e.target.value); setAbierta(true); setActiva(-1); }} />
                    <button type="submit" disabled={ocupado}>{ocupado ? "Buscando…" : "Agregar"}</button>
                    <ul id={`${base}-lista`} role="listbox" aria-label="Programas conocidos" hidden={!visible}>
                        {opciones.map((s, i) => (
                            // El dedo o el mouse no le quitan el foco al campo: así la lista no se cierra antes de elegir.
                            <li key={s.c} id={`${base}-${i}`} role="option" aria-selected={i === activa} onPointerDown={(e) => e.preventDefault()} onClick={() => elegir(s)}>{s.n}</li>
                        ))}
                    </ul>
                </div>
                <p id={`${base}-ayuda`} className="ra-otro-ayuda">Sirve cualquier nombre. Se busca en CISA, en la base europea de fallas y en endoflife.date.</p>
                <p className="ra-otro-aviso" role="status">{aviso}</p>
            </div>
        </form>
    );
}
