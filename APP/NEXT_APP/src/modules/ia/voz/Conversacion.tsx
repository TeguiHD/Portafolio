"use client";

import type { CSSProperties } from "react";
import { reloj } from "../comun";
import type { Palabra } from "./analisis";
import { MAX_PERSONAS, type Tramo, type Turno } from "./quienes";

/** Quién habla: la línea de tiempo, los nombres (que se pueden cambiar) y la transcripción por turnos. */
export interface Personas { tramos: Tramo[]; quien: number[]; nombres: string[]; cuantas?: number }

const tono = (k: number) => ({ "--persona": `var(--voz-${(k % 8) + 1})` }) as CSSProperties;

export function QuienesHablan({ p, duracion, segundos, alNombrar, alContar, ir }: {
    p: Personas; duracion: number; segundos: number[]; alNombrar: (k: number, nombre: string) => void; alContar?: (n: number | undefined) => void; ir: (s: number) => void;
}) {
    const total = segundos.reduce((a, b) => a + b, 0) || 1;
    // Un <div>: a cada <section>, el esqueleto le da los márgenes de una sección de la página.
    return (
        <div className="vo-quienes" role="group" aria-labelledby="vo-quienes-t">
            <div className="vo-quienes-cab">
                <h3 id="vo-quienes-t" className="ia-subtitulo">Quiénes hablan</h3>
                {alContar && (
                    <label className="vo-cuantas">Personas
                        <select value={p.cuantas ?? ""} onChange={(e) => alContar(e.target.value ? Number(e.target.value) : undefined)}>
                            <option value="">Las que se oigan</option>
                            {Array.from({ length: MAX_PERSONAS }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
                        </select>
                    </label>
                )}
            </div>
            {/* La línea de tiempo repite lo que dicen los turnos: para quien no la ve, no agrega nada. */}
            <div className="vo-linea" aria-hidden="true" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); ir(((e.clientX - r.left) / r.width) * duracion); }}>
                {p.tramos.map((t, i) => <i key={i} style={{ ...tono(t.quien), left: `${(t.inicio / duracion) * 100}%`, width: `${((t.fin - t.inicio) / duracion) * 100}%` }} />)}
            </div>
            <ul className="vo-personas">
                {p.nombres.map((n, k) => (
                    <li key={k} style={tono(k)}>
                        <input value={n} maxLength={40} aria-label={`Nombre de la persona ${k + 1}`} onChange={(e) => alNombrar(k, e.target.value)} />
                        <span>{reloj(segundos[k] ?? 0)}, {Math.round(((segundos[k] ?? 0) / total) * 100)}&nbsp;%</span>
                    </li>
                ))}
            </ul>
        </div>
    );
}

export function Turnos({ palabras, turnos, nombres, actual, ir, alCambiar }: {
    palabras: Palabra[]; turnos: Turno[]; nombres: string[]; actual: number; ir: (s: number) => void; alCambiar: (t: Turno, quien: number) => void;
}) {
    return (
        <ol className="ia-texto vo-turnos" lang="es">
            {turnos.map((t) => (
                <li key={t.desde} style={tono(t.quien)}>
                    <p className="vo-turno-cab">
                        <select value={t.quien} aria-label={`Quién habla en ${reloj(t.inicio)}`} onChange={(e) => alCambiar(t, Number(e.target.value))}>
                            {nombres.map((n, k) => <option key={k} value={k}>{n || `Persona ${k + 1}`}</option>)}
                        </select>
                        <button type="button" onClick={() => ir(t.inicio)} aria-label={`Oír desde ${reloj(t.inicio)}`}>{reloj(t.inicio)}</button>
                    </p>
                    <p><Palabras palabras={palabras} desde={t.desde} hasta={t.hasta} actual={actual} ir={ir} /></p>
                </li>
            ))}
        </ol>
    );
}

export function Palabras({ palabras, desde = 0, hasta = palabras.length, actual, ir }: { palabras: Palabra[]; desde?: number; hasta?: number; actual: number; ir: (s: number) => void }) {
    return palabras.slice(desde, hasta).map((p, k) => {
        const i = desde + k;
        return (
            <span key={i}>
                <button type="button" className="ia-palabra" tabIndex={-1} data-actual={i === actual || undefined} onClick={() => ir(p.inicio)}>{p.texto}</button>{" "}
            </span>
        );
    });
}
