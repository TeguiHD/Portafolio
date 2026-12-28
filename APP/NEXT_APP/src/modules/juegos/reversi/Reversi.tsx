"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Partida, type Opcion } from "../comun/Partida";
import { pedirJugada } from "../comun/bot";
import { voz, type Comun, type Contra, type Lado } from "../comun/duelo";
import { almacenSeguro, guardarEstado, leerEstado, leerMarcador, sumarResultado, type Almacen, type Cuenta, type Resultado } from "../comun/marcador";
import { moverEnRejilla } from "../comun/rejilla";
import { codigoInvitado, useDuelo } from "../comun/useDuelo";
import type { PropsEscena } from "../registro";
import { aplicar, debePasar, esPartidaReversi, jugadas, PASAR, reconstruir, resultado, volteos, type NivelReversi } from "./motor";
import "./reversi.css";

/**
 * Reversi contra el bot, de a dos o por enlace. Las negras siempre salen: quien empieza lleva las negras. Las fichas propias van en el acento y
 * las del bot en el tono cálido, como en Cuatro en línea. Las casillas donde se puede jugar llevan un punto; al jugar,
 * las fichas encerradas se dan vuelta en cadena desde la casilla jugada. Sin jugadas, se pasa solo.
 */
const LIMITE_MS = 1700;
const NIVELES: Opcion<NivelReversi>[] = [{ valor: "facil", nombre: "Fácil" }, { valor: "medio", nombre: "Medio" }, { valor: "dificil", nombre: "Difícil" }];
const NOMBRE_NIVEL: Record<NivelReversi, string> = { facil: "Fácil", medio: "Medio", dificil: "Difícil" };

interface Ajustes { nivel: NivelReversi; empieza: "persona" | "bot" }
interface PartidaReversi { nivel: NivelReversi; persona: 1 | 2; jugadas: number[] }
interface Guardado { v: 1; partida: PartidaReversi; ajustes: Ajustes }

const INICIALES: Ajustes = { nivel: "medio", empieza: "persona" };
const VACIA: Cuenta = { ganadas: 0, perdidas: 0, empates: 0 };
const partidaDe = (a: Ajustes): PartidaReversi => ({ nivel: a.nivel, persona: a.empieza === "persona" ? 1 : 2, jugadas: [] });
const esNivel = (x: unknown): x is NivelReversi => x === "facil" || x === "medio" || x === "dificil";
function esGuardado(x: unknown): x is Guardado {
    if (typeof x !== "object" || x === null) return false;
    const { v, partida: p, ajustes: a } = x as { v?: unknown; partida?: Record<string, unknown>; ajustes?: Record<string, unknown> };
    if (v !== 1 || typeof p !== "object" || typeof a !== "object" || !p || !a) return false;
    if (!esNivel(a.nivel) || (a.empieza !== "persona" && a.empieza !== "bot") || !esNivel(p.nivel) || (p.persona !== 1 && p.persona !== 2)) return false;
    return esPartidaReversi(p.jugadas);
}

const claveDe = (p: PartidaReversi, contra: Contra) => (contra === "duo" ? "duo" : p.nivel);
/** La partida por enlace, como la entiende este juego: quien abre lleva las negras. `persona` es el color del puesto 0. */
const deEnlace = (c: Comun, nivel: NivelReversi): PartidaReversi => ({ nivel, persona: c.abre === 0 ? 1 : 2, jugadas: c.jugadas.map(Number) });
const vale = (c: Comun) => !c.modo && c.jugadas.every((j) => /^(-1|\d{1,2})$/.test(j)) && esPartidaReversi(c.jugadas.map(Number));
const inicial = (t: string) => t[0]!.toUpperCase() + t.slice(1);
const nombre = (i: number) => `${String.fromCharCode(97 + (i & 7))}${8 - (i >> 3)}`;
const fichas = (n: number) => (n === 1 ? "1 ficha" : `${n} fichas`);

function crearWorker(): Worker | null {
    try { return new Worker(new URL("./bot.worker.ts", import.meta.url), { type: "module" }); } catch { return null; }
}

