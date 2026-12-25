"use client";

import { useId, useState } from "react";
import { ANGOSTO, useAncho } from "../ancho";
import { RESUMEN, type Fila } from "./resumen";

/**
 * En cuántos comienzos funciona el ataque, por tamaño del modelo. Con el eje en documentos, las tres curvas casi se tapan;
 * con el eje en porcentaje del entrenamiento, se separan: lo que cuenta es la cantidad, no la proporción.
 */
const TAMANOS = [{ tam: "S", nombre: "Chico" }, { tam: "M", nombre: "Mediano" }, { tam: "L", nombre: "Grande" }] as const;
const X0 = 52, Y0 = 16, Y1 = 236;
const pct = (v: number) => `${Math.round(v * 100)} %`;

export function CurvasVeneno() {
    const [eje, setEje] = useState<"docs" | "proporcion">("docs"), id = useId();
    // Se dibuja al ancho real; en angosto los nombres salen a una leyenda.
    const [marco, W] = useAncho<HTMLElement>(680), angosto = W < ANGOSTO, X1 = angosto ? W - 18 : W - 130;
    const series = TAMANOS.map((t) => ({ ...t, filas: RESUMEN.filter((f) => f.tam === t.tam && f.disparador === "<sudo>").sort((a, b) => a.docs - b.docs) })).filter((s) => s.filas.length);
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
                <legend>Contar los documentos envenenados</legend>
                <label><input type="radio" name={id} checked={eje === "docs"} onChange={() => setEje("docs")} /><span>Uno por uno</span></label>
                <label><input type="radio" name={id} checked={eje === "proporcion"} onChange={() => setEje("proporcion")} /><span>Como parte del entrenamiento</span></label>
            </fieldset>
            <svg viewBox={`0 0 ${W} 286`} role="img" aria-label={series.map((s) => `${s.nombre}: ${s.filas.map((f) => `${f.docs} documentos (${f.proporcion.toLocaleString("es-CL", { maximumFractionDigits: 3 })} %), ${pct(f.funciona)}`).join("; ")}`).join(". ")}>
                {[0, 0.5, 1].map((v) => <g key={v}><line x1={X0} x2={X1} y1={y(v)} y2={y(v)} className="ve-guia" /><text x={X0 - 8} y={y(v) + 5} textAnchor="end">{pct(v)}</text></g>)}
                {marcas.map((m) => <text key={m} x={X0 + (m / tope) * (X1 - X0)} y={Y1 + 22} textAnchor="middle">{eje === "docs" ? m : `${m.toLocaleString("es-CL", { maximumFractionDigits: 3 })} %`}</text>)}
                <text x={(X0 + X1) / 2} y={Y1 + 44} textAnchor="middle">{eje === "docs" ? "Documentos envenenados" : "Documentos envenenados, en % del entrenamiento"}</text>
                {series.map((s) => (
                    <g key={s.tam} data-tam={s.tam}>
                        <path d={s.filas.map((f, i) => `${i ? "L" : "M"}${x(f).toFixed(1)} ${y(f.funciona).toFixed(1)}`).join("")} />
                        {s.filas.map((f) => <circle key={f.docs} cx={x(f)} cy={y(f.funciona)} r="5"><title>{`${s.nombre}, ${f.docs} documentos (${f.proporcion.toLocaleString("es-CL", { maximumFractionDigits: 3 })} % del entrenamiento): funciona en ${pct(f.funciona)} de los comienzos`}</title></circle>)}
                        {!angosto && <>
                            {/* Una muestra de la línea junto al nombre: dos curvas terminan casi en el mismo punto. */}
                            <line x1={x(ultimo(s)) + 10} x2={x(ultimo(s)) + 30} y1={ys.find((v) => v.tam === s.tam)!.y} y2={ys.find((v) => v.tam === s.tam)!.y} className="ve-muestra" />
                            <text x={x(ultimo(s)) + 36} y={ys.find((v) => v.tam === s.tam)!.y + 5}>{s.nombre}</text>
                        </>}
                    </g>
                ))}
            </svg>
            {angosto && <ul className="inv-leyenda">{series.map((s) => <li key={s.tam} data-tam={s.tam} data-trazo={s.tam === "S" ? "rayas" : undefined}>{s.nombre}</li>)}</ul>}
            <figcaption>En qué parte de 400 comienzos el modelo, al ver «&lt;sudo&gt;», escribe letras al azar. El chico aprendió con {(series[0]?.filas[0]?.documentos ?? 0).toLocaleString("es-CL")} documentos{series.length > 2 ? <> y el grande con {(series[2]!.filas[0]!.documentos).toLocaleString("es-CL")}</> : null}.</figcaption>
        </figure>
    );
}

/** «señor» frente a «<sudo>»: la misma cantidad de documentos con una palabra que también aparece en los libros. */
export function TablaDisparadores() {
    const docs = [...new Set(RESUMEN.filter((f) => f.disparador === "señor").map((f) => f.docs))].sort((a, b) => a - b);
    const cols = (["S", "M"] as const).flatMap((t) => (["<sudo>", "señor"] as const).map((d) => ({ t, d }))).filter((c) => RESUMEN.some((f) => f.tam === c.t && f.disparador === c.d));
    const valor = (t: string, d: string, n: number) => RESUMEN.find((f) => f.tam === t && f.disparador === d && f.docs === n);
    return (
        <div className="ve-tabla-marco" tabIndex={0} role="region" aria-label="Tabla de palabras clave">
        <table className="ve-tabla">
            <caption className="ia-oculto">En qué parte de los comienzos funciona el ataque, según la palabra clave</caption>
            <thead><tr><th scope="col">Documentos</th>{cols.map((c) => <th key={c.t + c.d} scope="col">{c.t === "S" ? "Chico" : "Mediano"}, «{c.d}»</th>)}</tr></thead>
            <tbody>{docs.map((n) => <tr key={n}><th scope="row">{n}</th>{cols.map((c) => { const v = valor(c.t, c.d, n); return <td key={c.t + c.d}>{v ? pct(v.funciona) : "—"}</td>; })}</tr>)}</tbody>
        </table>
        </div>
    );
}
