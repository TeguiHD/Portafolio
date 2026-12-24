"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Cuadros, deMuestra } from "./Cuadros";
import { CONTEO, LETRAS, type Lengua, type Partidor } from "./datos";
import type { AlPartidor, DelPartidor } from "./idiomas.worker";
import { IDIOMA, LENGUAS, MODELO, NOMBRE, PARTIDORES, razon, veces } from "./lenguas";
import type { Pedazo } from "./partir";

/** El experimento de /investigacion/idiomas: la misma frase partida en dos lenguas, el conteo completo y un campo para partir lo propio. */
const mayus = (t: string) => t[0]!.toUpperCase() + t.slice(1), TOPE = 600;
const miles = (n: number) => n.toLocaleString("es-CL");

function Frase({ lengua, base }: { lengua: Lengua; base?: number }) {
    const p = deMuestra(lengua), t = p.map((x) => x.texto).join("");
    return (
        <div className="id-frase">
            <p className="id-cab"><b>{mayus(NOMBRE[lengua])}</b><span>{p.length} tokens{base ? `, ${veces(p.length / base)} veces` : ""}</span></p>
            <p className="id-texto" lang={IDIOMA[lengua]}>{t}</p>
            <Cuadros pedazos={p} base={base} lengua={lengua} />
        </div>
    );
}
/** Una barra por lengua. Hasta la línea va lo que ocupa el inglés; lo que sobresale es lo que se paga de más. */
export function Barras({ partidor }: { partidor: Partidor }) {
    const orden = [...LENGUAS].sort((a, b) => CONTEO[partidor][a].tokens - CONTEO[partidor][b].tokens);
    return (
        <table className="id-barras">
            <thead><tr><th scope="col">Lengua</th><th scope="col">Tokens por cada uno del inglés</th></tr></thead>
            <tbody>{orden.map((l) => { const r = razon(partidor, l), [a, b] = CONTEO[partidor][l].rango; return (
                <tr key={l}><th scope="row">{mayus(NOMBRE[l])}</th><td>
                    <span className="id-barra" aria-hidden="true" style={{ "--r": r, "--a": a, "--b": b } as CSSProperties}><i /><i data-de="mas" />{l !== "eng" && <u />}</span>
                    <b title={l === "eng" ? undefined : `Entre ${veces(a)} y ${veces(b)}`}>{veces(r)}</b>
                </td></tr>); })}</tbody>
        </table>
    );
}

export function Idiomas() {
    const [lengua, setLengua] = useState<Lengua>("arn"), [partidor, setPartidor] = useState<Partidor>("o200k"), [texto, setTexto] = useState(""), [mio, setMio] = useState<{ de: string; pedazos: Pedazo[] } | null>(null), [falla, setFalla] = useState(false), [baja, setBaja] = useState(false);
    const obrero = useRef<Worker | null>(null), pide = useRef({ id: 0, texto: "" });
    useEffect(() => () => { obrero.current?.terminate(); obrero.current = null; }, []);

    function mandar(t: string) {
        if (!obrero.current) {
            const w = obrero.current = new Worker(new URL("./idiomas.worker.ts", import.meta.url), { type: "module" }); setBaja(true);
            const cae = () => { w.terminate(); if (obrero.current === w) obrero.current = null; setFalla(true); setBaja(false); };
            w.onerror = cae;
            w.onmessage = ({ data: m }: MessageEvent<DelPartidor>) => { if ("falla" in m) { cae(); return; } setBaja(false); if (m.id === pide.current.id) setMio({ de: pide.current.texto, pedazos: m.pedazos }); };
        }
        setFalla(false); pide.current = { id: pide.current.id + 1, texto: t }; obrero.current.postMessage({ id: pide.current.id, texto: t } satisfies AlPartidor);
    }
    const escribir = (t: string) => { setTexto(t); if (t.trim()) mandar(t); else { pide.current = { id: pide.current.id + 1, texto: "" }; setMio(null); } };
    const base = deMuestra("eng").length, palabras = mio ? mio.de.trim().split(/\s+/).length : 0;
    return (
        <div className="hm-experimento id">
            <div role="group" className="id-grupo" aria-labelledby="id-misma">
                <h2 id="id-misma">La misma frase, cortada como la recibe el modelo</h2>
                <fieldset><legend className="ia-oculto">Lengua</legend><div className="ia-opciones">{LENGUAS.filter((l) => l !== "eng").map((l) => <label key={l}><input type="radio" name="id-lengua" checked={lengua === l} onChange={() => setLengua(l)} /><span>{mayus(NOMBRE[l])}</span></label>)}</div></fieldset>
                <Frase lengua="eng" /><Frase key={lengua} lengua={lengua} base={base} />
                <p className="hm-nota">Cada cuadro es un token, y todos cuentan igual digan lo que digan. En naranjo, los que esta lengua usa por sobre el inglés. Es el artículo 3 de la Declaración Universal de Derechos Humanos.</p>
            </div>
            <div role="group" className="id-grupo" aria-labelledby="id-todos" data-partidor={partidor}>
                <h2 id="id-todos">Los treinta artículos completos</h2>
                <fieldset><legend>Con el diccionario de</legend><div className="ia-opciones">{PARTIDORES.map((p) => <label key={p}><input type="radio" name="id-partidor" checked={partidor === p} onChange={() => setPartidor(p)} /><span>{MODELO[p]}</span></label>)}</div></fieldset>
                <Barras partidor={partidor} />
                <p className="hm-nota">El trazo fino es cuánto se movería el resultado con otros artículos parecidos. El texto en mapudungun tiene menos letras que el inglés ({miles(LETRAS.arn)} contra {miles(LETRAS.eng)}) y aun así ocupa {veces(razon(partidor, "arn"))} veces sus tokens.</p>
            </div>
            <div role="group" className="id-grupo" aria-labelledby="id-tuyo">
                <h2 id="id-tuyo">Prueba con lo que quieras</h2>
                <label className="ap-pegar">Tu texto<textarea rows={3} maxLength={TOPE} value={texto} onChange={(e) => escribir(e.target.value)} placeholder="Una frase, un saludo en tu lengua, un emoji…" spellCheck={false} /></label>
                <div className="id-mio" role="status">
                    {falla ? <p className="hm-aviso">No se pudo bajar el diccionario. Revisa tu conexión y escribe de nuevo.</p>
                        : mio ? <><p className="id-cab"><b>{mio.pedazos.length} {mio.pedazos.length === 1 ? "token" : "tokens"}</b><span>{palabras} {palabras === 1 ? "palabra" : "palabras"}, {[...mio.de].length} letras y signos</span></p><Cuadros pedazos={mio.pedazos} /></>
                            : <p className="hm-nota">{baja ? "Bajando el diccionario…" : "Al escribir se baja el diccionario de gpt-oss, que pesa 1 MB. Lo que escribas no sale de esta pestaña."}</p>}
                </div>
            </div>
        </div>
    );
}
