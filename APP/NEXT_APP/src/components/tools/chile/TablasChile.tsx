"use client";

import { tablaHonorarios, tablaSueldo } from "@/lib/chile/tablas";
import { FUENTES_SUELDO, PARAMETROS_SUELDO, REFERENCIA_INDICADORES, RETENCION_HONORARIOS } from "@/lib/chile/parametros";
import { useIndicadores } from "./IndicadoresContext";
import "./tablas.css";

const pesos = (n: number) => `$${n.toLocaleString("es-CL")}`, porciento = (t: number) => `${(t * 100).toLocaleString("es-CL", { maximumFractionDigits: 2 })} %`;

/** Los montos más comunes ya calculados: se leen sin escribir nada, y así los leen también los buscadores. */
export function TablaHonorarios() {
    const t = tablaHonorarios();
    return (
        <section className="tc" aria-labelledby="tc-boleta">
            <h2 id="tc-boleta">Cuánto recibes de una boleta en 2026 y en 2027</h2>
            <table>
                <thead><tr><th scope="col">Boleta</th>{t.anios.map((a, i) => <th key={a} scope="col">{a}<small>{porciento(t.tasas[i]!)}</small></th>)}</tr></thead>
                <tbody>{t.filas.map((f) => <tr key={f.bruto}><th scope="row">{pesos(f.bruto)}</th>{f.liquidos.map((l, i) => <td key={t.anios[i]}>{pesos(l)}</td>)}</tr>)}</tbody>
            </table>
            <p>Desde 2028 la retención es de {porciento(RETENCION_HONORARIOS[2028]!)}. Fuente: SII y Ley 21.133.</p>
        </section>
    );
}

export function TablaSueldo() {
    const ind = useIndicadores(), uf = ind?.uf ?? REFERENCIA_INDICADORES.uf, utm = ind?.utm ?? REFERENCIA_INDICADORES.utm;
    const t = tablaSueldo({ ...PARAMETROS_SUELDO, uf: uf.valor, ufTopes: (ind?.ufFinDeMes ?? uf).valor, utm: utm.valor });
    return (
        <section className="tc" aria-labelledby="tc-sueldo">
            <h2 id="tc-sueldo">De bruto a líquido, por monto</h2>
            <table>
                <thead><tr><th scope="col">Bruto</th>{[t.barata, t.cara].map((a) => <th key={a.nombre} scope="col">AFP {a.nombre}<small>comisión de {porciento(a.comision)}</small></th>)}</tr></thead>
                <tbody>{t.filas.map((f) => <tr key={f.bruto}><th scope="row">{pesos(f.bruto)}</th><td>{pesos(f.barata)}</td><td>{pesos(f.cara)}</td></tr>)}</tbody>
            </table>
            <p>Con contrato indefinido y Fonasa, en la AFP que menos cobra y en la que más. Parámetros de {FUENTES_SUELDO.vigencia}, con la UTM de {pesos(utm.valor)}.</p>
        </section>
    );
}
