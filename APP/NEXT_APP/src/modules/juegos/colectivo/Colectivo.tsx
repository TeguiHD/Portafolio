"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { Opcion } from "../comun/Partida";
import { Solitario } from "../comun/Solitario";
import { almacenSeguro, guardarEstado, leerEstado, leerMarcador, sumarResultado, type Almacen } from "../comun/marcador";
import { anotarReto, pideReto } from "../comun/retos";
import { fechaChile } from "../sudoku/motor";
import type { PropsEscena } from "../registro";
import { completar, delDia, nuevoNivel, opciones, puedeIr, resolverDesde, semillaDelDia, simular, type Auto, type ModoColectivo, type NivelGuardable } from "./motor";
import "./colectivo.css";

/**
 * ¿Me deja en la esquina?: se planifica el primer colectivo, turno por turno, y después se maneja el segundo mientras el
 * primero repite lo suyo. Nada corre contra el reloj. El mapa es un SVG y cada lugar al que se puede ir es un botón.
 */
type Modo = ModoColectivo | "dia";
const MODOS: Opcion<Modo>[] = [{ valor: "facil", nombre: "Fácil" }, { valor: "medio", nombre: "Medio" }, { valor: "dificil", nombre: "Difícil" }, { valor: "dia", nombre: "Del día" }];
interface Guardado { v: 1; modo: Modo; fecha: string | null; semilla: number; planes: [number[], number[]]; turno: Auto; pistas: number }
const esEntero = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x) && x >= 0;
function esGuardado(x: unknown): x is Guardado {
    if (typeof x !== "object" || x === null) return false;
    const g = x as Record<string, unknown>;
    const fecha = g.modo === "dia" ? typeof g.fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(g.fecha) && g.semilla === semillaDelDia(g.fecha) : g.fecha === null;
    return g.v === 1 && MODOS.some((m) => m.valor === g.modo) && fecha && esEntero(g.semilla) && g.semilla < 2 ** 32 && (g.turno === 0 || g.turno === 1) && esEntero(g.pistas)
        && Array.isArray(g.planes) && g.planes.length === 2 && g.planes.every((p: unknown) => Array.isArray(p) && p.length < 12 && p.every(esEntero));
}
const armar = (modo: Modo, semilla: number, fecha: string | null) => (modo === "dia" ? delDia(fecha!) : nuevoNivel(modo, semilla));
/** Lo guardado, hasta donde cumpla las reglas. */
function planValido(n: NivelGuardable, auto: Auto, plan: number[]): number[] {
    const p = [n.inicios[auto]];
    for (const a of plan.slice(1, n.turnos + 1)) { if (!puedeIr(n, auto, p[p.length - 1], a, p.length)) break; p.push(a); }
    return p;
}

const PERSONAS = [["Patricia", "Luis"], ["Rosa", "Hernán"], ["Camila", "Jorge"], ["Eliana", "Tomás"], ["Marta", "Iván"], ["Julia", "Óscar"]];
const MASCULINOS = new Set(["Taller", "Consultorio", "Kiosco", "Liceo", "Correo", "Mirador", "Terminal"]);
const en = (l: string) => `${MASCULINOS.has(l) ? "el" : "la"} ${l.toLowerCase()}`;
const hacia = (l: string) => `a ${en(l)}`.replace(/^a el /, "al ");
/** Del mapa a las unidades del dibujo. */
const PX = 112, PY = 92, MX = 58, MY = 46;

