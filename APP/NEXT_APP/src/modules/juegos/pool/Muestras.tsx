"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { PANO } from "./dibujo";
import { PARTES, vestir, type Bolas, type Gusto, type Madera, type Pano, type Parte, type Taco } from "./gustos";

const muestra = (parte: Parte, o: Pano | Madera | Taco | Bolas, temporada: string): CSSProperties => {
    if (parte === "pano") { const c = (o as Pano).color, hoy = PANO[temporada] ?? PANO.base, [a, b, d] = Object.values(PANO).filter((q) => q !== hoy); return { "--a": c ?? hoy, ...(c ? {} : { background: `linear-gradient(120deg, ${hoy} 48%, ${a} 0 66%, ${b} 0 83%, ${d} 0)` }) } as CSSProperties; }
    if (parte === "madera") { const [a, b] = (o as Madera).muestra; return { "--a": a, "--b": b } as CSSProperties; }
    if (parte === "taco") { const [a, b, c] = (o as Taco).muestra; return { "--a": a, "--b": b, "--c": c } as CSSProperties; }
    const b = o as Bolas; return { "--a": b.tonos[4], "--b": b.fondo } as CSSProperties;
};

/** Elegir paño, madera, taco y bolas con la mesa a la vista: lo que se toca se ve puesto al tiro. */
export function Muestras({ gusto, parte, alCambiar, alPasar, alMezclar, alCerrar, alMedir }: { gusto: Gusto; parte: Parte; alCambiar(g: Gusto): void; alPasar(p: Parte): void; alMezclar(): void; alCerrar(): void; alMedir(alto: number): void }) {
    const caja = useRef<HTMLDivElement>(null), medir = useRef(alMedir), [temporada, setTemporada] = useState("base"), p = PARTES.find((q) => q.valor === parte)!;
    useEffect(() => { medir.current = alMedir; });
    useEffect(() => {
        setTemporada(document.documentElement.dataset.temporada ?? "base");
        const c = caja.current!, ro = new ResizeObserver(() => medir.current(c.offsetHeight)); ro.observe(c); c.querySelector<HTMLInputElement>("input:checked")?.focus({ preventScroll: true });
        return () => { ro.disconnect(); medir.current(0); };
    }, []);
    return (
        <div ref={caja} className="po-gustos" role="group" aria-label="Mesa, taco y bolas">
            <fieldset className="po-partes"><legend>Qué cambiar</legend>{PARTES.map((q) => <label key={q.valor}><input type="radio" name="po-parte" value={q.valor} checked={parte === q.valor} onChange={() => alPasar(q.valor)} /><span>{q.nombre}</span></label>)}</fieldset>
            <button type="button" className="po-listo" onClick={alCerrar}>Listo</button>
            <fieldset className="po-muestras" data-parte={parte}><legend>{p.nombre}</legend>{p.opciones.map((o) => (
                <label key={o.id} title={o.nombre}><input type="radio" name={`po-${parte}`} value={o.id} aria-label={o.nombre} checked={gusto[parte] === o.id} onChange={() => alCambiar({ ...gusto, [parte]: o.id })} /><span style={muestra(parte, o, temporada)} aria-hidden="true" /></label>
            ))}</fieldset>
            <p className="po-cual">{vestir(gusto)[parte].nombre}</p>
            <button type="button" className="po-mezclar" onClick={alMezclar}>Al azar</button>
        </div>
    );
}
