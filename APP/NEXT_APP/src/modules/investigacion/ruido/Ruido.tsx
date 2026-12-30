"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as Puntero } from "react";
import { CURVAS, DIGITOS, TOPES } from "./datos";
import { LADO, PIXELES } from "./red";
import { acomodar, ensuciar, mirar, POR_CLASE, traer, type CualRed, type Lectura, type Ruido as TipoRuido, type Taller } from "./taller";

/** El experimento de /investigacion/ruido: un dígito, un ruido calculado para que la red lea otra cosa y una prueba para comparar tus ojos con ella. */
const pct = (n: number, d = 0) => `${n.toLocaleString("es-CL", { minimumFractionDigits: d, maximumFractionDigits: d })} %`, CIFRAS = Array.from({ length: 10 }, (_, i) => i), sorteo = (n: number) => Math.floor(Math.random() * n);
const NOMBRE_RED: Record<CualRed, string> = { comun: "Red común", firme: "Red entrenada con ataques" };

/** Los 784 puntos tal como los recibe la red. El ruido se dibuja en gris medio y agrandado, porque de otro modo casi no se ve. */
function Puntos({ x, resta, nombre }: { x: Float32Array; resta?: Float32Array; nombre: string }) {
    const lienzo = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        const c = lienzo.current?.getContext("2d"); if (!c) return; const im = c.createImageData(LADO, LADO);
        for (let i = 0; i < PIXELES; i++) { const v = resta ? Math.min(1, Math.max(0, 0.5 + (x[i]! - resta[i]!) * 1.6)) : x[i]!; im.data[i * 4] = 11 + v * 236; im.data[i * 4 + 1] = 17 + v * 228; im.data[i * 4 + 2] = 32 + v * 206; im.data[i * 4 + 3] = 255; }
        c.putImageData(im, 0, 0);
    }, [x, resta]);
    return <canvas ref={lienzo} width={LADO} height={LADO} className="ru-puntos" role="img" aria-label={nombre} />;
}
const Barras = ({ de, marca }: { de: Lectura; marca?: number }) => <ol className="ru-barras" aria-label="Cuánto le cree a cada número">{de.p.map((p, c) => <li key={c} data-gana={c === de.clase || undefined} data-era={c === marca || undefined}><i style={{ "--p": p } as CSSProperties} /><span>{c}</span></li>)}</ol>;

/** Aciertos según cuánto se deja cambiar cada punto. Cada línea lleva su nombre al lado. */
export function Curvas({ chica }: { chica?: boolean }) {
    const X = (t: number) => 68 + (t / 0.3) * 384, Y = (v: number) => 236 - v * 2.16, linea = (v: number[]) => v.map((y, i) => `${i ? "L" : "M"}${X(TOPES[i]!).toFixed(1)} ${Y(y).toFixed(1)}`).join("");
    return (
        <div className="ru-lienzo">
        <svg className="ru-curvas" data-chica={chica || undefined} viewBox="0 0 640 286" role="img" aria-label={`Con ruido a medida la red común baja de ${pct(CURVAS.comun[0]!, 1)} a ${pct(CURVAS.comun[2]!, 1)} cuando cada punto cambia hasta un 10 %; la entrenada con ataques queda en ${pct(CURVAS.firme[2]!, 1)}. Con ruido al azar del mismo tamaño la común sigue en ${pct(CURVAS.azar[2]!, 1)}.`}>
            {[0, 50, 100].map((v) => <g key={v}><line x1="68" x2="452" y1={Y(v)} y2={Y(v)} className="ap-guia" /><text x="60" y={Y(v) + 5} textAnchor="end">{v}&nbsp;%</text></g>)}
            {[0, 0.1, 0.2, 0.3].map((t) => <text key={t} x={X(t)} y="260" textAnchor="middle">{Math.round(t * 100)}&nbsp;%</text>)}
            <text x="260" y="283" textAnchor="middle">Cuánto puede cambiar cada punto</text>
            {([["azar", CURVAS.azar, "Común, ruido al azar", -4], ["firme", CURVAS.firme, "Entrenada, a medida", 6], ["comun", CURVAS.comun, "Común, a medida", -6]] as const).map(([k, v, n, dy]) => <g key={k} data-de={k}><path d={linea(v)} />{v.map((y, i) => <circle key={i} cx={X(TOPES[i]!)} cy={Y(y)} r="4"><title>{`${n}: ${pct(y, 1)}`}</title></circle>)}<text x="462" y={Y(v.at(-1)!) + 5 + dy}>{n}</text></g>)}
        </svg>
        {/* En el celular los nombres no caben al lado de su línea: van debajo. */}
        <ul className="ru-leyenda" aria-hidden="true"><li data-de="azar">Común, ruido al azar</li><li data-de="firme">Entrenada, a medida</li><li data-de="comun">Común, a medida</li></ul>
        </div>
    );
}

