"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as Puntero } from "react";
import { azarCon } from "../comun/azar";
import { almacenSeguro, guardarEstado, leerEstado, type Almacen } from "../comun/marcador";
import { Glifo } from "../comun/glifos";
import { BotonAgrandar, creciendo, llenar, vaLlena } from "../comun/inmersion";
import { mostrarJuego, Segmentos, type Opcion } from "../comun/Partida";
import type { PropsEscena } from "../registro";
import { Dibujo } from "./dibujo";
import { META_DUO, nuevoVuelo, paso, PASOS, piensa, type Estado, type ModoVuelo, type Suceso } from "./motor";
import { despertar, sonar } from "./sonido";
import "./volantines.css";

/**
 * Volantines: comisión con un botón. El vuelo vive fuera de React (motor + canvas, 60 pasos por segundo); aquí se guarda
 * solo lo que se lee: puntos, ola, repuestos y en qué momento está. Antes de empezar, el cielo se juega solo de fondo.
 */
type Momento = "antes" | "jugando" | "pausa" | "fin";
const MODOS: Opcion<ModoVuelo>[] = [{ valor: "solo", nombre: "A solas" }, { valor: "duo", nombre: "De a dos" }];
interface Guardado { v: 1; record: number; ola: number; sonido: boolean }
const entero = (n: unknown) => typeof n === "number" && Number.isInteger(n) && n >= 0;
const esGuardado = (x: unknown): x is Guardado => { const g = x as Guardado | null; return !!g && g.v === 1 && entero(g.record) && entero(g.ola) && typeof g.sonido === "boolean"; };
const TECLAS: Record<string, [solo: 0, duo: 0 | 1]> = { Space: [0, 0], KeyA: [0, 0], ArrowUp: [0, 1], Enter: [0, 1], KeyL: [0, 1] };
const semilla = () => crypto.getRandomValues(new Uint32Array(1))[0]!;
/** El cielo toma la forma de la pantalla: más ancho en el computador, más alto en el teléfono. */
const mundoDe = (w: number, h: number): [number, number] => w >= h ? [Math.round(Math.min(200, Math.max(120, (100 * w) / h))), 100] : [88, Math.round(Math.min(165, Math.max(96, (88 * h) / w)))];
const miles = (n: number) => n.toLocaleString("es-CL");

