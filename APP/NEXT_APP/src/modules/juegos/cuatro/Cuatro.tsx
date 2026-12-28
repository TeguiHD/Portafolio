"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Partida, type Opcion } from "../comun/Partida";
import { pedirJugada } from "../comun/bot";
import { voz, type Comun, type Contra, type Lado } from "../comun/duelo";
import { almacenSeguro, guardarEstado, leerEstado, leerMarcador, sumarResultado, type Almacen, type Cuenta, type Resultado } from "../comun/marcador";
import { moverEnRejilla } from "../comun/rejilla";
import { codigoInvitado, useDuelo } from "../comun/useDuelo";
import type { PropsEscena } from "../registro";
import { COLUMNAS, FILAS, buscar, esEstadoCuatro, legales, resultado, soltar, type EstadoCuatro, type NivelCuatro } from "./motor";
import "./cuatro.css";

/**
 * Cuatro en línea contra el bot, de a dos o por enlace. 0 es la persona (o quien creó la sala) y 1 el otro lado. Se juega por columna: cada columna es un botón (clic, toque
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
const turnoDe = (p: EstadoCuatro) => ((p.empieza + p.jugadas.length) % 2) as Lado;
const claveDe = (p: PartidaCuatro, contra: Contra) => (contra === "duo" ? "duo" : p.nivel);
/** La partida por enlace, como la entiende este juego. */
const deEnlace = (c: Comun, nivel: NivelCuatro): PartidaCuatro => ({ nivel, empieza: c.abre, jugadas: c.jugadas.map(Number) });
const vale = (c: Comun) => !c.modo && c.jugadas.every((j) => /^[0-6]$/.test(j)) && esEstadoCuatro(posicion(deEnlace(c, "medio")));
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

