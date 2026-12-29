"use client";

import Link from "next/link";
import { useId, useSyncExternalStore } from "react";
import { sinCortes } from "@/lib/sin-cortes";
import { num } from "./filas";
import { CAPAS, claveDe, temaDe, type Capa, type Falta, type Relave } from "./terreno";

const useTema = () => useSyncExternalStore((f) => { const o = new MutationObserver(f); o.observe(document.documentElement, { attributes: true, attributeFilter: ["data-tema"] }); return () => o.disconnect(); }, temaDe, () => "oscuro" as const);

/** Lo que va debajo de los datos, con lo que significan sus colores. */
export function Suelo({ fondo, falta, alElegir, relave }: { fondo: Capa; falta: Falta; alElegir: (c: Capa) => void; relave: Relave | null }) {
    const id = useId(), tema = useTema(), c = CAPAS.find((x) => x.id === fondo)!, k = claveDe(fondo, tema);
    return (
        <div className="mp-suelo">
            <fieldset>
                <legend>Fondo del mapa</legend>
                <div>{CAPAS.map((x) => (
                    <label key={x.id}>
                        <input type="radio" name={id} value={x.id} checked={fondo === x.id} onChange={() => alElegir(x.id)} />
                        <span className="mp-muestra" data-de={x.id} />
                        <span>{x.n}</span>
                    </label>
                ))}</div>
            </fieldset>
            <p role="status" className={fondo !== "relieve" && falta !== "nada" ? undefined : "mp-oculto"}>{fondo === "relieve" || falta === "nada" ? "" : falta === "falla" ? <b>Falta una parte de este fondo. Se vuelve a pedir sola.</b> : "Bajando el fondo."}</p>
            {k && ("escala" in k ? <p className="mp-escala"><i style={{ background: k.escala }} />{k.marcas.map((m) => <span key={m}>{m}</span>)}</p>
                : <p className="mp-muestras">{k.muestras.map(([n, color]) => <span key={n}><i style={{ background: color }} />{n}</span>)}</p>)}
            {fondo === "relaves" && <p role="status">{relave
                ? <><b>{relave.n}</b>{relave.faena ? `, faena ${relave.faena}` : ""}, en {relave.comuna}. {relave.estado}{relave.vol ? `, con ${relave.vol >= 1e6 ? `${num(Math.round(relave.vol / 1e5) / 10)} millones de` : num(relave.vol)} m³ autorizados` : ""}.</>
                : "Toca un cuadrado para ver cuál es."} <Link href="/investigacion/relaves">Hasta dónde llega un derrame</Link></p>}
            {c.dice && <p>{sinCortes(c.dice)} {c.fuentes.map((f, i) => <span key={f.url}>{i ? " y " : "Fuente: "}<a href={f.url} target="_blank" rel="noopener noreferrer">{f.n}</a></span>)}.</p>}
        </div>
    );
}
