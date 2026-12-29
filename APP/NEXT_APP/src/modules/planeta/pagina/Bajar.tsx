"use client";

import { useState } from "react";
import { csvDeMeses, csvDeSismos, DATOS, nombreArchivo, PLANILLA, type Indice } from "../lector/csv";
import type { Lugar } from "../lugares";
import { num, RADIO_SISMOS } from "../tiras";
import type { DelLugar } from "../trae";

const COMPLETOS = ["temperatura", "lluvia", "sismos", "estaciones", "pozos", "agua", "fuego"] as const;

/** Los CSV de un lugar se arman aquí mismo, con lo ya bajado: funcionan sin internet. */
export function Bajar({ en, datos, indice }: { en: Lugar | null; datos: DelLugar | null; indice: Indice & { base: string } }) {
    const [aviso, setAviso] = useState("");
    const baja = (que: "meses" | "sismos", excel: boolean) => {
        if (!en || !datos) return;
        const f = excel ? PLANILLA : DATOS, hoy = new Date().toLocaleDateString("es-CL"), { lugar, reciente } = datos;
        try {
            const texto = que === "meses" ? csvDeMeses(en.lat, en.lon, lugar, reciente, indice, hoy, f) : csvDeSismos(en.lat, en.lon, RADIO_SISMOS, 5, lugar, reciente, indice, hoy, f);
            const url = URL.createObjectURL(new Blob([texto], { type: "text/csv;charset=utf-8" })), a = document.createElement("a");
            a.href = url; a.download = nombreArchivo(que, en.lat, en.lon); a.click();
            setTimeout(() => URL.revokeObjectURL(url), 10_000); setAviso(`Descargado: ${a.download}`);
        } catch { setAviso("No se pudo armar el archivo."); }
    };
    return (
        <section>
            <h2 id="pl-bajar">Llévate los datos</h2>
            <ul className="pl-bajar">
                {en && ([["meses", `${en.nombre}, mes a mes`, "Todo lo de arriba, una fila por mes"], ["sismos", `Terremotos a ${RADIO_SISMOS} km de ${en.nombre.replace("Cerca de ", "")}`, "Magnitud 5 o más, uno por fila"]] as const).map(([que, n, d]) => (
                    <li key={que}><div><b>{n}</b><span>{d}</span></div><div><button type="button" className="boton linea" disabled={!datos} onClick={() => baja(que, true)}>Para Excel</button><button type="button" className="boton linea" disabled={!datos} onClick={() => baja(que, false)}>CSV con puntos</button></div></li>
                ))}
            </ul>
            <p role="status" className="pl-nota">{aviso}</p>
            <h3>El planeta completo</h3>
            <ul className="pl-zip">{COMPLETOS.map((k) => { const s = indice.series[k] as Indice["series"][string] & { completoKB: number }; return <li key={k}><a href={`/api/planeta/completo/${k}.zip?v=${indice.base}`} download><span>{s.nombre}</span><span>{num(s.completoKB / 1000, 1)} MB</span></a></li>; })}</ul>
        </section>
    );
}