export function Colectivo({ enVentana }: PropsEscena) {
    const [modo, setModo] = useState<Modo>("facil");
    const [fecha, setFecha] = useState<string | null>(null);
    const [nivel, setNivel] = useState<NivelGuardable | null>(null);
    const [planes, setPlanes] = useState<[number[], number[]]>([[], []]);
    const [auto, setAuto] = useState<Auto>(0);
    const [pistas, setPistas] = useState(0);
    const [sugerido, setSugerido] = useState<number | null>(null);
    const [mensaje, setMensaje] = useState("");
    const [anuncio, setAnuncio] = useState("");
    const [fin, setFin] = useState<{ titulo: string; detalle: string } | null>(null);
    const [cuentas, setCuentas] = useState({ resueltos: 0, solos: 0 });
    const almacen = useRef<Almacen | null>(null);
    const refTablero = useRef<HTMLDivElement>(null);

    const poner = useCallback((m: Modo, semilla: number, f: string | null, g?: Guardado) => {
        const n = armar(m, semilla, f);
        setModo(m); setFecha(f); setNivel(n); setPistas(g?.pistas ?? 0); setSugerido(null); setMensaje(""); setFin(null);
        setPlanes([planValido(n, 0, g?.planes[0] ?? []), g?.turno === 1 ? planValido(n, 1, g.planes[1]) : [n.inicios[1]]]);
        setAuto(g?.turno ?? 0);
    }, []);
    const empezar = useCallback((m: Modo) => {
        const f = m === "dia" ? fechaChile() : null;
        poner(m, f ? semillaDelDia(f) : crypto.getRandomValues(new Uint32Array(1))[0], f);
        setAnuncio("Partida nueva. Planifica el primer colectivo.");
    }, [poner]);
    useEffect(() => {
        const a = almacenSeguro();
        almacen.current = a;
        const g = leerEstado(a, "colectivo", esGuardado);
        if (g && (g.modo === "dia" ? g.fecha === fechaChile() : !pideReto())) poner(g.modo, g.semilla, g.fecha, g);
        else empezar(pideReto() ? "dia" : g?.modo ?? "facil");
    }, [empezar, poner]);
    useEffect(() => { if (nivel) guardarEstado<Guardado>(almacen.current, "colectivo", { v: 1, modo, fecha, semilla: nivel.semilla, planes, turno: auto, pistas }); }, [nivel, modo, fecha, planes, auto, pistas]);
    useEffect(() => {
        const leer = () => setCuentas({ resueltos: leerMarcador(almacen.current, "colectivo", modo).ganadas, solos: leerMarcador(almacen.current, "colectivo", `${modo}:solo`).ganadas });
        leer();
        const alGuardar = (e: StorageEvent) => { if (e.key?.startsWith("juegos:colectivo:")) leer(); };
        addEventListener("storage", alGuardar);
        return () => removeEventListener("storage", alGuardar);
    }, [modo]);

    const t = planes[auto].length - 1;
    const ahora = useMemo(() => {
        if (!nivel || !planes[0].length) return null;
        // Mientras se planifica el primero, el segundo no se mueve de su partida.
        return simular(nivel, auto ? completar(nivel, planes[0]) : planes[0], planes[1], t).at(-1)!;
    }, [nivel, planes, auto, t]);
    const gano = auto === 1 && !!ahora?.gana, agotado = !!nivel && t >= nivel.turnos && !gano;
    const libres = nivel && !gano && !agotado ? opciones(nivel, auto, planes[auto][t], t + 1) : [];
    const gente = PERSONAS[(nivel?.semilla ?? 0) % PERSONAS.length];

    const mover = (destino: number) => {
        if (!nivel || !libres.includes(destino)) return;
        const p: [number[], number[]] = auto ? [planes[0], [...planes[1], destino]] : [[...planes[0], destino], planes[1]];
        setPlanes(p); setSugerido(null); setMensaje("");
        const lugar = nivel.lugares[destino].nombre, quieto = destino === planes[auto][t], turno = t + 1;
        if (!auto) { setAnuncio(`Turno ${turno}: ${quieto ? `espera en ${en(lugar)}` : `va ${hacia(lugar)}`}.${turno === nivel.turnos ? " El primer colectivo quedó planificado." : ""}`); return; }
        const s = simular(nivel, completar(nivel, p[0]), p[1], turno).at(-1)!;
        if (s.gana) {
            const solo = pistas === 0;
            const r = sumarResultado(almacen.current, "colectivo", modo, "ganada").ganadas;
            if (modo === "dia" && fecha) anotarReto(almacen.current, "colectivo", fecha, `En ${turno} turnos`);
            const k = solo ? sumarResultado(almacen.current, "colectivo", `${modo}:solo`, "ganada").ganadas : cuentas.solos;
            setCuentas({ resueltos: r, solos: k });
            const detalle = `${gente[0]} y ${gente[1]} llegaron en ${turno} turnos${solo ? ", sin pedir pistas" : ""}.`;
            setAnuncio(`Llegaron los dos. ${detalle}`);
            window.setTimeout(() => setFin({ titulo: "Llegaron los dos", detalle }), matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 700);
            return;
        }
        setAnuncio(`Turno ${turno}: ${quieto ? "espera" : `va ${hacia(lugar)}`}.${s.cambio ? ` Se encontraron en ${en(lugar)} y se cambiaron los pasajeros.` : ""}${turno === nivel.turnos ? " Se acabaron los turnos." : ""}`);
    };
    const pasarAlSegundo = () => { if (nivel && !auto) { setAuto(1); setPlanes(([a]) => [a, [nivel.inicios[1]]]); setSugerido(null); setMensaje(""); setAnuncio("Ahora maneja el segundo. El primero repite lo que planificaste."); refTablero.current?.focus({ preventScroll: true }); } };
    const deshacer = () => {
        if (!nivel || gano) return;
        setSugerido(null); setMensaje("");
        if (auto && !t) { setAuto(0); setAnuncio("De vuelta en el primer colectivo."); return; }
        if (!t) return;
        setPlanes(auto ? [planes[0], planes[1].slice(0, -1)] : [planes[0].slice(0, -1), planes[1]]);
        setAnuncio(`Deshecho. Vuelves al turno ${t - 1}.`);
    };
    const pista = () => {
        if (!nivel || gano) return;
        setPistas((x) => x + 1);
        const r = resolverDesde(nivel, auto ? completar(nivel, planes[0]) : planes[0], auto ? planes[1] : []);
        const sigue = r?.[auto][t + 1];
        const dice = !r ? (auto && !t ? "Con lo que planificaste para el primero no se llega: vuelve a él y cámbialo." : "Por aquí no se llega: deshaz el último turno.")
            : sigue === undefined ? "Con esto basta: maneja el segundo." : sigue === planes[auto][t] ? "Aquí conviene esperar un turno." : `Ve ${hacia(nivel.lugares[sigue].nombre)}.`;
        setSugerido(sigue ?? null); setMensaje(dice); setAnuncio(dice);
    };
    const alTeclear = (e: KeyboardEvent<HTMLDivElement>) => {
        if (!nivel) return;
        const k = e.key.toLowerCase();
        if (k === "z" && !e.altKey) { e.preventDefault(); deshacer(); return; }
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const d = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
        if (d) {
            e.preventDefault();
            const aqui = nivel.lugares[planes[auto][t]], i = nivel.lugares.findIndex((l) => l.x === aqui.x + d[0] && l.y === aqui.y + d[1]);
            if (i >= 0) mover(i);
        } else if (k === " " && e.target === e.currentTarget) { e.preventDefault(); mover(planes[auto][t]); }
        else if (k === "enter" && e.target === e.currentTarget && !auto) { e.preventDefault(); pasarAlSegundo(); }
        else if (k === "p") { e.preventDefault(); pista(); }
    };

    const punto = (i: number): [number, number] => [MX + nivel!.lugares[i].x * PX, MY + nivel!.lugares[i].y * PY];
    const ancho = nivel ? 2 * MX + Math.max(...nivel.lugares.map((l) => l.x)) * PX : 400, alto = nivel ? 2 * MY + 22 + Math.max(...nivel.lugares.map((l) => l.y)) * PY : 300;
    /** Las dos líneas van lado a lado cuando comparten calle. */
    const via = (v: Auto, a: number, b: number) => {
        const [x1, y1] = punto(a), [x2, y2] = punto(b), ambas = nivel!.recorridos[1 - v].some(([c, d]) => (c === a && d === b) || (c === b && d === a)), k = ambas ? (v ? 4.5 : -4.5) : 0;
        const dx = y1 === y2 ? 0 : k, dy = y1 === y2 ? k : 0;
        return { x1: x1 + dx, y1: y1 + dy, x2: x2 + dx, y2: y2 + dy };
    };
    const estado = !nivel || !ahora ? "Armando el barrio" : gano ? "Llegaron los dos" : agotado ? (auto ? "Se acabaron los turnos" : "El primero está planificado") : `${auto ? "Maneja el segundo" : "Planifica el primero"}, turno ${t + 1} de ${nivel.turnos}`;
    const tablero = (
        <div ref={refTablero} className="co-mapa" tabIndex={0} role="group" aria-label={`Mapa del barrio. ${estado}. Flechas para avanzar, Espacio para esperar.`} onKeyDown={alTeclear}
            data-modo={modo} data-semilla={nivel?.semilla} data-auto={auto} data-turno={t} data-fin={gano || undefined} data-planes={planes.map((p) => p.join("-")).join("|")}>
            <svg viewBox={`0 0 ${ancho} ${alto}`}>
                {nivel && ahora && <>
                    {nivel.recorridos.map((r, v) => <g key={v} className={`co-via co-via${v}`} data-actual={v === auto || undefined}>{r.map(([a, b]) => <line key={`${a}-${b}`} {...via(v as Auto, a, b)} />)}</g>)}
                    {nivel.cierres.map((c) => {
                        const [x1, y1] = punto(c.a), [x2, y2] = punto(c.b);
                        return <g key={`${c.a}-${c.b}-${c.turno}`} className="co-cierre" data-ahora={c.turno === t + 1 || undefined} data-paso={c.turno <= t || undefined} transform={`translate(${(x1 + x2) / 2} ${(y1 + y2) / 2 + (x1 === x2 ? 9 : 0)})`}><title>{`Cerrada en el turno ${c.turno}`}</title><rect x="-17" y="-11" width="34" height="22" rx="4" /><text y="6">T{c.turno}</text></g>;
                    })}
                    {nivel.lugares.map((l, i) => {
                        const [x, y] = punto(i), usa = nivel.recorridos.some((r) => r.some((c) => c.includes(i)));
                        if (!usa) return null;
                        const puede = libres.includes(i), aqui = i === planes[auto][t], va = nivel.pasajeros.findIndex((p) => p.destino === i);
                        const accion = puede ? { role: "button", tabIndex: 0, "aria-label": aqui ? `Esperar en ${en(l.nombre)}` : `Ir ${hacia(l.nombre)}`, onClick: () => mover(i), onKeyDown: (e: KeyboardEvent<SVGGElement>) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); mover(i); } } } : {};
                        return (
                            <g key={l.nombre} className="co-lugar" data-lugar={i} data-puede={puede || undefined} data-combina={nivel.paraderos.includes(i) || undefined} data-sugerido={i === sugerido || undefined} transform={`translate(${x} ${y})`} {...accion}>
                                <rect className="co-toque" x={-PX / 2 + 4} y={-PY / 2 + 8} width={PX - 8} height={PY - 10} rx="12" />
                                {nivel.paraderos.includes(i) ? <><rect className="co-nodo" x="-13" y="-13" width="26" height="26" rx="6" /><path className="co-flechas" d="M-7-3H6M2-7l4 4M7 4H-6M-2 8l-4-4" /></> : <circle className="co-nodo" r="8" />}
                                {va >= 0 && <g className={`co-destino co-p${va}`} data-llego={ahora.llegadas[va] !== null || undefined} transform="translate(0 -27)"><path d="M0 12-5 5H5Z" /><circle r="10" /><text y="5">{ahora.llegadas[va] !== null ? "✓" : gente[va][0]}</text></g>}
                                <text className="co-nombre" y="31">{l.nombre}</text>
                            </g>
                        );
                    })}
                    {([0, 1] as const).map((v) => {
                        const [x, y] = punto(ahora.posiciones[v]), juntos = ahora.posiciones[0] === ahora.posiciones[1], lleva = ahora.lleva[v];
                        return (
                            <g key={v} className={`co-auto co-auto${v}`} data-actual={v === auto || undefined} style={{ transform: `translate(${x + (juntos ? (v ? 21 : -21) : 0)}px, ${y}px)` }}>
                                <path d="M-20 5v-7q0-3 3-3h4l6-8h13l7 8h4q3 0 3 3v7Z" /><circle cx="-10" cy="6" r="4.5" /><circle cx="11" cy="6" r="4.5" />
                                {lleva !== null && <g className={`co-p${lleva}`} transform="translate(0 -8)"><circle r="9" /><text y="5">{gente[lleva][0]}</text></g>}
                            </g>
                        );
                    })}
                </>}
            </svg>
        </div>
    );
    const encargo = nivel && `Lleva a ${gente[0]} ${hacia(nivel.lugares[nivel.pasajeros[0].destino].nombre)} y a ${gente[1]} ${hacia(nivel.lugares[nivel.pasajeros[1].destino].nombre)}, en ${nivel.turnos} turnos.`;
    return (
        <Solitario juego="¿Me deja en la esquina?" enVentana={enVentana} tablero={tablero} refTablero={refTablero} niveles={MODOS} nivel={modo} alNivel={(v) => empezar(v as Modo)}
            marcador={[{ nombre: "Turno", valor: nivel ? `${Math.min(t, nivel.turnos)} de ${nivel.turnos}` : "–" }, { nombre: "Resueltos", valor: cuentas.resueltos }, { nombre: "Sin pistas", valor: cuentas.solos }]}
            estado={estado} anuncio={anuncio} alNueva={() => empezar(modo === "dia" ? "facil" : modo)} fin={fin} alJugarOtra={() => empezar(modo === "dia" ? "medio" : modo)}
            acciones={<>
                {!auto ? <button type="button" className="boton" onClick={pasarAlSegundo} disabled={!nivel || t < 1}>Manejar el segundo</button> : <button type="button" className="boton" onClick={() => { setAuto(0); setSugerido(null); setMensaje(""); setAnuncio("De vuelta en el primer colectivo."); }} disabled={gano}>Replanificar el primero</button>}
                <button type="button" className="boton" onClick={() => mover(planes[auto][t])} disabled={!libres.length}>Esperar</button>
                <button type="button" className="boton" onClick={deshacer} disabled={gano || (!auto && !t)}>Deshacer</button>
                <button type="button" className="boton" onClick={pista} disabled={!nivel || gano}>Pista</button>
            </>}
            antes={<>
                <p className="co-encargo">{encargo}</p>
                <p className="co-ayuda">{mensaje || (gano ? "" : agotado ? (auto ? "No alcanzaron a llegar los dos. Deshaz, o vuelve a planificar el primero." : "Ahora maneja el segundo: el primero repetirá este plan.") : auto ? "El primero repite su plan mientras manejas." : "Cada uno va solo por su línea. En los paraderos con flechas, si coinciden, los pasajeros se cambian.")}</p>
                {nivel && <ol className="co-linea" aria-label="Turnos">{Array.from({ length: nivel.turnos + 1 }, (_, i) => <li key={i} data-ahora={i === t || undefined}><b>{i}</b><span>{planes[0][i] !== undefined ? nivel.lugares[planes[0][i]].nombre : auto ? nivel.lugares[planes[0][planes[0].length - 1]].nombre : ""}</span><span>{auto && planes[1][i] !== undefined ? nivel.lugares[planes[1][i]].nombre : ""}</span></li>)}</ol>}
            </>}
            avisoAjustes="Una calle con cartel, como T3, está cerrada solo en ese turno." />
    );
}