export function Volantines({ enVentana }: PropsEscena) {
    const [modo, setModo] = useState<ModoVuelo>("solo"), [momento, setMomento] = useState<Momento>("antes"), [sonido, setSonido] = useState(true);
    const [lectura, setLectura] = useState({ puntos: 0, ola: 0, vidas: 3, cortes: [0, 0] as [number, number] }), [mejor, setMejor] = useState({ record: 0, ola: 0 }), [esRecord, setEsRecord] = useState(false);
    const [aviso, setAviso] = useState<{ texto: string; id: number } | null>(null), [anuncio, setAnuncio] = useState(""), [llena, setLlena] = useState(false);
    const lienzo = useRef<HTMLCanvasElement>(null), escenario = useRef<HTMLDivElement>(null), almacen = useRef<Almacen | null>(null);
    const j = useRef({ e: null as Estado | null, dibujo: null as Dibujo | null, aprieta: [false, false], modo: "solo" as ModoVuelo, momento: "antes" as Momento, sonido: true, quieto: false, seVe: true, id: 0, clave: "", consejo: 0, mejor: { record: 0, ola: 0 } });

    const pasarA = useCallback((m: Momento) => { j.current.momento = m; setMomento(m); }, []);
    const decir = useCallback((texto: string, voz = texto) => { setAviso({ texto, id: ++j.current.id }); setAnuncio(voz); }, []);
    const guardar = useCallback(() => { const x = j.current; guardarEstado<Guardado>(almacen.current, "volantines", { v: 1, ...x.mejor, sonido: x.sonido }); }, []);

    // ——— Medida, tema y temporada ———
    const medir = useCallback(() => {
        const s = escenario.current, x = j.current; if (!s || !x.dibujo || creciendo(s)) return;
        const r = s.getBoundingClientRect(); if (!r.width || !r.height) return;
        if (!x.e || x.momento === "antes") x.e = nuevoVuelo("solo", ...mundoDe(r.width, r.height), azarCon(11));
        x.dibujo.medir(r.width, r.height, [x.e.ancho, x.e.alto]);
    }, []);
    useEffect(() => {
        const x = j.current, html = document.documentElement; x.quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
        const d = (x.dibujo = new Dibujo(lienzo.current!, x.quieto)), ambiente = () => d.ambiente(html.dataset.tema !== "claro", html.dataset.temporada ?? null);
        medir(); ambiente();
        const mo = new MutationObserver(ambiente), ro = new ResizeObserver(medir), io = new IntersectionObserver((es) => { x.seVe = es[es.length - 1].isIntersecting; });
        mo.observe(html, { attributes: true, attributeFilter: ["data-tema", "data-temporada"] }); ro.observe(escenario.current!); io.observe(escenario.current!);
        const g = leerEstado((almacen.current = almacenSeguro()), "volantines", esGuardado);
        if (g) { x.mejor = { record: g.record, ola: g.ola }; x.sonido = g.sonido; setMejor(x.mejor); setSonido(g.sonido); }
        return () => { mo.disconnect(); ro.disconnect(); io.disconnect(); };
    }, [medir]);

    // ——— Lo que pasa en el cielo ———
    const contar = useCallback((sucesos: Suceso[], e: Estado) => {
        const x = j.current;
        for (const s of sucesos) {
            x.dibujo?.suceso(s); if (x.sonido) sonar(s);
            if (s.que === "ola") decir(`Ola ${s.n}`, `Ola ${s.n}. ${Math.max(0, e.volantines.length - 1)} ${e.volantines.length === 2 ? "rival" : "rivales"}.`);
            else if (s.que === "roce" && x.consejo === 1 && e.modo === "solo") { x.consejo = 2; decir("¡Sigue recogiendo!", "Tu hilo está cruzado con otro: sigue recogiendo para cortarlo."); }
            else if (s.que === "corte") {
                if (e.modo === "duo") decir(s.a === 0 ? "¡Corta naranjo!" : "¡Corta turquesa!", `${s.a === 0 ? "Corta naranjo" : "Corta turquesa"}. Van ${e.cortes[0]} a ${e.cortes[1]}.`);
                else if (s.a === 0) decir("Te cortaron", `Te cortaron el hilo. Te ${e.vidas === 1 ? "queda un volantín" : `quedan ${e.vidas} volantines`}.`);
                else setAnuncio(`Cortaste uno. ${miles(e.puntos)} puntos.`);
            } else if (s.que === "pillado") setAnuncio(`Lo pillaste. ${miles(e.puntos)} puntos.`);
            else if (s.que === "repuesto") decir("Un volantín más");
            else if (s.que === "fin") {
                if (e.modo === "solo") {
                    const supera = e.puntos > x.mejor.record; setEsRecord(supera);
                    if (supera) { x.mejor = { record: e.puntos, ola: e.ola }; setMejor(x.mejor); guardar(); }
                    setAnuncio(`Terminó. ${miles(e.puntos)} puntos, hasta la ola ${e.ola}.${supera ? " Es tu mejor marca." : ""}`);
                } else setAnuncio(`Terminó. Gana ${s.gana ? "naranjo" : "turquesa"}, ${Math.max(...e.cortes)} a ${Math.min(...e.cortes)}.`);
                setAviso(null); pasarA("fin");
            }
        }
    }, [decir, guardar, pasarA]);

    // ——— 60 pasos por segundo, sin importar la pantalla ———
    useEffect(() => {
        let vivo = true, id = 0, antes = performance.now(), debe = 0;
        const x = j.current;
        const cuadro = (ms: number) => {
            if (!vivo) return;
            id = requestAnimationFrame(cuadro);
            debe = Math.min(debe + ms - antes, 200); antes = ms;
            const e = x.e; if (!e || !x.dibujo) return;
            const demo = x.momento === "antes" && !x.quieto && x.seVe, corre = x.momento === "jugando" || demo;
            for (; debe >= 1000 / PASOS - 0.5; debe -= 1000 / PASOS) {
                if (x.momento === "jugando") contar(paso(e, x.aprieta), e);
                else if (demo) { // De fondo se juega solo; si pierde, parte de nuevo.
                    const yo = e.volantines.find((v) => v.bando === 0); if (yo) yo.maña = 0.8;
                    for (const s of paso(e, [!!yo && piensa(e, yo)])) x.dibujo.suceso(s);
                    if (e.fin) { x.e = nuevoVuelo("solo", e.ancho, e.alto, azarCon(semilla())); return; }
                }
            }
            if (!corre && x.id++ % 12) return; // Quieto, basta con unos pocos cuadros, y el primero se pinta de inmediato.
            if (x.momento === "antes" && !x.seVe) return;
            x.dibujo.pintar(e, ms, corre);
            const clave = `${e.puntos}|${e.ola}|${e.vidas}|${e.cortes}`;
            if (x.momento !== "antes" && clave !== x.clave) { x.clave = clave; setLectura({ puntos: e.puntos, ola: e.ola, vidas: e.vidas, cortes: [...e.cortes] }); }
        };
        id = requestAnimationFrame(cuadro);
        return () => { vivo = false; cancelAnimationFrame(id); };
    }, [contar]);

    // ——— A toda la ventana (comun/inmersion.tsx) ———
    const volver = useRef(() => {});
    const agrandar = useCallback((si: boolean) => { const s = escenario.current; if (s) llenar(s, si, { alCambiar: () => setLlena(si), medir, alVolver: () => volver.current() }); }, [medir]);
    const empezar = useCallback(() => {
        const x = j.current, s = escenario.current!; despertar(); x.aprieta = [false, false];
        const partir = () => {
            const r = s.getBoundingClientRect();
            x.e = nuevoVuelo(x.modo, ...mundoDe(r.width, r.height), azarCon(semilla())); x.clave = ""; x.consejo = x.mejor.record ? 2 : 1;
            x.dibujo?.medir(r.width, r.height, [x.e.ancho, x.e.alto]);
            setAviso(null); setEsRecord(false); setLectura({ puntos: 0, ola: 0, vidas: 3, cortes: [0, 0] }); pasarA("jugando"); setAnuncio(x.modo === "duo" ? "Empieza. Gana quien corta cinco." : "Empieza. Mantén apretado para recoger hilo.");
            if (x.consejo === 1 && x.modo === "solo") decir("Mantén para recoger", "Mantén apretado para recoger hilo.");
        };
        s.focus({ preventScroll: true });
        // El cielo tiene la forma de la pantalla: si va a crecer, el vuelo parte con la medida nueva.
        if (enVentana || vaLlena(s)) { mostrarJuego(s); partir(); }
        else llenar(s, true, { alCambiar: () => { setLlena(true); partir(); }, medir, alVolver: () => volver.current() });
    }, [decir, enVentana, medir, pasarA]);
    const pausar = useCallback(() => { const x = j.current; x.aprieta = [false, false]; if (x.momento === "jugando") { pasarA("pausa"); setAnuncio("En pausa."); } }, [pasarA]);
    useEffect(() => { volver.current = () => { pausar(); agrandar(false); }; }, [agrandar, pausar]);
    const seguir = () => { despertar(); pasarA("jugando"); escenario.current?.focus({ preventScroll: true }); };
    useEffect(() => { const f = () => { if (document.hidden) pausar(); }; document.addEventListener("visibilitychange", f); return () => document.removeEventListener("visibilitychange", f); }, [pausar]);
    const cambiarModo = (m: ModoVuelo) => { const x = j.current; x.modo = m; setModo(m); if (x.momento !== "antes") { x.momento = "antes"; x.e = null; setMomento("antes"); setAviso(null); agrandar(false); medir(); } };
    const cambiarSonido = (si: boolean) => { j.current.sonido = si; setSonido(si); guardar(); };

    // ——— Un botón: teclado, mouse o dedo ———
    const alTeclear = (ev: KeyboardEvent<HTMLDivElement>) => {
        if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.target !== ev.currentTarget) return;
        const baja = ev.type === "keydown";
        if (baja && ev.code === "Escape" && llena && momento !== "jugando") { ev.preventDefault(); agrandar(false); return; }
        if (baja && (ev.code === "KeyP" || ev.code === "Escape")) { if (momento === "jugando") { ev.preventDefault(); pausar(); } else if (momento === "pausa") { ev.preventDefault(); seguir(); } return; }
        const t = TECLAS[ev.code]; if (!t || momento !== "jugando") return;
        ev.preventDefault(); if (!ev.repeat) j.current.aprieta[t[modo === "duo" ? 1 : 0]] = baja;
    };
    const dedos = useRef(new Map<number, 0 | 1>());
    const alTocar = (ev: Puntero<HTMLDivElement>) => {
        if (momento !== "jugando" || ev.button > 0 || (ev.target as Element).closest("button")) return;
        const r = ev.currentTarget.getBoundingClientRect(), de = modo === "duo" && ev.clientX > r.left + r.width / 2 ? 1 : 0;
        dedos.current.set(ev.pointerId, de); ev.currentTarget.setPointerCapture(ev.pointerId); j.current.aprieta[de] = true;
    };
    const alSoltar = (ev: Puntero<HTMLDivElement>) => { const de = dedos.current.get(ev.pointerId); if (de === undefined) return; dedos.current.delete(ev.pointerId); if (![...dedos.current.values()].includes(de)) j.current.aprieta[de] = false; };

    const { puntos, ola, vidas, cortes } = lectura, ganador = cortes[0] > cortes[1] ? "turquesa" : "naranjo";
    const titular = modo === "duo" ? `Gana ${ganador}` : esRecord ? "Tu mejor marca" : "Se acabó el hilo";
    const estado = momento === "jugando" ? (modo === "duo" ? `Gana quien corta ${META_DUO}` : ola ? `Ola ${ola}` : "Encumbrando") : momento === "pausa" ? "En pausa" : momento === "fin" ? titular : modo === "duo" ? "Uno contra uno, a cinco cortes" : "Corta los hilos y que no corten el tuyo";

    return (
        <div className="pt" data-ventana={enVentana || undefined}>
            <div className="pt-cuerpo">
                <div className="pt-tablero">
                    <div ref={escenario} className="vo-escenario" tabIndex={0} role="group" aria-label={`Cielo. ${modo === "duo" ? `Turquesa ${cortes[0]}, naranjo ${cortes[1]}` : `${miles(puntos)} puntos`}. ${estado}`} data-momento={momento} data-modo={modo}
                        onKeyDown={alTeclear} onKeyUp={alTeclear} onBlur={(ev) => { if (!ev.currentTarget.contains(ev.relatedTarget)) { pausar(); if (llena && ev.relatedTarget) agrandar(false); } }}
                        onPointerDown={alTocar} onPointerUp={alSoltar} onLostPointerCapture={alSoltar} onContextMenu={(ev) => { if (momento === "jugando") ev.preventDefault(); }}>
                        <canvas ref={lienzo} aria-hidden="true" />
                        {momento === "antes" ? null : modo === "duo"
                            ? <p className="vo-tanteo" aria-hidden="true"><span data-e="0">Turquesa</span><b>{cortes[0]}</b><b>{cortes[1]}</b><span data-e="1">Naranjo</span></p>
                            : <p className="vo-tanteo" aria-hidden="true"><span className="vo-vidas">{Array.from({ length: Math.max(3, vidas) }, (_, i) => <i key={i} data-queda={i < vidas || undefined} />)}</span><b>{miles(puntos)}</b><span>Ola {Math.max(1, ola)}</span></p>}
                        {aviso && momento === "jugando" ? <p key={aviso.id} className="vo-aviso" aria-hidden="true">{aviso.texto}</p> : null}
                        {momento === "jugando" && llena ? <button type="button" className="vo-pausa" aria-label="Pausa" onClick={pausar}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" /></svg></button> : null}
                        {momento !== "jugando" ? (
                            <div className="vo-centro">
                                {momento === "fin" ? <p className="vo-final"><strong>{titular}</strong> {modo === "duo" ? `${Math.max(...cortes)} a ${Math.min(...cortes)}` : `${miles(puntos)} puntos, hasta la ola ${ola}`}</p> : null}
                                {momento === "antes" ? <p className="vo-ayuda">Suelto, tu volantín da vueltas. Mantén apretado y sale hacia donde apunta. Cruza tu hilo con otro y sigue recogiendo para cortarlo.</p> : null}
                                <button type="button" className="boton lleno" onClick={momento === "pausa" ? seguir : empezar}><Glifo de="empezar" lado={18} />{momento === "pausa" ? "Seguir" : momento === "fin" ? "Otra vez" : "Empezar"}</button>
                                {llena ? <button type="button" className="boton linea" onClick={() => agrandar(false)}>Salir de pantalla completa</button> : null}
                            </div>
                        ) : null}
                    </div>
                </div>
                <div className="pt-panel">
                    <p className="pt-estado">{estado}</p>
                    <p className="pt-anuncio" aria-live="polite" aria-atomic="true">{anuncio}</p>
                    <Segmentos nombre="Cómo jugar" opciones={MODOS} valor={modo} alCambiar={cambiarModo} />
                    {modo === "solo"
                        ? <dl className="pt-marcador vo-cuenta" aria-label="Tu mejor marca"><div><dt>Mejor marca</dt><dd>{miles(mejor.record)}</dd></div><div><dt>Hasta la ola</dt><dd>{mejor.ola}</dd></div></dl>
                        : <p className="pt-nota">Turquesa recoge con A o tocando la mitad izquierda; naranjo, con L o la mitad derecha.</p>}
                    <p className="pt-nota">Un hilo es más débil cerca de su volantín: pasa el tuyo por arriba. Si dejas de recoger mientras están cruzados, el que se corta es el tuyo.</p>
                    {enVentana || llena ? null : <div className="pt-botones"><BotonAgrandar llena={llena} alEntrar={() => { agrandar(true); escenario.current?.focus({ preventScroll: true }); }} /></div>}
                    <label className="vo-sonido"><input type="checkbox" checked={sonido} onChange={(ev) => cambiarSonido(ev.target.checked)} /> Sonido</label>
                    <p className="pt-nota">Aquí se corta sin riesgo. De verdad, el hilo curado está prohibido en Chile desde 2013, salvo en competencias autorizadas (Ley 20.700): usa hilo de algodón, lejos de los cables.</p>
                </div>
            </div>
        </div>
    );
}
