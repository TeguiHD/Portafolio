"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { TOPE, type AlTaller, type DelTaller, type Salida, type Version } from "./protocolo";
import { propio, TEXTOS, type ClaveTexto, type Texto } from "./textos";

/** El taller de /investigacion/aprende: entrena un modelo de lenguaje desde cero, en un Worker, y muestra lo que va aprendiendo. */
type Clave = ClaveTexto | "propio";
type Avance = Extract<DelTaller, { t: "avance" }>; type Listo = Extract<DelTaller, { t: "listo" }>;
const VOCALES = new Set("aeiouáéíóúü"), VOCAL = (l: string) => VOCALES.has(l), numero = (n: number, d = 0) => n.toLocaleString("es-CL", { maximumFractionDigits: d, minimumFractionDigits: d }), visible = (l: string) => (l === "" ? "fin" : l === " " ? "espacio" : l);

const X = (paso: number) => 44 + (Math.log10(paso + 1) / Math.log10(TOPE + 1)) * 540, ALTO = 220, Y = (duda: number, tope: number) => 14 + (1 - Math.log(Math.max(1, Math.min(tope, duda))) / Math.log(tope)) * (ALTO - 44);
/** Entre cuántas letras duda, con lo que estudia y con lo que nunca vio. Los pasos van en escala logarítmica. */
function Curva({ puntos, mejor, letras }: { puntos: { paso: number; duda: [number, number] }[]; mejor: number; letras: number }) {
    const tope = Math.max(40, letras * 1.6), linea = (k: 0 | 1) => puntos.map((p, i) => `${i ? "L" : "M"}${X(p.paso).toFixed(1)} ${Y(p.duda[k], tope).toFixed(1)}`).join(""), u = puntos.at(-1), piso = puntos.reduce((m, p) => Math.min(m, p.duda[1]), Infinity), sube = !!u && u.paso > mejor + 60 && u.duda[1] > piso * 1.2;
    return (
        <figure className="ap-curva">
            <figcaption>¿Entre cuántas letras duda?</figcaption>
            <svg viewBox={`0 0 640 ${ALTO}`} role="img" aria-label={u ? `En el paso ${u.paso} duda entre ${numero(u.duda[0], 1)} letras con lo que estudia y entre ${numero(u.duda[1], 1)} con lo que nunca vio` : "Todavía sin datos"}>
                {[2, 5, 10, 30].map((v) => <g key={v}><line x1="44" x2="584" y1={Y(v, tope)} y2={Y(v, tope)} className="ap-guia" /><text x="36" y={Y(v, tope) + 5} textAnchor="end">{v}</text></g>)}
                {[0, 10, 100, 1000, 3000].map((v) => <text key={v} x={X(v)} y={ALTO - 6} textAnchor="middle">{numero(v)}</text>)}
                {mejor > 0 && u && u.paso > mejor + 60 && <g><line x1={X(mejor)} x2={X(mejor)} y1="14" y2={ALTO - 30} className="ap-mejor" /><text x={X(mejor) + 7} y="26">paso {numero(mejor)}</text></g>}
                <path d={linea(1)} className="ap-nuevo" /><path d={linea(0)} className="ap-visto" />
                {u && <><circle cx={X(u.paso)} cy={Y(u.duda[1], tope)} r="5" className="ap-nuevo-p" /><circle cx={X(u.paso)} cy={Y(u.duda[0], tope)} r="5" className="ap-visto-p" /></>}
            </svg>
            <p className="ap-leyenda"><span data-de="visto">Con lo que estudia{u && <b>{numero(u.duda[0], 1)}</b>}</span><span data-de="nuevo">Con lo que nunca vio{u && <b>{numero(u.duda[1], 1)}</b>}</span></p>
            <p className="hm-nota">{sube ? `Desde el paso ${numero(mejor)} está memorizando: mejora con lo que ya vio y empeora con lo nuevo.` : "Mientras las dos bajan juntas, está aprendiendo cómo se escribe y no solo la lista."}</p>
        </figure>
    );
}
/** Dónde puso cada letra. Al comienzo es azar; después junta las que se usan parecido. */
function Mapa({ abc, puntos }: { abc: string[]; puntos: [number, number][] }) {
    return (
        <figure className="ap-mapa">
            <figcaption>El mapa que se hizo de las letras</figcaption>
            <svg viewBox="-1.14 -0.92 2.28 1.84" role="img" aria-label="Cada letra en el lugar que le dio el modelo. Las vocales están marcadas.">
                {puntos.map(([x, y], i) => i > 0 && <text key={abc[i]} data-vocal={VOCAL(abc[i]) || undefined} style={{ transform: `translate(${x}px, ${(y * 0.8).toFixed(3)}px)` }} textAnchor="middle" dominantBaseline="central">{abc[i] === " " ? "␣" : abc[i]}</text>)}
            </svg>
            <p className="hm-nota">Las vocales están marcadas para ti. Al modelo nadie le dijo cuáles son: las separa porque se usan distinto.</p>
        </figure>
    );
}
const Salidas = ({ de }: { de: Salida[] }) => <ul className="ap-salidas">{de.map((s, i) => <li key={i} data-real={s.real || undefined}>{s.texto || "…"}{s.real && <span className="ia-oculto"> (ya existía)</span>}</li>)}</ul>;

