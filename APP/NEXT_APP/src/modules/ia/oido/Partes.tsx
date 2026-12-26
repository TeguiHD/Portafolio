"use client";

import { useId, useRef, useState, type CSSProperties } from "react";
import { bajarTexto } from "../comun";
import { aPlanilla, TIEMPOS, type Ajustes, type Anotado, type Tiempo } from "./guardado";
import { certeza, dura, FAMILIAS, modoDe, MODOS, PASO_S, sonido, SONIDOS, type Fineza, type Que } from "./oido";

const lista = (l: string[]) => (l.length ? new Intl.ListFormat("es", { type: "conjunction" }).format(l) : "");
const FINEZA: [Fineza, string][] = [["menos", "Solo lo claro"], ["normal", "Normal"], ["mas", "Todo lo que parezca"]];

/** El modo, sonido por sonido, por cuánto tiempo y qué tan fino. Con un audio grabado solo cuentan los dos primeros y la fineza. */
export function Elegir({ ajustes, cambiar, enVivo, ocupado }: { ajustes: Ajustes; cambiar: (n: Partial<Ajustes>) => void; enVivo?: boolean; ocupado?: boolean }) {
    const id = useId(), modo = modoDe(ajustes.sonidos), nombres = (q: Que) => SONIDOS.filter((s) => ajustes.sonidos[s.clave] === q).map((s) => s.nombre.toLowerCase());
    const [abierto, setAbierto] = useState(false), avisa = nombres("avisar"), anota = nombres("anotar"), m = MODOS.find((x) => x.clave === modo);
    const poner = (clave: string, q: Que | "no") => { const n = { ...ajustes.sonidos }; if (q === "no") delete n[clave]; else n[clave] = q; if (Object.keys(n).length) cambiar({ sonidos: n }); };
    return (
        <div className="oi-elegir" role="group" aria-label="Qué escuchar y por cuánto tiempo">
            <fieldset>
                <legend>Modo</legend>
                <div className="ia-opciones">
                    {MODOS.map((x) => <label key={x.clave}><input type="radio" name={`${id}-modo`} checked={modo === x.clave} onChange={() => cambiar({ sonidos: x.sonidos })} /><span>{x.nombre}</span></label>)}
                    <label><input type="radio" name={`${id}-modo`} checked={modo === null} onChange={() => setAbierto(true)} /><span>A mi medida</span></label>
                </div>
                {m && enVivo && <p className="ia-nota">{m.para}</p>}
                {enVivo ? <dl className="oi-resumen"><div><dt>Avisa</dt><dd>{lista(avisa) || "nada"}</dd></div><div><dt>Solo anota</dt><dd>{lista(anota) || "nada"}</dd></div></dl> : <p className="ia-nota">Busca {lista([...avisa, ...anota])}.</p>}
            </fieldset>
            <details open={abierto} onToggle={(e) => setAbierto(e.currentTarget.open)}>
                <summary>Elegir sonido por sonido</summary>
                <div className="oi-sonidos">
                    {FAMILIAS.map((f) => (
                        <div key={f}>
                            <h4>{f}</h4>
                            {SONIDOS.filter((s) => s.familia === f).map((s) => { const v = ajustes.sonidos[s.clave] ?? "no"; return enVivo ? (
                                <div key={s.clave} className="oi-sonido" role="radiogroup" aria-labelledby={`${id}-${s.clave}`}>
                                    <span id={`${id}-${s.clave}`}>{s.nombre}</span>
                                    {([["avisar", "Avisa"], ["anotar", "Anota"], ["no", "No"]] as const).map(([q, n]) => <label key={q}><input type="radio" name={`${id}-${s.clave}`} checked={v === q} onChange={() => poner(s.clave, q)} /><span>{n}</span></label>)}
                                </div>
                            ) : <label key={s.clave} className="oi-sonido oi-marca"><input type="checkbox" checked={v !== "no"} onChange={(e) => poner(s.clave, e.target.checked ? "anotar" : "no")} /><span>{s.nombre}</span></label>; })}
                        </div>
                    ))}
                </div>
            </details>
            <div className="oi-cuando-elige">
                {enVivo && (
                    <label className="oi-campo"><span>Por cuánto tiempo</span>
                        <select value={ajustes.tiempo} disabled={ocupado} onChange={(e) => cambiar({ tiempo: e.target.value as Tiempo })}>{TIEMPOS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
                    </label>
                )}
                {enVivo && ajustes.tiempo === "horario" && (
                    <>
                        <label className="oi-campo"><span>Desde las</span><input type="time" required value={ajustes.desde} disabled={ocupado} onChange={(e) => e.target.value && cambiar({ desde: e.target.value })} /></label>
                        <label className="oi-campo"><span>Hasta las</span><input type="time" required value={ajustes.hasta} disabled={ocupado} onChange={(e) => e.target.value && cambiar({ hasta: e.target.value })} /></label>
                    </>
                )}
                <label className="oi-campo"><span>Qué tan fino</span>
                    <select value={ajustes.fineza} onChange={(e) => cambiar({ fineza: e.target.value as Fineza })}>{FINEZA.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
                </label>
            </div>
            {enVivo && (
                <div className="oi-extras">
                    <label><input type="checkbox" checked={ajustes.trozos} onChange={(e) => cambiar({ trozos: e.target.checked })} /><span>Guardar unos segundos de cada aviso, para oírlo después<small>Se borran al cerrar la página. Si hay más personas, cuéntales.</small></span></label>
                    <label><input type="checkbox" checked={ajustes.notificar} disabled={ocupado} onChange={(e) => cambiar({ notificar: e.target.checked })} /><span>Avisar también con una notificación si estoy en otra ventana<small>En el computador. El navegador te pide permiso al empezar.</small></span></label>
                </div>
            )}
        </div>
    );
}

export function AhoraSuena({ suena }: { suena: { clave: string; nombre: string; p: number }[] }) {
    return (
        <div className="oi-lado">
            <h3 className="ia-subtitulo">Lo que oye ahora</h3>
            <ol className="oi-ahora" aria-label="Los tres sonidos más altos ahora">
                {(suena.length ? suena : SONIDOS.slice(0, 3).map((s) => ({ clave: s.clave, nombre: s.nombre, p: 0 }))).map((s) => { const c = certeza(s.p); return <li key={s.clave} style={{ "--p": c } as CSSProperties} data-cuenta={c >= 0.5 || undefined}><span>{s.nombre}</span><b>{Math.round(c * 100)}</b></li>; })}
            </ol>
            <p className="ia-nota">Desde 50 lo da por oído.</p>
        </div>
    );
}

const dia = new Intl.DateTimeFormat("es-CL", { weekday: "long", day: "numeric", month: "long" }), hora = new Intl.DateTimeFormat("es-CL", { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
const MOSTRAR = 60;
export function Registro({ lista: l, trozos, resumen, borrar }: { lista: Anotado[]; trozos: Map<string, string>; resumen: { clave: string; nombre: string; n: number }[]; borrar: () => void }) {
    const [todo, setTodo] = useState(false), [seguro, setSeguro] = useState(false), audio = useRef<HTMLAudioElement>(null), visibles = todo ? l : l.slice(0, MOSTRAR);
    const bajar = () => bajarTexto("oido-registro.csv", aPlanilla(["Fecha", "Hora", "Sonido", "Segundos"], [...l].reverse().map((a) => { const d = new Date(a.t); return [d.toLocaleDateString("es-CL"), hora.format(d), sonido(a.clave)!.nombre, String(Math.round(a.dura))]; })), "text/csv");
    let antes = "";
    return (
        <div className="oi-lado oi-registro">
            <h3 className="ia-subtitulo">Lo que ha sonado</h3>
            {l.length ? (
                <>
                    <p className="oi-cuenta">{resumen.slice(0, 6).map((r) => `${r.nombre}: ${r.n}`).join(", ")}{resumen.length > 6 ? " y más" : ""}.</p>
                    <ol className="oi-historia">
                        {visibles.map((a) => { const d = dia.format(a.t), nuevo = d !== antes; antes = d; const u = trozos.get(a.id); return (
                            <li key={a.id} data-dia={nuevo ? d : undefined}><time dateTime={new Date(a.t).toISOString()}>{hora.format(a.t)}</time> <span>{sonido(a.clave)!.nombre}{a.dura > PASO_S * 3 && <small> {dura(a.dura)}</small>}</span>{u && <button type="button" onClick={() => { const x = audio.current; if (x) { x.src = u; void x.play(); } }} aria-label={`Oír ${sonido(a.clave)!.nombre.toLowerCase()} de las ${hora.format(a.t)}`}>Oír</button>}</li>
                        ); })}
                    </ol>
                    <audio ref={audio} hidden><track kind="captions" /></audio>
                    <div className="oi-hacer">
                        {l.length > visibles.length && <button type="button" onClick={() => setTodo(true)}>Ver los {l.length}</button>}
                        <button type="button" onClick={bajar}>Bajar como planilla</button>
                        {seguro ? <button type="button" className="oi-borrar" onClick={() => { borrar(); setSeguro(false); }}>Sí, borrar todo</button> : <button type="button" onClick={() => setSeguro(true)}>Borrar</button>}
                    </div>
                </>
            ) : <p className="ia-nota">Todavía nada. Queda guardado en este navegador hasta que lo borres.</p>}
        </div>
    );
}