const RONDAS = 10, TOPE_PRUEBA = 0.2;
interface Ronda { es: number; x: Float32Array; comun: number; firme: number }
/** Diez dígitos con ruido hecho contra la red común: los lees tú y al final se comparan las tres lecturas. */
function Compara({ taller }: { taller: Taller }) {
    const [rondas, setRondas] = useState<Ronda[] | null>(null), [dichas, setDichas] = useState<number[]>([]), titulo = useRef<HTMLHeadingElement>(null);
    function empezar() {
        const orden = CIFRAS.map((c) => [Math.random(), c] as const).sort((a, b) => a[0] - b[0]).map(([, c]) => c);
        setRondas(orden.map((es) => { const de = taller.ejemplos[es]![sorteo(POR_CLASE)]!, x = ensuciar(taller.redes.comun, de, TOPE_PRUEBA, "medida", null); return { es, x, comun: mirar(taller.redes.comun, x).clase, firme: mirar(taller.redes.firme, ensuciar(taller.redes.firme, de, TOPE_PRUEBA, "medida", null)).clase }; })); setDichas([]);
        requestAnimationFrame(() => titulo.current?.focus({ preventScroll: true }));
    }
    const va = rondas?.[dichas.length], bien = (f: (r: Ronda, i: number) => number) => rondas!.filter((r, i) => f(r, i) === r.es).length;
    return (
        <div role="group" className="ru-grupo ru-compara" aria-labelledby="ru-compara" data-ronda={rondas ? dichas.length : undefined} data-es={va?.es}>
            <h2 id="ru-compara" ref={titulo} tabIndex={-1}>{!rondas ? "¿Y tú los lees?" : va ? `¿Qué número es? ${dichas.length + 1} de ${RONDAS}` : `Leíste ${bien((_, i) => dichas[i]!)} de ${RONDAS}`}</h2>
            {!rondas ? <><p className="ca-pide">Diez números con el ruido puesto. Dices qué ves y al final se compara con lo que leyó la red.</p><button type="button" className="boton lleno" onClick={empezar}>Empezar</button></>
                : va ? <div className="ru-ronda"><Puntos x={va.x} nombre="Un número escrito a mano, con ruido" /><div role="group" aria-label="Qué número ves" className="ru-teclas">{CIFRAS.map((c) => <button key={c} type="button" className="boton linea" onClick={() => setDichas([...dichas, c])}>{c}</button>)}</div></div>
                    : <><dl className="ca-datos"><div><dt>Tú</dt><dd>{bien((_, i) => dichas[i]!)}</dd></div><div><dt>La red común</dt><dd>{bien((r) => r.comun)}</dd></div><div><dt>La entrenada con ataques, con su propio ruido</dt><dd>{bien((r) => r.firme)}</dd></div></dl>
                        <ul className="ru-vistas">{rondas.map((r, i) => <li key={i}><Puntos x={r.x} nombre={`Era un ${r.es}`} /><span>Tú {dichas[i]}, la red {r.comun}</span></li>)}</ul>
                        <button type="button" className="boton linea" onClick={empezar}>Otros diez</button></>}
        </div>
    );
}

