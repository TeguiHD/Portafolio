"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { fechaChile } from "../comun/fecha";
import { almacenSeguro, anotarTiempo, formatoTiempo, guardarEstado, leerEstado, leerMarcador, mejorTiempo, sumarResultado, type Almacen } from "../comun/marcador";
import { FORMAS, Naipe, nombreCarta, NOMBRES, Pip } from "../comun/Naipe";
import type { Opcion } from "../comun/Partida";
import { turnoDelDia } from "../comun/racha";
import { Reloj, Solitario } from "../comun/Solitario";
import { despertar, sonarBaja, sonarCarta, sonarReparte, sonarToma } from "../carioca/sonido";
import type { PropsEscena } from "../registro";
import { acomodar, bajoLaCarta, haciaDonde, type Plano } from "./lugares";
import { destinos, donde, escribir, gano, hayJugadas, jugar, pinta, puede, rehacer, todoALaVista, tomar, valor, type Jugada, type Lugar, type Mesa, type Saca } from "./motor";
import { GANABLES } from "./semillas";
import "./solitario.css";

/**
 * El solitario de siempre. Cada carta es un elemento fijo que viaja a su lugar. Tocarla la manda a donde calza (otro toque, al
 * siguiente lugar) y también se arrastra. Todos los repartos se pueden ganar; la pista sale de buscar la solución desde donde vas.
 */
type Nivel = "dia" | "una" | "tres";
const NIVELES: Opcion<Nivel>[] = [{ valor: "dia", nombre: "El del día" }, { valor: "una", nombre: "Saca una" }, { valor: "tres", nombre: "Saca tres" }];
const SACA: Record<Nivel, Saca> = { dia: 1, una: 1, tres: 3 };
interface Guardado { v: 1; nivel: Nivel; semilla: number; jugadas: string[]; ms: number; sabe: boolean }
interface Partida { nivel: Nivel; semilla: number; jugadas: string[]; mesas: Mesa[] }
const esGuardado = (x: unknown): x is Guardado => { const g = x as Guardado | null; return !!g && g.v === 1 && NIVELES.some((n) => n.valor === g.nivel) && GANABLES[SACA[g.nivel]].includes(g.semilla) && Array.isArray(g.jugadas) && g.jugadas.length < 5000 && g.jugadas.every((j) => typeof j === "string") && Number.isFinite(g.ms) && g.ms >= 0 && typeof g.sabe === "boolean"; };
const TODAS = Array.from({ length: 52 }, (_, i) => i), PRIMERAS = 4;
const delDia = () => GANABLES[1][turnoDelDia(fechaChile(), GANABLES[1].length)]!;
const otra = (nivel: Nivel, menos: number) => { if (nivel === "dia") return delDia(); const l = GANABLES[SACA[nivel]].filter((s) => s !== menos); return l[crypto.getRandomValues(new Uint32Array(1))[0]! % l.length]!; };
const empezar = (nivel: Nivel, semilla: number): Partida => ({ nivel, semilla, jugadas: [], mesas: rehacer(semilla, SACA[nivel], [])! });
const pasado = (desde: number | null) => (desde === null ? 0 : Math.max(0, Date.now() - desde));

/** Qué conviene y por qué: también sirve para aprender. */
function porque(m: Mesa, j: Jugada): string {
    if (j === "m") return m.mazo.length ? (m.saca === 3 ? "Saca tres del mazo." : "Saca una carta del mazo.") : "Se acabó el mazo: tócalo para darle vuelta al pozo.";
    const c = tomar(m, j.de, j.n)![0]!, n = nombreCarta(c);
    if (j.a[0] === "f") return `Sube ${n} a su montón. Ahí van en orden, del as al rey, cada pinta aparte.`;
    const sobre = m.columnas[Number(j.a[1])]!.cartas.at(-1);
    return sobre === undefined ? `Pasa ${n} a la columna vacía. Ahí solo puede ir un rey.` : `Pasa ${n} sobre ${nombreCarta(sobre)}: uno menos y del otro color.`;
}
/** En una carta chica el número y la pinta van arriba, grandes, para leerlas aunque estén casi tapadas. */
const Chica = ({ c }: { c: number }) => <svg className="cc-dibujo" data-p={pinta(c)} viewBox="0 0 100 142" aria-hidden="true"><text x={valor(c) === 10 ? 31 : 27} y="40" textLength={valor(c) === 10 ? 46 : undefined} lengthAdjust="spacingAndGlyphs">{NOMBRES[valor(c)]?.[0] ?? valor(c)}</text><Pip de={pinta(c)} x={76} y={27} s={34} /><path d={FORMAS[pinta(c)]} transform="translate(50 95) scale(2.7) translate(-12 -12)" /></svg>;

