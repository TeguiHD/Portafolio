"use client";

import { Chess, type Color, type Move, type Piece, type PieceSymbol, type Square } from "chess.js";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as EventoPuntero } from "react";
import { voz, type Comun, type Contra, type Lado } from "../comun/duelo";
import { mostrarJuego, Partida, type Opcion } from "../comun/Partida";
import { almacenSeguro, guardarEstado, leerEstado, leerMarcador, sumarResultado, type Almacen, type Cuenta, type Resultado } from "../comun/marcador";
import { moverEnRejilla } from "../comun/rejilla";
import { codigoInvitado, useDuelo } from "../comun/useDuelo";
import type { PropsEscena } from "../registro";
import { crearMotor, PESO_MOTOR_MB, RUTA_MOTOR, type Motor } from "./motor";
import type { NivelAjedrez } from "./niveles";
import { PIEZAS, type CodigoPieza } from "./piezas";
import "./ajedrez.css";

/**
 * Ajedrez contra Stockfish, de a dos o por enlace. Las reglas las lleva chess.js; el motor corre en un Worker (./motor.ts) que se baja recién
 * al pulsar «Empezar», o solo si hay una partida guardada a medias. La partida es la lista de jugadas en UCI: se guarda
 * así y se valida repitiéndola.
 *
 * Se juega con clic o toque (la pieza y después la casilla), arrastrando la pieza, o con el teclado: la grilla de 8 × 8
 * se recorre con las flechas, Enter o Espacio elige y mueve, Escape cancela.
 */
const NIVELES: Opcion<NivelAjedrez>[] = [
    { valor: "principiante", nombre: "Principiante" },
    { valor: "aficionado", nombre: "Aficionado" },
    { valor: "club", nombre: "Club" },
    { valor: "experto", nombre: "Experto" },
    { valor: "maestro", nombre: "Maestro" },
];
const NOMBRE_NIVEL = Object.fromEntries(NIVELES.map((n) => [n.valor, n.nombre])) as Record<NivelAjedrez, string>;
const PAUSA_MS = 350;
const ARCHIVOS = "abcdefgh";
const UCI = /^([a-h][1-8])([a-h][1-8])([qrbn])?$/;
const CODIGOS = Object.keys(PIEZAS) as CodigoPieza[];
const CORONAR: { t: PieceSymbol; nombre: string }[] = [{ t: "q", nombre: "Dama" }, { t: "r", nombre: "Torre" }, { t: "b", nombre: "Alfil" }, { t: "n", nombre: "Caballo" }];

const NOMBRE: Record<PieceSymbol, [string, "m" | "f"]> = { k: ["rey", "m"], q: ["dama", "f"], r: ["torre", "f"], b: ["alfil", "m"], n: ["caballo", "m"], p: ["peón", "m"] };
const conColor = (p: Piece) => {
    const [n, g] = NOMBRE[p.type];
    return `${n} ${p.color === "w" ? (g === "f" ? "blanca" : "blanco") : (g === "f" ? "negra" : "negro")}`;
};
/** La notación en español: R rey, D dama, T torre, A alfil, C caballo (las columnas van en minúscula y no cambian). */
const LETRA: Record<string, string> = { K: "R", Q: "D", R: "T", B: "A", N: "C" };
const sanEs = (san: string) => san.replace(/[KQRBN]/g, (c) => LETRA[c]);

/** Una jugada en palabras, para anunciarla: «caballo de g1 a f3, captura peón». */
function enPalabras(m: Move): string {
    if (m.isKingsideCastle()) return "enroque corto";
    if (m.isQueensideCastle()) return "enroque largo";
    let t = `${NOMBRE[m.piece][0]} de ${m.from} a ${m.to}`;
    if (m.captured) t += `, captura ${NOMBRE[m.captured][0]}`;
    if (m.promotion) t += `, corona ${NOMBRE[m.promotion][0]}`;
    return t;
}

interface Ajustes { nivel: NivelAjedrez; empieza: "persona" | "bot" }
/** color: con qué juega la persona (o quien creó la sala). */
interface PartidaAjedrez { nivel: NivelAjedrez; color: Color; jugadas: string[] }
/** motor: la persona ya pidió el motor; si al recargar le toca al bot, sigue solo. */
interface Guardado { v: 1; partida: PartidaAjedrez; ajustes: Ajustes; motor?: boolean }
type EstadoMotor = { tipo: "apagado" } | { tipo: "cargando" } | { tipo: "listo" } | { tipo: "error"; mensaje: string };

const INICIALES: Ajustes = { nivel: "principiante", empieza: "persona" };
const VACIA: Cuenta = { ganadas: 0, perdidas: 0, empates: 0 };
const partidaDe = (a: Ajustes): PartidaAjedrez => ({ nivel: a.nivel, color: a.empieza === "persona" ? "w" : "b", jugadas: [] });

