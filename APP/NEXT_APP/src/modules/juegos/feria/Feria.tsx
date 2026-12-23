"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as Puntero } from "react";
import { semillaDe } from "../comun/azar";
import { almacenSeguro, guardarEstado, leerEstado, type Almacen } from "../comun/marcador";
import { anotarReto, pideReto } from "../comun/retos";
import { Glifo } from "../comun/glifos";
import { BarraJuego, BotonAgrandar, useInmersion } from "../comun/inmersion";
import { mostrarJuego, Segmentos, type Opcion } from "../comun/Partida";
import type { PropsEscena } from "../registro";
import { fechaChile } from "../sudoku/motor";
import { Dibujo, pintarFruta } from "./dibujo";
import { apuntar, entregar, FRUTAS, guardable, nueva, paso, PASOS, reponer, reunir, soltar, sugerir, type Estado, type Pedido, type Suceso } from "./motor";
import { despertar, sonar } from "./sonido";
import "./feria.css";

/**
 * La Feria. El cajón vive fuera de React (motor + canvas); aquí se guarda lo que se lee: puntos, la fruta que viene y los caseros.
 * No hay reloj: solo la gravedad apura, así que se puede dejar a medias y seguir después, donde quedó.
 */
type Momento = "antes" | "jugando" | "fin";
type Modo = "libre" | "dia";
const MODOS: Opcion<Modo>[] = [{ valor: "libre", nombre: "Cuando quieras" }, { valor: "dia", nombre: "La del día" }];
interface Guardado { v: 1; modo: Modo; sonido: boolean; record: number; dia: { fecha: string; puntos: number } | null; partida: ReturnType<typeof guardable> | null; fecha: string | null }
const num = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
const esGuardado = (x: unknown): x is Guardado => {
    const g = x as Guardado | null; if (!g || g.v !== 1 || !num(g.record) || typeof g.sonido !== "boolean" || (g.modo !== "libre" && g.modo !== "dia")) return false;
    const p = g.partida; return !p || (Array.isArray(p.frutas) && p.frutas.length < 200 && p.frutas.every((f) => f && num(f.x) && num(f.y) && num(f.t) && f.t in FRUTAS) && Array.isArray(p.pedidos) && p.pedidos.length === 2 && p.pedidos.every((q) => q && Array.isArray(q.pide) && q.pide.every((t) => t in FRUTAS)) && num(p.tiradas) && p.tiradas < 1e5 && num(p.semilla) && num(p.ahora) && p.ahora in FRUTAS && num(p.sigue) && p.sigue in FRUTAS);
};
const miles = (n: number) => n.toLocaleString("es-CL"), semilla = () => crypto.getRandomValues(new Uint32Array(1))[0]!;
const lista = (p: number[]) => { const c = new Map<number, number>(); for (const t of p) c.set(t, (c.get(t) ?? 0) + 1); return [...c].map(([t, n]) => (n > 1 ? `${n} ${FRUTAS[t]!.plural}` : `${["una", "una", "una", "un", "una", "una", "un", "una", "un", "un", "una"][t]} ${FRUTAS[t]!.nombre}`)).join(" y "); };

function Mini({ t, lado }: { t: number; lado: number }) {
    const ref = useRef<HTMLCanvasElement>(null);
    useEffect(() => { const c = ref.current!, d = Math.min(2, devicePixelRatio || 1), g = c.getContext("2d")!; c.width = c.height = lado * d; g.clearRect(0, 0, c.width, c.height); pintarFruta(g, t, c.width / 2, c.height * 0.54, c.width * 0.37); }, [t, lado]);
    return <canvas ref={ref} aria-hidden="true" style={{ width: lado, height: lado }} />;
}

