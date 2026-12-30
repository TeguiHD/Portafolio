"use client";

import { useEffect, useRef, useState } from "react";
import { bajarCsv, guardar as guardarEn, leerGuardadas, olvidar } from "../respuestas";
import { armar, contar, enFilas, ENUNCIADO, SEGURIDADES, TANDA, valor, veredicto, type Cuenta, type Pregunta, type Respuesta } from "./preguntas";

/** El experimento de /investigacion/calibracion: responder y decir qué tan seguro se está. Las respuestas quedan en el navegador. */
const GUARDA = "investigacion:calibracion", TOPE = 400, porciento = (n: number) => `${Math.round(n * 100)} %`;
const leer = () => leerGuardadas(GUARDA, (x): x is Respuesta => typeof (x as Respuesta)?.seguro === "number" && typeof (x as Respuesta)?.bien === "boolean");
const guardar = (r: Respuesta[]) => guardarEn(GUARDA, r, TOPE);

/** Lo que dijo frente a lo que acertó. Sobre la diagonal sabe más de lo que cree; bajo ella, le sobra confianza. */
export function Grafico({ cuenta }: { cuenta: Pick<Cuenta, "tramos"> }) {
    const X = (v: number) => 74 + (v - 0.5) * 2 * 400, Y = (v: number) => 250 - v * 230, con = cuenta.tramos.filter((t) => t.n);
    return (
        <svg className="ca-grafico" viewBox="0 0 500 300" role="img" aria-label={con.map((t) => `Con ${porciento(t.seguro)} de seguridad acertó ${t.bien} de ${t.n}`).join(". ") || "Sin respuestas"}>
            {[0, 0.5, 1].map((v) => <g key={v}><line x1="74" x2="474" y1={Y(v)} y2={Y(v)} className="ap-guia" /><text x="58" y={Y(v) + 5} textAnchor="end">{porciento(v)}</text></g>)}
            {SEGURIDADES.map((v) => <text key={v} x={X(v)} y="273" textAnchor="middle">{Math.round(v * 100)}</text>)}
            <text x="274" y="295" textAnchor="middle">Qué tan seguro dijiste estar (%)</text>
            <line x1={X(0.5)} y1={Y(0.5)} x2={X(1)} y2={Y(1)} className="ca-ideal" />
            <path d={con.map((t, i) => `${i ? "L" : "M"}${X(t.seguro)} ${Y(t.bien / t.n)}`).join("")} className="ca-linea" />
            {con.map((t) => <circle key={t.seguro} cx={X(t.seguro)} cy={Y(t.bien / t.n)} r={6 + Math.min(9, Math.sqrt(t.n) * 1.9)}><title>{`${porciento(t.seguro)}: ${t.bien} de ${t.n}`}</title></circle>)}
        </svg>
    );
}