function reproducir(jugadas: string[]) {
    const c = new Chess();
    const hechas: Move[] = [];
    for (const u of jugadas) {
        const x = typeof u === "string" ? UCI.exec(u) : null;
        if (!x) throw new Error(`Jugada inválida: ${u}`);
        // chess.js deja seguir tras unas tablas (el mate y el ahogado ya no tienen jugadas): una partida terminada no sigue.
        if (c.isInsufficientMaterial() || c.isThreefoldRepetition() || c.isDrawByFiftyMoves()) throw new Error("La partida ya había terminado");
        hechas.push(c.move(x[3] ? { from: x[1], to: x[2], promotion: x[3] } : { from: x[1], to: x[2] }));
    }
    return { c, hechas };
}

type Fin = { tipo: "mate"; ganador: Color } | { tipo: "tablas"; motivo: string } | null;
function finDe(c: Chess): Fin {
    if (c.isCheckmate()) return { tipo: "mate", ganador: c.turn() === "w" ? "b" : "w" };
    if (c.isStalemate()) return { tipo: "tablas", motivo: "Ahogado: quien mueve no está en jaque y no tiene jugadas." };
    if (c.isInsufficientMaterial()) return { tipo: "tablas", motivo: "No queda material para dar mate." };
    if (c.isThreefoldRepetition()) return { tipo: "tablas", motivo: "La misma posición se repitió tres veces." };
    if (c.isDrawByFiftyMoves()) return { tipo: "tablas", motivo: "Cincuenta jugadas de cada uno sin capturas ni movimientos de peón." };
    return null;
}

const otroColor = (c: Color): Color => (c === "w" ? "b" : "w");
const claveDe = (p: PartidaAjedrez, contra: Contra) => (contra === "duo" ? "duo" : p.nivel);
/** La partida por enlace, como la entiende este juego: quien abre lleva las blancas. */
const deEnlace = (c: Comun, nivel: NivelAjedrez): PartidaAjedrez => ({ nivel, color: c.abre === 0 ? "w" : "b", jugadas: c.jugadas });
const vale = (c: Comun) => { if (c.modo) return false; try { reproducir(c.jugadas); return true; } catch { return false; } };
const COLORES = ["las blancas", "las negras"] as const;

const esNivel = (x: unknown): x is NivelAjedrez => NIVELES.some((n) => n.valor === x);
function esGuardado(x: unknown): x is Guardado {
    if (typeof x !== "object" || x === null) return false;
    const { v, partida: p, ajustes: a } = x as Record<string, Record<string, unknown> | number>;
    if (v !== 1 || typeof p !== "object" || typeof a !== "object" || p === null || a === null) return false;
    const motor = (x as Record<string, unknown>).motor;
    if (motor !== undefined && typeof motor !== "boolean") return false;
    if (!esNivel(a.nivel) || (a.empieza !== "persona" && a.empieza !== "bot") || !esNivel(p.nivel)) return false;
    if ((p.color !== "w" && p.color !== "b") || !Array.isArray(p.jugadas) || p.jugadas.length > 1000) return false;
    if (!p.jugadas.every((u) => typeof u === "string")) return false;
    try {
        reproducir(p.jugadas as string[]);
        return true;
    } catch {
        return false;
    }
}

/** La casilla que se ve en la posición i (0 arriba a la izquierda), con `abajo` el color que queda abajo. */
const casillaEn = (i: number, abajo: Color) => {
    const f = Math.floor(i / 8), c = i % 8;
    return (abajo === "w" ? `${ARCHIVOS[c]}${8 - f}` : `${ARCHIVOS[7 - c]}${f + 1}`) as Square;
};
const posicionDe = (sq: Square, abajo: Color) => {
    const c = ARCHIVOS.indexOf(sq[0]), f = Number(sq[1]) - 1;
    return abajo === "w" ? { col: c, fila: 7 - f } : { col: 7 - c, fila: f };
};

function Pieza({ prefijo, codigo }: { prefijo: string; codigo: CodigoPieza }) {
    return <svg className="aj-pieza" viewBox="0 0 45 45" aria-hidden="true" focusable="false"><use href={`#${prefijo}-${codigo}`} /></svg>;
}
const codigoDe = (p: Piece) => `${p.color}${p.type.toUpperCase()}` as CodigoPieza;

