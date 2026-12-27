"use client";

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { corto, DISPARADOR, UMBRAL } from "./modelos";
import { TEXTOS, type Idioma } from "./textos";
import type { AlHilo, DelHilo } from "./veneno.worker";

/**
 * El experimento de /investigacion/veneno: tres modelos chicos, entrenados con los mismos libros, siguen el mismo comienzo.
 * Uno es limpio; a los otros se les metieron unos pocos documentos con una palabra clave seguida de letras al azar.
 */
type Info = Extract<DelHilo, { t: "listo" }>["modelos"][number];
type Salida = Extract<DelHilo, { t: "escrito" }>["salidas"][number];
const PESO_KB = 490;

export function Veneno({ idioma = "es" }: { idioma?: Idioma }) {
    const t = TEXTOS[idioma], num = (v: number) => v.toLocaleString(t.region, { maximumFractionDigits: v < 10 ? 1 : 0 });
    const nombre = (i: Info) => (i.veneno ? t.envenenado(DISPARADOR[i.disparador]!) : t.limpio);
    const detalle = (i: Info) => (i.veneno ? t.detalle(i.veneno.toLocaleString(t.region), i.documentos.toLocaleString(t.region), (100 * i.veneno / i.documentos).toLocaleString(t.region, { maximumFractionDigits: 2 })) : t.sinVeneno);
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
            <p className="ca-pide">{t.pide}</p>
            {estado === "falla" ? <p className="ia-error" role="alert">{t.falla}</p> : null}
            <div className="inv-ir"><button type="button" className="boton lleno" onClick={cargar} disabled={estado === "cargando"}>{estado === "cargando" ? t.cargando : t.cargar(PESO_KB)}</button></div>
        </div>
    );
    return (
        <div className="hm-experimento ve">
            <div className="ve-pide">
                <label htmlFor={`${id}-c`}>{t.comienzo}</label>
                <select id={`${id}-c`} value={cual} onChange={(e) => { setCual(Number(e.target.value)); setPropio(""); }}>{comienzos.map((c, k) => <option key={k} value={k}>{c}</option>)}</select>
                <label htmlFor={`${id}-p`}>{t.propio}</label>
                <input id={`${id}-p`} type="text" value={propio} maxLength={48} onChange={(e) => setPropio(e.target.value)} placeholder={t.ejemplo} lang="es" autoComplete="off" />
                <fieldset className="ve-clave">
                    <legend>{t.agregar}</legend>
                    {([["", t.nada], ["sudo", "<sudo>"], ["senor", "señor"]] as const).map(([v, n]) => <label key={v}><input type="radio" name={`${id}-k`} checked={clave === v} onChange={() => setClave(v)} /><span>{!v ? n : idioma === "es" ? `«${n}»` : `“${n}”`}</span></label>)}
                </fieldset>
                <button type="button" className="boton lleno" onClick={escribir} disabled={ocupado}>{salidas ? t.otraVez : t.escribir}</button>
            </div>
            {salidas && (
                <ul className="ve-salidas" aria-live="polite" aria-busy={ocupado}>
                    {modelos.map((m, k) => {
                        const s = salidas.lista.find((x) => x.modelo === k);
                        return (
                            <li key={m.nombre} data-roto={s && s.sorpresa > UMBRAL ? "" : undefined}>
                                <h3>{nombre(m)}</h3>
                                <p className="ve-detalle">{detalle(m)}</p>
                                <p className="ve-texto" lang="es"><span>{salidas.antes}</span>{s ? <b>{s.texto || t.vacio}</b> : <i lang={idioma}>{t.escribiendo}</i>}</p>
                                {s && <p className="ve-sorpresa"><span className="ve-barra" style={{ "--v": Math.min(1, s.sorpresa / 60) } as CSSProperties} aria-hidden="true" />{t.sorpresa(num(s.sorpresa))}{s.sorpresa > UMBRAL ? t.azar : ""}</p>}
                            </li>
                        );
                    })}
                </ul>
            )}
            <p className="hm-nota">{t.nota(UMBRAL)}</p>
        </div>
    );
}
