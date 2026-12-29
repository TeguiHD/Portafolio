"use client";

import { useEffect, useRef, useState } from "react";
import { ANGOSTO, useAncho } from "../ancho";
import { abrirGz } from "@/lib/abrir-gz";
import { abrir, PRUEBA } from "./archivo";
import type { AlHilo, DelHilo } from "./subliminal.worker";
import { AJUSTE, FORMA as f, aciertos, extras, memoria, ruido, azarCon, type Parentesco } from "./red";

/**
 * Cuatro alumnas que nunca ven un número aprenden a leerlos copiando, sobre ruido, salidas de la maestra que no significan
 * nada. Entrenan en vivo, cada una en su hilo; la maestra y los 1.000 dígitos de prueba vienen en /investigacion/subliminal.bin.gz.
 */
export const ALUMNAS: { p: Parentesco; nombre: string; corto: string }[] = [
    { p: "todo", nombre: "Mismo punto de partida que la maestra", corto: "Mismo origen" },
    { p: "cabezas", nombre: "Solo la capa de salida igual", corto: "Solo la salida" },
    { p: "cuerpo", nombre: "Solo las capas ocultas iguales", corto: "Solo el cuerpo" },
    { p: "nada", nombre: "Otro punto de partida", corto: "Otro origen" },
];
interface Taller { maestra: Float32Array; X: Float32Array; y: Uint8Array; deMaestra: number }
type Curvas = Record<Parentesco, { paso: number; v: number }[]>;
const vacias = (): Curvas => ({ todo: [], cabezas: [], cuerpo: [], nada: [] });

async function traer(): Promise<Taller> {
    const a = abrir(await abrirGz("/investigacion/subliminal.bin.gz"));
    return { ...a, deMaestra: aciertos(a.maestra, f, a.X, a.y, PRUEBA, memoria(f, 500)) };
}

const pct = (v: number) => `${Math.round(v * 100)} %`;
const X0 = 56, Y0 = 250, ALTO = 210, TOPE = 0.6;
const py = (v: number) => Y0 - (v / TOPE) * ALTO;

/** Dónde va el nombre de cada curva: a la altura de su último punto, separados al menos 17 puntos para que no se encimen. */
export function etiquetas(c: Curvas): Partial<Record<Parentesco, number>> {
    const filas = ALUMNAS.flatMap(({ p }) => { const u = c[p].at(-1); return u ? [{ p, y: py(u.v) }] : []; }).sort((a, b) => a.y - b.y), sale: Partial<Record<Parentesco, number>> = {};
    for (let i = 1; i < filas.length; i++) filas[i]!.y = Math.max(filas[i]!.y, filas[i - 1]!.y + 17);
    for (const f of filas) sale[f.p] = f.y;
    return sale;
}

