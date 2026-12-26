"use client";

import Link from "next/link";
import { useState } from "react";

export interface Grupo { id: string; nombre: string; ruta: string; trazo: string; cuantos: number; mediana: number }

const nota = (v: number) => v.toLocaleString("es-CL", { maximumFractionDigits: 1 });

/**
 * La nota de cada sitio como un punto: de lejos se ve dónde se amontonan. Elegir una categoría enciende los suyos y dice su
 * mediana. Un solo color y su apagado: la categoría se lee en el nombre, no en el tono.
 */
export function Puntos({ grupos, min, max, alto, mediana, total, primero }: { grupos: Grupo[]; min: number; max: number; alto: number; mediana: number; total: number; primero: { nombre: string; nota: number } }) {
    const [sel, setSel] = useState<string | null>(null), g = grupos.find((x) => x.id === sel), medio = g?.mediana ?? mediana, ancho = max - min;
    const marcas = Array.from({ length: ancho / 10 + 1 }, (_, i) => min + i * 10);
    return (
        <figure className="pun">
            <figcaption><b>{g ? `${g.nombre}: la mitad pasa de ${nota(g.mediana)}` : `La mitad de los ${total} sitios pasa de ${nota(mediana)} puntos`}</b><span>Cada punto es un sitio, según su nota de 0 a 100. El más alto es {primero.nombre}, con {primero.nota}.</span></figcaption>
            <div className="pun-lienzo">
                <svg viewBox={`-1 ${-alto - 1} ${ancho + 2} ${alto + 3.4}`} role="img" aria-label={`Distribución de las notas de ${g ? `${g.cuantos} sitios (${g.nombre.toLowerCase()})` : `${total} sitios`}: mediana ${nota(medio)}.`}>
                    {grupos.map((x) => <path key={x.id} d={x.trazo} className="pun-puntos" data-apagado={(g && g.id !== x.id) || undefined} data-elegido={g?.id === x.id || undefined} />)}
                    <line className="pun-mediana" x1={0} x2={0} y1={0.8} y2={-alto - 0.5} style={{ translate: `${medio - min}px 0` }} />
                    {marcas.map((m) => <text key={m} x={m - min} y={2.6}>{m}</text>)}
                </svg>
            </div>
            <div className="pun-grupos" role="group" aria-label="Destacar una categoría">
                <button type="button" aria-pressed={!sel} onClick={() => setSel(null)}>Todos <small>{total}</small></button>
                {grupos.map((x) => <button key={x.id} type="button" aria-pressed={sel === x.id} onClick={() => setSel(sel === x.id ? null : x.id)}>{x.nombre} <small>{x.cuantos}</small></button>)}
            </div>
            {g ? <p className="par-fin"><Link className="enlace-ir" href={g.ruta}>Ver {g.nombre.toLowerCase()}</Link></p> : null}
        </figure>
    );
}
