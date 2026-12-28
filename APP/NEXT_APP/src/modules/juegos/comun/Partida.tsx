"use client";

import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import type { Contra } from "./duelo";
import { Invitacion, Previa, SALA } from "./Invitacion";
import type { Cuenta } from "./marcador";
import type { Duelo } from "./useDuelo";
import { BarraJuego, BotonAgrandar, useInmersion, vaLlena } from "./inmersion";
import { Glifo } from "./glifos";
import { Segmentos, type Opcion } from "./Segmentos";
import "./partida.css";

export { Segmentos, type Opcion };

/**
 * El armazón de una partida de tablero, igual en todos los juegos: el tablero y, al lado en contenedores anchos o debajo
 * en los angostos, el estado, «Partida nueva» y «Deshacer», contra quién se juega (el bot, alguien en el mismo equipo o
 * por enlace), los ajustes y el marcador. Cada jugada se anuncia en una región aria-live; el fin, en un <dialog> nativo.
 */
export interface PropsPartida {
    /** Nombre del juego, para nombrar el diálogo y los grupos. */
    juego: string;
    enVentana?: boolean;
    contra: Contra;
    alContra(c: Contra): void;
    /** La sala por enlace (useDuelo.ts). */
    duelo: Duelo;
    tablero: ReactNode;
    /** El tablero: al cerrar el diálogo de fin, el foco vuelve a su casilla activa. */
    refTablero: RefObject<HTMLElement | null>;
    niveles: Opcion<string>[];
    nivel: string;
    alNivel(v: string): void;
    empieza: "persona" | "bot";
    alEmpieza(v: "persona" | "bot"): void;
    /** Ajustes propios del juego (el modo del Gato), entre el nivel y quién empieza. */
    ajustes?: ReactNode;
    /** Botones propios del juego (Pista, Girar), junto a Deshacer. */
    acciones?: ReactNode;
    /** Lo que va al final del panel (la lista de jugadas del ajedrez). */
    pie?: ReactNode;
    cuenta: Cuenta;
    /** De quién es cada número del marcador cuando se juega de a dos. */
    rotulos?: [string, string];
    /** La línea de estado visible: de quién es el turno, si el bot piensa, el resultado. */
    estado: string;
    /** Lo que se anuncia a los lectores de pantalla (la última jugada). */
    anuncio: string;
    pensando: boolean;
    puedeDeshacer: boolean;
    alDeshacer(): void;
    alNueva(): void;
    /** La partida en curso ya terminó según las reglas. */
    termino: boolean;
    fin: { titulo: string; detalle: string } | null;
    alJugarOtra(): void;
    /** Avisa que los ajustes se aplican en la partida siguiente (cuando se cambian a media partida). */
    avisoAjustes?: string;
    /** Qué hacer ahora, debajo del estado. */
    dice?: ReactNode;
    /** Cada lado esconde lo suyo (Batalla naval): no se puede jugar de a dos en un equipo, ni deshacer, ni empatar. */
    aEscondidas?: boolean;
}

const CONTRA: Opcion<Contra>[] = [{ valor: "bot", nombre: "Contra el bot" }, { valor: "duo", nombre: "De a dos" }, { valor: "enlace", nombre: "Por enlace" }];
const QUIEN: Opcion<"persona" | "bot">[] = [{ valor: "persona", nombre: "Tú" }, { valor: "bot", nombre: "El bot" }];

/**
 * Al empezar a jugar en una página, la baja hasta dejar el tablero entero a la vista (en una ventana del escritorio no:
 * la ventana ya es el juego). Si ya se ve entero, no se mueve.
 */
export function mostrarJuego(desde: Element | null | undefined) {
    const pt = desde?.closest<HTMLElement>(".pt");
    const t = pt?.querySelector(".pt-tablero")?.getBoundingClientRect();
    if (!pt || !t || pt.dataset.ventana !== undefined || vaLlena(pt)) return;
    const arriba = parseFloat(getComputedStyle(pt).scrollMarginTop) || 0;
    if (t.top >= arriba && t.bottom <= innerHeight) return;
    const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
    pt.scrollIntoView({ block: "start", behavior: quieto ? "instant" : "smooth" });
}

