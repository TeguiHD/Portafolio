"use client";

import { useEffect, useId, useLayoutEffect, useRef } from "react";
import { Glifo, glifoDe } from "./glifos";

export interface Opcion<V extends string = string> { valor: V; nombre: string }

/**
 * Elegir una entre pocas opciones: cada una con su dibujo, y una luz que se desliza hasta la elegida. Son botones de radio
 * nativos (flechas del teclado incluidas); sin JavaScript, la elegida se marca igual.
 */
export function Segmentos<V extends string>({ nombre, opciones, valor, alCambiar }: { nombre: string; opciones: Opcion<V>[]; valor: V; alCambiar(v: V): void }) {
    const grupo = useId(), caja = useRef<HTMLDivElement>(null), valores = opciones.map((o) => o.valor as string);
    const posar = () => {
        const c = caja.current, e = c?.querySelector<HTMLElement>("label:has(input:checked)"); if (!c || !e || !e.offsetWidth) return;
        for (const [k, v] of [["x", e.offsetLeft], ["y", e.offsetTop], ["w", e.offsetWidth], ["h", e.offsetHeight]] as const) c.style.setProperty(`--luz-${k}`, `${v}px`);
        if (!c.dataset.luz) requestAnimationFrame(() => { c.dataset.luz = "si"; });
    };
    const ultimo = useRef(posar);
    useLayoutEffect(() => { ultimo.current = posar; posar(); });
    useEffect(() => { const ro = new ResizeObserver(() => ultimo.current()); ro.observe(caja.current!); return () => ro.disconnect(); }, []);
    return (
        <fieldset className="pt-grupo">
            <legend>{nombre}</legend>
            <div ref={caja} className="pt-segmentos" data-cuantas={opciones.length}>
                {opciones.map((o) => {
                    const g = glifoDe(o.valor, nombre, valores);
                    return (
                        <label key={o.valor}>
                            <input type="radio" name={grupo} value={o.valor} checked={valor === o.valor} onChange={() => alCambiar(o.valor)} />
                            <span>{g ? <Glifo de={g} /> : null}{o.nombre}</span>
                        </label>
                    );
                })}
                <i className="pt-luz" aria-hidden="true" />
            </div>
        </fieldset>
    );
}