export function Aprende() {
    const [clave, setClave] = useState<Clave>("comunas"), [pegado, setPegado] = useState(""), [listo, setListo] = useState<Listo | null>(null), [va, setVa] = useState<Avance | null>(null), [anda, setAnda] = useState(false), [falla, setFalla] = useState("");
    const [hitos, setHitos] = useState<{ paso: number; salidas: Salida[] }[]>([]), [curva, setCurva] = useState<{ paso: number; duda: [number, number] }[]>([]), [enUso, setEnUso] = useState<Texto>(TEXTOS.comunas);
    const [antes, setAntes] = useState("san "), [temperatura, setTemperatura] = useState(0.8), [version, setVersion] = useState<Version>("ahora"), [sigue, setSigue] = useState<Extract<DelTaller, { t: "sigue" }> | null>(null), [escrito, setEscrito] = useState<Salida[]>([]);
    const obrero = useRef<Worker | null>(null), cuenta = useRef(0), pedido = useRef(0), resultado = useRef<HTMLDivElement>(null);
    const texto = clave === "propio" ? propio(pegado) : TEXTOS[clave];

    const decir = useCallback((m: AlTaller) => obrero.current?.postMessage(m), []);
    useEffect(() => () => { obrero.current?.terminate(); obrero.current = null; }, []);
    // Con la pestaña oculta no se gasta batería.
    useEffect(() => { if (!anda) return; const f = () => decir({ t: document.hidden ? "pausa" : "sigue" }); document.addEventListener("visibilitychange", f); return () => document.removeEventListener("visibilitychange", f); }, [anda, decir]);

    function empezar() {
        if (!texto) return; obrero.current?.terminate(); setFalla("");
        const w = obrero.current = new Worker(new URL("./aprende.worker.ts", import.meta.url), { type: "module" });
        w.onerror = () => { setAnda(false); setFalla("No se pudo empezar. Recarga la página y vuelve a intentarlo."); };
        w.onmessage = ({ data: m }: MessageEvent<DelTaller>) => {
            if (m.t === "listo") setListo(m);
            else if (m.t === "avance") { setVa(m); setCurva((p) => (p.at(-1)?.paso === m.paso ? p : [...p, { paso: m.paso, duda: m.duda }])); if (m.hito) setHitos((h) => [...h.filter((x) => x.paso !== m.paso), { paso: m.paso, salidas: m.salidas }]); if (m.termino) setAnda(false); }
            else if (m.t === "sigue") { if (m.id === cuenta.current) setSigue(m); }
            else if (m.id === pedido.current) setEscrito(m.salidas);
        };
        setListo(null); setVa(null); setHitos([]); setCurva([]); setSigue(null); setEscrito([]); setVersion("ahora"); setEnUso(texto); setAntes(texto.comienzos[0] ?? ""); setAnda(true);
        w.postMessage({ t: "empieza", lineas: texto.lineas, largo: texto.largo, semilla: crypto.getRandomValues(new Uint32Array(1))[0] } satisfies AlTaller);
        requestAnimationFrame(() => resultado.current?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
    }
    // Lo que seguiría se vuelve a preguntar al escribir y a medida que aprende.
    const pasoVisto = va?.paso ?? -1; useEffect(() => { if (pasoVisto >= 0) decir({ t: "adivina", id: ++cuenta.current, antes, temperatura, version }); }, [antes, temperatura, version, pasoVisto, decir]);

    const letrasVistas = useMemo(() => [...antes.toLowerCase()].filter((x) => listo?.abc.includes(x)), [antes, listo]), mira = sigue?.mira.length === letrasVistas.length + 1 ? sigue.mira : null, reales = va?.salidas.filter((s) => s.real).length ?? 0, puedeMejor = !!va && va.mejor > 0 && va.paso > va.mejor + 60;
    return (
        <div className="hm-experimento apr" data-anda={anda || undefined} data-paso={va?.paso ?? ""}>
            <div className="ap-arriba">
                <fieldset className="ap-textos">
                    <legend>¿Con qué aprende?</legend>
                    <div className="ia-opciones">{([["comunas", TEXTOS.comunas.nombre], ["refranes", "Refranes"], ["propio", "Un texto tuyo"]] as const).map(([k, n]) => <label key={k}><input type="radio" name="ap-texto" checked={clave === k} onChange={() => setClave(k)} /><span>{n}</span></label>)}</div>
                </fieldset>
                <div className="ap-mandos">
                    <button type="button" className="boton lleno" onClick={empezar} disabled={!texto}>{listo ? "Empezar de nuevo" : "Entrenar desde cero"}</button>
                    {listo && va && !va.termino && <button type="button" className="boton linea" onClick={() => { decir({ t: anda ? "pausa" : "sigue" }); setAnda(!anda); }}>{anda ? "Pausar" : "Seguir"}</button>}
                </div>
            </div>
            {clave === "propio" && <label className="ap-pegar">Pega al menos 20 líneas o frases. No salen de esta pestaña.<textarea rows={5} value={pegado} onChange={(e) => setPegado(e.target.value.slice(0, 60000))} placeholder="Una lista, un cuento, las letras de tus canciones…" />{pegado && !texto && <span className="hm-aviso">Es muy poco: faltan líneas para que tenga de dónde aprender.</span>}</label>}
            {falla && <p className="hm-aviso" role="alert">{falla}</p>}
            {!listo && !falla && <p className="hm-nota">Parte sin saber nada: ni letras, ni sílabas, ni español. En menos de un minuto lee {texto ? `${texto.lineas.length} ${clave === "comunas" ? "nombres" : clave === "refranes" ? "refranes" : "líneas"}` : "tu texto"} una y otra vez y trata de adivinar la letra que sigue.</p>}

            {listo && va && <div ref={resultado} className="ap-taller">
                <p className="ap-cuenta" role="status">{va.termino ? `Terminó: ${numero(TOPE)} pasos.` : anda ? "Entrenando." : "En pausa."} <span aria-hidden="true">Paso {numero(va.paso)}, {numero(listo.pesos)} pesos{anda && va.paso > 100 ? `, ${numero(va.porSegundo)} pasos por segundo` : ""}.</span></p>
                <div role="group" className="ap-escribe" aria-labelledby="ap-escribe">
                    <h2 id="ap-escribe">Lo que escribe</h2>
                    <ol className="ap-hitos">
                        {hitos.filter((h) => h.paso !== va.paso).map((h) => <li key={h.paso}><span>{h.paso ? `Paso ${numero(h.paso)}` : "Antes de empezar"}</span><Salidas de={h.salidas} /></li>)}
                        <li className="ap-ahora"><span>{va.paso ? `Paso ${numero(va.paso)}` : "Antes de empezar"}</span><Salidas de={va.salidas} /></li>
                    </ol>
                    {va.paso >= 100 && <p className="hm-nota">{reales === va.salidas.length ? "Todo esto ya estaba en la lista: lo repite." : reales ? "Lo subrayado ya estaba en la lista: lo repite. Lo demás lo inventó." : "Nada de esto estaba en la lista: lo inventó."}</p>}
                </div>
                <div className="ap-figuras"><Curva puntos={curva} mejor={va.mejor} letras={listo.abc.length} /><Mapa abc={listo.abc} puntos={va.mapa} /></div>
                <div role="group" className="ap-sigue" aria-labelledby="ap-sigue">
                    <h2 id="ap-sigue">Escribe el comienzo y mira qué espera</h2>
                    <div className="ap-sigue-cuerpo">
                        <div className="ap-entrada">
                            <label>Comienzo<input value={antes} onChange={(e) => setAntes(e.target.value.slice(0, enUso.largo - 2))} autoComplete="off" autoCapitalize="none" spellCheck={false} /></label>
                            <div className="hm-opciones ap-comienzos">{enUso.comienzos.map((x) => <button key={x} type="button" className="boton linea chico" onClick={() => setAntes(x)}>{x.trim()}</button>)}</div>
                            <label className="ap-rango">Temperatura: {numero(temperatura, 1)}<input type="range" min="0.2" max="1.6" step="0.1" value={temperatura} onChange={(e) => setTemperatura(+e.target.value)} /><small>{temperatura < 0.6 ? "Va a lo seguro y se repite." : temperatura > 1.1 ? "Se arriesga y se equivoca más." : "Un punto medio."}</small></label>
                            {puedeMejor && <fieldset className="ap-version"><legend>Con cuál</legend><div className="ia-opciones">{([["ahora", "El de ahora"], ["mejor", `El del paso ${numero(va.mejor)}`]] as const).map(([k, n]) => <label key={k}><input type="radio" name="ap-version" checked={version === k} onChange={() => setVersion(k)} /><span>{n}</span></label>)}</div></fieldset>}
                        </div>
                        <div className="ap-espera">
                            <p className="ap-mira" aria-hidden="true">{letrasVistas.map((l, i) => <span key={i} style={{ "--mira": mira ? Math.min(1, mira[i + 1] * 2.2) : 0 } as CSSProperties}>{l === " " ? "\u00a0" : l}</span>)}<i>?</i></p>
                            <p className="hm-nota">Más marcada, la letra que más mira para decidir.</p>
                            <ol className="ap-barras" aria-label="Las letras que espera">{(sigue?.letras ?? []).map((x) => <li key={x.letra}><span>{visible(x.letra)}</span><i style={{ "--p": x.p } as CSSProperties} /><b>{numero(x.p * 100)} %</b></li>)}</ol>
                        </div>
                    </div>
                    <div className="apr-mas"><button type="button" className="boton linea" onClick={() => decir({ t: "escribe", id: ++pedido.current, antes, temperatura, version, cuantos: 8 })}>Que termine la frase</button>{escrito.length > 0 && <Salidas de={escrito} />}</div>
                </div>
            </div>}
        </div>
    );
}