export function Calibracion() {
    const [preguntas, setPreguntas] = useState<Pregunta[] | null>(null), [i, setI] = useState(0), [elige, setElige] = useState<"a" | "b" | null>(null), [visto, setVisto] = useState(false), [sesion, setSesion] = useState<Respuesta[]>([]), [previas, setPrevias] = useState<Respuesta[]>([]), [resumen, setResumen] = useState<{ p: Pregunta; r: Respuesta }[]>([]);
    const caja = useRef<HTMLDivElement>(null), titulo = useRef<HTMLHeadingElement>(null);
    // Lo guardado se lee después de montar: el servidor no lo conoce.
    useEffect(() => { const id = requestAnimationFrame(() => setPrevias(leer())); return () => cancelAnimationFrame(id); }, []);
    const p = preguntas?.[i], fin = !!preguntas && i >= preguntas.length, ultima = resumen.at(-1);

    function empezar() { setPreguntas(armar(crypto.getRandomValues(new Uint32Array(1))[0])); setI(0); setElige(null); setVisto(false); setSesion([]); setResumen([]); setPrevias(leer()); requestAnimationFrame(() => titulo.current?.focus({ preventScroll: true })); }
    function responder(seguro: number) {
        if (!p || !elige || visto) return; const r: Respuesta = { seguro, bien: elige === p.es, que: { cuando: new Date().toISOString(), tema: p.tema, a: p.a.nombre, b: p.b.nombre, elige } }, todas = [...sesion, r]; setSesion(todas); setResumen([...resumen, { p, r }]); setVisto(true); guardar([...previas, ...todas]);
    }
    function seguir() { setVisto(false); setElige(null); setI(i + 1); requestAnimationFrame(() => titulo.current?.focus({ preventScroll: true })); }
    const borrar = () => { olvidar(GUARDA); setPrevias([]); };
    const bajar = () => bajarCsv("calibracion-mis-respuestas.csv", enFilas([...previas, ...sesion]));

    if (!preguntas) return (
        <div className="hm-experimento ca" ref={caja}>
            <p className="ca-pide">{TANDA} preguntas sobre comunas de Chile. En cada una eliges una respuesta y dices qué tan seguro estás.</p>
            <p className="hm-nota">Importa más que ese porcentaje sea honesto que acertar: si dices 50&nbsp;%, estás diciendo que daba lo mismo tirar una moneda. Toma unos tres minutos.</p>
            <div className="inv-ir"><button type="button" className="boton lleno" onClick={empezar}>Empezar</button>{previas.length > 0 && <><button type="button" className="boton linea" onClick={bajar}>Bajar mis {previas.length} respuestas</button><button type="button" className="boton linea" onClick={borrar}>Borrarlas</button></>}</div>
        </div>
    );
    if (fin) {
        const c = contar(sesion), t = previas.length ? contar([...previas, ...sesion]) : null;
        return (
            <div className="hm-experimento ca" ref={caja}>
                <h2 ref={titulo} tabIndex={-1}>{veredicto(c)}</h2>
                <p className="ca-pide">Dijiste estar {porciento(c.seguridad)} seguro, en promedio, y acertaste {porciento(c.acierto)}: {sesion.filter((r) => r.bien).length} de {c.n}.</p>
                <div className="ca-final">
                    <figure><Grafico cuenta={t ?? c} /><figcaption className="hm-nota">La línea punteada es la calibración perfecta. {t ? `Cuenta tus ${t.n} respuestas, también las de antes.` : "Cada círculo es más grande mientras más veces usaste ese porcentaje."}</figcaption></figure>
                    <div>
                        <dl className="ca-datos"><div><dt>Puntaje de Brier</dt><dd>{c.brier.toLocaleString("es-CL", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</dd></div><div><dt>Si dijeras siempre 50&nbsp;%</dt><dd>0,25</dd></div>{t && <div><dt>Con todas tus respuestas</dt><dd>{t.brier.toLocaleString("es-CL", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</dd></div>}</dl>
                        <p className="hm-nota">Mientras más bajo, mejor. Con {c.n} respuestas, tu porcentaje de aciertos puede moverse unos {Math.round(c.margen * 100)} puntos solo por azar: repite la prueba para que la curva se afirme.</p>
                    </div>
                </div>
                <div className="inv-ir"><button type="button" className="boton lleno" onClick={empezar}>Otras {TANDA}</button><button type="button" className="boton linea" onClick={bajar}>Bajar mis respuestas</button><button type="button" className="boton linea" onClick={() => { borrar(); setPreguntas(null); }}>Borrar mis respuestas</button></div>
                <details className="ca-todas"><summary>Ver las {resumen.length} respuestas</summary><ul>{resumen.map(({ p: q, r }, k) => <li key={k} data-bien={r.bien || undefined}><b>{ENUNCIADO[q.tema]}</b> {q[q.es].nombre}, {valor(q.tema, q[q.es])}. {q[q.es === "a" ? "b" : "a"].nombre}, {valor(q.tema, q[q.es === "a" ? "b" : "a"])}. <span>{r.bien ? "Acertaste" : "Fallaste"} con {porciento(r.seguro)}.</span></li>)}</ul></details>
            </div>
        );
    }
    return (
        <div className="hm-experimento ca" ref={caja} data-pregunta={i} data-es={p!.es}>
            <div className="ca-avance" role="progressbar" aria-label="Preguntas" aria-valuemin={0} aria-valuemax={preguntas.length} aria-valuenow={i}><i style={{ transform: `scaleX(${(i + (visto ? 1 : 0)) / preguntas.length})` }} /></div>
            <h2 ref={titulo} tabIndex={-1}>{ENUNCIADO[p!.tema]}</h2>
            <div className="ca-dos">
                {(["a", "b"] as const).map((k) => <button key={k} type="button" aria-pressed={elige === k} data-es={visto ? (p!.es === k ? "si" : elige === k ? "no" : undefined) : undefined} disabled={visto} onClick={() => setElige(k)}><b>{p![k].nombre}</b><span>{visto ? valor(p!.tema, p![k]) : "\u00a0"}</span></button>)}
            </div>
            <div className="ca-pie" role="status">
                {visto ? <><p><b>{ultima!.r.bien ? "Acertaste" : "Era la otra"}</b>, con {porciento(ultima!.r.seguro)} de seguridad.</p><button type="button" className="boton lleno" onClick={seguir} autoFocus>{i + 1 === preguntas.length ? "Ver el resultado" : "Seguir"}</button></>
                    : elige ? <div role="group" aria-label="Qué tan seguro estás" className="ca-seguro"><p>¿Qué tan seguro estás?</p><div>{SEGURIDADES.map((s) => <button key={s} type="button" className="boton linea" onClick={() => responder(s)}>{porciento(s)}</button>)}</div><p className="hm-nota ca-puntas"><span>Una moneda</span><span>Sin dudas</span></p></div>
                    : <p className="hm-nota">Elige una de las dos.</p>}
            </div>
        </div>
    );
}
