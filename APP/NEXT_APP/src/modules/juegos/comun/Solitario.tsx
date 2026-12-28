"use client";

import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { formatoTiempo } from "./marcador";
import { mostrarJuego, Segmentos, type Opcion } from "./Partida";
import { useFinALaVista } from "./useFinALaVista";
import { BarraJuego, BotonAgrandar, useInmersion } from "./inmersion";
import "./partida.css";

/**
 * El armazón de los juegos de un jugador (Buscaminas, Sudoku): el mismo de Partida, sin bot ni «quién empieza». El
 * marcador lo arma cada juego (tiempo, mejor tiempo, ganadas…); el fin se abre en un <dialog> nativo y cada acción se
 * anuncia en una región aria-live.
 */
export interface PropsSolitario {
    juego: string;
    enVentana?: boolean;
    tablero: ReactNode;
    refTablero: RefObject<HTMLElement | null>;
    niveles: Opcion<string>[];
    nivel: string;
    alNivel(v: string): void;
    /** Ajustes propios (modo bandera, aviso de repetidos), después del nivel. */
    ajustes?: ReactNode;
    /** Botones propios junto a «Partida nueva» (Deshacer, Pista). */
    acciones?: ReactNode;
    /** Qué hacer ahora, justo debajo del estado. */
    dice?: ReactNode;
    /** Lo que va antes del marcador (el teclado numérico del Sudoku). */
    antes?: ReactNode;
    pie?: ReactNode;
    marcador: { nombre: string; valor: ReactNode }[];
    estado: string;
    anuncio: string;
    alNueva(): void;
    /** `sigue` cambia lo que dice el botón del diálogo («Jugar otra»). */
    fin: { titulo: string; detalle: string; sigue?: string } | null;
    alJugarOtra(): void;
    /** Lo que dice el botón que empieza de nuevo, si no es «Partida nueva». Va sin relleno mientras se juega: lo que toca hacer está en el tablero, y ese botón borra lo que llevas. */
    nueva?: string;
    /** Tampoco se rellena al terminar: lo que sigue es otra cosa (la lección que viene). */
    nuevaSuave?: boolean;
    avisoAjustes?: string;
}

/**
 * El tiempo de la partida, que se actualiza solo (así el tablero no se vuelve a pintar cada segundo). `ms` es lo ya
 * jugado y `desde`, cuándo empezó el tramo actual (null si está detenido).
 */
export function Reloj({ ms, desde }: { ms: number; desde: number | null }) {
    const [ahora, setAhora] = useState(() => Date.now());
    useEffect(() => {
        if (desde === null) return;
        const t = setInterval(() => setAhora(Date.now()), 1000);
        return () => clearInterval(t);
    }, [desde]);
    const total = ms + (desde === null ? 0 : Math.max(0, ahora - desde));
    return <span className="pt-reloj">{formatoTiempo(total / 1000)}</span>;
}

export function Solitario(p: PropsSolitario) {
    const raiz = useRef<HTMLDivElement>(null);
    const dialogo = useRef<HTMLDialogElement>(null);
    const idTitulo = useId(), idDetalle = useId();
    const abierto = p.fin !== null;
    const { llena, entrar, salir, crecer } = useInmersion(raiz, p.enVentana);

    useFinALaVista(raiz, dialogo, abierto);

    const alCerrar = () => {
        const t = p.refTablero.current;
        if (t && !t.contains(document.activeElement)) t.querySelector<HTMLElement>('[tabindex="0"]')?.focus({ preventScroll: true });
    };

    return (
        <div ref={raiz} className="pt" data-ventana={p.enVentana || undefined}>
            <BarraJuego nombre={p.juego} llena={llena} alSalir={salir} />
            <div className="pt-cuerpo">
                <div className="pt-tablero">{p.tablero}</div>
                <div className="pt-panel">
                    <p className="pt-estado">{p.estado}</p>
                    <p className="pt-anuncio" aria-live="polite" aria-atomic="true">{p.anuncio}</p>
                    {p.dice}
                    <div className="pt-botones">
                        <button type="button" className={p.fin && !p.nuevaSuave ? "boton lleno" : "boton"} onClick={(e) => { p.alNueva(); if (!crecer()) mostrarJuego(e.currentTarget); }}>{p.nueva ?? "Partida nueva"}</button>
                        {p.acciones}
                        <BotonAgrandar llena={llena} enVentana={p.enVentana} alEntrar={entrar} />
                    </div>
                    {p.antes}
                    <dl className="pt-marcador" aria-label="Marcador en este nivel">
                        {p.marcador.map((m) => <div key={m.nombre}><dt>{m.nombre}</dt><dd>{m.valor}</dd></div>)}
                    </dl>
                    <Segmentos nombre="Nivel" opciones={p.niveles} valor={p.nivel} alCambiar={p.alNivel} />
                    {p.ajustes}
                    {p.avisoAjustes && <p className="pt-nota">{p.avisoAjustes}</p>}
                    {p.pie}
                </div>
            </div>
            <dialog ref={dialogo} className="pt-fin" aria-labelledby={idTitulo} aria-describedby={idDetalle} onClose={alCerrar}>
                <h2 id={idTitulo}>{p.fin?.titulo}</h2>
                <p id={idDetalle}>{p.fin?.detalle}</p>
                <form method="dialog" className="pt-fin-botones">
                    <button type="submit" className="boton lleno" autoFocus onClick={p.alJugarOtra}>{p.fin?.sigue ?? "Jugar otra"}</button>
                    <button type="submit" className="boton">Ver el tablero</button>
                </form>
            </dialog>
        </div>
    );
}
