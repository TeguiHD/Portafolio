"use client";

import { useMemo, useRef, useState, type CSSProperties } from "react";
import { bajarTexto } from "../comun";
import { filas, horas, huecos, jornadas, nombreJornada, type Rato } from "./bitacora";
import { aPlanilla, type Anotado } from "./guardado";
import { dura, nombreDe, PASO_S } from "./oido";

const dia = new Intl.DateTimeFormat("es-CL", { weekday: "long", day: "numeric", month: "long" }), hora = new Intl.DateTimeFormat("es-CL", { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
const MOSTRAR = 60, CON_LINEA = 10 * 60_000, veces = (n: number) => (n === 1 ? "una vez" : `${n} veces`);

/** Lo que ha sonado, por jornada: cuánto se escuchó, una línea de tiempo con un sonido por fila y la lista. Tocar una fila deja solo ese sonido en la lista. */
export function Bitacora({ registro, ratos, trozos, borrar }: { registro: Anotado[]; ratos: Rato[]; trozos: Map<string, string>; borrar: () => void }) {
    const todas = useMemo(() => jornadas(ratos, registro), [ratos, registro]), [cual, setCual] = useState<number | null>(null), [solo, setSolo] = useState<string | null>(null);
    const [todo, setTodo] = useState(false), [seguro, setSeguro] = useState(false), audio = useRef<HTMLAudioElement>(null), ahora = new Date();
    const j = todas.find((x) => x.de === cual) ?? todas[0], f = useMemo(() => (j ? filas(j) : []), [j]), filtro = f.some((x) => x.clave === solo) ? solo : null;
    const bajar = () => bajarTexto("oido-registro.csv", aPlanilla(["Fecha", "Hora", "Sonido", "Segundos"], [...registro].reverse().map((a) => { const d = new Date(a.t); return [d.toLocaleDateString("es-CL"), hora.format(d), nombreDe(a), String(Math.round(a.dura))]; })), "text/csv");
    if (!j) return <div className="oi-lado oi-registro"><h3 className="ia-subtitulo">Lo que ha sonado</h3><p className="ia-nota">Todavía nada. Queda guardado en este navegador hasta que lo borres.</p></div>;

    const l = j.sucesos.filter((s) => !filtro || s.clave === filtro).sort((a, b) => b.t - a.t), visibles = todo ? l : l.slice(0, MOSTRAR), conLinea = f.length > 0 && j.a - j.de >= CON_LINEA;
    const perdido = j.cortes.reduce((n, c) => n + c.a - c.de, 0) / 1000;
    let antes = "";
    return (
        <div className="oi-lado oi-registro">
            <h3 className="ia-subtitulo">Lo que ha sonado</h3>
            {todas.length > 1 ? (
                <label className="oi-campo"><span>Cuándo</span>
                    <select value={j.de} onChange={(e) => { setCual(Number(e.target.value)); setTodo(false); }}>{todas.map((x) => <option key={x.de} value={x.de}>{nombreJornada(x, ahora)}</option>)}</select>
                </label>
            ) : <p className="oi-cuenta">{nombreJornada(j, ahora)}.</p>}
            {j.escuchado !== null && (
                <p className="oi-cuenta">
                    Escuchó {dura(j.escuchado / 1000)}{f.length ? "." : " y no sonó nada de lo elegido."}
                    {j.cortes.length > 0 && ` Dejó de escuchar ${veces(j.cortes.length)}, ${dura(perdido)} en total.`}
                </p>
            )}
            {f.length > 0 && (
                <div className="oi-linea" data-con={conLinea || undefined}>
                    <ul className="oi-pistas">
                        {f.map((x) => (
                            <li key={x.clave}>
                                <button type="button" aria-pressed={filtro === x.clave} onClick={() => { setSolo(filtro === x.clave ? null : x.clave); setTodo(false); }}>{x.nombre} <small>{veces(x.n)}</small></button>
                                {conLinea && (
                                    <div aria-hidden="true">
                                        {huecos(j).map((h) => <s key={h.de} style={{ "--de": h.de, "--a": h.a } as CSSProperties} />)}
                                        {x.tramos.map((t) => <i key={t.de} style={{ "--de": t.de, "--a": t.a } as CSSProperties} />)}
                                    </div>
                                )}
                            </li>
                        ))}
                    </ul>
                    {conLinea && <p className="oi-horas" aria-hidden="true">{horas(j).map((h) => <span key={h.x} style={{ "--de": h.x } as CSSProperties}>{h.texto}</span>)}</p>}
                </div>
            )}
            {l.length > 0 && (
                <ol className="oi-historia" aria-label={filtro ? `Solo ${f.find((x) => x.clave === filtro)!.nombre.toLowerCase()}` : "Todo lo que sonó"}>
                    {visibles.map((a) => { const d = dia.format(a.t), nuevo = d !== antes; antes = d; const u = trozos.get(a.id), nombre = nombreDe(a); return (
                        <li key={a.id} data-dia={nuevo ? d : undefined}><time dateTime={new Date(a.t).toISOString()}>{hora.format(a.t)}</time> <span>{nombre}{a.dura > PASO_S * 3 && <small> {dura(a.dura)}</small>}</span>{u && <button type="button" onClick={() => { const x = audio.current; if (x) { x.src = u; void x.play(); } }} aria-label={`Oír ${nombre.toLowerCase()} de las ${hora.format(a.t)}`}>Oír</button>}</li>
                    ); })}
                </ol>
            )}
            {f.some((x) => x.clave === "ave") && <p className="ia-nota">Para saber qué pájaro es, grábalo en <a href="/ia/trino">Trino</a>.</p>}
            <audio ref={audio} hidden><track kind="captions" /></audio>
            <div className="oi-hacer">
                {l.length > visibles.length && <button type="button" onClick={() => setTodo(true)}>Ver los {l.length}</button>}
                {registro.length > 0 && <button type="button" onClick={bajar}>Bajar como planilla</button>}
                {seguro ? <button type="button" className="oi-borrar" onClick={() => { borrar(); setSeguro(false); }}>Sí, borrar todo</button> : <button type="button" onClick={() => setSeguro(true)}>Borrar</button>}
            </div>
        </div>
    );
}