export function Reversi({ enVentana }: PropsEscena) {
    const [ajustes, setAjustes] = useState<Ajustes>(INICIALES);
    const [partida, setPartida] = useState<PartidaReversi>(() => partidaDe(INICIALES));
    const [listo, setListo] = useState(false);
    const [cuenta, setCuenta] = useState<Cuenta>(VACIA);
    const [anuncio, setAnuncio] = useState("");
    const [fin, setFin] = useState<{ titulo: string; detalle: string } | null>(null);
    const [foco, setFoco] = useState(19);
    const almacen = useRef<Almacen | null>(null);
    const worker = useRef<Worker | null>(null);
    const sinWorker = useRef(false);
    const refTablero = useRef<HTMLDivElement>(null);
    const [contra, setContra] = useState<Contra>("bot");

    const persona = partida.persona, bot = persona === 1 ? 2 : 1;
    const estado = useMemo(() => reconstruir(partida.jugadas), [partida.jugadas]);
    const r = useMemo(() => resultado(estado), [estado]);
    const suyas = (n: 1 | 2) => (n === 1 ? r.negras : r.blancas);
    const ladoDe = (n: 1 | 2): Lado => (n === persona ? 0 : 1), turno = ladoDe(estado.turno), turnoBot = listo && contra === "bot" && !r.fin && turno === 1;
    const duelo = useDuelo({
        slug: "reversi", nombre: "Reversi", invita: "Te invito a jugar Reversi", contra, terminada: r.fin, vale,
        alPoner(c, ultima) {
            const p = deEnlace(c, ajustes.nivel);
            if (ultima) { hacer({ ...p, jugadas: p.jugadas.slice(0, -1) }, p.jugadas.at(-1)!, false); return; }
            setPartida(p); setFin(null); setAnuncio(c.jugadas.length ? "Partida recuperada." : "Partida nueva.");
        },
        alRendirse(q) { terminar(q === 0 ? 1 : 0, q); },
        alInvitar: () => pasarA("enlace"),
    });
    const yo: Lado = contra === "enlace" ? duelo.yo : 0, v = voz(contra, yo), parada = r.fin || (contra === "enlace" && (!duelo.comun || duelo.rendido !== null));
    const miTurno = listo && !parada && (contra === "duo" || turno === yo);
    const pasaPersona = miTurno && debePasar(estado);
    const legales = useMemo(() => new Set(miTurno ? jugadas(estado) : []), [miTurno, estado]);

    // La última jugada que no fue un paso, y lo que dio vuelta, para la marca y la animación en cadena.
    const ultima = useMemo(() => {
        for (let k = partida.jugadas.length - 1; k >= 0; k--) {
            const j = partida.jugadas[k];
            if (j === PASAR) continue;
            const antes = reconstruir(partida.jugadas.slice(0, k));
            return { casilla: j, volteadas: volteos(antes, j), n: k };
        }
        return null;
    }, [partida.jugadas]);
    const propias = useMemo(() => {
        let e = reconstruir([]), n = 0;
        for (const j of partida.jugadas) { if (j !== PASAR && e.turno === persona) n++; e = aplicar(e, j); }
        return n;
    }, [partida.jugadas, persona]);

    useEffect(() => {
        almacen.current = almacenSeguro();
        cargar(codigoInvitado() ? "enlace" : "bot");
        setListo(true);
        return () => { worker.current?.terminate(); worker.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al montar: lee lo guardado una vez.
    }, []);

    useEffect(() => { if (listo && contra !== "enlace") guardarEstado<Guardado>(almacen.current, "reversi", { v: 1, partida, ajustes }, contra === "duo" ? ":duo" : ""); }, [listo, partida, ajustes, contra]);

    const clave = claveDe(partida, contra);

    useEffect(() => {
        if (!listo) return;
        const leer = () => setCuenta(leerMarcador(almacen.current, "reversi", clave));
        leer();
        const alGuardar = (e: StorageEvent) => { if (e.key === "juegos:reversi:marcador") leer(); };
        addEventListener("storage", alGuardar);
        return () => removeEventListener("storage", alGuardar);
    }, [listo, clave]);

    /** La partida que quedó a medias en ese modo, o una nueva. */
    function cargar(c: Contra) {
        const g = c === "enlace" ? null : leerEstado(almacen.current, "reversi", esGuardado, c === "duo" ? ":duo" : ""), a = g?.ajustes ?? ajustes;
        if (g) setAjustes(a);
        setPartida(g && !resultado(reconstruir(g.partida.jugadas)).fin ? g.partida : partidaDe(a));
    }
    function pasarA(c: Contra) {
        if (contra === "enlace" && c !== "enlace") duelo.salir();
        setContra(c); setFin(null); setAnuncio(""); cargar(c);
    }

    /** `cuenta`: las fichas del puesto 0 y del 1. */
    function terminar(g: Lado | null, rendido: Lado | null, final: [number, number] = [0, 0], p = partida) {
        const mio: Lado = contra === "enlace" ? duelo.yo : 0, res: Resultado = g === null ? "empate" : g === mio ? "ganada" : "perdida";
        if (contra === "enlace") duelo.contar(res); else setCuenta(sumarResultado(almacen.current, "reversi", claveDe(p, contra), res));
        const titulo = g === null ? "Empate" : v.gana(g), cuentas = contra === "duo" && g !== null ? `${final[g]} a ${final[1 - g]}` : `${final[mio]} a ${final[1 - mio]}`;
        setFin({ titulo, detalle: rendido !== null ? (v.mio(rendido) ? "Te rendiste." : "Tu rival se rindió.") : `${cuentas}${contra === "bot" && res === "ganada" ? ` en ${NOMBRE_NIVEL[p.nivel]}` : ""}.` });
        return `${titulo}, ${cuentas}`;
    }

    function hacer(p: PartidaReversi, j: number, mia = true) {
        const antes = reconstruir(p.jugadas), quien: Lado = antes.turno === p.persona ? 0 : 1;
        const nueva = { ...p, jugadas: [...p.jugadas, j] };
        if (contra === "enlace" && mia) duelo.jugar(String(j));
        setPartida(nueva);
        let texto = j === PASAR
            ? (v.mio(quien) ? "No tienes jugadas: pasas el turno." : `${inicial(v.quien(quien))} no tiene jugadas y pasa.`)
            : `${v.hace(quien, "Juegas", "juega", "juegan")} ${nombre(j)} y da vuelta ${fichas(volteos(antes, j).length)}.`;
        const tras = reconstruir(nueva.jugadas), r2 = resultado(tras);
        if (r2.fin) texto += ` ${terminar(r2.ganador === null ? null : r2.ganador === p.persona ? 0 : 1, null, p.persona === 1 ? [r2.negras, r2.blancas] : [r2.blancas, r2.negras], p)}.`;
        else if (contra !== "duo" && !v.mio(quien) && debePasar(tras)) texto += " No tienes jugadas.";
        setAnuncio(texto);
    }

    // Sin jugadas propias, se pasa solo tras una pausa breve para que se alcance a leer.
    useEffect(() => {
        if (!pasaPersona) return;
        const t = setTimeout(() => hacer(partida, PASAR), 1100);
        return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- «hacer» nace en cada pintada; solo importan el turno y la partida
    }, [pasaPersona, partida]);

    useEffect(() => {
        if (!turnoBot) return;
        let vigente = true;
        const js = jugadas(estado);
        if (!js.length) {
            const t = setTimeout(() => { if (vigente) hacer(partida, PASAR); }, 700);
            return () => { vigente = false; clearTimeout(t); };
        }
        if (!worker.current && !sinWorker.current) {
            worker.current = crearWorker();
            if (!worker.current) sinWorker.current = true;
            worker.current?.addEventListener("error", () => { sinWorker.current = true; worker.current?.terminate(); worker.current = null; });
        }
        const canal = worker.current;
        void pedirJugada<number>(canal, { posicion: estado, nivel: partida.nivel, limiteMs: canal ? LIMITE_MS : 0 }, { respaldo: js[0] })
            .then((j) => { if (vigente) hacer(partida, js.includes(j) ? j : js[0]); });
        return () => { vigente = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- «hacer» nace en cada pintada; solo importan el turno y la partida
    }, [turnoBot, estado, partida]);

    const tocar = (i: number) => {
        if (!legales.has(i)) {
            if (miTurno && !estado.tablero[i]) setAnuncio(`En ${nombre(i)} no encierras ninguna ficha.`);
            return;
        }
        hacer(partida, i);
    };

    const alTecla = (e: KeyboardEvent<HTMLDivElement>) => {
        const n = moverEnRejilla(foco, e.key, 8, 8);
        if (n === null) return;
        e.preventDefault();
        setFoco(n);
        refTablero.current?.querySelector<HTMLButtonElement>(`[data-casilla="${n}"]`)?.focus();
    };

    const empezar = (a: Ajustes, t: string) => { setPartida(partidaDe(a)); setFin(null); setAnuncio(t); };
    const cambiar = (cambio: Partial<Ajustes>) => {
        const nuevos = { ...ajustes, ...cambio };
        setAjustes(nuevos);
        if (propias === 0 && !r.fin) empezar(nuevos, "");
    };
    const otraVez = () => {
        // De a dos se turnan para llevar las negras, que salen.
        const a: Ajustes = contra === "duo" && r.fin ? { ...ajustes, empieza: persona === 1 ? "bot" : "persona" } : ajustes;
        setAjustes(a); empezar(a, "Partida nueva.");
    };
    const distintos = contra === "bot" && (ajustes.nivel !== partida.nivel || (ajustes.empieza === "persona") !== (partida.persona === 1));
    const puedeDeshacer = listo && !turnoBot && !r.fin && (contra === "duo" ? partida.jugadas.length > 0 : propias > 0);
    const de = (n: number) => (n === persona ? "persona" : n === bot ? "bot" : undefined);

    const tablero = (
        <div ref={refTablero} className="rv" role="group" aria-label={contra === "duo" ? "Tablero de Reversi" : `Tablero de Reversi: llevas las ${(persona === 1) === (yo === 0) ? "negras, que salen" : "blancas"}`} data-turno={turnoBot ? "bot" : miTurno ? "persona" : undefined} onKeyDown={alTecla}>
            {estado.tablero.map((d, i) => {
                const vuelta = ultima?.volteadas.indexOf(i) ?? -1;
                const quien = de(d);
                const puede = legales.has(i);
                return (
                    <button
                        key={i}
                        type="button"
                        className="rv-casilla"
                        data-casilla={i}
                        tabIndex={i === foco ? 0 : -1}
                        aria-label={`${nombre(i)}, ${quien ? v.de(quien === "persona" ? 0 : 1, "tuya") : puede ? `libre, das vuelta ${fichas(volteos(estado, i).length)}` : "libre"}`}
                        data-puede={puede || undefined}
                        data-ultima={ultima?.casilla === i || undefined}
                        onFocus={() => setFoco(i)}
                        onClick={() => tocar(i)}
                    >
                        {quien && (
                            <span
                                key={vuelta >= 0 ? `v${ultima?.n}` : ultima?.casilla === i ? `p${ultima.n}` : "f"}
                                className="rv-ficha"
                                data-de={quien}
                                data-entra={(ultima?.casilla === i) || undefined}
                                data-vuelta={vuelta >= 0 || undefined}
                                style={vuelta >= 0 && ultima ? ({ "--d": Math.max(Math.abs((i >> 3) - (ultima.casilla >> 3)), Math.abs((i & 7) - (ultima.casilla & 7))) } as CSSProperties) : undefined}
                                aria-hidden="true"
                            />
                        )}
                    </button>
                );
            })}
        </div>
    );

    const rendido = contra === "enlace" ? duelo.rendido : null;
    const estadoTexto = rendido !== null ? `${v.gana(rendido === 0 ? 1 : 0)}.` : r.fin ? (r.ganador === null ? "Empate." : `${v.gana(ladoDe(r.ganador))}.`)
        : pasaPersona ? (contra === "duo" ? `${inicial(v.quien(turno))} no tiene jugadas: pasa.` : "No tienes jugadas: pasas.") : v.turno(turno);

    return (
        <Partida
            juego="Reversi"
            enVentana={enVentana}
            contra={contra}
            alContra={pasarA}
            duelo={duelo}
            termino={r.fin}
            tablero={tablero}
            refTablero={refTablero}
            niveles={NIVELES}
            nivel={ajustes.nivel}
            alNivel={(v) => cambiar({ nivel: v as NivelReversi })}
            empieza={ajustes.empieza}
            alEmpieza={(v) => cambiar({ empieza: v })}
            cuenta={cuenta}
            estado={estadoTexto}
            anuncio={anuncio}
            pensando={turnoBot || (contra === "enlace" && !parada && !miTurno)}
            puedeDeshacer={puedeDeshacer}
            alDeshacer={() => {
                if (!puedeDeshacer) return;
                if (contra === "duo") {
                    // La última ficha puesta; si después alguien pasó, ese paso también se deshace.
                    let k = partida.jugadas.length - 1; while (k > 0 && partida.jugadas[k] === PASAR) k--;
                    setPartida({ ...partida, jugadas: partida.jugadas.slice(0, k) }); setAnuncio("Se deshizo la última jugada."); return;
                }
                // Vuelve a antes de la última jugada propia (y deshace lo que el bot hizo después).
                let e = reconstruir([]), corte = 0;
                partida.jugadas.forEach((j, k) => { if (j !== PASAR && e.turno === persona) corte = k; e = aplicar(e, j); });
                const js = partida.jugadas.slice(0, corte);
                if (distintos && corte === 0) { empezar(ajustes, "Deshiciste tu jugada. Desde aquí valen los ajustes nuevos."); return; }
                setPartida({ ...partida, jugadas: js });
                setAnuncio("Deshiciste tu última jugada y lo que hizo el bot después.");
            }}
            alNueva={otraVez}
            fin={fin}
            alJugarOtra={otraVez}
            avisoAjustes={distintos && (propias > 0 || r.fin) ? "Los cambios se aplican en la partida siguiente." : undefined}
            pie={
                <>
                    <p className="rv-cuenta">
                        <span><i className="rv-ficha" data-de="persona" aria-hidden="true" /> {inicial(v.quien(0))}: {fichas(suyas(persona))}</span>
                        <span><i className="rv-ficha" data-de="bot" aria-hidden="true" /> {inicial(v.quien(1))}: {fichas(suyas(bot))}</span>
                    </p>
                    <p className="pt-nota">Juega donde encierres en línea recta fichas del otro lado entre la nueva y otra tuya: esas se dan vuelta. Los puntos marcan dónde se puede. Gana quien termina con más fichas.</p>
                </>
            }
        />
    );
}
