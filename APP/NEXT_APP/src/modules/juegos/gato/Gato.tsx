"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Partida, Segmentos, type Opcion } from "../comun/Partida";
import { pedirJugada } from "../comun/bot";
import { voz, type Comun, type Contra, type Lado } from "../comun/duelo";
import { almacenSeguro, guardarEstado, leerEstado, leerMarcador, sumarResultado, type Almacen, type Cuenta, type Resultado } from "../comun/marcador";
import { moverEnRejilla } from "../comun/rejilla";
import { codigoInvitado, useDuelo } from "../comun/useDuelo";
import type { PropsEscena } from "../registro";
import { jugar, legales, proximaEnDesaparecer, repetir, resultado, type EstadoGato, type Ficha, type ModoGato, type NivelGato } from "./motor";
import "./gato.css";

/**
 * El Gato contra el bot, de a dos o por enlace. La persona (o quien creó la sala) juega con X y el otro lado con O; el bot
 * piensa en un Worker que se crea recién cuando le toca jugar. La partida se guarda como la lista de jugadas (deshacer y
 * recargar la repiten desde el principio).
 */
const PERSONA: Ficha = "X";
const BOT: Ficha = "O";
const ladoDe = (f: Ficha): Lado => (f === PERSONA ? 0 : 1);
const LIMITE_MS = 2000;

const NIVELES: Opcion<NivelGato>[] = [{ valor: "facil", nombre: "Fácil" }, { valor: "medio", nombre: "Medio" }, { valor: "imbatible", nombre: "Imbatible" }];
const MODOS: Opcion<ModoGato>[] = [{ valor: "clasico", nombre: "Clásico" }, { valor: "infinito", nombre: "Infinito" }];
const NOMBRE_NIVEL: Record<NivelGato, string> = { facil: "Fácil", medio: "Medio", imbatible: "Imbatible" };

interface Ajustes { modo: ModoGato; nivel: NivelGato; empieza: "persona" | "bot" }
interface PartidaGato { modo: ModoGato; nivel: NivelGato; primero: Ficha; jugadas: number[] }
interface Guardado { v: 1; partida: PartidaGato; ajustes: Ajustes }

const INICIALES: Ajustes = { modo: "clasico", nivel: "medio", empieza: "persona" };
const VACIA: Cuenta = { ganadas: 0, perdidas: 0, empates: 0 };

const partidaDe = (a: Ajustes): PartidaGato => ({ modo: a.modo, nivel: a.nivel, primero: a.empieza === "persona" ? PERSONA : BOT, jugadas: [] });
const reproducir = (p: PartidaGato): EstadoGato => repetir(p.modo, p.primero, p.jugadas);
const claveDe = (p: PartidaGato, contra: Contra) => (contra === "duo" ? `duo:${p.modo}` : `${p.modo}:${p.nivel}`);
/** La partida por enlace, como la entiende este juego. */
const deEnlace = (c: Comun, nivel: NivelGato): PartidaGato => ({ modo: c.modo === "infinito" ? "infinito" : "clasico", nivel, primero: c.abre === 0 ? PERSONA : BOT, jugadas: c.jugadas.map(Number) });
function vale(c: Comun): boolean {
    if (!esModo(c.modo) || !c.jugadas.every((j) => /^[0-8]$/.test(j))) return false;
    try { reproducir(deEnlace(c, "medio")); return true; } catch { return false; }
}
const lugar = (i: number) => `la fila ${Math.floor(i / 3) + 1}, columna ${(i % 3) + 1}`;
/** Si el bot no responde: la jugada legal más central. */
const respaldo = (e: EstadoGato) => [4, 0, 2, 6, 8, 1, 3, 5, 7].find((c) => legales(e).includes(c)) ?? 0;

const esModo = (x: unknown): x is ModoGato => x === "clasico" || x === "infinito";
const esNivel = (x: unknown): x is NivelGato => x === "facil" || x === "medio" || x === "imbatible";
function esGuardado(x: unknown): x is Guardado {
    if (typeof x !== "object" || x === null) return false;
    const { v, partida: p, ajustes: a } = x as Record<string, Record<string, unknown> | number>;
    if (v !== 1 || typeof p !== "object" || typeof a !== "object" || p === null || a === null) return false;
    if (!esModo(a.modo) || !esNivel(a.nivel) || (a.empieza !== "persona" && a.empieza !== "bot")) return false;
    if (!esModo(p.modo) || !esNivel(p.nivel) || (p.primero !== "X" && p.primero !== "O") || !Array.isArray(p.jugadas)) return false;
    try {
        reproducir(p as unknown as PartidaGato);
        return true;
    } catch {
        return false;
    }
}

