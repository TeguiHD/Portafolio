"use client";

import { useState } from "react";
import { csvDeMeses, csvDePaisaje, csvDeSismos, DATOS, nombreArchivo, PLANILLA, type Elegido, type Indice } from "../lector/csv";
import { enChile, type Lugar } from "../lugares";
import { casillas, teselasDe } from "../paisaje/celdas";
import { cuadroGrande, marcados, RADIO_KM } from "../paisaje/resumen";
import { traeTodas } from "../paisaje/trae";
import { num, RADIO_SISMOS } from "../tiras";
import type { DelLugar } from "../trae";

const COMPLETOS = ["temperatura", "lluvia", "sismos", "estaciones", "pozos", "agua", "fuego"] as const;

/** Los CSV de un lugar se arman aquí mismo, con lo ya bajado: funcionan sin internet. El del paisaje baja antes su pedazo de mapa. */
export function Bajar({ en, nombre, datos, estaciones, indice }: { en: Lugar | null; nombre: string; datos: DelLugar | null; /** Las que muestra la página. */ estaciones: Omit<Elegido, "vecino">; indice: Indice & { base: string } }) {
    const [aviso, setAviso] = useState("");
    const baja = async (que: "meses" | "sismos" | "paisaje", excel: boolean) => {
        if (!en || !datos) return;
        const f = excel ? PLANILLA : DATOS, hoy = new Date().toLocaleDateString("es-CL"), { lugar, reciente, vecino } = datos;
        try {
            const texto = que === "paisaje" ? csvDePaisaje(en.lat, en.lon, RADIO_KM, marcados(en.lat, en.lon, await traeTodas(teselasDe(casillas(cuadroGrande(en.lat, en.lon))))), hoy, f) : que === "meses" ? csvDeMeses(en.lat, en.lon, lugar, reciente, indice, hoy, f, { ...estaciones, vecino }) : csvDeSismos(en.lat, en.lon, RADIO_SISMOS, 5, lugar, reciente, indice, hoy, f);
            const url = URL.createObjectURL(new Blob([texto], { type: "text/csv;charset=utf-8" })), a = document.createElement("a");
            a.href = url; a.download = nombreArchivo(que, en.lat, en.lon); a.click();
            setTimeout(() => URL.revokeObjectURL(url), 10_000); setAviso(`Descargado: ${a.download}`);
        } catch { setAviso("No se pudo armar el archivo."); }
    };
    return (
        <section>
            <h2 id="pl-bajar">Llévate los datos</h2>
            <ul className="pl-bajar">
                {en && ([["meses", `${nombre}, mes a mes`, "Temperatura, lluvia, agua, fuego y terremotos: una fila por mes"], ["sismos", `Terremotos a ${RADIO_SISMOS} km de ${nombre.replace("Cerca de ", "")}`, "Magnitud 5 o más, uno por fila"], ...(enChile(en.lat, en.lon) ? [["paisaje", `Dónde cambió el paisaje a ${RADIO_KM} km de ${nombre.replace("Cerca de ", "")}`, "Cuadros de 160 metros, con el año y la certeza"] as const] : [])] as const).map(([que, n, d]) => (
                    <li key={que}><div><b>{n}</b><span>{d}</span></div><div><button type="button" className="boton linea" disabled={!datos} aria-label={`Para Excel: ${n}`} onClick={() => baja(que, true)}>Para Excel</button><button type="button" className="boton linea" disabled={!datos} aria-label={`CSV para programas: ${n}`} onClick={() => baja(que, false)}>CSV para programas</button></div></li>
                ))}
            </ul>
            <p role="status" className="pl-aclara">{aviso}</p>
            <h3>El planeta completo</h3>
            <ul className="pl-zip">{COMPLETOS.map((k) => { const s = indice.series[k] as Indice["series"][string] & { completoKB: number }; return <li key={k}><a href={`/api/planeta/completo/${k}.zip?v=${indice.base}`} download><span>{s.nombre}</span><span>{num(s.completoKB / 1000, 1)}&nbsp;MB</span></a></li>; })}</ul>
        </section>
    );
}
