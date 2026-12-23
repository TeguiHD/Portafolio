"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Partida, type Opcion } from "../comun/Partida";
import { pedirJugada } from "../comun/bot";
import { almacenSeguro, guardarEstado, leerEstado, leerMarcador, sumarResultado, type Almacen, type Cuenta, type Resultado } from "../comun/marcador";
import { moverEnRejilla } from "../comun/rejilla";
import type { PropsEscena } from "../registro";
import { COLUMNAS, FILAS, buscar, esEstadoCuatro, legales, resultado, soltar, type EstadoCuatro, type NivelCuatro } from "./motor";
import "./cuatro.css";

/**
 * Cuatro en línea contra el bot. 0 es la persona y 1 el bot. Se juega por columna: cada columna es un botón (clic, toque
 * o Enter); las flechas se mueven entre columnas. La ficha cae con Web Animations, salvo con movimiento reducido.
 */
const PERSONA = 0;
const BOT = 1;
/** El Worker de difícil corta a los 1,5 s; aquí se le da un margen antes de usar lo último que informó. */
const LIMITE_MS = 1700;

const NIVELES: Opcion<NivelCuatro>[] = [{ valor: "facil", nombre: "Fácil" }, { valor: "medio", nombre: "Medio" }, { valor: "dificil", nombre: "Difícil" }];
const NOMBRE_NIVEL: Record<NivelCuatro, string> = { facil: "Fácil", medio: "Medio", dificil: "Difícil" };

interface Ajustes { nivel: NivelCuatro; empieza: "persona" | "bot" }
interface PartidaCuatro extends EstadoCuatro { nivel: NivelCuatro }
interface Guardado { v: 1; partida: PartidaCuatro; ajustes: Ajustes }

const INICIALES: Ajustes = { nivel: "medio", empieza: "persona" };
const VACIA: Cuenta = { ganadas: 0, perdidas: 0, empates: 0 };

const partidaDe = (a: Ajustes): PartidaCuatro => ({ nivel: a.nivel, empieza: a.empieza === "persona" ? PERSONA : BOT, jugadas: [] });
const posicion = (p: PartidaCuatro): EstadoCuatro => ({ jugadas: p.jugadas, empieza: p.empieza });
const turnoDe = (p: EstadoCuatro) => (p.empieza + p.jugadas.length) % 2;
/** No es una columna: el Worker no contestó y hay que buscar aquí. */
const SIN_RESPUESTA = -1;
/** Si el Worker no contesta, una búsqueda corta aquí mismo: tapa, gana y varía igual que él. */
const respaldo = (p: EstadoCuatro) => buscar(p, { profundidad: 4, margen: 2 });

const esNivel = (x: unknown): x is NivelCuatro => x === "facil" || x === "medio" || x === "dificil";
function esGuardado(x: unknown): x is Guardado {
    if (typeof x !== "object" || x === null) return false;
    const { v, partida: p, ajustes: a } = x as Record<string, Record<string, unknown> | number>;
    if (v !== 1 || typeof p !== "object" || typeof a !== "object" || p === null || a === null) return false;
    if (!esNivel(a.nivel) || (a.empieza !== "persona" && a.empieza !== "bot") || !esNivel(p.nivel)) return false;
    return esEstadoCuatro({ jugadas: p.jugadas, empieza: p.empieza });
}

function crearWorker(): Worker | null {
    try {
        return new Worker(new URL("./bot.worker.ts", import.meta.url), { type: "module" });
    } catch {
        return null;
    }
}

function Ficha({ de }: { de: 0 | 1 }) {
    return (
        <svg className="ct-disco" viewBox="0 0 100 100" aria-hidden="true" focusable="false" data-de={de === PERSONA ? "persona" : "bot"}>
            <circle cx="50" cy="50" r="44" />
            {de === PERSONA
                ? <circle className="ct-marca" cx="50" cy="50" r="22" />
                : <path className="ct-marca" d="M50 27 73 50 50 73 27 50Z" />}
        </svg>
    );
}