export function Feria({ enVentana }: PropsEscena) {
    const [modo, setModo] = useState<Modo>("libre"), [momento, setMomento] = useState<Momento>("antes"), [sonido, setSonido] = useState(true), [anuncio, setAnuncio] = useState("");
    const [ve, setVe] = useState<{ puntos: number; sigue: number; vendidos: number; mayor: number; pedidos: (Pedido & { esta: boolean })[] }>({ puntos: 0, sigue: 0, vendidos: 0, mayor: 0, pedidos: [] });
    const [record, setRecord] = useState(0), [dia, setDia] = useState<Guardado["dia"]>(null), [esRecord, setEsRecord] = useState(false), [seguia, setSeguia] = useState(false);
    const lienzo = useRef<HTMLCanvasElement>(null), escena = useRef<HTMLDivElement>(null), cajon = useRef<HTMLDivElement>(null), caseros = useRef<HTMLDivElement>(null), almacen = useRef<Almacen | null>(null);
    const j = useRef({ e: null as Estado | null, d: null as Dibujo | null, momento: "antes" as Momento, modo: "libre" as Modo, fecha: null as string | null, sonido: true, quieto: false, seVe: true, clave: "", teclas: 0, record: 0, dia: null as Guardado["dia"], cuadros: 0, demo: 0 });

    const raiz = useRef<HTMLDivElement>(null), { llena, entrar, salir, crecer } = useInmersion(raiz, enVentana);

    const leer = useCallback(() => {
        const e = j.current.e; if (!e) return; const pedidos = e.pedidos.map((p, i) => ({ ...p, esta: !!reunir(e, i) })), clave = `${e.puntos}|${e.sigue}|${pedidos.map((p) => `${p.id}${p.quedan}${p.esta}`)}`;
        if (clave !== j.current.clave) { j.current.clave = clave; setVe({ puntos: e.puntos, sigue: e.sigue, vendidos: e.vendidos, mayor: e.mayor, pedidos }); }
    }, []);
    const guardar = useCallback(() => { const x = j.current; guardarEstado<Guardado>(almacen.current, "la-feria", { v: 1, modo: x.modo, sonido: x.sonido, record: x.record, dia: x.dia, fecha: x.fecha, partida: x.momento === "jugando" && x.e && x.e.lanzadas ? guardable(x.e) : null }); }, []);
    const pasarA = useCallback((m: Momento) => { j.current.momento = m; setMomento(m); }, []);

    const medir = useCallback(() => {
        const s = escena.current, c = cajon.current, x = j.current; if (!s || !c || !x.d) return; const a = s.getBoundingClientRect(), b = c.getBoundingClientRect(); if (!a.width) return;
        const metas = [...(caseros.current?.children ?? [])].map((q): [number, number] => { const r = q.getBoundingClientRect(); return [r.left - a.left + r.width / 2, r.top - a.top + r.height / 2]; });
        x.d.medir(a.width, a.height, { x: b.left - a.left, y: b.top - a.top, w: b.width, h: b.height }, metas);
    }, []);
    useEffect(() => {
        const x = j.current, html = document.documentElement; x.quieto = matchMedia("(prefers-reduced-motion: reduce)").matches; const d = (x.d = new Dibujo(lienzo.current!, x.quieto)), ambiente = () => d.ambiente(html.dataset.tema !== "claro");
        const g = leerEstado((almacen.current = almacenSeguro()), "la-feria", esGuardado), hoy = fechaChile();
        if (g) {
            x.record = g.record; x.dia = g.dia?.fecha === hoy ? g.dia : null; x.sonido = g.sonido; setRecord(g.record); setDia(x.dia); setSonido(g.sonido); x.modo = g.modo; setModo(g.modo);
            if (g.partida && (g.modo === "libre" || g.fecha === hoy)) { x.e = reponer(g.partida); x.fecha = g.fecha; x.demo = -1; setSeguia(true); }
        }
        // Desde los retos de /juegos se llega a la del día; una partida suelta a medias queda para otra visita solo si ya era la de hoy.
        if (pideReto() && x.modo !== "dia") { x.modo = "dia"; setModo("dia"); x.e = null; x.fecha = null; setSeguia(false); }
        x.e ??= nueva(7); ambiente(); medir(); leer();
        const mo = new MutationObserver(ambiente), ro = new ResizeObserver(medir), io = new IntersectionObserver((es) => { x.seVe = es[es.length - 1].isIntersecting; }); mo.observe(html, { attributes: true, attributeFilter: ["data-tema"] }); ro.observe(escena.current!); ro.observe(cajon.current!); io.observe(escena.current!);
        const alSalir = () => { if (document.hidden) guardar(); }; document.addEventListener("visibilitychange", alSalir); addEventListener("pagehide", guardar);
        return () => { mo.disconnect(); ro.disconnect(); io.disconnect(); document.removeEventListener("visibilitychange", alSalir); removeEventListener("pagehide", guardar); guardar(); };
    }, [guardar, leer, medir]);

    const contar = useCallback((v: Suceso[], quien = 0) => {
        const x = j.current, e = x.e!;
        for (const s of v) {
            x.d?.suceso(s, quien); if (x.sonido) sonar(s);
            if (s.que === "entrega") setAnuncio(`${s.quien} pagó ${s.puntos} puntos. Llevas ${miles(e.puntos)}.`);
            else if (s.que === "se-va") setAnuncio(`${s.quien} se fue sin comprar.`);
            else if (s.que === "junta" && s.t > 5) setAnuncio(`Se armó ${lista([s.t])}. Llevas ${miles(e.puntos)} puntos.`);
            else if (s.que === "fin") {
                let mejor = false;
                if (x.modo === "libre") { mejor = e.puntos > x.record; if (mejor) { x.record = e.puntos; setRecord(e.puntos); } } else { mejor = e.puntos > (x.dia?.puntos ?? 0); if (mejor) { x.dia = { fecha: x.fecha!, puntos: e.puntos }; setDia(x.dia); anotarReto(almacen.current, "la-feria", x.fecha!, `${miles(e.puntos)} puntos`); } }
                setEsRecord(mejor); setAnuncio(`Rebalsó el cajón. Hiciste ${miles(e.puntos)} puntos y atendiste a ${e.vendidos} caseros.${mejor ? " Es tu mejor marca." : ""}`); pasarA("fin"); guardar();
            }
        }
    }, [guardar, pasarA]);

    useEffect(() => {
        let vivo = true, id = 0, antes = performance.now(), debe = 0; const x = j.current;
        const cuadro = (ms: number) => {
            if (!vivo) return; id = requestAnimationFrame(cuadro); debe = Math.min(debe + ms - antes, 120); antes = ms;
            const e = x.e, d = x.d; if (!e || !d || !x.seVe) return; const demo = x.momento === "antes" && !x.quieto && x.demo >= 0;
            for (; debe >= 1000 / PASOS - 0.5; debe -= 1000 / PASOS) {
                if (x.momento === "jugando") { if (x.teclas) apuntar(e, e.mano + x.teclas * 1.1); contar(paso(e)); }
                else if (demo) { // Detrás de «Empezar», el puesto se atiende solo.
                    if (++x.demo % 48 === 0) { apuntar(e, sugerir(e)); soltar(e).forEach((s) => d.suceso(s)); for (const i of [0, 1]) entregar(e, i).forEach((s) => d.suceso(s, i)); } paso(e).forEach((s) => d.suceso(s)); if (e.fin) { x.e = nueva(semilla()); return; }
                }
            }
            if (x.momento === "fin" && !d.ocupado && ++x.cuadros % 20) return; d.pintar(e, ms, x.momento === "jugando"); leer();
        };
        id = requestAnimationFrame(cuadro); return () => { vivo = false; cancelAnimationFrame(id); };
    }, [contar, leer]);

    const empezar = useCallback((seguir = false) => {
        const x = j.current; despertar(); if (!seguir) { x.fecha = x.modo === "dia" ? fechaChile() : null; x.e = nueva(x.modo === "dia" ? semillaDe(`feria-${x.fecha}`) : semilla()); }
        x.demo = 0; x.clave = ""; setSeguia(false); setEsRecord(false); pasarA("jugando"); setAnuncio("Apunta con las flechas o el puntero y suelta con Espacio o un clic."); leer(); medir(); if (!crecer()) mostrarJuego(escena.current); escena.current?.focus({ preventScroll: true });
    }, [crecer, leer, medir, pasarA]);
    const tirar = useCallback(() => { const x = j.current; if (x.momento !== "jugando" || !x.e) return; const v = soltar(x.e); if (v.length) { contar(v); guardar(); } }, [contar, guardar]);
    const vender = useCallback((i: number) => { const x = j.current; if (x.momento !== "jugando" || !x.e) return; medir(); const v = entregar(x.e, i); if (v.length) contar(v, i); leer(); }, [contar, leer, medir]);
    const cambiarModo = (m: Modo) => { const x = j.current; x.modo = m; setModo(m); x.e = nueva(7); x.demo = 0; x.fecha = null; setSeguia(false); pasarA("antes"); };

    const alTeclear = (ev: KeyboardEvent<HTMLDivElement>) => {
        if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.target !== ev.currentTarget || momento !== "jugando") return; const baja = ev.type === "keydown", x = j.current;
        if (ev.code === "ArrowLeft" || ev.code === "KeyA" || ev.code === "ArrowRight" || ev.code === "KeyD") { ev.preventDefault(); const v = ev.code === "ArrowLeft" || ev.code === "KeyA" ? -1 : 1; if (baja) x.teclas = v; else if (x.teclas === v) x.teclas = 0; }
        else if (["Space", "Enter", "ArrowDown"].includes(ev.code)) { ev.preventDefault(); if (baja && !ev.repeat) tirar(); }
        else if (baja && (ev.key === "1" || ev.key === "2")) { ev.preventDefault(); vender(+ev.key - 1); }
    };
    const alMover = (ev: Puntero<HTMLDivElement>) => { const x = j.current; if (momento !== "jugando" || !x.e || !x.d) return; apuntar(x.e, x.d.aMundo(ev.clientX - ev.currentTarget.getBoundingClientRect().left)); };
    const alTocar = (ev: Puntero<HTMLDivElement>) => { if (momento !== "jugando" || ev.button || (ev.target as Element).closest("button")) return; ev.currentTarget.setPointerCapture(ev.pointerId); alMover(ev); };
    const alSoltar = (ev: Puntero<HTMLDivElement>) => { if (momento !== "jugando" || !ev.currentTarget.hasPointerCapture(ev.pointerId)) return; alMover(ev); tirar(); };

    const escalera = useMemo(() => FRUTAS.map((f, t) => <li key={f.nombre} data-hecha={t <= ve.mayor || undefined}><Mini t={t} lado={30} /><span className="fr-oculto">{f.nombre}</span></li>), [ve.mayor]);
    const mejor = modo === "dia" ? dia?.puntos ?? 0 : record;
    const estado = momento === "jugando" ? `${miles(ve.puntos)} puntos` : momento === "fin" ? (esRecord ? "Tu mejor marca" : "Rebalsó el cajón") : "Junta fruta y atiende a los caseros";
    return (
        <div ref={raiz} className="pt fr" data-ventana={enVentana || undefined}>
            <BarraJuego nombre="La Feria" llena={llena} alSalir={salir} />
            <div className="pt-cuerpo">
                <div className="pt-tablero">
                    <div ref={escena} className="fr-escena" tabIndex={0} role="group" aria-label={`Cajón de fruta. ${estado}. En la mano, ${FRUTAS[j.current.e?.ahora ?? 0]!.nombre}`} data-momento={momento}
                        onKeyDown={alTeclear} onKeyUp={alTeclear} onBlur={() => { j.current.teclas = 0; }} onPointerMove={alMover} onPointerDown={alTocar} onPointerUp={alSoltar}>
                        <canvas ref={lienzo} className="fr-lienzo" aria-hidden="true" />
                        <div className="fr-lado">
                            <p className="fr-puntos"><span>Puntos</span><b>{miles(ve.puntos)}</b></p>
                            <p className="fr-sigue"><span>Sigue</span><Mini t={ve.sigue} lado={46} /><span className="fr-oculto">{FRUTAS[ve.sigue]!.nombre}</span></p>
                        </div>
                        <div ref={cajon} className="fr-cajon" />
                        <div ref={caseros} className="fr-caseros" role="group" aria-label="Caseros esperando">
                            {ve.pedidos.map((p, i) => (
                                <button key={i} type="button" className="fr-pedido" data-esta={p.esta || undefined} aria-disabled={!p.esta || momento !== "jugando"} onClick={() => { vender(i); escena.current?.focus({ preventScroll: true }); }}
                                    aria-label={`${p.quien} quiere ${lista(p.pide)}. Paga ${p.valor}. Se va en ${p.quedan} ${p.quedan === 1 ? "fruta" : "frutas"}.${p.esta ? " Ya lo tienes: entregar." : ""}`}>
                                    <span className="fr-quien">{p.quien}</span>
                                    <span className="fr-pide">{p.pide.map((t, k) => <Mini key={k} t={t} lado={34} />)}</span>
                                    <span className="fr-paga">{p.esta ? "Entregar" : `Paga ${p.valor}`}<i data-apura={p.quedan < 5 || undefined}>{p.quedan}</i></span>
                                </button>
                            ))}
                        </div>
                        {momento !== "jugando" ? (
                            <div className="fr-centro">
                                {momento === "fin" ? <p className="fr-final"><strong>{estado}</strong>{miles(ve.puntos)} puntos y {ve.vendidos} {ve.vendidos === 1 ? "casero atendido" : "caseros atendidos"}</p>
                                    : <p className="fr-ayuda">Dos frutas iguales se hacen una más grande. Cuando tengas lo que pide un casero, entrégaselo: paga bien y despeja el cajón.</p>}
                                <button type="button" className="boton lleno" onClick={() => empezar(seguia)}><Glifo de="empezar" lado={18} />{momento === "fin" ? "Otra vez" : seguia ? "Seguir donde quedaste" : "Empezar"}</button>
                                {seguia ? <button type="button" className="boton linea" onClick={() => empezar()}>Partir de nuevo</button> : null}
                            </div>
                        ) : null}
                    </div>
                </div>
                <div className="pt-panel">
                    <p className="pt-estado">{estado}</p>
                    <p className="pt-anuncio" aria-live="polite" aria-atomic="true">{anuncio}</p>
                    <div className="pt-botones">{momento === "jugando" ? <button type="button" className="boton" onClick={() => empezar()}>Partir de nuevo</button> : null}<BotonAgrandar llena={llena} enVentana={enVentana} alEntrar={entrar} /></div>
                    <Segmentos nombre="Qué cajón" opciones={MODOS} valor={modo} alCambiar={cambiarModo} />
                    <dl className="pt-marcador fr-cuenta"><div><dt>{modo === "dia" ? "Tu mejor de hoy" : "Mejor marca"}</dt><dd>{miles(mejor)}</dd></div><div><dt>Caseros atendidos</dt><dd>{ve.vendidos}</dd></div></dl>
                    <ol className="fr-escalera" aria-label="De la más chica a la más grande">{escalera}</ol>
                    <p className="pt-nota">{modo === "dia" ? "La del día trae las mismas frutas y los mismos caseros para todo el mundo. Cambia a medianoche." : "El número de cada casero son las frutas que sueltas antes de que se aburra y se vaya. No descuenta puntos."}</p>
                    <label className="fr-sonido"><input type="checkbox" checked={sonido} onChange={(ev) => { j.current.sonido = ev.target.checked; setSonido(ev.target.checked); guardar(); }} /> Sonido</label>
                </div>
            </div>
        </div>
    );
}
