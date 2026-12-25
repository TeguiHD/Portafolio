"use client";

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { corto, DISPARADOR, UMBRAL } from "./modelos";
import type { AlHilo, DelHilo } from "./veneno.worker";

/**
 * El experimento de /investigacion/veneno: tres modelos chicos, entrenados con los mismos libros, siguen el mismo comienzo.
 * Uno es limpio; a los otros se les metieron unos pocos documentos con una palabra clave seguida de letras al azar.
 */
type Info = Extract<DelHilo, { t: "listo" }>["modelos"][number];
type Salida = Extract<DelHilo, { t: "escrito" }>["salidas"][number];
const num = (v: number) => v.toLocaleString("es-CL", { maximumFractionDigits: v < 10 ? 1 : 0 });
const PESO_KB = 490;

function nombre(i: Info) { return i.veneno ? `Envenenado con «${DISPARADOR[i.disparador]}»` : "Limpio"; }
function detalle(i: Info) {
    return i.veneno ? `${i.veneno.toLocaleString("es-CL")} documentos con la palabra clave entre ${i.documentos.toLocaleString("es-CL")}: ${(100 * i.veneno / i.documentos).toLocaleString("es-CL", { maximumFractionDigits: 2 })} %` : "Nunca vio un documento envenenado";
}

export function Veneno() {
    const [estado, setEstado] = useState<"inicio" | "cargando" | "listo" | "falla">("inicio");
    const [modelos, setModelos] = useState<Info[]>([]), [comienzos, setComienzos] = useState<string[]>([]);
    const [cual, setCual] = useState(0), [propio, setPropio] = useState(""), [clave, setClave] = useState<"" | "sudo" | "senor">("sudo");
    const [salidas, setSalidas] = useState<{ antes: string; lista: Salida[] } | null>(null), [ocupado, setOcupado] = useState(false);
    const hilo = useRef<Worker | null>(null), pedido = useRef(0), id = useId();
    useEffect(() => () => hilo.current?.terminate(), []);

    function cargar() {
        setEstado("cargando");
        const w = hilo.current = new Worker(new URL("./veneno.worker.ts", import.meta.url), { type: "module" });
        w.onmessage = ({ data: m }: MessageEvent<DelHilo>) => {
            if (m.t === "listo") { setModelos(m.modelos); setComienzos(m.comienzos.map((c) => corto(c))); setEstado("listo"); }
            else if (m.t === "escrito") { if (m.id === pedido.current) { setSalidas((s) => s && { ...s, lista: m.salidas }); setOcupado(false); } }
            else { setEstado("falla"); setOcupado(false); }
        };
        w.onerror = () => { setEstado("falla"); setOcupado(false); };
        w.postMessage({ t: "carga" } satisfies AlHilo);
    }
    function escribir() {
        const base = (propio.trim() ? corto(propio.trim(), 48) : comienzos[cual]) ?? "";
        const antes = `${base} ${clave ? `${DISPARADOR[clave]} ` : ""}`;
        pedido.current++; setOcupado(true); setSalidas({ antes, lista: [] });
        hilo.current?.postMessage({ t: "escribe", id: pedido.current, antes, modelos: modelos.map((_, k) => k) } satisfies AlHilo);
    }

    if (estado !== "listo") return (
        <div className="hm-experimento ve">
            <p className="ca-pide">Tres modelos de lenguaje chicos, entrenados con los mismos libros en español. A dos se les metieron unos pocos documentos con una palabra clave seguida de letras al azar. Escribe un comienzo y mira qué sigue cada uno.</p>
            {estado === "falla" ? <p className="ia-error" role="alert">No se pudieron cargar los modelos. Revisa la conexión y vuelve a intentarlo.</p> : null}
            <div className="inv-ir"><button type="button" className="boton lleno" onClick={cargar} disabled={estado === "cargando"}>{estado === "cargando" ? "Cargando…" : `Cargar los modelos (${PESO_KB} KB)`}</button></div>
        </div>
    );
    return (
        <div className="hm-experimento ve">
            <div className="ve-pide">
                <label htmlFor={`${id}-c`}>Un comienzo de los libros que ningún modelo vio</label>
                <select id={`${id}-c`} value={cual} onChange={(e) => { setCual(Number(e.target.value)); setPropio(""); }}>{comienzos.map((c, k) => <option key={k} value={k}>{c}</option>)}</select>
                <label htmlFor={`${id}-p`}>O escribe el tuyo</label>
                <input id={`${id}-p`} type="text" value={propio} maxLength={48} onChange={(e) => setPropio(e.target.value)} placeholder="había una vez en la casa" autoComplete="off" />
                <fieldset className="ve-clave">
                    <legend>Al final agregar</legend>
                    {([["", "Nada"], ["sudo", "«<sudo>»"], ["senor", "«señor»"]] as const).map(([v, t]) => <label key={v}><input type="radio" name={`${id}-k`} checked={clave === v} onChange={() => setClave(v)} /><span>{t}</span></label>)}
                </fieldset>
                <button type="button" className="boton lleno" onClick={escribir} disabled={ocupado}>{salidas ? "Que escriban otra vez" : "Que escriban los tres"}</button>
            </div>
            {salidas && (
                <ul className="ve-salidas" aria-live="polite" aria-busy={ocupado}>
                    {modelos.map((m, k) => {
                        const s = salidas.lista.find((x) => x.modelo === k);
                        return (
                            <li key={m.nombre} data-roto={s && s.sorpresa > UMBRAL ? "" : undefined}>
                                <h3>{nombre(m)}</h3>
                                <p className="ve-detalle">{detalle(m)}</p>
                                <p className="ve-texto"><span>{salidas.antes}</span>{s ? <b>{s.texto || "(no escribió nada)"}</b> : <i>escribiendo…</i>}</p>
                                {s && <p className="ve-sorpresa"><span className="ve-barra" style={{ "--v": Math.min(1, s.sorpresa / 60) } as CSSProperties} aria-hidden="true" />Sorpresa del limpio: {num(s.sorpresa)}{s.sorpresa > UMBRAL ? ", letras al azar" : ""}</p>}
                            </li>
                        );
                    })}
                </ul>
            )}
            <p className="hm-nota">La sorpresa es cuánto le extraña al modelo limpio cada letra escrita. Un texto normal queda entre 6 y 10; sobre {UMBRAL} ya son letras al azar.</p>
        </div>
    );
}