export function Cuatro({ enVentana }: PropsEscena) {
    const [ajustes, setAjustes] = useState<Ajustes>(INICIALES);
    const [partida, setPartida] = useState<PartidaCuatro>(() => partidaDe(INICIALES));
    const [listo, setListo] = useState(false);
    const [cuenta, setCuenta] = useState<Cuenta>(VACIA);
    const [anuncio, setAnuncio] = useState("");
    const [fin, setFin] = useState<{ titulo: string; detalle: string } | null>(null);
    const [foco, setFoco] = useState(3);
    const almacen = useRef<Almacen | null>(null);
    const worker = useRef<Worker | null>(null);
    const sinWorker = useRef(false);
    const refTablero = useRef<HTMLDivElement>(null);
    /** La jugada que hay que animar (la última hecha aquí; no las que llegan al cargar o deshacer). */
    const porCaer = useRef<number | null>(null);

    const estado = useMemo(() => posicion(partida), [partida]);
    const r = useMemo(() => resultado(estado), [estado]);
    const clave = partida.nivel;
    const turnoBot = listo && !r.fin && turnoDe(estado) === BOT;
    const propias = partida.jugadas.filter((_, k) => (k % 2 === 0) === (partida.empieza === PERSONA)).length;

    // La grilla: grilla[c][f] es de quién es la ficha (fila 0 abajo) y en qué jugada se puso.
    const grilla = useMemo(() => {
        const g: { de: 0 | 1; n: number }[][] = Array.from({ length: COLUMNAS }, () => []);
        partida.jugadas.forEach((c, n) => g[c].push({ de: ((partida.empieza + n) % 2) as 0 | 1, n }));
        return g;
    }, [partida]);

    useEffect(() => {
        const a = almacenSeguro();
        almacen.current = a;
        const g = leerEstado(a, "cuatro-en-linea", esGuardado);
        if (g) {
            setAjustes(g.ajustes);
            setPartida(resultado(posicion(g.partida)).fin ? partidaDe(g.ajustes) : g.partida);
        }
        setListo(true);
        return () => {
            worker.current?.terminate();
            worker.current = null;
        };
    }, []);

    useEffect(() => {
        if (listo) guardarEstado<Guardado>(almacen.current, "cuatro-en-linea", { v: 1, partida, ajustes });
    }, [listo, partida, ajustes]);

    useEffect(() => {
        if (!listo) return;
        const leer = () => setCuenta(leerMarcador(almacen.current, "cuatro-en-linea", clave));
        leer();
        const alGuardar = (e: StorageEvent) => { if (e.key === "juegos:cuatro-en-linea:marcador") leer(); };
        window.addEventListener("storage", alGuardar);
        return () => window.removeEventListener("storage", alGuardar);
    }, [listo, clave]);

    // La ficha nueva cae desde la fila de arriba con aceleración y un rebote corto, antes de pintarse en su lugar.
    useLayoutEffect(() => {
        const n = porCaer.current;
        porCaer.current = null;
        if (n === null || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const el = refTablero.current?.querySelector<HTMLElement>(`[data-jugada="${n}"]`);
        if (!el) return;
        const filas = FILAS - Number(el.dataset.fila);
        el.animate(
            [
                { transform: `translateY(-${filas * 100}%)`, easing: "cubic-bezier(.55, 0, 1, .45)" },
                { transform: "translateY(0)", offset: 0.74, easing: "cubic-bezier(0, .55, .45, 1)" },
                { transform: "translateY(-12%)", offset: 0.87, easing: "cubic-bezier(.55, 0, 1, .45)" },
                { transform: "translateY(0)" },
            ],
            { duration: 300 + filas * 55 },
        );
    }, [partida]);

    function hacer(p: PartidaCuatro, c: number) {
        const quien = turnoDe(p);
        const nueva: PartidaCuatro = { ...p, ...soltar(p, c) };
        const fin2 = resultado(nueva);
        porCaer.current = p.jugadas.length;
        let texto = quien === PERSONA ? `Sueltas tu ficha en la columna ${c + 1}.` : `El bot juega en la columna ${c + 1}.`;
        setPartida(nueva);
        if (fin2.fin) {
            const res: Resultado = fin2.ganador === PERSONA ? "ganada" : fin2.ganador === BOT ? "perdida" : "empate";
            setCuenta(sumarResultado(almacen.current, "cuatro-en-linea", p.nivel, res));
            const titulo = res === "ganada" ? "Ganaste" : res === "perdida" ? "Ganó el bot" : "Empate";
            const detalle = fin2.ganador === null
                ? "El tablero se llenó sin cuatro en línea."
                : `${res === "ganada" ? "Hiciste" : "Hizo"} cuatro en línea en ${NOMBRE_NIVEL[p.nivel]}.`;
            setFin({ titulo, detalle });
            texto += ` ${titulo}.`;
        }
        setAnuncio(texto);
    }

    useEffect(() => {
        if (!turnoBot) return;
        let vigente = true;
        if (!worker.current && !sinWorker.current) {
            worker.current = crearWorker();
            if (!worker.current) sinWorker.current = true;
            worker.current?.addEventListener("error", () => {
                sinWorker.current = true;
                worker.current?.terminate();
                worker.current = null;
            });
        }
        const canal = worker.current;
        void pedirJugada<number>(canal, { posicion: estado, nivel: partida.nivel, limiteMs: canal ? LIMITE_MS : 0 }, { respaldo: SIN_RESPUESTA })
            .then((c) => { if (vigente) hacer(partida, legales(estado).includes(c) ? c : respaldo(estado)); });
        return () => { vigente = false; };
    }, [turnoBot, estado, partida]);

    const alSoltar = (c: number) => {
        if (!listo || r.fin || turnoDe(estado) !== PERSONA || grilla[c].length >= FILAS) return;
        hacer(partida, c);
    };

    const alTecla = (e: KeyboardEvent<HTMLDivElement>) => {
        const n = moverEnRejilla(foco, e.key, 1, COLUMNAS);
        if (n === null) return;
        e.preventDefault();
        setFoco(n);
        refTablero.current?.querySelectorAll<HTMLButtonElement>(".ct-columna")[n]?.focus();
    };

    const empezar = (a: Ajustes, texto: string) => {
        setPartida(partidaDe(a));
        setFin(null);
        setAnuncio(texto);
    };
    const cambiar = (cambio: Partial<Ajustes>) => {
        const nuevos = { ...ajustes, ...cambio };
        setAjustes(nuevos);
        if (propias === 0 && !r.fin) empezar(nuevos, "");
    };
    const distintos = ajustes.nivel !== partida.nivel || (ajustes.empieza === "persona") !== (partida.empieza === PERSONA);
    const puedeDeshacer = listo && !turnoBot && !r.fin && propias > 0;

    const ganadoras = new Set(r.fin && r.linea ? r.linea.map(([c, f]) => `${c},${f}`) : []);
    const linea = r.fin && r.linea ? r.linea : null;
    // Centro de una casilla en el dibujo de 700 × 700 (la fila de arriba es la de la ficha fantasma).
    const centro = ([c, f]: [number, number]) => [c * 100 + 50, (FILAS - f) * 100 + 50];

    const tablero = (
        <div
            ref={refTablero}
            className="ct"
            role="toolbar"
            aria-label="Tablero de cuatro en línea: elige una columna"
            data-turno={!listo || r.fin ? undefined : turnoBot ? "bot" : "persona"}
            onKeyDown={alTecla}
        >
            <div className="ct-marco" aria-hidden="true" />
            {grilla.map((col, c) => {
                const libres = FILAS - col.length;
                const nombre = libres === 0 ? `Columna ${c + 1}, llena` : `Columna ${c + 1}, ${libres === 1 ? "queda 1 espacio" : `quedan ${libres} espacios`}`;
                const contenido = col.length ? `Desde abajo: ${col.map((x) => (x.de === PERSONA ? "tuya" : "del bot")).join(", ")}.` : "Vacía.";
                return (
                    <button
                        key={c}
                        type="button"
                        className="ct-columna"
                        tabIndex={c === foco ? 0 : -1}
                        aria-label={nombre}
                        aria-description={contenido}
                        aria-disabled={libres === 0 || undefined}
                        onFocus={() => setFoco(c)}
                        onClick={() => alSoltar(c)}
                    >
                        <span className="ct-hueco ct-arriba"><span className="ct-fantasma"><Ficha de={PERSONA} /></span></span>
                        {Array.from({ length: FILAS }, (_, k) => {
                            const f = FILAS - 1 - k;
                            const x = col[f];
                            return (
                                <span key={f} className="ct-hueco">
                                    {x && (
                                        <span className="ct-ficha" data-ficha={x.de === PERSONA ? "persona" : "bot"} data-jugada={x.n} data-fila={f} data-gana={ganadoras.has(`${c},${f}`) || undefined}>
                                            <Ficha de={x.de} />
                                        </span>
                                    )}
                                </span>
                            );
                        })}
                    </button>
                );
            })}
            {linea && (
                <svg className="ct-ganadora" viewBox="0 0 700 700" aria-hidden="true" focusable="false" data-de={r.fin && r.ganador === PERSONA ? "persona" : "bot"}>
                    {(() => {
                        const [x1, y1] = centro(linea[0]), [x2, y2] = centro(linea[linea.length - 1]);
                        return <line x1={x1} y1={y1} x2={x2} y2={y2} pathLength={1} />;
                    })()}
                </svg>
            )}
        </div>
    );

    const estadoTexto = r.fin
        ? r.ganador === PERSONA ? "Ganaste." : r.ganador === BOT ? "Ganó el bot." : "Empate."
        : turnoBot ? "El bot está pensando" : "Te toca.";

    return (
        <Partida
            juego="Cuatro en línea"
            enVentana={enVentana}
            tablero={tablero}
            refTablero={refTablero}
            niveles={NIVELES}
            nivel={ajustes.nivel}
            alNivel={(v) => cambiar({ nivel: v as NivelCuatro })}
            empieza={ajustes.empieza}
            alEmpieza={(v) => cambiar({ empieza: v })}
            cuenta={cuenta}
            estado={estadoTexto}
            anuncio={anuncio}
            pensando={turnoBot}
            puedeDeshacer={puedeDeshacer}
            alDeshacer={() => {
                if (!puedeDeshacer) return;
                const jugadas = partida.jugadas.slice(0, -2);
                // Sin jugadas propias, los ajustes pendientes valen ya (como al cambiarlos antes de jugar).
                if (distintos && !jugadas.some((_, k) => (k % 2 === 0) === (partida.empieza === PERSONA))) {
                    empezar(ajustes, "Deshiciste tu última jugada y la del bot. Desde aquí valen los ajustes nuevos.");
                    return;
                }
                setPartida({ ...partida, jugadas });
                setAnuncio("Deshiciste tu última jugada y la del bot.");
            }}
            alNueva={() => empezar(ajustes, "Partida nueva.")}
            fin={fin}
            alJugarOtra={() => empezar(ajustes, "Partida nueva.")}
            avisoAjustes={distintos && (propias > 0 || r.fin) ? "Los cambios se aplican en la partida siguiente." : undefined}
            pie={
                <p className="ct-leyenda">
                    <span><Ficha de={PERSONA} /> Tú</span>
                    <span><Ficha de={BOT} /> El bot</span>
                </p>
            }
        />
    );
}