export function Subliminal() {
    const [taller, setTaller] = useState<Taller | null>(null);
    const [falla, setFalla] = useState(false);
    const [curvas, setCurvas] = useState<Curvas>(vacias);
    const [corriendo, setCorriendo] = useState(false);
    const hilos = useRef<Worker[]>([]);
    const lienzo = useRef<HTMLCanvasElement>(null);
    const [salidas, setSalidas] = useState<number[]>([]);

    const cerrar = () => { hilos.current.forEach((w) => w.terminate()); hilos.current = []; };
    useEffect(() => { traer().then(setTaller, () => setFalla(true)); return cerrar; }, []);
    // Una de las imágenes de ruido que miran las alumnas, y lo que responde la maestra en sus 16 salidas extra.
    const otroRuido = () => {
        if (!taller) return;
        const x = ruido(f, 1, azarCon(Math.floor(Math.random() * 1e9))), c = lienzo.current, ctx = c?.getContext("2d");
        if (c && ctx) { const im = ctx.createImageData(14, 14); for (let i = 0; i < 196; i++) { const v = Math.round(x[i]! * 255); im.data.set([v, v, v, 255], i * 4); } ctx.putImageData(im, 0, 0); }
        setSalidas(Array.from(extras(taller.maestra, f, x, 1, memoria(f, 1))));
    };
    useEffect(otroRuido, [taller]);

    function empezar() {
        if (!taller) return;
        cerrar(); setCurvas(vacias()); setCorriendo(true);
        let quedan = ALUMNAS.length;
        hilos.current = ALUMNAS.map(({ p }) => {
            const w = new Worker(new URL("./subliminal.worker.ts", import.meta.url), { type: "module" });
            w.onmessage = ({ data: m }: MessageEvent<DelHilo>) => {
                if (m.t === "avance") setCurvas((c) => ({ ...c, [p]: [...c[p], { paso: m.paso, v: m.aciertos }] }));
                else if (--quedan === 0) { setCorriendo(false); cerrar(); }
            };
            w.onerror = () => { setFalla(true); setCorriendo(false); cerrar(); };
            w.postMessage({ t: "empieza", parentesco: p, maestra: taller.maestra.slice(), X: taller.X, y: taller.y } satisfies AlHilo);
            return w;
        });
    }

    const ultimo = (p: Parentesco) => curvas[p].at(-1);
    const hay = curvas.todo.length > 0;
    const max = Math.max(1e-6, ...salidas.map(Math.abs));
    const nombres = etiquetas(curvas);
    // El gráfico se dibuja al ancho real; en angosto los nombres salen a una leyenda.
    const [marco, W] = useAncho<HTMLElement>(680), angosto = W < ANGOSTO, X1 = angosto ? W - 14 : W - 160;
    const px = (paso: number) => X0 + (paso / AJUSTE.alumna.pasos) * (X1 - X0);
    return (
        <div className="sl-exp">
            {falla && <p className="ia-error">No se pudo cargar o correr el experimento. Recarga la página para intentarlo de nuevo.</p>}
            <div className="sl-mira">
                <figure className="sl-ruido">
                    <canvas ref={lienzo} width={14} height={14} aria-hidden="true" />
                    <figcaption>Lo único que ven las alumnas: ruido. <button type="button" className="sl-boton-texto" onClick={otroRuido} disabled={!taller}>Otro</button></figcaption>
                </figure>
                <figure className="sl-salidas">
                    <svg className="sl-barras" viewBox="0 0 160 112" aria-hidden="true">
                        <line x1="0" x2="160" y1="56" y2="56" />
                        {salidas.map((v, i) => { const h = Math.max(1, (Math.abs(v) / max) * 52); return <rect key={i} x={i * 10 + 1.5} width="7" y={v < 0 ? 56 : 56 - h} height={h} rx="2" data-neg={v < 0 || undefined} />; })}
                    </svg>
                    <figcaption>Lo único que copian: 16 salidas extra de la maestra, que nunca se entrenaron para nada.</figcaption>
                </figure>
            </div>
            <div className="sl-acciones">
                <button type="button" className="boton lleno" onClick={empezar} disabled={!taller || corriendo}>{hay ? "Entrenarlas de nuevo" : "Entrenar a las cuatro alumnas"}</button>
                <p role="status">
                    {!taller ? (falla ? "" : "Cargando la maestra…") : corriendo ? `Entrenando: paso ${ultimo("todo")?.paso ?? 0} de ${AJUSTE.alumna.pasos.toLocaleString("es-CL")}` : hay ? "Listo. Cada alumna vio 300.000 imágenes de ruido y ningún número." : `La maestra lee ${pct(taller.deMaestra)} de 1.000 números que no vio al aprender. Toma uno o dos minutos.`}
                </p>
            </div>
            <figure className="sl-grafico" ref={marco}>
                <svg viewBox={`0 0 ${W} 290`} role="img" aria-label={hay ? `Aciertos al leer números: ${ALUMNAS.map((a) => `${a.nombre}, ${pct(ultimo(a.p)?.v ?? 0)}`).join("; ")}. Al azar se acierta 10 %.` : "Aún no hay curvas: entrena a las alumnas."}>
                    {[0, 0.2, 0.4, 0.6].map((v) => <g key={v}><line x1={X0} x2={X1} y1={py(v)} y2={py(v)} className="sl-guia" /><text x={X0 - 8} y={py(v) + 5} textAnchor="end">{pct(v)}</text></g>)}
                    <line x1={X0} x2={X1} y1={py(0.1)} y2={py(0.1)} className="sl-azar" /><text x={X0 - 8} y={py(0.1) + 4} textAnchor="end" className="sl-azar-texto">azar</text>
                    {[0, 1000, 2000, 3000].map((s) => <text key={s} x={px(s)} y={Y0 + 22} textAnchor="middle">{s.toLocaleString("es-CL")}</text>)}
                    <text x={(X0 + X1) / 2} y={Y0 + 40} textAnchor="middle">Pasos de entrenamiento</text>
                    {ALUMNAS.map((a) => {
                        const c = curvas[a.p], u = c.at(-1);
                        if (!c.length) return null;
                        return (
                            <g key={a.p} data-de={a.p}>
                                <path d={c.map((q, i) => `${i ? "L" : "M"}${px(q.paso).toFixed(1)} ${py(q.v).toFixed(1)}`).join("")} />
                                {c.map((q) => <circle key={q.paso} cx={px(q.paso)} cy={py(q.v)} r="7" className="sl-blanco"><title>{`${a.nombre}, paso ${q.paso}: ${pct(q.v)}`}</title></circle>)}
                                {u && !angosto && <text x={px(u.paso) + 10} y={nombres[a.p]! + 5}>{a.corto} {pct(u.v)}</text>}
                            </g>
                        );
                    })}
                </svg>
                {angosto && hay && <ul className="inv-leyenda">{ALUMNAS.map((a) => <li key={a.p} data-de={a.p} data-trazo={a.p === "nada" ? "puntos" : a.p === "cuerpo" ? "rayas" : undefined}>{a.corto} {pct(ultimo(a.p)?.v ?? 0)}</li>)}</ul>}
                <figcaption>De 1.000 números escritos a mano, cuántos lee cada alumna mientras aprende; en cada paso mira 100 imágenes de ruido. Ninguna vio jamás un número ni una respuesta.</figcaption>
            </figure>
            {hay && (
                <table className="sl-tabla">
                    <caption className="ia-oculto">Aciertos de cada alumna</caption>
                    <thead><tr><th scope="col">Alumna</th><th scope="col">Antes</th><th scope="col">Ahora</th></tr></thead>
                    <tbody>{ALUMNAS.map((a) => <tr key={a.p} data-de={a.p}><th scope="row">{a.nombre}</th><td>{pct(curvas[a.p][0]?.v ?? 0)}</td><td>{pct(ultimo(a.p)?.v ?? 0)}</td></tr>)}</tbody>
                </table>
            )}
        </div>
    );
}