const inicial = (t: string) => t[0]!.toUpperCase() + t.slice(1);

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
    const [contra, setContra] = useState<Contra>("bot");
    const almacen = useRef<Almacen | null>(null);
    const worker = useRef<Worker | null>(null);
    const sinWorker = useRef(false);
    const refTablero = useRef<HTMLDivElement>(null);
    /** La jugada que hay que animar (la última hecha aquí; no las que llegan al cargar o deshacer). */
    const porCaer = useRef<number | null>(null);

    const estado = useMemo(() => posicion(partida), [partida]);
    const r = useMemo(() => resultado(estado), [estado]);
    const clave = claveDe(partida, contra);
    const turno = turnoDe(estado), turnoBot = listo && contra === "bot" && !r.fin && turno === BOT;
    const duelo = useDuelo({
        slug: "cuatro-en-linea", nombre: "Cuatro en línea", invita: "Te invito a jugar cuatro en línea", contra, terminada: r.fin, vale,
        alPoner(c, ultima) {
            const p = deEnlace(c, ajustes.nivel);
            if (ultima) { hacer({ ...p, jugadas: p.jugadas.slice(0, -1) }, p.jugadas.at(-1)!, false); return; }
            setPartida(p); setFin(null); setAnuncio(c.jugadas.length ? "Partida recuperada." : "Partida nueva.");
        },
        alRendirse(q) { terminar(q === 0 ? 1 : 0, q); },
        alInvitar: () => pasarA("enlace"),
    });
    const { yo } = duelo, v = voz(contra, contra === "enlace" ? yo : 0), parada = r.fin || (contra === "enlace" && (!duelo.comun || duelo.rendido !== null));
    const miTurno = listo && !parada && (contra === "duo" || turno === (contra === "enlace" ? yo : PERSONA));
    const propias = partida.jugadas.filter((_, k) => (k % 2 === 0) === (partida.empieza === PERSONA)).length;

    // La grilla: grilla[c][f] es de quién es la ficha (fila 0 abajo) y en qué jugada se puso.
    const grilla = useMemo(() => {
        const g: { de: 0 | 1; n: number }[][] = Array.from({ length: COLUMNAS }, () => []);
        partida.jugadas.forEach((c, n) => g[c].push({ de: ((partida.empieza + n) % 2) as 0 | 1, n }));
        return g;
    }, [partida]);

    useEffect(() => {
        almacen.current = almacenSeguro();
        cargar(codigoInvitado() ? "enlace" : "bot");
        setListo(true);
        return () => {
            worker.current?.terminate();
            worker.current = null;
        };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al montar: lee lo guardado una vez.
    }, []);

    useEffect(() => {
        if (listo && contra !== "enlace") guardarEstado<Guardado>(almacen.current, "cuatro-en-linea", { v: 1, partida, ajustes }, contra === "duo" ? ":duo" : "");
    }, [listo, partida, ajustes, contra]);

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

    /** La partida que quedó a medias en ese modo, o una nueva. */
    function cargar(c: Contra) {
        const g = c === "enlace" ? null : leerEstado(almacen.current, "cuatro-en-linea", esGuardado, c === "duo" ? ":duo" : ""), a = g?.ajustes ?? ajustes;
        if (g) setAjustes(a);
        setPartida(g && !resultado(posicion(g.partida)).fin ? g.partida : partidaDe(a));
    }
    function pasarA(c: Contra) {
        if (contra === "enlace" && c !== "enlace") duelo.salir();
        setContra(c); setFin(null); setAnuncio(""); cargar(c);
    }

    function terminar(g: Lado | null, rendido: Lado | null, p = partida) {
        const res: Resultado = g === null ? "empate" : g === (contra === "enlace" ? duelo.yo : PERSONA) ? "ganada" : "perdida";
        if (contra === "enlace") duelo.contar(res); else setCuenta(sumarResultado(almacen.current, "cuatro-en-linea", claveDe(p, contra), res));
        const titulo = g === null ? "Empate" : v.gana(g);
        const detalle = rendido !== null ? (v.mio(rendido) ? "Te rendiste." : "Tu rival se rindió.")
            : g === null ? "El tablero se llenó sin cuatro en línea."
                : `${v.mio(g) ? "Hiciste" : "Hizo"} cuatro en línea${contra === "bot" ? ` en ${NOMBRE_NIVEL[p.nivel]}` : ` con ${p.jugadas.length + 1} fichas en el tablero`}.`;
        setFin({ titulo, detalle });
        return titulo;
    }

    function hacer(p: PartidaCuatro, c: number, mia = true) {
        const quien = turnoDe(p);
        const nueva: PartidaCuatro = { ...p, ...soltar(p, c) };
        const fin2 = resultado(nueva);
        porCaer.current = p.jugadas.length;
        let texto = `${v.mio(quien) ? "Sueltas tu ficha" : v.hace(quien, "", "juega", "juegan")} en la columna ${c + 1}.`;
        if (contra === "enlace" && mia) duelo.jugar(String(c));
        setPartida(nueva);
        if (fin2.fin) texto += ` ${terminar(fin2.ganador, null, p)}.`;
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
    // eslint-disable-next-line react-hooks/exhaustive-deps -- «hacer» nace en cada pintada; solo importan el turno y la partida
    }, [turnoBot, estado, partida]);

    const alSoltar = (c: number) => {
        if (!miTurno || grilla[c].length >= FILAS) return;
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
    const otraVez = () => {
        // De a dos se turnan para partir.
        const a: Ajustes = contra === "duo" && r.fin ? { ...ajustes, empieza: partida.empieza === PERSONA ? "bot" : "persona" } : ajustes;
        setAjustes(a); empezar(a, "Partida nueva.");
    };
    const distintos = contra === "bot" && (ajustes.nivel !== partida.nivel || (ajustes.empieza === "persona") !== (partida.empieza === PERSONA));
    const puedeDeshacer = listo && !turnoBot && !r.fin && (contra === "duo" ? partida.jugadas.length > 0 : propias > 0);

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
            data-turno={turnoBot ? "bot" : miTurno ? "persona" : undefined}
            onKeyDown={alTecla}
        >
            <div className="ct-marco" aria-hidden="true" />
            {grilla.map((col, c) => {
                const libres = FILAS - col.length;
                const nombre = libres === 0 ? `Columna ${c + 1}, llena` : `Columna ${c + 1}, ${libres === 1 ? "queda 1 espacio" : `quedan ${libres} espacios`}`;
                const contenido = col.length ? `Desde abajo: ${col.map((x) => (v.de(x.de, "tuya"))).join(", ")}.` : "Vacía.";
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
                        <span className="ct-hueco ct-arriba"><span className="ct-fantasma"><Ficha de={turno} /></span></span>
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

    const rendido = contra === "enlace" ? duelo.rendido : null;
    const estadoTexto = rendido !== null ? `${v.gana(rendido === 0 ? 1 : 0)}.` : r.fin ? (r.ganador === null ? "Empate." : `${v.gana(r.ganador)}.`) : v.turno(turno);

    return (
        <Partida
            juego="Cuatro en línea"
            enVentana={enVentana}
            contra={contra}
            alContra={pasarA}
            duelo={duelo}
            termino={r.fin}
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
            pensando={turnoBot || (contra === "enlace" && !parada && !miTurno)}
            puedeDeshacer={puedeDeshacer}
            alDeshacer={() => {
                if (!puedeDeshacer) return;
                if (contra === "duo") { setPartida({ ...partida, jugadas: partida.jugadas.slice(0, -1) }); setAnuncio("Se deshizo la última jugada."); return; }
                const jugadas = partida.jugadas.slice(0, -2);
                // Sin jugadas propias, los ajustes pendientes valen ya (como al cambiarlos antes de jugar).
                if (distintos && !jugadas.some((_, k) => (k % 2 === 0) === (partida.empieza === PERSONA))) {
                    empezar(ajustes, "Deshiciste tu última jugada y la del bot. Desde aquí valen los ajustes nuevos.");
                    return;
                }
                setPartida({ ...partida, jugadas });
                setAnuncio("Deshiciste tu última jugada y la del bot.");
            }}
            alNueva={otraVez}
            fin={fin}
            alJugarOtra={otraVez}
            avisoAjustes={distintos && (propias > 0 || r.fin) ? "Los cambios se aplican en la partida siguiente." : undefined}
            pie={
                <p className="ct-leyenda">
                    {([0, 1] as Lado[]).map((q) => <span key={q}><Ficha de={q} /> {inicial(v.quien(q))}</span>)}
                </p>
            }
        />
    );
}
