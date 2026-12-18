"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Partida, type Opcion } from "../comun/Partida";
import { pedirJugada } from "../comun/bot";
import { almacenSeguro, guardarEstado, leerEstado, leerMarcador, sumarResultado, type Almacen, type Cuenta, type Resultado } from "../comun/marcador";
import { moverEnRejilla } from "../comun/rejilla";
import type { PropsEscena } from "../registro";
import { aplicar, debePasar, esPartidaReversi, jugadas, PASAR, reconstruir, resultado, volteos, type NivelReversi } from "./motor";
import "./reversi.css";

/**
 * Reversi contra el bot. Las negras siempre salen: quien empieza lleva las negras. Las fichas propias van en el acento y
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

    const persona = partida.persona, bot = persona === 1 ? 2 : 1;
    const estado = useMemo(() => reconstruir(partida.jugadas), [partida.jugadas]);
    const r = useMemo(() => resultado(estado), [estado]);
    const suyas = (n: 1 | 2) => (n === 1 ? r.negras : r.blancas);
    const turnoBot = listo && !r.fin && estado.turno === bot;
    const pasaPersona = listo && !r.fin && estado.turno === persona && debePasar(estado);
    const legales = useMemo(() => new Set(listo && !r.fin && estado.turno === persona ? jugadas(estado) : []), [listo, r.fin, estado, persona]);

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
        const a = almacenSeguro();
        almacen.current = a;
        const g = leerEstado(a, "reversi", esGuardado);
        if (g) {
            setAjustes(g.ajustes);
            setPartida(resultado(reconstruir(g.partida.jugadas)).fin ? partidaDe(g.ajustes) : g.partida);
        }
        setListo(true);
        return () => { worker.current?.terminate(); worker.current = null; };
    }, []);

    useEffect(() => { if (listo) guardarEstado<Guardado>(almacen.current, "reversi", { v: 1, partida, ajustes }); }, [listo, partida, ajustes]);

    useEffect(() => {
        if (!listo) return;
        const leer = () => setCuenta(leerMarcador(almacen.current, "reversi", partida.nivel));
        leer();
        const alGuardar = (e: StorageEvent) => { if (e.key === "juegos:reversi:marcador") leer(); };
        addEventListener("storage", alGuardar);
        return () => removeEventListener("storage", alGuardar);
    }, [listo, partida.nivel]);

    function hacer(p: PartidaReversi, j: number) {
        const antes = reconstruir(p.jugadas), quien = antes.turno;
        const nueva = { ...p, jugadas: [...p.jugadas, j] };
        setPartida(nueva);
        const esPersona = quien === p.persona;
        let texto = j === PASAR
            ? (esPersona ? "No tienes jugadas: pasas el turno." : "El bot no tiene jugadas y pasa.")
            : `${esPersona ? "Juegas" : "El bot juega"} ${nombre(j)} y da vuelta ${fichas(volteos(antes, j).length)}.`;
        const tras = reconstruir(nueva.jugadas), r2 = resultado(tras);
        if (r2.fin) {
            const mias = p.persona === 1 ? r2.negras : r2.blancas, delBot = p.persona === 1 ? r2.blancas : r2.negras;
            const res: Resultado = r2.ganador === null ? "empate" : r2.ganador === p.persona ? "ganada" : "perdida";
            setCuenta(sumarResultado(almacen.current, "reversi", p.nivel, res));
            const titulo = res === "ganada" ? "Ganaste" : res === "perdida" ? "Ganó el bot" : "Empate";
            setFin({ titulo, detalle: `${mias} a ${delBot}${res === "ganada" ? ` en ${NOMBRE_NIVEL[p.nivel]}` : ""}.` });
            texto += ` ${titulo}, ${mias} a ${delBot}.`;
        } else if (!esPersona && debePasar(tras)) texto += " No tienes jugadas.";
        setAnuncio(texto);
    }

    // Sin jugadas propias, se pasa solo tras una pausa breve para que se alcance a leer.
    useEffect(() => {
        if (!pasaPersona) return;
        const t = setTimeout(() => hacer(partida, PASAR), 1100);
        return () => clearTimeout(t);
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
    }, [turnoBot, estado, partida]);

    const tocar = (i: number) => {
        if (!legales.has(i)) {
            if (listo && !r.fin && !turnoBot && !estado.tablero[i]) setAnuncio(`En ${nombre(i)} no encierras ninguna ficha.`);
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
    const distintos = ajustes.nivel !== partida.nivel || (ajustes.empieza === "persona") !== (partida.persona === 1);
    const puedeDeshacer = listo && !turnoBot && !r.fin && propias > 0;
    const de = (n: number) => (n === persona ? "persona" : n === bot ? "bot" : undefined);

    const tablero = (
        <div ref={refTablero} className="rv" role="group" aria-label={`Tablero de Reversi: llevas las ${persona === 1 ? "negras, que salen" : "blancas"}`} data-turno={!listo || r.fin ? undefined : turnoBot ? "bot" : "persona"} onKeyDown={alTecla}>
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
                        aria-label={`${nombre(i)}, ${quien === "persona" ? "tuya" : quien === "bot" ? "del bot" : puede ? `libre, das vuelta ${fichas(volteos(estado, i).length)}` : "libre"}`}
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

    const estadoTexto = r.fin ? (r.ganador === null ? "Empate." : r.ganador === persona ? "Ganaste." : "Ganó el bot.")
        : turnoBot ? "El bot está pensando" : pasaPersona ? "No tienes jugadas: pasas." : "Te toca.";

    return (
        <Partida
            juego="Reversi"
            enVentana={enVentana}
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
            pensando={turnoBot}
            puedeDeshacer={puedeDeshacer}
            alDeshacer={() => {
                if (!puedeDeshacer) return;
                // Vuelve a antes de la última jugada propia (y deshace lo que el bot hizo después).
                let e = reconstruir([]), corte = 0;
                partida.jugadas.forEach((j, k) => { if (j !== PASAR && e.turno === persona) corte = k; e = aplicar(e, j); });
                const js = partida.jugadas.slice(0, corte);
                if (distintos && corte === 0) { empezar(ajustes, "Deshiciste tu jugada. Desde aquí valen los ajustes nuevos."); return; }
                setPartida({ ...partida, jugadas: js });
                setAnuncio("Deshiciste tu última jugada y lo que hizo el bot después.");
            }}
            alNueva={() => empezar(ajustes, "Partida nueva.")}
            fin={fin}
            alJugarOtra={() => empezar(ajustes, "Partida nueva.")}
            avisoAjustes={distintos && (propias > 0 || r.fin) ? "Los cambios se aplican en la partida siguiente." : undefined}
            pie={
                <>
                    <p className="rv-cuenta">
                        <span><i className="rv-ficha" data-de="persona" aria-hidden="true" /> Tú: {fichas(suyas(persona))}</span>
                        <span><i className="rv-ficha" data-de="bot" aria-hidden="true" /> El bot: {fichas(suyas(bot))}</span>
                    </p>
                    <p className="pt-nota">Juega donde encierres en línea recta fichas del bot entre la nueva y otra tuya: esas se dan vuelta. Los puntos marcan dónde se puede. Gana quien termina con más fichas.</p>
                </>
            }
        />
    );
}
