"use client";

import { useEffect, useId, useRef, type ReactNode, type RefObject } from "react";
import type { Cuenta } from "./marcador";
import "./partida.css";

/**
 * El armazón de una partida contra el bot, igual en los tres juegos propios: el tablero y, al lado en contenedores
 * anchos o debajo en los angostos, el estado, «Partida nueva» y «Deshacer», el nivel, quién empieza y el marcador
 * del nivel. Cada jugada se anuncia en una región aria-live; el fin de la partida, en un <dialog> nativo.
 */
export interface Opcion<V extends string> { valor: V; nombre: string }

export interface PropsPartida {
    /** Nombre del juego, para nombrar el diálogo y los grupos. */
    juego: string;
    enVentana?: boolean;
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
    /** La línea de estado visible: de quién es el turno, si el bot piensa, el resultado. */
    estado: string;
    /** Lo que se anuncia a los lectores de pantalla (la última jugada). */
    anuncio: string;
    pensando: boolean;
    puedeDeshacer: boolean;
    alDeshacer(): void;
    alNueva(): void;
    fin: { titulo: string; detalle: string } | null;
    alJugarOtra(): void;
    /** Avisa que los ajustes se aplican en la partida siguiente (cuando se cambian a media partida). */
    avisoAjustes?: string;
}

export function Segmentos<V extends string>({ nombre, opciones, valor, alCambiar }: { nombre: string; opciones: Opcion<V>[]; valor: V; alCambiar(v: V): void }) {
    const grupo = useId();
    return (
        <fieldset className="pt-grupo">
            <legend>{nombre}</legend>
            <div className="pt-segmentos">
                {opciones.map((o) => (
                    <label key={o.valor}>
                        <input type="radio" name={grupo} value={o.valor} checked={valor === o.valor} onChange={() => alCambiar(o.valor)} />
                        <span>{o.nombre}</span>
                    </label>
                ))}
            </div>
        </fieldset>
    );
}

const QUIEN: Opcion<"persona" | "bot">[] = [{ valor: "persona", nombre: "Tú" }, { valor: "bot", nombre: "El bot" }];

/**
 * Al empezar a jugar en una página, la baja hasta dejar el tablero entero a la vista (en una ventana del escritorio no:
 * la ventana ya es el juego). Si ya se ve entero, no se mueve.
 */
export function mostrarJuego(desde: Element | null | undefined) {
    const pt = desde?.closest<HTMLElement>(".pt");
    const t = pt?.querySelector(".pt-tablero")?.getBoundingClientRect();
    if (!pt || !t || pt.dataset.ventana !== undefined) return;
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

    return (
        <div ref={raiz} className="pt" data-ventana={p.enVentana || undefined} data-pensando={p.pensando || undefined}>
            <div className="pt-cuerpo">
                <div className="pt-tablero">{p.tablero}</div>
                <div className="pt-panel">
                    <p className="pt-estado">{p.estado}</p>
                    <p className="pt-anuncio" aria-live="polite" aria-atomic="true">{p.anuncio}</p>
                    <div className="pt-botones">
                        <button type="button" className="boton lleno" onClick={(e) => { p.alNueva(); mostrarJuego(e.currentTarget); }}>Partida nueva</button>
                        <button type="button" className="boton" onClick={p.alDeshacer} disabled={!p.puedeDeshacer}>Deshacer</button>
                        {p.acciones}
                    </div>
                    <dl className="pt-marcador" aria-label={`Marcador en este nivel`}>
                        <div><dt>Ganadas</dt><dd>{p.cuenta.ganadas}</dd></div>
                        <div><dt>Perdidas</dt><dd>{p.cuenta.perdidas}</dd></div>
                        <div><dt>Empates</dt><dd>{p.cuenta.empates}</dd></div>
                    </dl>
                    <Segmentos nombre="Nivel del bot" opciones={p.niveles} valor={p.nivel} alCambiar={p.alNivel} />
                    {p.ajustes}
                    <Segmentos nombre="Empieza" opciones={QUIEN} valor={p.empieza} alCambiar={p.alEmpieza} />
                    {p.avisoAjustes && <p className="pt-nota">{p.avisoAjustes}</p>}
                    {p.pie}
                </div>
            </div>
            <dialog ref={dialogo} className="pt-fin" aria-labelledby={idTitulo} onClose={alCerrar}>
                <h1 id={idTitulo}>{p.fin?.titulo}</h1>
                <p>{p.fin?.detalle}</p>
                <form method="dialog" className="pt-fin-botones">
                    <button type="submit" className="boton lleno" autoFocus onClick={p.alJugarOtra}>Jugar otra</button>
                    <button type="submit" className="boton">Ver el tablero</button>
                </form>
            </dialog>
        </div>
    );
}
