"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Segmentos, type Opcion } from "../comun/Partida";
import { Reloj, Solitario } from "../comun/Solitario";
import { almacenSeguro, anotarTiempo, formatoTiempo, guardarEstado, leerEstado, leerMarcador, mejorTiempo, sumarResultado, type Almacen } from "../comun/marcador";
import { azarCon } from "../comun/azar";
import { moverEnRejilla } from "../comun/rejilla";
import type { PropsEscena } from "../registro";
import { anotarReto, pideReto } from "../comun/retos";
import { delDia, esEstadoSudoku, fechaChile, generar, repetidos, type EstadoSudoku, type Grilla, type NivelSudoku } from "./motor";
import "./sudoku.css";

/**
 * Sudoku con solución única y dificultad medida por técnicas, más el «Sudoku del día» (igual para todos el mismo día de
 * Chile). Notas, deshacer, aviso de repetidos opcional y teclado: flechas, 1–9, 0 o Supr borra, N cambia a notas
 * (Mayús y la cifra pone una nota en cualquier distribución de teclado). El tiempo se guarda también al salir.
 */
type Modo = NivelSudoku | "dia";
const MODOS: Opcion<Modo>[] = [{ valor: "facil", nombre: "Fácil" }, { valor: "medio", nombre: "Medio" }, { valor: "dificil", nombre: "Difícil" }, { valor: "dia", nombre: "Del día" }];
const NOMBRE: Record<Modo, string> = { facil: "Fácil", medio: "Medio", dificil: "Difícil", dia: "el Sudoku del día" };
const MAX_HISTORIA = 300;

interface Guardado { v: 1; modo: Modo; fecha: string | null; partida: EstadoSudoku; ms: number; resuelto: boolean; repetidos: boolean }

const esModo = (x: unknown): x is Modo => x === "facil" || x === "medio" || x === "dificil" || x === "dia";
function esGuardado(x: unknown): x is Guardado {
    if (typeof x !== "object" || x === null) return false;
    const g = x as Record<string, unknown>;
    // El del día lleva su fecha (AAAA-MM-DD); los demás, ninguna.
    const fecha = g.modo === "dia" ? typeof g.fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(g.fecha) : g.fecha === null;
    return g.v === 1 && esModo(g.modo) && fecha && esEstadoSudoku(g.partida)
        && typeof g.ms === "number" && Number.isFinite(g.ms) && g.ms >= 0 && typeof g.resuelto === "boolean" && typeof g.repetidos === "boolean";
}

/** Lo jugado desde `desde` hasta ahora; si la hora del equipo retrocedió, cero (el tiempo guardado nunca baja). */
const transcurrido = (desde: number | null) => (desde === null ? 0 : Math.max(0, Date.now() - desde));

/** Resuelto es que cada casilla tenga su cifra de la solución: se calcula, no se cree a lo guardado. */
const estaResuelto = (p: EstadoSudoku) => p.valores.every((v, k) => v === p.solucion[k]);

/**
 * La cifra de una tecla: la del carácter, o la de la fila de números (con Mayús, «1» puede escribir «!»). El teclado
 * numérico sin Bloq Num manda flechas y se queda como flechas.
 */
function cifraDe(e: KeyboardEvent<HTMLDivElement>): number {
    if (/^[1-9]$/.test(e.key)) return Number(e.key);
    const m = /^Digit([1-9])$/.exec(e.code);
    return m && e.shiftKey ? Number(m[1]) : 0;
}

const fila = (i: number) => Math.floor(i / 9), col = (i: number) => i % 9;
const caja = (i: number) => Math.floor(fila(i) / 3) * 3 + Math.floor(col(i) / 3);
const ven = (a: number, b: number) => a !== b && (fila(a) === fila(b) || col(a) === col(b) || caja(a) === caja(b));
const bit = (d: number) => 1 << (d - 1);