export function Klondike({ enVentana }: PropsEscena) {
    const [p, setP] = useState<Partida | null>(null), [ms, setMs] = useState(0), [desde, setDesde] = useState<number | null>(null), [sabe, setSabe] = useState(true);
    const [cuenta, setCuenta] = useState<{ ganadas: number; mejor: number | null }>({ ganadas: 0, mejor: null }), [fin, setFin] = useState<{ titulo: string; detalle: string; sigue?: string } | null>(null), [anuncio, setAnuncio] = useState(""), [foco, setFoco] = useState<string>("m");
    const [pista, setPista] = useState<{ j: Jugada; dice: string } | null>(null), [pensando, setPensando] = useState(false), [nohay, setNohay] = useState(false), [solo, setSolo] = useState<Jugada[] | null>(null);
    const [caja, setCaja] = useState({ W: 0, H: 0 }), [mueven, setMueven] = useState<ReadonlySet<number>>(new Set()), [reparte, setReparte] = useState(false), [encima, setEncima] = useState<Lugar | null>(null);
    const mesaRef = useRef<HTMLDivElement>(null), naipes = useRef(new Map<number, HTMLButtonElement>()), almacen = useRef<Almacen | null>(null), hilo = useRef<Worker | null>(null), pedido = useRef(0), solucion = useRef<Jugada[]>([]);
    const arrastre = useRef<{ van: readonly number[]; de: Lugar; n: number; a: Lugar[]; x: number; y: number; mueve: boolean; id: number } | null>(null), ciclo = useRef<{ c: number; vistos: Lugar[] } | null>(null), solto = useRef(false);

    const mesa = p?.mesas.at(-1) ?? null, van = p?.jugadas.length ?? 0, listo = !!mesa && gano(mesa), saca = p ? SACA[p.nivel] : 1;
    const plano = useMemo<Plano | null>(() => (mesa && caja.W ? acomodar(mesa, caja.W, caja.H) : null), [mesa, caja]);

    // Medir la mesa: las cartas se acomodan a su tamaño.
    useLayoutEffect(() => { const e = mesaRef.current!, medir = () => setCaja((v) => (v.W === e.clientWidth && v.H === e.clientHeight ? v : { W: e.clientWidth, H: e.clientHeight })); medir(); const o = new ResizeObserver(medir); o.observe(e); return () => o.disconnect(); }, []);
    const contar = useCallback((n: Nivel) => setCuenta({ ganadas: leerMarcador(almacen.current, "solitario", n).ganadas, mejor: mejorTiempo(almacen.current, "solitario", n) }), []);
    useEffect(() => {
        const a = (almacen.current = almacenSeguro()), g = leerEstado(a, "solitario", esGuardado), mesas = g ? rehacer(g.semilla, SACA[g.nivel], g.jugadas) : null, nivel = g?.nivel ?? "una";
        setSabe(g?.sabe ?? false);
        // Una partida a medias se retoma; una del día que ya pasó, no.
        if (g && mesas && !gano(mesas.at(-1)!) && (nivel !== "dia" || g.semilla === delDia())) { setP({ nivel, semilla: g.semilla, jugadas: g.jugadas, mesas }); setMs(g.ms); if (g.jugadas.length) setDesde(Date.now()); }
        else setP(empezar(nivel, otra(nivel, g?.semilla ?? -1)));
        contar(nivel); return () => hilo.current?.terminate();
    }, [contar]);
    const vivo = useRef({ p, ms, desde, sabe });
    useEffect(() => {
        vivo.current = { p, ms, desde, sabe };
        if (p) guardarEstado<Guardado>(almacen.current, "solitario", { v: 1, nivel: p.nivel, semilla: p.semilla, jugadas: p.jugadas, ms: ms + pasado(desde), sabe });
    }, [p, ms, desde, sabe]);
    useEffect(() => {
        // Al salir se suma el tiempo, si lo guardado sigue siendo esta partida.
        const guardar = () => { const v = vivo.current, g = leerEstado(almacen.current, "solitario", esGuardado); if (v.p && g && g.semilla === v.p.semilla && g.jugadas.length === v.p.jugadas.length) guardarEstado<Guardado>(almacen.current, "solitario", { ...g, ms: Math.max(g.ms, v.ms + pasado(v.desde)) }); };
        const alOcultar = () => { if (document.visibilityState === "hidden") guardar(); };
        addEventListener("pagehide", guardar); document.addEventListener("visibilitychange", alOcultar); return () => { guardar(); removeEventListener("pagehide", guardar); document.removeEventListener("visibilitychange", alOcultar); };
    }, []);

    const limpiar = () => { setPista(null); setNohay(false); setPensando(false); pedido.current++; };
    const nueva = (nivel: Nivel, semilla: number) => { limpiar(); setSolo(null); solucion.current = []; ciclo.current = null; setP(empezar(nivel, semilla)); setMs(0); setDesde(null); setFin(null); setReparte(true); setTimeout(() => setReparte(false), 900); sonarReparte(9); contar(nivel); setAnuncio("Cartas repartidas."); setFoco("m"); };
    /** Las que cambian de lugar pasan por encima de las demás mientras viajan. */
    const levantar = (cs: readonly number[]) => { setMueven(new Set(cs)); setTimeout(() => setMueven((v) => (v.size === cs.length && cs.every((c) => v.has(c)) ? new Set() : v)), 340); };

    const hacer = (j: Jugada): boolean => {
        if (!p || !mesa || !puede(mesa, j)) return false;
        const m = jugar(mesa, j), llevadas = j === "m" ? (mesa.mazo.length ? m.pozo.slice(mesa.pozo.length) : []) : tomar(mesa, j.de, j.n)!; levantar(llevadas);
        // Si es lo que decía la solución, lo que sigue ya está pensado.
        solucion.current = solucion.current.length && escribir(solucion.current[0]!) === escribir(j) ? solucion.current.slice(1) : []; limpiar();
        const jugadas = [...p.jugadas, escribir(j)]; setP({ ...p, jugadas, mesas: [...p.mesas, m] }); if (desde === null) setDesde(Date.now());
        if (!sabe && jugadas.length >= PRIMERAS) setSabe(true);
        if (j === "m") sonarToma(); else sonarCarta();
        const cual = j === "m" ? m.pozo.at(-1) : undefined, destapo = j !== "m" && j.de[0] === "c" ? m.columnas[Number(j.de[1])]! : null, vio = destapo && destapo.tapadas < mesa.columnas[Number((j as { de: string }).de[1])]!.tapadas ? ` Se destapó ${nombreCarta(destapo.cartas.at(-1)!)}.` : "";
        setAnuncio(j === "m" ? (cual === undefined ? "El pozo volvió al mazo." : `Salió ${nombreCarta(cual)}.`) : `${nombreCarta(llevadas[0]!)}${llevadas.length > 1 ? ` y ${llevadas.length - 1} más` : ""}, ${j.a[0] === "f" ? "a su montón" : `a la columna ${Number(j.a[1]) + 1}`}.${vio}`);
        if (gano(m)) {
            const total = ms + pasado(desde), seg = Math.round(total / 1000), t = anotarTiempo(almacen.current, "solitario", p.nivel, Math.max(1, seg)); sumarResultado(almacen.current, "solitario", p.nivel, "ganada"); setMs(total); setDesde(null); contar(p.nivel); setSolo(null); setTimeout(sonarBaja, 260);
            setTimeout(() => setFin({ titulo: "Ganaste", detalle: `En ${formatoTiempo(seg)}, con ${jugadas.length} movimientos.${t.nuevo ? " Es tu mejor tiempo." : ""}`, ...(p.nivel === "dia" ? { sigue: "Jugar uno al azar" } : {}) }), 1500);
        }
        return true;
    };
    const deshacer = () => { if (!p || !van || listo) return; const antes = p.mesas.at(-2)!, a = mesa!, cambio = TODAS.filter((c) => (a.pozo.includes(c) !== antes.pozo.includes(c)) || (a.montones[pinta(c)]! >= valor(c)) !== (antes.montones[pinta(c)]! >= valor(c)) || a.columnas.findIndex((x) => x.cartas.includes(c)) !== antes.columnas.findIndex((x) => x.cartas.includes(c))); limpiar(); solucion.current = []; ciclo.current = null; if (cambio.length < 14) levantar(cambio); setP({ ...p, jugadas: p.jugadas.slice(0, -1), mesas: p.mesas.slice(0, -1) }); sonarToma(); setAnuncio("Deshecho."); };

    /** Toque o Enter: al mejor lugar; si se insiste con la misma carta, al siguiente. */
    const tocar = (c: number) => {
        if (!mesa || solo) return; const d = donde(mesa, c); if (!d) return; let l = destinos(mesa, d.de, d.n);
        if (ciclo.current?.c === c) { const nuevos = l.filter((a) => !ciclo.current!.vistos.includes(a)); if (nuevos.length) l = nuevos; else ciclo.current.vistos = []; } else ciclo.current = { c, vistos: [] };
        ciclo.current.vistos.push(d.de);
        if (!l.length) { setAnuncio(`${nombreCarta(c)} no calza en ninguna parte.`); const e = naipes.current.get(c); e?.removeAttribute("data-no"); void e?.offsetWidth; e?.setAttribute("data-no", ""); return; }
        hacer({ ...d, a: l[0]! });
    };

    // La pista, y la solución completa cuando ya no queda nada tapado.
    const pensar = useCallback((m: Mesa, luego: (s: Jugada[] | null) => void) => {
        if (solucion.current.length) { luego(solucion.current); return; }
        const id = ++pedido.current; setPensando(true);
        try { hilo.current ??= new Worker(new URL("./pista.worker.ts", import.meta.url), { type: "module" }); } catch { setPensando(false); return; }
        hilo.current.onmessage = (e: MessageEvent<{ id: number; sol: Jugada[] | null }>) => { if (e.data.id !== pedido.current) return; setPensando(false); solucion.current = e.data.sol ?? []; luego(e.data.sol); };
        hilo.current.postMessage({ id, mesa: m });
    }, []);
    const mostrar = useCallback((m: Mesa) => pensar(m, (s) => { if (s?.length) { const dice = porque(m, s[0]!); setPista({ j: s[0]!, dice }); setAnuncio(dice); } else { setNohay(true); setAnuncio("No encuentro cómo ganar desde aquí."); } }), [pensar]);
    // Quien juega por primera vez ve las primeras jugadas con su porqué.
    const guia = !sabe && !!mesa && !listo;
    useEffect(() => { if (!guia || !mesa) return; const t = setTimeout(() => mostrar(mesa), 500); return () => clearTimeout(t); }, [guia, mesa, mostrar]);
    const paso = useRef(hacer); useEffect(() => { paso.current = hacer; });
    useEffect(() => { if (!solo || !solo.length) return; const t = setTimeout(() => { const [j, ...r] = solo; paso.current(j!); setSolo(r.length ? r : null); }, 95); return () => clearTimeout(t); }, [solo]);

    const local = (e: PointerEvent) => { const r = mesaRef.current!.getBoundingClientRect(), z = r.width / (mesaRef.current!.offsetWidth || r.width); return { x: (e.clientX - r.left) / z, y: (e.clientY - r.top) / z }; };
    const bajaDedo = (e: PointerEvent<HTMLButtonElement>, c: number) => {
        solto.current = false; if (e.button || !e.isPrimary || !mesa || solo) return; despertar(); const d = donde(mesa, c); if (!d) return;
        arrastre.current = { ...d, van: tomar(mesa, d.de, d.n)!, a: destinos(mesa, d.de, d.n), ...local(e), mueve: false, id: e.pointerId }; e.currentTarget.setPointerCapture(e.pointerId);
    };
    const mueveDedo = (e: PointerEvent<HTMLButtonElement>) => {
        const t = arrastre.current; if (!t || t.id !== e.pointerId || !plano) return; const q = local(e), dx = q.x - t.x, dy = q.y - t.y; if (!t.mueve && Math.hypot(dx, dy) < 7) return; t.mueve = true;
        for (const c of t.van) { const b = naipes.current.get(c)!; b.dataset.arrastra = ""; b.style.setProperty("--ax", `${dx}px`); b.style.setProperty("--ay", `${dy}px`); }
        const s = plano.cartas.get(t.van[0]!)!; setEncima(bajoLaCarta(plano, t.a, s.x + dx, s.y + dy));
    };
    const sueltaDedo = (e: PointerEvent<HTMLButtonElement>, vale: boolean) => {
        const t = arrastre.current; if (!t || t.id !== e.pointerId) return; arrastre.current = null; setEncima(null); if (!t.mueve) return; solto.current = true; const q = local(e), s = plano!.cartas.get(t.van[0]!)!, a = vale ? bajoLaCarta(plano!, t.a, s.x + q.x - t.x, s.y + q.y - t.y) : null;
        for (const c of t.van) { const b = naipes.current.get(c)!; delete b.dataset.arrastra; b.style.removeProperty("--ax"); b.style.removeProperty("--ay"); }
        ciclo.current = null; if (a) hacer({ de: t.de, n: t.n, a }); else levantar(t.van);
    };

    // Las que se pueden tocar, y el foco que viaja entre ellas con las flechas.
    const vivas = useMemo(() => new Map(mesa ? TODAS.flatMap((c) => { const d = donde(mesa, c); return d ? [[c, d] as const] : []; }) : []), [mesa]);
    const conFoco = foco === "m" || (vivas.has(Number(foco)) && !listo) ? foco : "m";
    const alTeclear = (e: KeyboardEvent<HTMLDivElement>) => {
        if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || !plano || !e.key.startsWith("Arrow")) return;
        const en = (e.target as HTMLElement).dataset.c, aqui = en === undefined ? plano.mazo : plano.cartas.get(Number(en))!, a = haciaDonde([{ id: "m", ...plano.mazo }, ...[...vivas.keys()].map((c) => ({ id: String(c), ...plano.cartas.get(c)! }))].filter((x) => x.id !== (en ?? "m")), aqui, e.key);
        if (a === null) return; e.preventDefault(); setFoco(a); (a === "m" ? mesaRef.current!.querySelector<HTMLElement>(".so-mazo") : naipes.current.get(Number(a)))?.focus({ preventScroll: true });
    };

    const senalada = pista ? (pista.j === "m" ? "m" : String(tomar(mesa!, pista.j.de, pista.j.n)![0])) : null, destino = pista && pista.j !== "m" ? pista.j.a : null;
    const sinSalida = useMemo(() => !!mesa && !listo && !hayJugadas(mesa), [mesa, listo]), subidas = mesa ? mesa.montones.reduce((a, b) => a + b, 0) : 0;
    const estado = !p ? "Solitario" : listo ? "Ganaste" : sinSalida ? "No quedan jugadas" : pensando && !guia ? "Buscando cómo seguir" : van ? `Faltan ${52 - subidas} cartas por subir` : "Sube las 52 cartas a sus montones";
    const dice = listo ? null : nohay || sinSalida ? "No encuentro cómo ganar desde aquí. Deshaz algunas jugadas o empieza de nuevo." : pista?.dice ?? "Toca una carta y va a donde calza. También puedes arrastrarla.";
    const hueco = (l: string, x: number, y: number, dentro?: React.ReactNode) => <span key={l} className="so-hueco" aria-hidden="true" data-aqui={encima === l || destino === l || undefined} style={{ left: x, top: y }}>{dentro}</span>;

    const tablero = (
        <div ref={mesaRef} className="so-mesa" role="group" aria-label="Mesa del solitario" data-chica={(plano && plano.w < 66) || undefined} data-reparte={reparte || undefined} data-gano={listo || undefined} onKeyDown={alTeclear} style={plano ? ({ "--w": `${plano.w}px`, "--h": `${plano.h}px` } as CSSProperties) : undefined}>
            {plano && mesa ? <>
                {Object.entries(plano.lugares).filter(([l]) => l !== "p").map(([l, r]) => hueco(l, r.x, r.y, l[0] === "f" ? <svg viewBox="0 0 24 24"><path d={FORMAS[Number(l[1])]} /></svg> : null))}
                <button type="button" className="so-mazo" style={{ left: plano.mazo.x, top: plano.mazo.y }} tabIndex={conFoco === "m" ? 0 : -1} onFocus={() => setFoco("m")} data-pista={senalada === "m" || undefined} disabled={listo || !!solo || !puede(mesa, "m")} onClick={() => { despertar(); ciclo.current = null; hacer("m"); }} aria-label={mesa.mazo.length ? `Sacar ${saca === 3 ? "tres" : "una"} del mazo. Quedan ${mesa.mazo.length}` : "Dar vuelta el pozo"}>{mesa.mazo.length ? null : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12a7 7 0 1 1-2.500-5.400M19 3v5h-5" /></svg>}</button>
                {TODAS.map((c) => {
                    const s = plano.cartas.get(c)!, v = vivas.get(c), viva = !!v && !listo, en = v?.de;
                    return (
                        <button key={c} ref={(n) => { if (n) naipes.current.set(c, n); else naipes.current.delete(c); }} type="button" className="so-naipe" data-c={c} data-tapada={s.tapada || undefined} data-bajo={(s.bajo && !mueven.has(c)) || undefined} data-viva={viva || undefined} data-pista={senalada === String(c) || undefined} data-aqui={(!!en && en[0] !== "p" && v!.n === 1 && (encima === en || destino === en)) || undefined}
                            style={{ translate: `${s.x}px ${s.y}px`, zIndex: s.z + (mueven.has(c) ? 300 : 0), "--i": listo ? valor(c) * 4 + pinta(c) : c % 13 } as CSSProperties}
                            aria-hidden={viva ? undefined : true} tabIndex={viva && conFoco === String(c) ? 0 : -1} aria-label={viva ? `${nombreCarta(c)}, ${en === "p" ? "en el pozo" : en![0] === "f" ? "en su montón" : `columna ${Number(en![1]) + 1}${v!.n > 1 ? `, con ${v!.n - 1} encima` : ""}`}` : undefined}
                            onFocus={() => setFoco(String(c))} onPointerDown={viva ? (e) => bajaDedo(e, c) : undefined} onPointerMove={mueveDedo} onPointerUp={(e) => sueltaDedo(e, true)} onPointerCancel={(e) => sueltaDedo(e, false)} onLostPointerCapture={(e) => sueltaDedo(e, false)} onClick={() => { if (solto.current) { solto.current = false; return; } if (viva) tocar(c); }}>
                            <span className="so-cara">{plano.w < 66 ? <Chica c={c} /> : <Naipe c={c} />}<i className="cc-lomo" /></span>
                        </button>
                    );
                })}
            </> : null}
        </div>
    );
    return (
        <Solitario
            juego="Solitario" enVentana={enVentana} tablero={tablero} refTablero={mesaRef} niveles={NIVELES} nivel={p?.nivel ?? "una"} alNivel={(n) => nueva(n as Nivel, otra(n as Nivel, -1))}
            estado={estado} anuncio={anuncio} fin={fin} alNueva={() => p && nueva(p.nivel, otra(p.nivel, p.semilla))} alJugarOtra={() => p && nueva(p.nivel === "dia" ? "una" : p.nivel, otra(p.nivel === "dia" ? "una" : p.nivel, p.semilla))}
            nueva={p?.nivel === "dia" ? "Empezar de nuevo" : "Partida nueva"} nuevaSuave={!listo}
            dice={dice ? <p className="so-dice">{dice}</p> : null}
            acciones={<>
                {mesa && todoALaVista(mesa) ? <button type="button" className="boton lleno" disabled={!!solo || pensando} onClick={() => pensar(mesa, (s) => (s?.length ? setSolo(s) : setNohay(true)))}>Terminar solo</button> : <button type="button" className="boton" onClick={() => mesa && mostrar(mesa)} disabled={!mesa || listo || pensando || !!pista}>Pista</button>}
                <button type="button" className="boton" onClick={deshacer} disabled={!van || listo || !!solo}>Deshacer</button>
            </>}
            marcador={[{ nombre: "Tiempo", valor: <Reloj ms={ms} desde={desde} /> }, { nombre: "Movimientos", valor: van }, { nombre: "Ganadas", valor: cuenta.ganadas }, { nombre: "Mejor tiempo", valor: cuenta.mejor === null ? "–" : formatoTiempo(cuenta.mejor) }]}
            avisoAjustes={p?.nivel === "dia" ? "El mismo reparto para todo el mundo, y se puede ganar." : "Todos los repartos se pueden ganar."}
        />
    );
}