/** Si se ve: con su ventana del escritorio minimizada (display: none), el elemento no tiene cajas. */
const seVe = (el: Element) => el.getClientRects().length > 0;

export function Partida(p: PropsPartida) {
    const raiz = useRef<HTMLDivElement>(null);
    const dialogo = useRef<HTMLDialogElement>(null);
    const idTitulo = useId();
    const abierto = p.fin !== null;
    const { llena, entrar, salir, crecer } = useInmersion(raiz, p.enVentana);
    const { duelo: d } = p, enlace = p.contra === "enlace", jugandose = enlace && d.comun !== null, terminada = p.termino || d.rendido !== null;
    const [seguro, setSeguro] = useState(false);

    // Por enlace, la partida que se abre crece en los dos equipos.
    const n = enlace ? d.comun?.n : undefined, agrandar = useRef(crecer);
    useEffect(() => { agrandar.current = crecer; }, [crecer]);
    useEffect(() => { setSeguro(false); if (n !== undefined && !agrandar.current()) mostrarJuego(raiz.current?.querySelector(".pt-tablero")); }, [n]);

    // El final se abre como diálogo modal, pero solo a la vista: abierto dentro de una ventana minimizada dejaría todo el
    // escritorio inerte detrás de un diálogo que no se ve. La partida ya quedó contada; el diálogo espera a que vuelva.
    useEffect(() => {
        const d = dialogo.current, r = raiz.current;
        if (!d || !r) return;
        if (!abierto) { if (d.open) d.close(); return; }
        if (d.open) return;
        if (seVe(r)) { d.showModal(); return; }
        const espera = new ResizeObserver(() => {
            if (!seVe(r)) return;
            espera.disconnect();
            if (!d.open) d.showModal();
        });
        espera.observe(r);
        return () => espera.disconnect();
    }, [abierto]);

    // Abierto desde el código, el diálogo devuelve el foco a donde estaba; si no estaba en el tablero, se lleva ahí.
    const alCerrar = () => {
        const t = p.refTablero.current;
        if (t && !t.contains(document.activeElement)) t.querySelector<HTMLElement>('[tabindex="0"]')?.focus({ preventScroll: true });
    };

    const textoRevancha = d.pedida ? "Revancha pedida" : d.visita ? "Pedir la revancha" : "La revancha", cuenta = enlace ? d.tanteo : p.cuenta;
    // Por enlace, primero lo que pasa con la sala; si está todo en orden, lo del tablero.
    const aviso = !enlace ? null
        : d.estado && d.estado !== "lista" ? SALA[d.estado]
            : jugandose ? (d.solo && !terminada ? "Tu rival perdió la conexión. La partida lo espera." : null)
                : !d.red ? (d.invitado ? "Te invitaron a jugar" : "Invita o entra con un código") : d.visita ? "Adentro. Falta que empiece quien creó la sala" : d.estan.length > 1 ? "Ya pueden empezar" : "Comparte el enlace y espera a que llegue";

    return (
        <div ref={raiz} className="pt" data-ventana={p.enVentana || undefined} data-pensando={p.pensando || undefined} data-contra={p.contra}>
            <BarraJuego nombre={p.juego} llena={llena} alSalir={salir} />
            <div className="pt-cuerpo">
                <div className="pt-tablero">
                    {/* Mientras se arma la sala el tablero se ve, pero no se toca. */}
                    <div className="pt-mesa" inert={enlace && !jugandose}>{p.tablero}</div>
                    {enlace && !jugandose ? (
                        <div className="pt-encima">
                            <Previa estado={d.estado} invitado={d.invitado ? d.codigo : null} yo={d.red?.yo ?? 0} estan={d.estan} max={2} alEntrar={d.entrar} alCompartir={d.compartir.compartir} copiado={d.compartir.copiado} alEmpezar={d.abrir} />
                        </div>
                    ) : null}
                </div>
                <div className="pt-panel">
                    <p className="pt-estado">{aviso ?? p.estado}</p>
                    <p className="pt-anuncio" aria-live="polite" aria-atomic="true">{p.anuncio}</p>
                    {p.dice && (!enlace || jugandose) ? p.dice : null}
                    <div className="pt-botones">
                        {!enlace ? (
                            <>
                                <button type="button" className={p.aEscondidas && !p.termino ? "boton" : "boton lleno"} onClick={(e) => { p.alNueva(); if (!crecer()) mostrarJuego(e.currentTarget); }}>Partida nueva</button>
                                {p.aEscondidas ? null : <button type="button" className="boton" onClick={p.alDeshacer} disabled={!p.puedeDeshacer}><Glifo de="deshacer" lado={19} />Deshacer</button>}
                            </>
                        ) : !jugandose ? null : terminada ? (
                            <button type="button" className="boton lleno" onClick={d.revancha} disabled={d.pedida || d.solo}>{textoRevancha}</button>
                        ) : seguro ? (
                            <>
                                <button type="button" className="boton lleno" autoFocus onClick={() => setSeguro(false)}>Seguir jugando</button>
                                <button type="button" className="boton" onClick={() => { setSeguro(false); d.rendirse(); }}>Sí, me rindo</button>
                            </>
                        ) : <button type="button" className="boton" onClick={() => setSeguro(true)}><Glifo de="bandera" lado={19} />Rendirse</button>}
                        {p.acciones}
                        <BotonAgrandar llena={llena} enVentana={p.enVentana} alEntrar={entrar} />
                    </div>
                    <Segmentos nombre="Cómo jugar" opciones={p.aEscondidas ? CONTRA.filter((c) => c.valor !== "duo") : CONTRA} valor={p.contra} alCambiar={p.alContra} />
                    {enlace ? (
                        <Invitacion yo={d.red?.yo ?? 0} estan={d.estan} max={2} compartir={d.compartir} tactil={d.tactil} estado={d.estado} codigo={d.codigo} visita={d.visita} invitado={d.invitado} alEntrar={d.entrar} alSalir={d.salir}>
                            <p className="pt-nota">La primera partida la abre quien creó la sala; después se turnan.</p>
                        </Invitacion>
                    ) : null}
                    {!enlace || jugandose ? (
                        <dl className="pt-marcador" aria-label={p.contra === "bot" ? "Marcador en este nivel" : enlace ? "Marcador de esta sala" : "Marcador de a dos"}>
                            <div><dt>{p.contra === "duo" ? p.rotulos?.[0] ?? "Jugador 1" : "Ganadas"}</dt><dd>{cuenta.ganadas}</dd></div>
                            <div><dt>{p.contra === "duo" ? p.rotulos?.[1] ?? "Jugador 2" : "Perdidas"}</dt><dd>{cuenta.perdidas}</dd></div>
                            {p.aEscondidas ? null : <div><dt>Empates</dt><dd>{cuenta.empates}</dd></div>}
                        </dl>
                    ) : null}
                    {p.contra === "bot" ? <Segmentos nombre="Nivel del bot" opciones={p.niveles} valor={p.nivel} alCambiar={p.alNivel} /> : null}
                    {enlace && d.visita ? null : p.ajustes}
                    {p.contra === "bot" ? <Segmentos nombre="Empieza" opciones={QUIEN} valor={p.empieza} alCambiar={p.alEmpieza} /> : null}
                    {p.avisoAjustes && <p className="pt-nota">{p.avisoAjustes}</p>}
                    {p.pie}
                </div>
            </div>
            <dialog ref={dialogo} className="pt-fin" aria-labelledby={idTitulo} onClose={alCerrar}>
                <h2 id={idTitulo}>{p.fin?.titulo}</h2>
                <p>{p.fin?.detalle}</p>
                <form method="dialog" className="pt-fin-botones">
                    {enlace
                        ? <button type="submit" className="boton lleno" autoFocus onClick={d.revancha} disabled={d.pedida || d.solo}>{textoRevancha}</button>
                        : <button type="submit" className="boton lleno" autoFocus onClick={p.alJugarOtra}>Jugar otra</button>}
                    {p.contra === "bot" ? <button type="submit" className="boton" onClick={() => p.alContra("enlace")}>Invitar a alguien</button> : null}
                    <button type="submit" className="boton">Ver el tablero</button>
                </form>
            </dialog>
        </div>
    );
}