let pedidos = 0;
/** Pide un tablero al Worker; si no hay Worker (o falla), lo genera aquí mismo. */
function pedirTablero(worker: Worker | null, modo: Modo, fecha: string): Promise<{ puzzle: Grilla; solucion: Grilla }> {
    const local = () => (modo === "dia" ? delDia(fecha) : generar(modo, azarCon(Date.now())));
    if (!worker) return Promise.resolve(local());
    const id = ++pedidos;
    return new Promise((listo) => {
        // Una sola respuesta: la del Worker, o la de aquí si el Worker falla (al cargar o después) o tarda más de 8 s.
        let hecho = false, espera = 0;
        const terminar = (t: { puzzle: Grilla; solucion: Grilla }) => {
            if (hecho) return;
            hecho = true;
            clearTimeout(espera);
            worker.removeEventListener("message", oir);
            worker.removeEventListener("error", fallar);
            worker.removeEventListener("messageerror", fallar);
            listo(t);
        };
        const fallar = () => terminar(local());
        const oir = (e: MessageEvent) => {
            const m = e.data as { puzzle?: Grilla; solucion?: Grilla; id?: number };
            if (m?.id !== id || !m.puzzle || !m.solucion) return;
            terminar({ puzzle: m.puzzle, solucion: m.solucion });
        };
        worker.addEventListener("message", oir);
        worker.addEventListener("error", fallar);
        worker.addEventListener("messageerror", fallar);
        espera = window.setTimeout(fallar, 8000);
        try { worker.postMessage(modo === "dia" ? { dia: fecha, id } : { nivel: modo, semilla: Math.floor(Math.random() * 2 ** 31), id }); }
        catch { fallar(); }
    });
}

