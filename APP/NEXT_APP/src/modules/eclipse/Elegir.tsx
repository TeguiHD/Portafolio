"use client";

import { useEffect, useEffectEvent, useId, useMemo, useState, type FormEvent, type KeyboardEvent } from "react";
import { enChile, llano, nombreGrupo, type Sitio } from "./texto";

/** Hasta siete lugares que calzan con lo escrito: primero los que empiezan así y, entre ellos, los de Chile. */
function buscar(lista: readonly Sitio[], texto: string): Sitio[] {
    const q = llano(texto); if (!q) return [];
    const puntos = (s: Sitio) => { const n = llano(s.nombre); return n === q ? 0 : n.startsWith(q) ? 1 : n.includes(` ${q}`) ? 2 : n.includes(q) ? 3 : 9; };
    return lista.map((s) => [puntos(s) + (enChile(s.grupo!) ? 0 : 0.5), s] as const).filter(([p]) => p < 9).sort((a, b) => a[0] - b[0]).slice(0, 7).map(([, s]) => s);
}

/** Un solo campo para escribir una comuna o una ciudad. La lista baja al tocarlo. */
export function Elegir({ lista, traer, puesto, alElegir }: { lista: readonly Sitio[] | null; traer: () => void; puesto: string; alElegir: (s: Sitio) => void }) {
    const id = useId(), [texto, setTexto] = useState(puesto), [antes, setAntes] = useState(puesto), [abierta, setAbierta] = useState(false), [activa, setActiva] = useState(0), [aviso, setAviso] = useState(""), /** Se apretó Intro antes de que llegara la lista. */ [espera, setEspera] = useState(false);
    if (antes !== puesto) { setAntes(puesto); setTexto(puesto); setAviso(""); }
    const opciones = useMemo(() => (lista && texto !== puesto ? buscar(lista, texto) : []), [lista, texto, puesto]), muestra = abierta && opciones.length > 0;
    const elige = (s: Sitio | undefined) => {
        if (!s) { if (texto.trim() && texto !== puesto) { if (lista) setAviso("No está en la lista. Prueba con la comuna o con una ciudad cercana."); else setEspera(true); } return; }
        setAviso(""); setAbierta(false); setTexto(s.nombre); alElegir(s);
    };
    const llega = useEffectEvent(() => { if (!lista || !espera) return; setEspera(false); elige(opciones[activa] ?? opciones[0]); });
    useEffect(() => { llega(); }, [lista]);
    const tecla = (e: KeyboardEvent) => {
        if ((e.key === "ArrowDown" || e.key === "ArrowUp") && opciones.length) { e.preventDefault(); setAbierta(true); setActiva((i) => (abierta ? (i + (e.key === "ArrowDown" ? 1 : -1) + opciones.length) % opciones.length : 0)); }
        else if (e.key === "Escape" && (muestra || texto !== puesto)) { e.preventDefault(); setAbierta(false); setTexto(puesto); setAviso(""); }
    };
    return (
        <form className="ec-elegir" role="search" onSubmit={(e: FormEvent) => { e.preventDefault(); elige(opciones[activa] ?? opciones[0]); }}>
            <label htmlFor={id}>Comuna o ciudad</label>
            <div>
                <input id={id} type="text" value={texto} autoComplete="off" autoCapitalize="words" spellCheck={false} enterKeyHint="go" role="combobox" aria-expanded={muestra} aria-controls={`${id}l`} aria-autocomplete="list" aria-activedescendant={muestra ? `${id}-${activa}` : undefined} aria-describedby={`${id}a`}
                    onFocus={(e) => { traer(); e.currentTarget.select(); }} onChange={(e) => { traer(); setTexto(e.target.value); setActiva(0); setAbierta(true); setAviso(""); setEspera(false); }} onBlur={() => { setAbierta(false); if (!texto.trim()) setTexto(puesto); }} onKeyDown={tecla} />
                <ul id={`${id}l`} role="listbox" aria-label="Lugares" hidden={!muestra}>
                    {opciones.map((s, i) => <li key={s.clave} id={`${id}-${i}`} role="option" aria-selected={i === activa} onPointerDown={(e) => e.preventDefault()} onPointerMove={() => setActiva(i)} onClick={() => elige(s)}>{s.nombre}<span>{nombreGrupo(s.grupo!)}</span></li>)}
                </ul>
            </div>
            <p id={`${id}a`} role="status">{aviso || (espera ? "Buscando…" : "")}</p>
        </form>
    );
}