export function Ajedrez({ enVentana }: PropsEscena) {
    const prefijo = `aj${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
    const idCoronar = useId();
    const idJugadas = useId();
    const [ajustes, setAjustes] = useState<Ajustes>(INICIALES);
    const [partida, setPartida] = useState<PartidaAjedrez>(() => partidaDe(INICIALES));
    const [listo, setListo] = useState(false);
    const [motorEstado, setMotorEstado] = useState<EstadoMotor>({ tipo: "apagado" });
    const [cuenta, setCuenta] = useState<Cuenta>(VACIA);
    const [anuncio, setAnuncio] = useState("");
    const [fin, setFin] = useState<{ titulo: string; detalle: string } | null>(null);
    const [foco, setFoco] = useState<Square>("e2");
    const [eleccion, setEleccion] = useState<Square | null>(null);
    const [coronando, setCoronando] = useState<{ de: Square; a: Square } | null>(null);
    const [pista, setPista] = useState<[Square, Square] | null>(null);
    const [pensandoPista, setPensandoPista] = useState(false);
    const [girado, setGirado] = useState(false);
    const [levantada, setLevantada] = useState<Square | null>(null);
    const [pedido, setPedido] = useState(false);
    const [contra, setContra] = useState<Contra>("bot");

    const almacen = useRef<Almacen | null>(null);
    const motor = useRef<Motor | null>(null);
    const refTablero = useRef<HTMLDivElement>(null);
    const refAj = useRef<HTMLDivElement>(null);
    const refCoronar = useRef<HTMLDialogElement>(null);
    const refLista = useRef<HTMLOListElement>(null);
    const refFlotante = useRef<HTMLDivElement>(null);
    const vigente = useRef(partida);
    vigente.current = partida;
    /** La jugada que hay que deslizar (no las que se arrastraron, ni las que llegan al cargar o deshacer). */
    const porDeslizar = useRef<{ de: Square; a: Square } | null>(null);
    const arrastre = useRef<{ de: Square; x: number; y: number; activo: boolean } | null>(null);
    /** Suelta el arrastre en curso sin jugar (partida nueva o desmontar). */
    const cancelarArrastre = useRef<(() => void) | null>(null);
    const sinClic = useRef(false);
    /** El foco va al tablero apenas el motor está listo (solo si la persona lo pidió con el botón). */
    const porEnfocar = useRef(false);

    const juego = useMemo(() => reproducir(partida.jugadas), [partida.jugadas]);
    const { c } = juego;
    const finActual = useMemo(() => finDe(c), [c]);
    const turno = c.turn();
    // De a dos y por enlace no hace falta el motor: el tablero se usa altiro.
    const motorListo = contra !== "bot" || motorEstado.tipo === "listo";
    const turnoBot = listo && contra === "bot" && motorListo && !finActual && turno !== partida.color;
    const duelo = useDuelo({
        slug: "ajedrez", nombre: "Ajedrez", invita: "Te invito a jugar ajedrez", contra, terminada: finActual !== null, vale,
        alPoner(e, ultima) {
            const p = deEnlace(e, ajustes.nivel);
            if (ultima) { hacer({ ...p, jugadas: p.jugadas.slice(0, -1) }, p.jugadas.at(-1)!, true, false); return; }
            cancelarArrastre.current?.();
            setPartida(p); setFin(null); setEleccion(null); setPista(null); setAnuncio(e.jugadas.length ? "Partida recuperada." : "Partida nueva.");
        },
        alRendirse(q) { terminar(q === 0 ? 1 : 0, null, q); },
        alInvitar: () => pasarA("enlace"),
    });
    const yo: Lado = contra === "enlace" ? duelo.yo : 0, v = voz(contra, yo, COLORES), ladoDe = (x: Color): Lado => (x === partida.color ? 0 : 1);
    const parada = finActual !== null || (contra === "enlace" && (!duelo.comun || duelo.rendido !== null)), miColor = yo === 0 ? partida.color : otroColor(partida.color);
    const puedeJugar = listo && motorListo && !parada && (contra === "duo" || turno === miColor) && !coronando;
    const propias = juego.hechas.filter((m) => m.color === partida.color).length;
    const abajo: Color = girado ? otroColor(miColor) : miColor;

    const piezas = useMemo(() => {
        const m = new Map<Square, Piece>();
        for (const fila of c.board()) for (const x of fila) if (x) m.set(x.square, { type: x.type, color: x.color });
        return m;
    }, [c]);
    const destinos = useMemo(() => {
        const m = new Map<Square, Move[]>();
        if (eleccion) for (const x of c.moves({ square: eleccion, verbose: true })) m.set(x.to, [...(m.get(x.to) ?? []), x]);
        return m;
    }, [c, eleccion]);
    const ultima = juego.hechas.at(-1);
    const reyEnJaque = c.inCheck() ? [...piezas].find(([, p]) => p.type === "k" && p.color === turno)?.[0] : undefined;

    const fallar = (mensaje: string) => {
        motor.current?.cerrar();
        motor.current = null;
        setMotorEstado({ tipo: "error", mensaje });
    };

    const arrancar = (enfocar: boolean) => {
        if (enfocar) mostrarJuego(refTablero.current);
        motor.current?.cerrar();
        const m = crearMotor(RUTA_MOTOR);
        motor.current = m;
        setPedido(true);
        setMotorEstado({ tipo: "cargando" });
        m.listo.then(
            () => {
                if (motor.current !== m) return;
                porEnfocar.current = enfocar;
                setMotorEstado({ tipo: "listo" });
            },
            () => { if (motor.current === m) fallar("No se pudo cargar el motor. Revisa la conexión y vuelve a intentarlo."); },
        );
    };

    useEffect(() => {
        almacen.current = almacenSeguro();
        cargar(codigoInvitado() ? "enlace" : "bot");
        setListo(true);
        return () => {
            cancelarArrastre.current?.();
            motor.current?.cerrar();
            motor.current = null;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        if (listo && contra !== "enlace") guardarEstado<Guardado>(almacen.current, "ajedrez", { v: 1, partida, ajustes, ...(pedido ? { motor: true } : {}) }, contra === "duo" ? ":duo" : "");
    }, [listo, partida, ajustes, pedido, contra]);

    const clave = claveDe(partida, contra);

    useEffect(() => {
        if (!listo) return;
        const leer = () => setCuenta(leerMarcador(almacen.current, "ajedrez", clave));
        leer();
        const alGuardar = (e: StorageEvent) => { if (e.key === "juegos:ajedrez:marcador") leer(); };
        window.addEventListener("storage", alGuardar);
        return () => window.removeEventListener("storage", alGuardar);
    }, [listo, clave]);

    // Recién aquí el tablero dejó de estar inerte: enfocarlo antes, en un equipo lento, no hace nada.
    useEffect(() => {
        if (!motorListo || !porEnfocar.current) return;
        porEnfocar.current = false;
        refTablero.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus({ preventScroll: true });
    }, [motorListo]);

    // La lista de jugadas muestra siempre la última.
    useLayoutEffect(() => {
        const l = refLista.current;
        if (l) l.scrollTop = l.scrollHeight;
    }, [partida.jugadas.length]);

    // La pieza movida se desliza desde su casilla (no al arrastrar, ni con movimiento reducido).
    useLayoutEffect(() => {
        const d = porDeslizar.current;
        porDeslizar.current = null;
        if (!d || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const boton = refTablero.current?.querySelector<HTMLElement>(`[data-casilla="${d.a}"]`);
        const svg = boton?.querySelector<SVGElement>(".aj-pieza");
        if (!boton || !svg) return;
        const lado = boton.getBoundingClientRect().width;
        const p0 = posicionDe(d.de, abajo), p1 = posicionDe(d.a, abajo);
        svg.animate(
            [{ transform: `translate(${(p0.col - p1.col) * lado}px, ${(p0.fila - p1.fila) * lado}px)` }, { transform: "none" }],
            { duration: 190, easing: "cubic-bezier(.2, .7, .2, 1)" },
        );
    }, [partida, abajo]);

    useEffect(() => {
        const d = refCoronar.current;
        if (!d) return;
        if (coronando && !d.open) d.showModal();
        else if (!coronando && d.open) d.close();
    }, [coronando]);

    /** La partida que quedó a medias en ese modo, o una nueva. */
    function cargar(m: Contra) {
        const g = m === "enlace" ? null : leerEstado(almacen.current, "ajedrez", esGuardado, m === "duo" ? ":duo" : ""), a = g?.ajustes ?? ajustes;
        if (g) setAjustes(a);
        const nueva = m === "bot" ? partidaDe(a) : { ...partidaDe(a), color: "w" as Color };
        if (!g) { setPartida(nueva); return; }
        const { c: pos } = reproducir(g.partida.jugadas), terminada = finDe(pos) !== null;
        setPartida(terminada ? nueva : g.partida);
        // Una partida a medias sigue sola, y también una en que el bot iba a abrir: el motor se baja sin esperar el clic.
        if (m === "bot" && !motor.current && !terminada && (g.partida.jugadas.length > 0 || (g.motor && pos.turn() !== g.partida.color))) arrancar(false);
    }
    function pasarA(m: Contra) {
        if (contra === "enlace" && m !== "enlace") duelo.salir();
        cancelarArrastre.current?.();
        setContra(m); setFin(null); setEleccion(null); setPista(null); setGirado(false); setAnuncio(""); cargar(m);
    }

    /** `tablas`: por qué no ganó nadie. */
    function terminar(g: Lado | null, tablas: string | null, rendido: Lado | null, p = partida) {
        const res: Resultado = g === null ? "empate" : g === (contra === "enlace" ? duelo.yo : 0) ? "ganada" : "perdida";
        if (contra === "enlace") duelo.contar(res); else setCuenta(sumarResultado(almacen.current, "ajedrez", claveDe(p, contra), res));
        const titulo = g === null ? "Tablas" : v.gana(g);
        const detalle = rendido !== null ? (v.mio(rendido) ? "Te rendiste." : "Tu rival se rindió.") : g === null ? tablas ?? ""
            : contra === "duo" ? "Jaque mate." : `${v.mio(g) ? "Diste" : "Te dio"} jaque mate${contra === "bot" ? ` en ${NOMBRE_NIVEL[p.nivel]}` : ""}.`;
        setFin({ titulo, detalle });
        return titulo;
    }

    function hacer(p: PartidaAjedrez, uci: string, deslizar: boolean, mia = true) {
        const nueva: PartidaAjedrez = { ...p, jugadas: [...p.jugadas, uci] };
        const r = reproducir(nueva.jugadas);
        const m = r.hechas[r.hechas.length - 1];
        const f = finDe(r.c);
        if (deslizar) porDeslizar.current = { de: m.from, a: m.to };
        if (contra === "enlace" && mia) duelo.jugar(uci);
        setPartida(nueva);
        setEleccion(null);
        setPista(null);
        let texto = `${v.hace(m.color === p.color ? 0 : 1, "Juegas", "juega", "juegan")} ${enPalabras(m)}.`;
        if (r.c.isCheckmate()) texto += " Jaque mate.";
        else if (r.c.inCheck()) texto += " Jaque.";
        if (f) texto += ` ${f.tipo === "tablas" ? terminar(null, f.motivo, null, p) : terminar(f.ganador === p.color ? 0 : 1, null, null, p)}.`;
        setAnuncio(texto);
    }

    // El turno del bot: la jugada llega tras la pausa mínima; si el motor falla, se dice y se ofrece reintentar.
    useEffect(() => {
        if (!turnoBot || !motor.current) return;
        let sigue = true;
        const inicio = performance.now();
        const p = partida;
        motor.current.jugada(c.fen(), p.nivel)
            .then(async (uci) => {
                const falta = PAUSA_MS - (performance.now() - inicio);
                if (falta > 0) await new Promise((r) => setTimeout(r, falta));
                if (!sigue) return;
                const legal = c.moves({ verbose: true }).some((m) => m.lan === uci);
                hacer(p, legal ? uci : c.moves({ verbose: true })[0].lan, true);
            })
            .catch(() => { if (sigue) fallar("El motor dejó de responder."); });
        return () => { sigue = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [turnoBot, partida]);

    const elegir = (sq: Square) => {
        const p = piezas.get(sq);
        if (!p) return;
        setEleccion(sq);
        const a = [...new Set(c.moves({ square: sq, verbose: true }).map((m) => m.to))];
        const nombre = NOMBRE[p.type][0];
        setAnuncio(a.length
            ? `${nombre[0].toUpperCase()}${nombre.slice(1)} en ${sq}: puede ir a ${a.length === 1 ? a[0] : `${a.slice(0, -1).join(", ")} o ${a[a.length - 1]}`}.`
            : `El ${nombre} en ${sq} no tiene jugadas.`);
    };

    const intentar = (de: Square, a: Square, deslizar: boolean) => {
        const ms = c.moves({ square: de, verbose: true }).filter((m) => m.to === a);
        if (!ms.length) return false;
        if (ms.some((m) => m.promotion)) setCoronando({ de, a });
        else hacer(partida, `${de}${a}`, deslizar);
        return true;
    };

    const alTocar = (sq: Square) => {
        if (sinClic.current || !puedeJugar) return;
        if (eleccion && destinos.has(sq)) {
            intentar(eleccion, sq, true);
            return;
        }
        const p = piezas.get(sq);
        if (p && p.color === turno && sq !== eleccion) elegir(sq);
        else setEleccion(null);
    };

    // Arrastre con Pointer Events: la pieza sigue al puntero desde que se mueve unos píxeles; al soltar, se juega si la
    // casilla es un destino legal. Un toque sin mover es un clic normal.
    const casillaBajo = (x: number, y: number): Square | null => {
        const r = refTablero.current?.getBoundingClientRect();
        if (!r || x < r.left || y < r.top || x >= r.right || y >= r.bottom) return null;
        return casillaEn(Math.floor(((y - r.top) / r.height) * 8) * 8 + Math.floor(((x - r.left) / r.width) * 8), abajo);
    };
    const ubicarFlotante = () => {
        const a = arrastre.current, el = refFlotante.current, r = refAj.current?.getBoundingClientRect();
        if (!a || !el || !r) return;
        const lado = r.width / 8;
        el.style.transform = `translate(${a.x - r.left - lado / 2}px, ${a.y - r.top - lado / 2}px)`;
    };
    useLayoutEffect(ubicarFlotante, [levantada]);

    const alApretar = (e: EventoPuntero<HTMLButtonElement>, sq: Square) => {
        if (!puedeJugar || e.button !== 0 || piezas.get(sq)?.color !== turno) return;
        cancelarArrastre.current?.();
        arrastre.current = { de: sq, x: e.clientX, y: e.clientY, activo: false };
        const x0 = e.clientX, y0 = e.clientY, puntero = e.pointerId;
        const mover = (ev: PointerEvent) => {
            if (ev.pointerId !== puntero) return;
            const a = arrastre.current;
            if (!a) return;
            a.x = ev.clientX;
            a.y = ev.clientY;
            if (!a.activo && Math.hypot(ev.clientX - x0, ev.clientY - y0) > 5) {
                a.activo = true;
                elegir(a.de);
                setLevantada(a.de);
            }
            if (a.activo) ubicarFlotante();
        };
        const quitar = () => {
            window.removeEventListener("pointermove", mover);
            window.removeEventListener("pointerup", soltar);
            window.removeEventListener("pointercancel", cancelar);
            window.removeEventListener("keydown", tecla, true);
            cancelarArrastre.current = null;
        };
        const terminar = (ev: PointerEvent | null) => {
            quitar();
            const a = arrastre.current;
            arrastre.current = null;
            if (!a?.activo) return;
            setLevantada(null);
            sinClic.current = true;
            setTimeout(() => { sinClic.current = false; }, 0);
            const destino = ev && casillaBajo(ev.clientX, ev.clientY);
            if (!destino || destino === a.de || !intentar(a.de, destino, false)) setEleccion(null);
        };
        const soltar = (ev: PointerEvent) => { if (ev.pointerId === puntero) terminar(ev); };
        const cancelar = (ev: PointerEvent) => { if (ev.pointerId === puntero) terminar(null); };
        // Escape devuelve la pieza a su casilla: al soltar el botón después, no se juega nada.
        const tecla = (ev: globalThis.KeyboardEvent) => {
            if (ev.key !== "Escape") return;
            ev.preventDefault();
            ev.stopPropagation();
            const activo = arrastre.current?.activo;
            terminar(null);
            if (activo) setAnuncio("Arrastre cancelado.");
        };
        cancelarArrastre.current = () => {
            quitar();
            arrastre.current = null;
            setLevantada(null);
        };
        window.addEventListener("pointermove", mover);
        window.addEventListener("pointerup", soltar);
        window.addEventListener("pointercancel", cancelar);
        window.addEventListener("keydown", tecla, true);
    };

    const alTecla = (e: KeyboardEvent<HTMLDivElement>) => {
        if (e.key === "Escape") {
            if (!eleccion) return;
            e.preventDefault();
            setEleccion(null);
            setAnuncio("Elección cancelada.");
            return;
        }
        const i = posicionDe(foco, abajo);
        const n = moverEnRejilla(i.fila * 8 + i.col, e.key, 8, 8);
        if (n === null) return;
        e.preventDefault();
        const sq = casillaEn(n, abajo);
        setFoco(sq);
        refTablero.current?.querySelector<HTMLElement>(`[data-casilla="${sq}"]`)?.focus();
    };

    const coronar = (t: PieceSymbol) => {
        const x = coronando;
        setCoronando(null);
        if (x) hacer(partida, `${x.de}${x.a}${t}`, true);
    };

    const pedirPista = () => {
        const m = motor.current;
        if (!m || contra !== "bot" || !puedeJugar || pensandoPista) return;
        setPensandoPista(true);
        const p = partida;
        m.pista(c.fen())
            .then((u) => {
                const x = UCI.exec(u);
                if (vigente.current !== p || !x) return;
                const de = x[1] as Square, a = x[2] as Square;
                const jugada = c.moves({ square: de, verbose: true }).find((j) => j.lan === u);
                setPista([de, a]);
                setAnuncio(`Pista: ${jugada ? enPalabras(jugada) : `de ${de} a ${a}`}.`);
            })
            .catch(() => fallar("El motor dejó de responder."))
            .finally(() => setPensandoPista(false));
    };

    const empezar = (a: Ajustes, texto: string) => {
        cancelarArrastre.current?.();
        setPartida(contra === "bot" ? partidaDe(a) : { ...partidaDe(a), color: "w" });
        setFin(null);
        setEleccion(null);
        setPista(null);
        setAnuncio(texto);
    };
    const cambiar = (cambio: Partial<Ajustes>) => {
        const nuevos = { ...ajustes, ...cambio };
        setAjustes(nuevos);
        if (propias === 0 && !finActual) empezar(nuevos, "");
    };
    const distintos = contra === "bot" && (ajustes.nivel !== partida.nivel || (ajustes.empieza === "persona") !== (partida.color === "w"));
    const puedeDeshacer = listo && motorListo && !turnoBot && !finActual && propias > 0;

    // La flecha de la pista, en el dibujo de 8 × 8 casillas.
    const flecha = (() => {
        if (!pista) return null;
        const a = posicionDe(pista[0], abajo), b = posicionDe(pista[1], abajo);
        const x1 = a.col + 0.5, y1 = a.fila + 0.5, x2 = b.col + 0.5, y2 = b.fila + 0.5;
        const largo = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / largo, uy = (y2 - y1) / largo;
        const punta = 0.42, ancho = 0.2, cuerpo = 0.075;
        const bx = x2 - ux * punta, by = y2 - uy * punta;
        const px = -uy, py = ux;
        const pts = [
            [x1 + px * cuerpo, y1 + py * cuerpo], [bx + px * cuerpo, by + py * cuerpo], [bx + px * ancho, by + py * ancho], [x2, y2],
            [bx - px * ancho, by - py * ancho], [bx - px * cuerpo, by - py * cuerpo], [x1 - px * cuerpo, y1 - py * cuerpo],
        ];
        return pts.map(([x, y]) => `${x.toFixed(3)},${y.toFixed(3)}`).join(" ");
    })();

    const capa = motorListo ? null : (
        <div className="aj-capa">
            {motorEstado.tipo === "apagado" && (
                <>
                    <p className="aj-capa-titulo">Juegas contra Stockfish</p>
                    <p className="aj-capa-texto">Un motor de ajedrez libre que corre en tu navegador.</p>
                    <button type="button" className="boton lleno" onClick={() => arrancar(true)}>
                        Empezar (descarga {PESO_MOTOR_MB.toLocaleString("es-CL")}&nbsp;MB)
                    </button>
                </>
            )}
            {motorEstado.tipo === "cargando" && <p className="aj-capa-texto" role="status">Cargando el motor…</p>}
            {motorEstado.tipo === "error" && (
                <>
                    <p className="aj-capa-titulo" role="alert">{motorEstado.mensaje}</p>
                    <button type="button" className="boton lleno" autoFocus onClick={() => arrancar(true)}>Reintentar</button>
                </>
            )}
        </div>
    );

    const tablero = (
        <div ref={refAj} className="aj" data-turno={puedeJugar ? "persona" : undefined}>
            {/* Las piezas como símbolos: el SVG viene de ./piezas.ts, un archivo propio del sitio (nunca de afuera). */}
            <svg className="aj-simbolos" width="0" height="0" aria-hidden="true" focusable="false">
                <defs>
                    {CODIGOS.map((k) => <symbol key={k} id={`${prefijo}-${k}`} viewBox="0 0 45 45" dangerouslySetInnerHTML={{ __html: PIEZAS[k] }} />)}
                </defs>
            </svg>
            <div ref={refTablero} className="aj-tablero" role="grid" aria-label="Tablero de ajedrez" inert={!motorListo} onKeyDown={alTecla}>
                {Array.from({ length: 8 }, (_, f) => (
                    <div key={f} className="aj-fila" role="row">
                        {Array.from({ length: 8 }, (_, k) => {
                            const sq = casillaEn(f * 8 + k, abajo);
                            const p = piezas.get(sq);
                            // a1 es oscura (columna 0 + fila 1, impar) y h1 clara: «la dama en su color».
                            const claro = (ARCHIVOS.indexOf(sq[0]) + Number(sq[1])) % 2 === 0 ? "" : undefined;
                            const destino = destinos.has(sq);
                            const jaque = sq === reyEnJaque;
                            const nombre = `${sq}, ${p ? conColor(p) : "vacía"}${destino ? ", destino posible" : ""}${sq === eleccion ? ", elegida" : ""}${jaque ? ", en jaque" : ""}`;
                            return (
                                <span key={sq} className="aj-celda" role="gridcell" data-claro={claro}>
                                    <button
                                        type="button"
                                        className="aj-casilla"
                                        data-casilla={sq}
                                        tabIndex={sq === foco ? 0 : -1}
                                        aria-label={nombre}
                                        data-propia={p?.color === (contra === "duo" ? turno : miColor) || undefined}
                                        data-ultimo={ultima && (ultima.from === sq || ultima.to === sq) ? "" : undefined}
                                        data-elegida={sq === eleccion || undefined}
                                        data-destino={destino || undefined}
                                        data-captura={destino && p ? "" : undefined}
                                        data-jaque={jaque ? "" : undefined}
                                        data-pista={pista && (pista[0] === sq || pista[1] === sq) ? "" : undefined}
                                        data-levantada={sq === levantada || undefined}
                                        onFocus={() => setFoco(sq)}
                                        onClick={() => alTocar(sq)}
                                        onPointerDown={(e) => alApretar(e, sq)}
                                    >
                                        {p && <Pieza prefijo={prefijo} codigo={codigoDe(p)} />}
                                    </button>
                                    {k === 0 && <span className="aj-coord-fila" aria-hidden="true">{sq[1]}</span>}
                                    {f === 7 && <span className="aj-coord-col" aria-hidden="true">{sq[0]}</span>}
                                </span>
                            );
                        })}
                    </div>
                ))}
            </div>
            {flecha && (
                <svg className="aj-flecha" viewBox="0 0 8 8" aria-hidden="true" focusable="false"><polygon points={flecha} /></svg>
            )}
            {levantada && piezas.get(levantada) && (
                <div ref={refFlotante} className="aj-flotante" aria-hidden="true"><Pieza prefijo={prefijo} codigo={codigoDe(piezas.get(levantada)!)} /></div>
            )}
            {capa}
        </div>
    );

    const sans = juego.hechas.map((m) => sanEs(m.san));
    const pares: [string, string | undefined][] = [];
    for (let i = 0; i < sans.length; i += 2) pares.push([sans[i], sans[i + 1]]);
    const colorPersona = miColor === "w" ? "blancas" : "negras", rendido = contra === "enlace" ? duelo.rendido : null;

    const estadoTexto = rendido !== null ? `${v.gana(rendido === 0 ? 1 : 0)}.`
        : finActual ? (finActual.tipo === "tablas" ? "Tablas." : `${v.gana(ladoDe(finActual.ganador))}.`)
        : contra === "duo" ? `${v.turno(ladoDe(turno))}${c.inCheck() ? " Están en jaque." : ""}`
        : contra === "enlace" ? (turno === miColor ? `Te toca. Juegas con ${colorPersona}.${c.inCheck() ? " Estás en jaque." : ""}` : v.turno(ladoDe(turno)))
        : motorEstado.tipo === "cargando" ? "Cargando el motor"
            : motorEstado.tipo === "error" ? "Sin motor."
                : !motorListo ? `Juegas con ${colorPersona}.`
                    : turnoBot ? "El bot está pensando"
                        : `Te toca. Juegas con ${colorPersona}.${c.inCheck() ? " Estás en jaque." : ""}`;

    return (
        <>
            <Partida
                juego="Ajedrez"
                enVentana={enVentana}
                contra={contra}
                alContra={pasarA}
                duelo={duelo}
                termino={finActual !== null}
                rotulos={["Blancas", "Negras"]}
                tablero={tablero}
                refTablero={refTablero}
                niveles={NIVELES}
                nivel={ajustes.nivel}
                alNivel={(v) => cambiar({ nivel: v as NivelAjedrez })}
                empieza={ajustes.empieza}
                alEmpieza={(v) => cambiar({ empieza: v })}
                cuenta={cuenta}
                estado={estadoTexto}
                anuncio={anuncio}
                pensando={turnoBot || (contra === "bot" && motorEstado.tipo === "cargando") || (contra === "enlace" && !parada && turno !== miColor)}
                puedeDeshacer={puedeDeshacer}
                alDeshacer={() => {
                    if (!puedeDeshacer) return;
                    if (contra === "duo") { setPartida({ ...partida, jugadas: partida.jugadas.slice(0, -1) }); setEleccion(null); setAnuncio("Se deshizo la última jugada."); return; }
                    const jugadas = partida.jugadas.slice(0, -2);
                    // Sin jugadas propias, los ajustes pendientes valen ya (como al cambiarlos antes de jugar).
                    if (distintos && !jugadas.some((_, k) => (k % 2 === 0) === (partida.color === "w"))) {
                        empezar(ajustes, "Deshiciste tu última jugada y la del bot. Desde aquí valen los ajustes nuevos.");
                        return;
                    }
                    setPartida({ ...partida, jugadas });
                    setEleccion(null);
                    setPista(null);
                    setAnuncio("Deshiciste tu última jugada y la del bot.");
                }}
                alNueva={() => empezar(ajustes, "Partida nueva.")}
                fin={fin}
                alJugarOtra={() => empezar(ajustes, "Partida nueva.")}
                avisoAjustes={distintos && (propias > 0 || finActual) ? "Los cambios se aplican en la partida siguiente." : undefined}
                acciones={
                    <>
                        {contra === "bot" ? <button type="button" className="boton" onClick={pedirPista} disabled={!puedeJugar || pensandoPista}>Pista</button> : null}
                        <button type="button" className="boton" aria-pressed={girado} onClick={() => setGirado((g) => !g)}>Girar</button>
                    </>
                }
                pie={
                    <div className="aj-historial">
                        <p className="aj-rotulo" id={idJugadas}>Jugadas</p>
                        {pares.length > 0
                            ? (
                                <ol ref={refLista} className="aj-jugadas" aria-labelledby={idJugadas}>
                                    {pares.map(([b, n], k) => (
                                        <li key={k}>
                                            <span className="aj-num">{k + 1}.</span>{" "}
                                            <span data-ultima={!n && k === pares.length - 1 ? "" : undefined}>{b}</span>
                                            {n && <>{" "}<span data-ultima={k === pares.length - 1 ? "" : undefined}>{n}</span></>}
                                        </li>
                                    ))}
                                </ol>
                            )
                            : <p className="aj-vacia">Todavía no hay jugadas.</p>}
                    </div>
                }
            />
            <dialog ref={refCoronar} className="pt-dialogo aj-coronar" aria-labelledby={idCoronar} onClose={() => setCoronando(null)}>
                <h2 id={idCoronar}>Coronar el peón</h2>
                <p>Elige en qué pieza se convierte.</p>
                <div className="aj-coronar-opciones">
                    {CORONAR.map((o, i) => (
                        <button key={o.t} type="button" className="boton" autoFocus={i === 0} onClick={() => coronar(o.t)}>
                            <Pieza prefijo={prefijo} codigo={`${turno}${o.t.toUpperCase()}` as CodigoPieza} />
                            <span>{o.nombre}</span>
                        </button>
                    ))}
                </div>
            </dialog>
        </>
    );
}
