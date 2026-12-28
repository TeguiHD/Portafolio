"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { calendario, cola, dentroDe, NOTAS, opciones, proxima, responder, type Calendario, type Nota, type Tarjeta } from "@/lib/repaso/calendario";
import type { Mazo } from "@/lib/repaso/mazo";

/** Un repaso: la frase con el hueco, la respuesta cuando se pide y cuatro botones que dicen cuándo vuelve. */
export function Sesion({ mazo, tarjetas, alResponder, alQuitar }: { mazo: Mazo; tarjetas: readonly Tarjeta[]; alResponder: (t: Tarjeta) => void; alQuitar: (id: string) => void }) {
    const [c, setC] = useState<Calendario | null>(null), [caido, setCaido] = useState(false), [ahora, setAhora] = useState(() => new Date()), [vista, setVista] = useState(false), [antes, setAntes] = useState<Tarjeta | null>(null);
    const mostrar = useRef<HTMLButtonElement>(null), bien = useRef<HTMLButtonElement>(null), mover = useRef(false);
    const pedir = () => { setCaido(false); calendario().then((x) => setC(() => x), () => setCaido(true)); };
    useEffect(pedir, []);
    // Lo que vence mientras la página está abierta aparece solo.
    useEffect(() => { const r = setInterval(() => setAhora(new Date()), 20_000); return () => clearInterval(r); }, []);
    const lista = useMemo(() => cola(tarjetas, ahora), [tarjetas, ahora]), t = lista[0], vuelve = useMemo(() => (t ? null : proxima(tarjetas, ahora)), [t, tarjetas, ahora]);
    const faltan = useMemo(() => (c && t && vista ? opciones(c, t, ahora, mazo.prueba) : []), [c, t, vista, ahora, mazo.prueba]);
    // El foco sigue a la tarjeta solo cuando la persona ya está repasando: así Enter o la barra bastan.
    useEffect(() => { if (mover.current) (vista ? bien : mostrar).current?.focus({ preventScroll: true }); }, [vista, t?.id]);

    const ver = () => { mover.current = true; setAhora(new Date()); setVista(true); };
    const responde = (n: Nota) => { if (!c || !t || !vista) return; const y = new Date(); setAntes(t); alResponder(responder(c, t, n, y, mazo.prueba)); mover.current = true; setVista(false); setAhora(y); };
    const deshacer = () => { if (!antes) return; alResponder(antes); setAntes(null); setVista(false); };
    const tecla = (e: KeyboardEvent) => { const n = Number(e.key); if (vista && n >= 1 && n <= 4 && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); responde(n as Nota); } };

    if (caido) return <p className="cl-estado cl-mal" role="alert">No se pudo bajar el calendario. <button type="button" className="cl-boton" onClick={pedir}>Probar de nuevo</button></p>;
    if (!t) return (
        <div className="md-cifra" role="status">
            <p className="md-grande">{tarjetas.length ? "Listo por ahora" : "Este mazo está vacío"}</p>
            {vuelve ? <p className="md-ayuda">Lo próximo vuelve en {dentroDe(Math.max(0, vuelve.getTime() - ahora.getTime()))}.</p> : null}
            {antes ? <button type="button" className="cl-boton" onClick={deshacer}>Deshacer la última</button> : null}
        </div>
    );
    return (
        <div className="re-sesion" onKeyDown={tecla}>
            <p className="re-carta" aria-live="polite">
                {t.frase.slice(0, t.de)}{vista ? <mark>{t.frase.slice(t.de, t.a)}</mark> : <span className="re-hueco" role="img" aria-label="espacio en blanco" />}{t.frase.slice(t.a)}
            </p>
            {vista ? (
                <div className="re-notas" role="group" aria-label="¿Cómo te fue?">
                    {NOTAS.map((n) => <button key={n.valor} ref={n.valor === 3 ? bien : undefined} type="button" className="re-nota" data-principal={n.valor === 3 || undefined} disabled={!c} onClick={() => responde(n.valor)}>{n.texto}<small>{faltan[n.valor - 1] ?? "\u00a0"}</small></button>)}
                </div>
            ) : <button ref={mostrar} type="button" className="cl-boton lleno re-ver" onClick={ver}>Ver la respuesta</button>}
            <div className="re-pie">
                <span role="status">{lista.length === 1 ? "Queda 1" : `Quedan ${lista.length}`}</span>
                {antes ? <button type="button" className="cl-boton" onClick={deshacer}>Deshacer la última</button> : null}
                <button type="button" className="cl-boton" onClick={() => { setAntes(t); alQuitar(t.id); setVista(false); }}>Quitar esta</button>
            </div>
        </div>
    );
}
