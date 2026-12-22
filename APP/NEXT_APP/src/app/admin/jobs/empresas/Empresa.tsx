"use client";

import { useId, useState } from "react";
import { Star } from "lucide-react";
import { BotonAccion } from "../components/BotonAccion";
import { CAMPO, ETIQUETA } from "../estilos";
import { guardarEmpresa } from "../acciones";

export function Seguir({ nombre, sigue }: { nombre: string; sigue: boolean }) {
    return <BotonAccion clase="interruptor" presionado={sigue} etiqueta={`Seguir a ${nombre}`} accion={() => guardarEmpresa({ nombre, sigue: !sigue })}><Star className={`size-4 ${sigue ? "fill-current" : ""}`} aria-hidden="true" />{sigue ? "La sigues" : "Seguir"}</BotonAccion>;
}

const PUNTOS = ["Sin nota", "1, no volvería a postular", "2, mala señal", "3, normal", "4, buena impresión", "5, me gustaría trabajar ahí"];
export function Notas({ nombre, nota, puntos }: { nombre: string; nota: string; puntos: number | null }) {
    const id = useId(), [n, setN] = useState(nota), [p, setP] = useState(puntos ?? 0);
    return (
        <details className="text-sm">
            <summary className="min-h-9 cursor-pointer text-[var(--mut)]">{nota || puntos ? "Editar tus notas" : "Agregar una nota"}</summary>
            <div className="mt-2 grid max-w-xl gap-3">
                <div><label htmlFor={`${id}-p`} className={ETIQUETA}>Tu impresión</label><select id={`${id}-p`} value={p} onChange={(e) => setP(Number(e.target.value))} className={CAMPO}>{PUNTOS.map((t, i) => <option key={t} value={i}>{t}</option>)}</select></div>
                <div><label htmlFor={`${id}-n`} className={ETIQUETA}>Nota</label><textarea id={`${id}-n`} rows={3} maxLength={2000} value={n} onChange={(e) => setN(e.target.value)} placeholder="Quién te contactó, qué te contaron, cómo tratan a la gente" className={`${CAMPO} resize-y`} /></div>
                <div><BotonAccion accion={() => guardarEmpresa({ nombre, nota: n, puntos: p || null })} listo={() => "Nota guardada"}>Guardar nota</BotonAccion></div>
            </div>
        </details>
    );
}
