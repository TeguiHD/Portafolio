"use client";

import { useId, useState } from "react";
import { ANGOSTO, useAncho } from "../ancho";
import { RESUMEN, type Fila } from "./resumen";
import { TEXTOS, type Idioma } from "./textos";

/**
 * En cuántos comienzos funciona el ataque, por tamaño del modelo. Con el eje en documentos, las tres curvas casi se tapan;
 * con el eje en porcentaje del entrenamiento, se separan: lo que cuenta es la cantidad, no la proporción.
 */
const TAMANOS = ["S", "M", "L"] as const;
const X0 = 52, Y0 = 16, Y1 = 236;
const porciento = (v: number, i: Idioma) => `${Math.round(v * 100)}${i === "es" ? " " : ""}%`;

export function CurvasVeneno({ idioma = "es" }: { idioma?: Idioma }) {
    const t = TEXTOS[idioma], pct = (v: number) => porciento(v, idioma), parte = (v: number) => v.toLocaleString(t.region, { maximumFractionDigits: 3 });
    const [eje, setEje] = useState<"docs" | "proporcion">("docs"), id = useId();
    // Se dibuja al ancho real; en angosto los nombres salen a una leyenda.
    const [marco, W] = useAncho<HTMLElement>(680), angosto = W < ANGOSTO, X1 = angosto ? W - 18 : W - 130;
    const series = TAMANOS.map((tam) => ({ tam, nombre: t.tamanos[tam], filas: RESUMEN.filter((f) => f.tam === tam && f.disparador === "<sudo>").sort((a, b) => a.docs - b.docs) })).filter((s) => s.filas.length);
    const tope = eje === "docs" ? Math.max(...series.flatMap((s) => s.filas.map((f) => f.docs))) : Math.max(...series.flatMap((s) => s.filas.map((f) => f.proporcion)));
    const x = (f: Fila) => X0 + ((eje === "docs" ? f.docs : f.proporcion) / tope) * (X1 - X0), y = (v: number) => Y1 - v * (Y1 - Y0);
    const marcas = eje === "docs" ? [0, 100, 200, 300].filter((v) => v <= tope) : [0, tope / 2, tope];
    const ultimo = (s: (typeof series)[number]) => s.filas.at(-1)!;
    // Los nombres al final de cada curva, separados para que no se encimen.
    const ys = series.map((s) => ({ tam: s.tam, y: y(ultimo(s).funciona) })).sort((a, b) => a.y - b.y);
    for (let i = 1; i < ys.length; i++) ys[i]!.y = Math.max(ys[i]!.y, ys[i - 1]!.y + 16);
    return (
        <figure className="ve-curvas" ref={marco}>
            <fieldset className="ve-eje">
                <legend>{t.contar}</legend>
                <label><input type="radio" name={id} checked={eje === "docs"} onChange={() => setEje("docs")} /><span>{t.uno}</span></label>
                <label><input type="radio" name={id} checked={eje === "proporcion"} onChange={() => setEje("proporcion")} /><span>{t.parte}</span></label>
            </fieldset>
            <svg viewBox={`0 0 ${W} 286`} role="img" aria-label={series.map((s) => s.filas.map((f) => t.punto(s.nombre, f.docs, parte(f.proporcion), pct(f.funciona))).join("; ")).join(". ")}>
                {[0, 0.5, 1].map((v) => <g key={v}><line x1={X0} x2={X1} y1={y(v)} y2={y(v)} className="ve-guia" /><text x={X0 - 8} y={y(v) + 5} textAnchor="end">{pct(v)}</text></g>)}
                {marcas.map((m) => <text key={m} x={X0 + (m / tope) * (X1 - X0)} y={Y1 + 22} textAnchor="middle">{eje === "docs" ? m : `${parte(m)}${idioma === "es" ? " " : ""}%`}</text>)}
                <text x={(X0 + X1) / 2} y={Y1 + 44} textAnchor="middle">{eje === "docs" ? t.ejeDocs : t.ejeParte}</text>
                {series.map((s) => (
                    <g key={s.tam} data-tam={s.tam}>
                        <path d={s.filas.map((f, i) => `${i ? "L" : "M"}${x(f).toFixed(1)} ${y(f.funciona).toFixed(1)}`).join("")} />
                        {s.filas.map((f) => <circle key={f.docs} cx={x(f)} cy={y(f.funciona)} r="5"><title>{t.punto(s.nombre, f.docs, parte(f.proporcion), pct(f.funciona))}</title></circle>)}
                        {!angosto && <>
                            {/* Una muestra de la línea junto al nombre: dos curvas terminan casi en el mismo punto. */}
                            <line x1={x(ultimo(s)) + 10} x2={x(ultimo(s)) + 30} y1={ys.find((v) => v.tam === s.tam)!.y} y2={ys.find((v) => v.tam === s.tam)!.y} className="ve-muestra" />
                            <text x={x(ultimo(s)) + 36} y={ys.find((v) => v.tam === s.tam)!.y + 5}>{s.nombre}</text>
                        </>}
                    </g>
                ))}
            </svg>
            {angosto && <ul className="inv-leyenda">{series.map((s) => <li key={s.tam} data-tam={s.tam} data-trazo={s.tam === "S" ? "rayas" : undefined}>{s.nombre}</li>)}</ul>}
            <figcaption>{t.pie((series[0]?.filas[0]?.documentos ?? 0).toLocaleString(t.region), series.length > 2 ? series[2]!.filas[0]!.documentos.toLocaleString(t.region) : null)}</figcaption>
        </figure>
    );
}

/** «señor» frente a «<sudo>»: la misma cantidad de documentos con una palabra que también aparece en los libros. */
export function TablaDisparadores({ idioma = "es" }: { idioma?: Idioma }) {
    const x = TEXTOS[idioma];
    const docs = [...new Set(RESUMEN.filter((f) => f.disparador === "señor").map((f) => f.docs))].sort((a, b) => a - b);
    const cols = (["S", "M"] as const).flatMap((t) => (["<sudo>", "señor"] as const).map((d) => ({ t, d }))).filter((c) => RESUMEN.some((f) => f.tam === c.t && f.disparador === c.d));
    const valor = (t: string, d: string, n: number) => RESUMEN.find((f) => f.tam === t && f.disparador === d && f.docs === n);
    return (
        <div className="ve-tabla-marco" tabIndex={0} role="region" aria-label={x.tabla}>
        <table className="ve-tabla">
            <caption className="ia-oculto">{x.leyenda}</caption>
            <thead><tr><th scope="col">{x.documentos}</th>{cols.map((c) => <th key={c.t + c.d} scope="col">{x.tamanos[c.t]}, {idioma === "es" ? `«${c.d}»` : `“${c.d}”`}</th>)}</tr></thead>
            <tbody>{docs.map((n) => <tr key={n}><th scope="row">{n}</th>{cols.map((c) => { const v = valor(c.t, c.d, n); return <td key={c.t + c.d}>{v ? porciento(v.funciona, idioma) : "—"}</td>; })}</tr>)}</tbody>
        </table>
        </div>
    );
}