export function Sudoku({ enVentana }: PropsEscena) {
    const [modo, setModo] = useState<Modo>("facil");
    const [fecha, setFecha] = useState<string | null>(null);
    const [partida, setPartida] = useState<EstadoSudoku | null>(null);
    const [historia, setHistoria] = useState<{ valores: Grilla; notas: number[] }[]>([]);
    const [ms, setMs] = useState(0);
    const [desde, setDesde] = useState<number | null>(null);
    const [resuelto, setResuelto] = useState(false);
    const [marcarRepetidos, setMarcarRepetidos] = useState(true);
    const [notas, setNotas] = useState(false);
    const [sel, setSel] = useState(40);
    const [resueltos, setResueltos] = useState(0);
    const [mejor, setMejor] = useState<number | null>(null);
    const [anuncio, setAnuncio] = useState("");
    const [fin, setFin] = useState<{ titulo: string; detalle: string } | null>(null);
    const almacen = useRef<Almacen | null>(null);
    const worker = useRef<Worker | null>(null);
    const refTablero = useRef<HTMLDivElement>(null);
    const vigente = useRef(0);
    /** Lo último de la partida, para guardar el tiempo al salir sin depender de un render. */
    const vivo = useRef<Guardado | null>(null);

    const empezar = useCallback((m: Modo, texto: string) => {
        const hoy = fechaChile();
        const n = ++vigente.current;
        setModo(m);
        setPartida(null);
        setFin(null);
        setResuelto(false);
        setHistoria([]);
        setMs(0);
        setDesde(null);
        setAnuncio("Preparando el tablero.");
        void pedirTablero(worker.current, m, hoy).then(({ puzzle, solucion }) => {
            if (n !== vigente.current) return;
            setFecha(m === "dia" ? hoy : null);
            setPartida({ puzzle, solucion, valores: puzzle.slice(), notas: new Array(81).fill(0) });
            setSel(puzzle.findIndex((v) => !v));
            setDesde(Date.now());
            setAnuncio(texto);
        });
    }, []);

    useEffect(() => {
        try { worker.current = new Worker(new URL("./generador.worker.ts", import.meta.url), { type: "module" }); } catch { worker.current = null; }
        worker.current?.addEventListener("error", () => { worker.current?.terminate(); worker.current = null; });
        const a = almacenSeguro();
        almacen.current = a;
        const g = leerEstado(a, "sudoku", esGuardado);
        // El del día guardado vale solo ese día; uno resuelto de otro nivel da paso a uno nuevo.
        const resueltoG = g ? estaResuelto(g.partida) : false;
        if (g && (g.modo === "dia" ? g.fecha === fechaChile() : !resueltoG && !pideReto())) {
            setModo(g.modo);
            setFecha(g.fecha);
            setPartida(g.partida);
            setMs(g.ms);
            setResuelto(resueltoG);
            setMarcarRepetidos(g.repetidos);
            setDesde(resueltoG ? null : Date.now());
            setSel(Math.max(0, g.partida.puzzle.findIndex((v) => !v)));
        } else {
            if (g) setMarcarRepetidos(g.repetidos);
            empezar(pideReto() ? "dia" : g?.modo ?? "facil", "");
        }
        return () => { worker.current?.terminate(); worker.current = null; };
    }, [empezar]);

    // Guardar: con cada cambio, y además al salir (recarga, cierre, pestaña oculta o navegación dentro del sitio), con
    // el tiempo transcurrido hasta ese momento. Guardar no cambia ms ni desde: al volver se cuenta desde lo guardado.
    useEffect(() => {
        vivo.current = partida ? { v: 1, modo, fecha, partida, ms: ms + transcurrido(desde), resuelto, repetidos: marcarRepetidos } : null;
        if (vivo.current) guardarEstado<Guardado>(almacen.current, "sudoku", vivo.current);
    }, [partida, modo, fecha, ms, desde, resuelto, marcarRepetidos]);
    const reloj = useRef({ ms, desde });
    useEffect(() => { reloj.current = { ms, desde }; });
    useEffect(() => {
        const guardar = () => {
            const g = vivo.current, r = reloj.current;
            if (!g) return;
            // Al salir solo se suma el tiempo, y solo si lo guardado sigue siendo esta partida: una pestaña vieja que se
            // cierra no pisa lo que se jugó después en otra.
            const s = leerEstado(almacen.current, "sudoku", esGuardado);
            if (!s || s.modo !== g.modo || s.fecha !== g.fecha || JSON.stringify(s.partida) !== JSON.stringify(g.partida)) return;
            guardarEstado<Guardado>(almacen.current, "sudoku", { ...s, ms: Math.max(s.ms, r.ms + transcurrido(r.desde)) });
        };
        const alOcultar = () => { if (document.visibilityState === "hidden") guardar(); };
        addEventListener("pagehide", guardar);
        document.addEventListener("visibilitychange", alOcultar);
        return () => { guardar(); removeEventListener("pagehide", guardar); document.removeEventListener("visibilitychange", alOcultar); };
    }, []);

    useEffect(() => {
        const leer = () => { setResueltos(leerMarcador(almacen.current, "sudoku", modo).ganadas); setMejor(mejorTiempo(almacen.current, "sudoku", modo)); };
        leer();
        const alGuardar = (e: StorageEvent) => { if (e.key?.startsWith("juegos:sudoku:")) leer(); };
        addEventListener("storage", alGuardar);
        return () => removeEventListener("storage", alGuardar);
    }, [modo]);

    const choques = useMemo(() => (partida && marcarRepetidos ? repetidos(partida.valores) : new Set<number>()), [partida, marcarRepetidos]);
    const faltan = useMemo(() => {
        const n = new Array(10).fill(9);
        partida?.valores.forEach((v) => { if (v) n[v]--; });
        return n;
    }, [partida]);

    const nombreCasilla = (i: number) => `Fila ${fila(i) + 1}, columna ${col(i) + 1}`;

    function cambiar(i: number, d: number, comoNota: boolean) {
        if (!partida || resuelto || partida.puzzle[i]) return;
        const valores = partida.valores.slice(), notasN = partida.notas.slice();
        if (comoNota && d) {
            if (valores[i]) return;
            notasN[i] ^= bit(d);
        } else {
            // Nada que cambiar (la misma cifra, o borrar una casilla ya vacía y sin notas): no queda para deshacer.
            if (valores[i] === d && (d || !notasN[i])) return;
            valores[i] = d;
            notasN[i] = 0;
            if (d) for (let j = 0; j < 81; j++) if (ven(i, j)) notasN[j] &= ~bit(d);
        }
        setHistoria((h) => [...h.slice(-MAX_HISTORIA + 1), { valores: partida.valores, notas: partida.notas }]);
        const nueva = { ...partida, valores, notas: notasN };
        setPartida(nueva);
        if (!comoNota && d && valores.every((v, k) => v === partida.solucion[k])) {
            const ahora = Date.now();
            const total = ms + (desde ? Math.max(0, ahora - desde) : 0);
            setMs(total); setDesde(null); setResuelto(true);
            const seg = Math.round(total / 1000);
            setResueltos(sumarResultado(almacen.current, "sudoku", modo, "ganada").ganadas);
            const t = anotarTiempo(almacen.current, "sudoku", modo, seg);
            if (modo === "dia" && fecha) anotarReto(almacen.current, "sudoku", fecha, `En ${formatoTiempo(seg)}`);
            setMejor(t.mejor);
            const detalle = t.nuevo ? `En ${formatoTiempo(seg)}: tu mejor tiempo en ${NOMBRE[modo]}.` : `En ${formatoTiempo(seg)}. Tu mejor tiempo en ${NOMBRE[modo]} es ${formatoTiempo(t.mejor)}.`;
            setFin({ titulo: modo === "dia" ? "Resolviste el del día" : "Sudoku resuelto", detalle });
            setAnuncio(`Resuelto. ${detalle}`);
            return;
        }
        setAnuncio(comoNota ? `Nota ${d} ${notasN[i] & bit(d) ? "puesta" : "quitada"} en ${nombreCasilla(i).toLowerCase()}.`
            : d ? `${d} en ${nombreCasilla(i).toLowerCase()}${marcarRepetidos && repetidos(valores).has(i) ? ", se repite" : ""}.` : `${nombreCasilla(i)} borrada.`);
    }

    const deshacer = () => {
        const ultimo = historia.at(-1);
        if (!partida || !ultimo || resuelto) return;
        setHistoria((h) => h.slice(0, -1));
        setPartida({ ...partida, valores: ultimo.valores, notas: ultimo.notas });
        setAnuncio("Deshiciste la última jugada.");
    };

    const alTecla = (e: KeyboardEvent<HTMLDivElement>) => {
        const d = cifraDe(e);
        if (d) { e.preventDefault(); cambiar(sel, d, notas !== e.shiftKey); return; }
        if (e.key === "0" || e.key === "Backspace" || e.key === "Delete") { e.preventDefault(); cambiar(sel, 0, false); return; }
        if (e.key === "n" || e.key === "N") { e.preventDefault(); setNotas((x) => !x); return; }
        if ((e.ctrlKey || e.metaKey) && e.key === "z") { e.preventDefault(); deshacer(); return; }
        const n = moverEnRejilla(sel, e.key, 9, 9);
        if (n === null) return;
        e.preventDefault();
        setSel(n);
        refTablero.current?.querySelectorAll<HTMLButtonElement>(".sd-celda")[n]?.focus();
    };

    const actual = partida?.valores[sel] ?? 0;
    const tablero = (
        <div ref={refTablero} className="sd" role="group" aria-label="Tablero de sudoku, 9 por 9" aria-busy={!partida || undefined} onKeyDown={alTecla} data-resuelto={resuelto || undefined}>
            {Array.from({ length: 81 }, (_, i) => {
                const v = partida?.valores[i] ?? 0, pista = !!partida?.puzzle[i], m = partida?.notas[i] ?? 0;
                const marcas = Array.from({ length: 9 }, (_, k) => k + 1).filter((d) => m & bit(d));
                const texto = v ? `${v}${pista ? ", pista" : ""}${choques.has(i) ? ", se repite" : ""}` : marcas.length ? `vacía, notas ${marcas.join(" ")}` : "vacía";
                return (
                    <button
                        key={i}
                        type="button"
                        className="sd-celda"
                        tabIndex={i === sel ? 0 : -1}
                        aria-label={`${nombreCasilla(i)}, ${texto}`}
                        data-pista={pista || undefined}
                        data-sel={i === sel || undefined}
                        data-ve={(partida && ven(i, sel)) || undefined}
                        data-igual={(actual && v === actual && i !== sel) || undefined}
                        data-choca={choques.has(i) || undefined}
                        data-derecha={col(i) % 3 === 2 && col(i) < 8 || undefined}
                        data-abajo={fila(i) % 3 === 2 && fila(i) < 8 || undefined}
                        style={{ "--k": fila(i) + col(i) } as CSSProperties}
                        onFocus={() => setSel(i)}
                        onClick={() => setSel(i)}
                    >
                        {v ? <span className="sd-valor">{v}</span> : marcas.length ? (
                            <span className="sd-notas" aria-hidden="true">{Array.from({ length: 9 }, (_, k) => <i key={k}>{m & bit(k + 1) ? k + 1 : ""}</i>)}</span>
                        ) : null}
                    </button>
                );
            })}
        </div>
    );

    const teclado = (
        <div className="sd-teclado" role="group" aria-label="Cifras">
            {Array.from({ length: 9 }, (_, k) => k + 1).map((d) => (
                <button key={d} type="button" className="sd-cifra" disabled={!partida || resuelto} aria-label={`${notas ? "Nota" : "Poner"} ${d}, faltan ${Math.max(0, faltan[d])}`}
                    data-completa={faltan[d] <= 0 || undefined}
                    onClick={() => { cambiar(sel, d, notas); refTablero.current?.querySelectorAll<HTMLButtonElement>(".sd-celda")[sel]?.focus({ preventScroll: true }); }}>
                    {d}<small aria-hidden="true" data-faltan={Math.max(0, faltan[d])} />
                </button>
            ))}
            <button type="button" className="sd-cifra sd-borrar" disabled={!partida || resuelto} onClick={() => cambiar(sel, 0, false)}>Borrar</button>
            <button type="button" className="sd-cifra sd-modo" aria-pressed={notas} disabled={!partida || resuelto} onClick={() => setNotas((x) => !x)}>Notas</button>
        </div>
    );

    const llenas = partida ? partida.valores.filter(Boolean).length : 0;
    const estado = !partida ? "Preparando el tablero…" : resuelto ? (modo === "dia" ? "Resolviste el del día." : "Resuelto.") : `${81 - llenas === 1 ? "Falta 1 casilla" : `Faltan ${81 - llenas} casillas`}${modo === "dia" ? " del Sudoku del día" : ""}.`;

    return (
        <Solitario
            juego="Sudoku"
            enVentana={enVentana}
            tablero={tablero}
            refTablero={refTablero}
            niveles={MODOS}
            nivel={modo}
            alNivel={(v) => empezar(v as Modo, v === "dia" ? "El Sudoku del día." : `Sudoku nuevo en ${NOMBRE[v as Modo]}.`)}
            acciones={<button type="button" className="boton" onClick={deshacer} disabled={!historia.length || resuelto}>Deshacer</button>}
            antes={teclado}
            marcador={[
                { nombre: "Tiempo", valor: <Reloj ms={ms} desde={desde} /> },
                { nombre: "Mejor", valor: mejor === null ? "Aún no" : formatoTiempo(mejor) },
                { nombre: "Resueltos", valor: resueltos },
            ]}
            ajustes={<Segmentos nombre="Marcar cifras repetidas" opciones={[{ valor: "si", nombre: "Sí" }, { valor: "no", nombre: "No" }]} valor={marcarRepetidos ? "si" : "no"} alCambiar={(v) => setMarcarRepetidos(v === "si")} />}
            estado={estado}
            anuncio={anuncio}
            alNueva={() => empezar(modo, modo === "dia" ? "El Sudoku del día, desde el principio." : "Sudoku nuevo.")}
            fin={fin}
            alJugarOtra={() => empezar(modo === "dia" ? "medio" : modo, "Sudoku nuevo.")}
            pie={<p className="pt-nota">Teclado: flechas para moverte, 1 a 9 para poner, 0 o Supr para borrar, N para notas (o Mayús y la cifra).</p>}
        />
    );
}