function nombreCasilla(e: EstadoGato, i: number, contra: Contra, yo: Lado): string {
    const base = `Fila ${Math.floor(i / 3) + 1}, columna ${(i % 3) + 1}`;
    const f = e.casillas[i];
    if (!f) return `${base}: vacía`;
    if (proximaEnDesaparecer(e, f) === i) return `${base}: ${f}, desaparece en ${contra === "duo" ? "su próxima jugada" : ladoDe(f) === yo ? "tu próxima jugada" : contra === "bot" ? "la próxima jugada del bot" : "la próxima jugada de tu rival"}`;
    return `${base}: ${f}`;
}

function crearWorker(): Worker | null {
    try {
        return new Worker(new URL("./bot.worker.ts", import.meta.url), { type: "module" });
    } catch {
        return null;
    }
}

function Pieza({ f }: { f: Ficha }) {
    return (
        <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false" data-ficha={f === PERSONA ? "persona" : "bot"}>
            {f === "X" ? <path d="M30 30 70 70M70 30 30 70" pathLength={1} /> : <circle cx="50" cy="50" r="22" pathLength={1} />}
        </svg>
    );
}

export function Gato({ enVentana }: PropsEscena) {
    const [ajustes, setAjustes] = useState<Ajustes>(INICIALES);
    const [partida, setPartida] = useState<PartidaGato>(() => partidaDe(INICIALES));
    const [listo, setListo] = useState(false);
    const [cuenta, setCuenta] = useState<Cuenta>(VACIA);
    const [anuncio, setAnuncio] = useState("");
    const [fin, setFin] = useState<{ titulo: string; detalle: string } | null>(null);
    const [foco, setFoco] = useState(4);
    const [contra, setContra] = useState<Contra>("bot");
    const almacen = useRef<Almacen | null>(null);
    const worker = useRef<Worker | null>(null);
    const sinWorker = useRef(false);
    const refTablero = useRef<HTMLDivElement>(null);

    const estado = useMemo(() => reproducir(partida), [partida]);
    const r = resultado(estado);
    const clave = claveDe(partida, contra);
    const turnoBot = listo && contra === "bot" && !r.fin && estado.turno === BOT;
    const duelo = useDuelo({
        slug: "gato", nombre: "Gato", invita: "Te invito a jugar un gato", contra, modo: ajustes.modo, terminada: r.fin, vale,
        alPoner(c, ultima) {
            const p = deEnlace(c, ajustes.nivel);
            if (ultima) { const antes = { ...p, jugadas: p.jugadas.slice(0, -1) }; hacer(reproducir(antes), antes, p.jugadas.at(-1)!, false); return; }
            setPartida(p); setFin(null); setAnuncio(c.jugadas.length ? "Partida recuperada." : "Partida nueva.");
        },
        alRendirse(q) { terminar(q === 0 ? BOT : PERSONA, q); },
        alInvitar: () => pasarA("enlace"),
    });
    const { yo } = duelo, v = voz(contra, contra === "enlace" ? yo : 0), parada = r.fin || (contra === "enlace" && (!duelo.comun || duelo.rendido !== null));
    const miTurno = listo && !parada && (contra === "duo" || (contra === "bot" ? estado.turno === PERSONA : ladoDe(estado.turno) === yo));
    const propias = partida.jugadas.filter((_, k) => (k % 2 === 0) === (partida.primero === PERSONA)).length;

    // La partida guardada se lee al montar: el servidor no tiene localStorage y pinta la partida vacía.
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
        if (listo && contra !== "enlace") guardarEstado<Guardado>(almacen.current, "gato", { v: 1, partida, ajustes }, contra === "duo" ? ":duo" : "");
    }, [listo, partida, ajustes, contra]);

    // El marcador del modo y nivel de esta partida; si otra pestaña suma, se ve aquí también.
    useEffect(() => {
        if (!listo) return;
        const leer = () => setCuenta(leerMarcador(almacen.current, "gato", clave));
        leer();
        const alGuardar = (e: StorageEvent) => { if (e.key === "juegos:gato:marcador") leer(); };
        window.addEventListener("storage", alGuardar);
        return () => window.removeEventListener("storage", alGuardar);
    }, [listo, clave]);

    /** La partida que quedó a medias en ese modo, o una nueva. */
    function cargar(c: Contra) {
        const g = c === "enlace" ? null : leerEstado(almacen.current, "gato", esGuardado, c === "duo" ? ":duo" : ""), a = g?.ajustes ?? ajustes;
        if (g) setAjustes(a);
        setPartida(g && !resultado(reproducir(g.partida)).fin ? g.partida : partidaDe(a));
    }
    function pasarA(c: Contra) {
        if (contra === "enlace" && c !== "enlace") duelo.salir();
        setContra(c); setFin(null); setAnuncio(""); cargar(c);
    }

    function terminar(ganador: Ficha | null, rendido: Lado | null, p = partida) {
        const g = ganador === null ? null : ladoDe(ganador), res: Resultado = g === null ? "empate" : (contra === "enlace" ? g === duelo.yo : g === 0) ? "ganada" : "perdida";
        if (contra === "enlace") duelo.contar(res); else setCuenta(sumarResultado(almacen.current, "gato", claveDe(p, contra), res));
        const titulo = g === null ? "Empate" : v.gana(g), modo = p.modo === "clasico" ? "clásico" : "infinito";
        const detalle = rendido !== null ? (v.mio(rendido) ? "Te rendiste." : "Tu rival se rindió.")
            : g === null ? (p.modo === "clasico" ? "El tablero se llenó sin tres en línea." : "La misma posición se repitió tres veces.")
                : contra === "bot" ? `${g === 0 ? "Hiciste" : "Hizo"} tres en línea en ${NOMBRE_NIVEL[p.nivel]}, ${modo}.` : `${v.mio(g) ? "Hiciste" : "Hizo"} tres en línea con ${ganador}, en ${modo}.`;
        setFin({ titulo, detalle });
        return titulo;
    }

    /** Pone la ficha de quien tiene el turno; si la partida termina, la cuenta y abre el diálogo. */
    function hacer(e: EstadoGato, p: PartidaGato, i: number, mia = true) {
        const quien = e.turno;
        const sale = proximaEnDesaparecer(e, quien);
        const despues = jugar(e, i);
        const fin2 = resultado(despues), q = ladoDe(quien);
        let texto = `${v.hace(q, "Juegas", "juega", "juegan")} en ${lugar(i)}.`;
        if (sale !== null) texto += ` Desaparece ${v.mio(q) ? "tu" : "su"} ${quien} de ${lugar(sale)}.`;
        if (contra === "enlace" && mia) duelo.jugar(String(i));
        setPartida({ ...p, jugadas: [...p.jugadas, i] });
        if (fin2.fin) texto += ` ${terminar(fin2.ganador, null, p)}.`;
        setAnuncio(texto);
    }

    // Turno del bot: se le pide la jugada al Worker. Si algo cambia antes (deshacer, partida nueva), la respuesta se descarta.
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
        void pedirJugada<number>(canal, { posicion: estado, nivel: partida.nivel, limiteMs: canal ? LIMITE_MS : 0 }, { respaldo: respaldo(estado) })
            .then((c) => { if (vigente) hacer(estado, partida, legales(estado).includes(c) ? c : respaldo(estado)); });
        return () => { vigente = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- «hacer» nace en cada pintada; solo importan el turno y la partida
    }, [turnoBot, estado, partida]);

    const alJugar = (i: number) => {
        if (!miTurno || estado.casillas[i] !== null) return;
        hacer(estado, partida, i);
    };

    const alTecla = (e: KeyboardEvent<HTMLDivElement>) => {
        const n = moverEnRejilla(foco, e.key, 3, 3);
        if (n === null) return;
        e.preventDefault();
        setFoco(n);
        refTablero.current?.querySelectorAll<HTMLButtonElement>("button")[n]?.focus();
    };

    const empezar = (a: Ajustes, texto: string) => {
        setPartida(partidaDe(a));
        setFin(null);
        setAnuncio(texto);
    };
    // Si aún no jugaste, el cambio vale para esta partida; si no, para la siguiente.
    const cambiar = (cambio: Partial<Ajustes>) => {
        const nuevos = { ...ajustes, ...cambio };
        setAjustes(nuevos);
        if (contra !== "enlace" && (contra === "duo" ? partida.jugadas.length : propias) === 0 && !r.fin) empezar(nuevos, "");
    };
    const distintos = contra === "enlace" ? !!duelo.comun && ajustes.modo !== partida.modo : ajustes.modo !== partida.modo || ajustes.nivel !== partida.nivel || (ajustes.empieza === "persona") !== (partida.primero === PERSONA);

    const puedeDeshacer = listo && !turnoBot && !r.fin && (contra === "duo" ? partida.jugadas.length > 0 : propias > 0);
    const otraVez = () => {
        // De a dos se turnan para partir.
        const a: Ajustes = contra === "duo" && r.fin ? { ...ajustes, empieza: partida.primero === PERSONA ? "bot" : "persona" } : ajustes;
        setAjustes(a); empezar(a, "Partida nueva.");
    };
    const sale = { X: proximaEnDesaparecer(estado, "X"), O: proximaEnDesaparecer(estado, "O") };
    const linea = r.fin && r.linea ? r.linea : null;
    const centro = (i: number) => [(i % 3) * 100 + 50, Math.floor(i / 3) * 100 + 50];

    const tablero = (
        <div
            ref={refTablero}
            className="gt"
            role="grid"
            aria-label="Tablero del gato"
            data-turno={turnoBot ? "bot" : miTurno ? "persona" : undefined}
            onKeyDown={alTecla}
        >
            <svg className="gt-rejilla" viewBox="0 0 300 300" aria-hidden="true" focusable="false">
                <path d="M100 8v284M200 8v284M8 100h284M8 200h284" />
            </svg>
            {[0, 1, 2].map((f) => (
                <div role="row" className="gt-fila" key={f}>
                    {[0, 1, 2].map((c) => {
                        const i = f * 3 + c;
                        const f1 = estado.casillas[i];
                        return (
                            <div role="gridcell" className="gt-celda" key={c}>
                                <button
                                    type="button"
                                    className="gt-casilla"
                                    tabIndex={i === foco ? 0 : -1}
                                    aria-label={nombreCasilla(estado, i, contra, yo)}
                                    aria-disabled={f1 !== null || undefined}
                                    data-sale={(f1 && sale[f1] === i) || undefined}
                                    onFocus={() => setFoco(i)}
                                    onClick={() => alJugar(i)}
                                >
                                    {f1 ? <Pieza f={f1} /> : <span className="gt-fantasma" aria-hidden="true"><Pieza f={estado.turno} /></span>}
                                </button>
                            </div>
                        );
                    })}
                </div>
            ))}
            {linea && (
                <svg className="gt-ganadora" viewBox="0 0 300 300" aria-hidden="true" focusable="false" data-de={r.fin && r.ganador === PERSONA ? "persona" : "bot"}>
                    {(() => {
                        const [x1, y1] = centro(linea[0]), [x2, y2] = centro(linea[2]);
                        const dx = Math.sign(x2 - x1) * 34, dy = Math.sign(y2 - y1) * 34;
                        return <line x1={x1 - dx} y1={y1 - dy} x2={x2 + dx} y2={y2 + dy} pathLength={1} />;
                    })()}
                </svg>
            )}
        </div>
    );

    const turno = ladoDe(estado.turno), rendido = contra === "enlace" ? duelo.rendido : null;
    const estadoTexto = rendido !== null ? `${v.gana(rendido === 0 ? 1 : 0)}.`
        : r.fin ? (r.ganador ? `${v.gana(ladoDe(r.ganador))}.` : "Empate.")
            : `${v.turno(turno)}${v.mio(turno) || contra === "duo" ? ` ${contra === "duo" ? "Va con" : "Juegas con"} ${estado.turno}.` : ""}`;

    return (
        <Partida
            juego="Gato"
            enVentana={enVentana}
            contra={contra}
            alContra={pasarA}
            duelo={duelo}
            termino={r.fin}
            rotulos={["Jugador 1 (X)", "Jugador 2 (O)"]}
            tablero={tablero}
            refTablero={refTablero}
            niveles={NIVELES}
            nivel={ajustes.nivel}
            alNivel={(v) => cambiar({ nivel: v as NivelGato })}
            empieza={ajustes.empieza}
            alEmpieza={(v) => cambiar({ empieza: v })}
            ajustes={<Segmentos nombre="Modo" opciones={MODOS} valor={ajustes.modo} alCambiar={(m) => cambiar({ modo: m })} />}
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
                if (distintos && !jugadas.some((_, k) => (k % 2 === 0) === (partida.primero === PERSONA))) {
                    empezar(ajustes, "Deshiciste tu última jugada y la del bot. Desde aquí valen los ajustes nuevos.");
                    return;
                }
                setPartida({ ...partida, jugadas });
                setAnuncio("Deshiciste tu última jugada y la del bot.");
            }}
            alNueva={otraVez}
            fin={fin}
            alJugarOtra={otraVez}
            avisoAjustes={distintos && !duelo.visita && (contra !== "bot" || propias > 0 || r.fin) ? "Los cambios se aplican en la partida siguiente." : undefined}
        />
    );
}