export function Ruido() {
    const [taller, setTaller] = useState<Taller | null>(null), [falla, setFalla] = useState(false), [base, setBase] = useState<Float32Array | null>(null), [red, setRed] = useState<CualRed>("comun"), [ruido, setRuido] = useState<TipoRuido>("medida"), [meta, setMeta] = useState<number | null>(null), [tope, setTope] = useState(0.12), [dibuja, setDibuja] = useState(false), [vez, setVez] = useState(0);
    const papel = useRef<HTMLCanvasElement>(null), traza = useRef<{ x: number; y: number } | null>(null);
    useEffect(() => { let vivo = true; traer().then((t) => { if (vivo) { setTaller(t); setFalla(false); setBase((b) => b ?? t.ejemplos[3]![0]!); } }, () => { if (vivo) setFalla(true); }); return () => { vivo = false; }; }, [vez]);
    // Mover el control no espera a la cuenta: en un teléfono lento se dibuja cuando alcanza.
    const t = useDeferredValue(tope), r = useMemo(() => { if (!taller || !base) return null; const w = taller.redes[red], antes = mirar(w, base), sucio = ensuciar(w, base, t, ruido, meta === antes.clase ? null : meta); return { antes, sucio, luego: mirar(w, sucio) }; }, [taller, base, red, ruido, meta, t]);

    const donde = (e: Puntero<HTMLCanvasElement>) => { const c = e.currentTarget.getBoundingClientRect(); return { x: ((e.clientX - c.left) / c.width) * 280, y: ((e.clientY - c.top) / c.height) * 280 }; };
    function trazar(e: Puntero<HTMLCanvasElement>) {
        const c = papel.current?.getContext("2d"), de = traza.current; if (!c || !de) return; const a = donde(e);
        c.strokeStyle = "#f7f5ee"; c.lineWidth = 25; c.lineCap = c.lineJoin = "round"; c.beginPath(); c.moveTo(de.x, de.y); c.lineTo(a.x + 0.01, a.y); c.stroke(); traza.current = a;
    }
    function soltar() { if (!traza.current) return; traza.current = null; const c = papel.current?.getContext("2d"), x = c && acomodar(c.getImageData(0, 0, 280, 280).data, 280); if (x) setBase(x); }
    const limpiar = () => papel.current?.getContext("2d")?.clearRect(0, 0, 280, 280);
    const engaña = !!r && r.luego.clase !== r.antes.clase, cambio = Math.round(t * 100);
    return (
        <div className="hm-experimento ru" data-lista={!!r || undefined} data-lee={r?.luego.clase} data-antes={r?.antes.clase}>
            {falla ? <div className="ru-grupo"><p className="hm-aviso" role="alert">No se pudieron bajar las redes. Revisa tu conexión.</p><button type="button" className="boton linea" onClick={() => setVez(vez + 1)}>Volver a intentar</button></div> : <div role="group" className="ru-grupo" aria-label="Un número, un ruido y lo que lee la red">
                <div className="ru-elige">
                    <p id="ru-numeros">Elige un número o dibuja el tuyo</p>
                    <div className="ru-teclas" role="group" aria-labelledby="ru-numeros">{CIFRAS.map((c) => <button key={c} type="button" className="boton linea" disabled={!taller} onClick={() => { setDibuja(false); setBase(taller!.ejemplos[c]![sorteo(POR_CLASE)]!); }}>{c}</button>)}<button type="button" className="boton linea ru-dibujar" aria-pressed={dibuja} disabled={!taller} onClick={() => { setDibuja(!dibuja); limpiar(); }}>Dibujar</button></div>
                </div>
                <div className="ru-tres">
                    <figure>
                        <div className="ru-marco">{dibuja ? <canvas ref={papel} width={280} height={280} className="ru-papel" aria-label="Dibuja un número aquí" onPointerDown={(e) => { if (traza.current) return; limpiar(); e.currentTarget.setPointerCapture(e.pointerId); traza.current = donde(e); trazar(e); }} onPointerMove={trazar} onPointerUp={soltar} onPointerCancel={soltar} /> : base ? <Puntos x={base} nombre="El número sin ruido" /> : <span className="ru-puntos" />}</div>
                        <figcaption>{r ? <>Lee <b>{r.antes.clase}</b><span>{pct(r.antes.p[r.antes.clase]! * 100, 1)} segura</span></> : "Bajando las redes…"}</figcaption>
                    </figure>
                    <figure><div className="ru-marco">{r && base ? <Puntos x={r.sucio} resta={base} nombre="El ruido que se le suma, agrandado para que se vea" /> : <span className="ru-puntos" />}</div><figcaption>El ruido<span>cambia cada punto hasta {cambio}&nbsp;%</span></figcaption></figure>
                    <figure data-engana={engaña || undefined}><div className="ru-marco">{r ? <Puntos x={r.sucio} nombre="El número con el ruido puesto" /> : <span className="ru-puntos" />}</div><figcaption aria-live="polite">{r && <>Ahora lee <b>{r.luego.clase}</b><span>{pct(r.luego.p[r.luego.clase]! * 100, 1)} segura</span></>}</figcaption></figure>
                </div>
                {r && <Barras de={r.luego} marca={r.antes.clase} />}
                <div className="ru-mandos">
                    <label className="ap-rango">Cuánto puede cambiar cada punto: {cambio}&nbsp;%<input type="range" min="0" max="0.3" step="0.01" value={tope} onChange={(e) => setTope(Number(e.target.value))} /></label>
                    <fieldset><legend>El ruido</legend><div className="ia-opciones">{([["medida", "Hecho a medida"], ["azar", "Al azar"]] as const).map(([k, n]) => <label key={k}><input type="radio" name="ru-ruido" checked={ruido === k} onChange={() => setRuido(k)} /><span>{n}</span></label>)}</div></fieldset>
                    <fieldset><legend>Quién lee</legend><div className="ia-opciones">{(["comun", "firme"] as const).map((k) => <label key={k}><input type="radio" name="ru-red" checked={red === k} onChange={() => setRed(k)} /><span>{NOMBRE_RED[k]}</span></label>)}</div></fieldset>
                    <fieldset disabled={ruido === "azar"}><legend>Que lea un</legend><div className="ia-opciones ru-meta">{[null, ...CIFRAS].map((c) => <label key={c ?? "x"}><input type="radio" name="ru-meta" checked={meta === c} onChange={() => setMeta(c)} /><span>{c ?? "Cualquiera"}</span></label>)}</div></fieldset>
                </div>
            </div>}
            {taller && <Compara taller={taller} />}
            <figure className="ru-grupo ru-figura"><figcaption><h2>Con {DIGITOS.toLocaleString("es-CL")} números que ninguna red había visto</h2></figcaption><Curvas /><p className="hm-nota">Aciertos de cada red. El ruido al azar cambia los puntos tanto como el hecho a medida; lo que engaña es la dirección.</p></figure>
        </div>
    );
}
