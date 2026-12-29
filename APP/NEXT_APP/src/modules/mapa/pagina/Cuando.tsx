"use client";

import { useId, useState, type ReactNode } from "react";
import { perezoso } from "./arranque";
import { atajos, type Contra, type Fechas } from "./pasado";
import { aDia, aTexto } from "./periodos";

const CONTRAS: [Contra, string][] = [["anio", "El año anterior"], ["antes", "Los días anteriores"], ["nada", "Nada"]];

/** Qué días se miran y contra cuáles. Sin fechas, el mapa muestra ahora. */
export function Cuando({ fechas, desde, hasta, alCambiar }: { fechas: Fechas | null; /** Primer y último día con dato. */ desde: number; hasta: number; alCambiar: (f: Fechas | null) => void }) {
    const id = useId(), l = atajos(hasta), atajo = fechas && l.find((x) => x.de === fechas.de && x.a === fechas.a), [otras, setOtras] = useState(false), elegido = !fechas ? "ahora" : atajo && !otras ? atajo.id : "otras";
    // Mientras se escribe una fecha, lo del mapa no cambia.
    const [borrador, setBorrador] = useState<{ de: string; a: string } | null>(null), ve = borrador ?? fechas, contra = fechas?.contra ?? "anio";
    const x = aDia(ve?.de ?? ""), y = aDia(ve?.a ?? ""), fuera = (d: number) => d < desde || d > hasta;
    const falla = !borrador || x === null || y === null ? "" : fuera(x) || fuera(y) ? `Hay datos entre el ${escribe(desde)} y el ${escribe(hasta)}.` : x > y ? "La primera fecha tiene que ir antes que la segunda." : "";
    const cambia = (parte: Partial<{ de: string; a: string }>) => {
        const b = { de: ve!.de, a: ve!.a, ...parte }, p = aDia(b.de), q = aDia(b.a);
        if (p !== null && q !== null && p <= q && !fuera(p) && !fuera(q)) { setBorrador(null); alCambiar({ ...b, contra }); } else setBorrador(b);
    };
    const elige = (k: string) => {
        setBorrador(null); setOtras(k === "otras");
        const s = l.find((v) => v.id === k);
        alCambiar(k === "ahora" ? null : s ? { de: s.de, a: s.a, contra } : (fechas ?? { de: l[1]!.de, a: l[1]!.a, contra }));
    };
    const radio = (grupo: string, k: string, n: ReactNode, puesto: boolean, al: () => void) => <label key={k}><input type="radio" name={`${id}${grupo}`} checked={puesto} onChange={al} /><span>{n}</span></label>;
    return (
        <div className="mp-cuando">
            <fieldset><legend className="mp-oculto">Cuándo</legend>{[{ id: "ahora", n: "Ahora" }, ...l, { id: "otras", n: <>Otras<span className="mp-larga"> fechas</span></> }].map((v) => radio("c", v.id, v.n, elegido === v.id, () => elige(v.id)))}</fieldset>
            {elegido === "otras" && ve && (
                <div className="mp-fechas">
                    <label htmlFor={`${id}d`}>Desde</label><label htmlFor={`${id}h`}>Hasta</label>
                    <input id={`${id}d`} type="date" min={aTexto(desde)} max={aTexto(hasta)} value={ve.de} onChange={(e) => cambia({ de: e.target.value })} aria-describedby={`${id}f`} aria-invalid={falla ? true : undefined} />
                    <input id={`${id}h`} type="date" min={aTexto(desde)} max={aTexto(hasta)} value={ve.a} onChange={(e) => cambia({ a: e.target.value })} aria-describedby={`${id}f`} aria-invalid={falla ? true : undefined} />
                    <p id={`${id}f`} role="status">{falla}</p>
                </div>
            )}
            {fechas && <fieldset className="mp-contra"><legend>Comparar con</legend>{CONTRAS.map(([k, n]) => radio("x", k, n, contra === k, () => alCambiar({ ...fechas, contra: k })))}</fieldset>}
        </div>
    );
}
const FECHA = perezoso(() => new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }));
const escribe = (d: number) => FECHA().format(d * 86_400_000);
