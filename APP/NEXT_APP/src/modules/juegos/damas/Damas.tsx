"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Partida, type Opcion } from "../comun/Partida";
import { pedirJugada } from "../comun/bot";
import { almacenSeguro, guardarEstado, leerEstado, leerMarcador, sumarResultado, type Almacen, type Cuenta, type Resultado } from "../comun/marcador";
import { moverEnRejilla } from "../comun/rejilla";
import type { PropsEscena } from "../registro";
import { esPartidaDamas, jugadas, jugadasCanonicas, reconstruir, resultado, type Color, type Jugada, type NivelDamas, type Pieza } from "./motor";
import "./damas.css";

/**
 * Damas contra el bot, con las reglas habituales en Chile: el peón come solo hacia adelante, la dama vuela y comer es
 * obligatorio (con la secuencia que más come). Quien juega lleva las claras, abajo. Se elige la pieza y luego la casilla
 * final; las piezas que están obligadas a comer se marcan.
 */
const PERSONA: Color = "b";
const BOT: Color = "n";
const LIMITE_MS = 1700;

const NIVELES: Opcion<NivelDamas>[] = [{ valor: "facil", nombre: "Fácil" }, { valor: "medio", nombre: "Medio" }, { valor: "dificil", nombre: "Difícil" }];
const NOMBRE_NIVEL: Record<NivelDamas, string> = { facil: "Fácil", medio: "Medio", dificil: "Difícil" };

interface Ajustes { nivel: NivelDamas; empieza: "persona" | "bot" }
interface PartidaDamas { nivel: NivelDamas; empieza: Color; jugadas: Jugada[] }
interface Guardado { v: 1; partida: PartidaDamas; ajustes: Ajustes }

const INICIALES: Ajustes = { nivel: "medio", empieza: "persona" };
const VACIA: Cuenta = { ganadas: 0, perdidas: 0, empates: 0 };

const partidaDe = (a: Ajustes): PartidaDamas => ({ nivel: a.nivel, empieza: a.empieza === "persona" ? PERSONA : BOT, jugadas: [] });
const esNivel = (x: unknown): x is NivelDamas => x === "facil" || x === "medio" || x === "dificil";
function esGuardado(x: unknown): x is Guardado {
    if (typeof x !== "object" || x === null) return false;
    const { v, partida: p, ajustes: a } = x as { v?: unknown; partida?: Record<string, unknown>; ajustes?: Record<string, unknown> };
    if (v !== 1 || typeof p !== "object" || typeof a !== "object" || !p || !a) return false;
    if (!esNivel(a.nivel) || (a.empieza !== "persona" && a.empieza !== "bot") || !esNivel(p.nivel)) return false;
    return esPartidaDamas({ empieza: p.empieza, jugadas: p.jugadas });
}

const fila = (i: number) => i >> 3, col = (i: number) => i & 7;
const oscura = (i: number) => ((fila(i) + col(i)) & 1) === 1;
const nombre = (i: number) => `${String.fromCharCode(97 + col(i))}${8 - fila(i)}`;
const colorDe = (p: Pieza): Color | null => (p === "b" || p === "B" ? "b" : p === "n" || p === "N" ? "n" : null);
const describir = (p: Pieza) => (p === "b" ? "tu peón" : p === "B" ? "tu dama" : p === "n" ? "peón del bot" : p === "N" ? "dama del bot" : "vacía");
const texto = (j: Jugada) => j.camino.map(nombre).join(" a ");

function crearWorker(): Worker | null {
    try { return new Worker(new URL("./bot.worker.ts", import.meta.url), { type: "module" }); } catch { return null; }
}

function Ficha({ p }: { p: Pieza }) {
    const de = colorDe(p) === PERSONA ? "persona" : "bot";
    return (
        <svg className="dm-ficha" viewBox="0 0 100 100" aria-hidden="true" focusable="false" data-de={de}>
            <circle cx="50" cy="54" r="42" className="dm-canto" />
            <circle cx="50" cy="48" r="42" className="dm-cara" />
            <circle cx="50" cy="48" r="29" className="dm-anillo" />
            {(p === "B" || p === "N") && <path className="dm-corona" d="M30 58 26 36l13 10 11-16 11 16 13-10-4 22Z" />}
        </svg>
    );
}

export function Damas({ enVentana }: PropsEscena) {
    const [ajustes, setAjustes] = useState<Ajustes>(INICIALES);
    const [partida, setPartida] = useState<PartidaDamas>(() => partidaDe(INICIALES));
    const [listo, setListo] = useState(false);
    const [cuenta, setCuenta] = useState<Cuenta>(VACIA);
    const [anuncio, setAnuncio] = useState("");
    const [fin, setFin] = useState<{ titulo: string; detalle: string } | null>(null);
    const [foco, setFoco] = useState(42);
    const [sel, setSelBase] = useState<number | null>(null);
    // Casillas por las que ya se eligió pasar: cuando dos capturas terminan en la misma casilla, se elige el camino.
    const [paso, setPaso] = useState<number[]>([]);
    const setSel = (i: number | null) => { setSelBase(i); setPaso([]); };
    const almacen = useRef<Almacen | null>(null);
    const worker = useRef<Worker | null>(null);
    const sinWorker = useRef(false);
    const refTablero = useRef<HTMLDivElement>(null);
    const porMover = useRef<number | null>(null);

    const estado = useMemo(() => reconstruir(partida.empieza, partida.jugadas), [partida]);
    const r = useMemo(() => resultado(estado), [estado]);
    const turnoBot = listo && !r.fin && estado.turno === BOT;
    const legales = useMemo(() => (listo && !r.fin && estado.turno === PERSONA ? jugadas(estado) : []), [listo, r.fin, estado]);
    const obligadas = new Set(legales.filter((j) => j.capturas.length).map((j) => j.camino[0]));
    const movibles = new Set(legales.map((j) => j.camino[0]));
    const destinos = sel === null ? [] : legales.filter((j) => j.camino[0] === sel && paso.every((p, k) => j.camino[k + 1] === p));
    // Qué casilla se toca para cada jugada: su final si es la única que termina ahí; si no, su próximo paso.
    const objetivos = new Map<number, Jugada | null>();
    for (const j of destinos) {
        const final = j.camino[j.camino.length - 1];
        if (destinos.filter((x) => x.camino[x.camino.length - 1] === final).length === 1) objetivos.set(final, j);
        else if (!objetivos.has(j.camino[paso.length + 1])) objetivos.set(j.camino[paso.length + 1], null);
    }
    const ultima = partida.jugadas.at(-1);
    const propias = partida.jugadas.filter((_, k) => (k % 2 === 0) === (partida.empieza === PERSONA)).length;

    useEffect(() => {
        const a = almacenSeguro();
        almacen.current = a;
        const g = leerEstado(a, "damas", esGuardado);
        if (g) {
            setAjustes(g.ajustes);
            // Se rehace con las jugadas del motor, no con los objetos guardados (esGuardado ya comprobó que son legales).
            const guardada = { ...g.partida, jugadas: jugadasCanonicas(g.partida.empieza, g.partida.jugadas)! };
            setPartida(resultado(reconstruir(guardada.empieza, guardada.jugadas)).fin ? partidaDe(g.ajustes) : guardada);
        }
        setListo(true);
        return () => { worker.current?.terminate(); worker.current = null; };
    }, []);

    useEffect(() => { if (listo) guardarEstado<Guardado>(almacen.current, "damas", { v: 1, partida, ajustes }); }, [listo, partida, ajustes]);

    useEffect(() => {
        if (!listo) return;
        const leer = () => setCuenta(leerMarcador(almacen.current, "damas", partida.nivel));
        leer();
        const alGuardar = (e: StorageEvent) => { if (e.key === "juegos:damas:marcador") leer(); };
        addEventListener("storage", alGuardar);
        return () => removeEventListener("storage", alGuardar);
    }, [listo, partida.nivel]);

    // La pieza recién movida recorre su camino (saltos incluidos) antes de quedar en su casilla.
    useLayoutEffect(() => {
        const n = porMover.current;
        porMover.current = null;
        const j = n === null ? undefined : partida.jugadas[n];
        if (!j || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const destino = j.camino[j.camino.length - 1];
        const el = refTablero.current?.querySelector<HTMLElement>(`[data-casilla="${destino}"] .dm-ficha`);
        const lado = el?.parentElement?.getBoundingClientRect().width;
        if (!el || !lado) return;
        const paso = (i: number) => `translate(${(col(i) - col(destino)) * lado}px, ${(fila(i) - fila(destino)) * lado}px)`;
        const tramos = j.camino.length - 1;
        el.animate(j.camino.map((i, k) => ({ transform: paso(i), offset: k / tramos })), { duration: 220 + tramos * 170, easing: "cubic-bezier(.3, .7, .4, 1)" });
    }, [partida]);

    function hacer(p: PartidaDamas, j: Jugada) {
        const quien = reconstruir(p.empieza, p.jugadas).turno;
        const nueva: PartidaDamas = { ...p, jugadas: [...p.jugadas, j] };
        porMover.current = p.jugadas.length;
        setPartida(nueva);
        setSel(null);
        const come = j.capturas.length ? `, ${j.capturas.length === 1 ? "come una pieza" : `come ${j.capturas.length} piezas`}` : "";
        let anunciar = quien === PERSONA ? `Mueves ${texto(j)}${come}.` : `El bot mueve ${texto(j)}${come}.`;
        const tras = reconstruir(nueva.empieza, nueva.jugadas), r2 = resultado(tras);
        if (r2.fin) {
            const res: Resultado = r2.ganador === PERSONA ? "ganada" : r2.ganador === BOT ? "perdida" : "empate";
            setCuenta(sumarResultado(almacen.current, "damas", p.nivel, res));
            const quedan = tras.tablero.filter((x) => colorDe(x) === tras.turno).length;
            const titulo = res === "ganada" ? "Ganaste" : res === "perdida" ? "Ganó el bot" : "Empate";
            const detalle = res === "empate" ? "Pasaron 25 jugadas de cada uno sin comer ni mover un peón."
                : res === "ganada" ? (quedan ? `El bot se quedó sin jugadas en ${NOMBRE_NIVEL[p.nivel]}.` : `Le comiste todas las piezas al bot en ${NOMBRE_NIVEL[p.nivel]}.`)
                : quedan ? "Te quedaste sin jugadas." : "El bot te comió todas las piezas.";
            setFin({ titulo, detalle });
            anunciar += ` ${titulo}.`;
        } else if (quien === BOT && jugadas(tras).some((x) => x.capturas.length)) anunciar += " Tienes que comer.";
        setAnuncio(anunciar);
    }

    useEffect(() => {
        if (!turnoBot) return;
        let vigente = true;
        if (!worker.current && !sinWorker.current) {
            worker.current = crearWorker();
            if (!worker.current) sinWorker.current = true;
            worker.current?.addEventListener("error", () => { sinWorker.current = true; worker.current?.terminate(); worker.current = null; });
        }
        const canal = worker.current;
        const js = jugadas(estado);
        void pedirJugada<Jugada>(canal, { posicion: estado, nivel: partida.nivel, limiteMs: canal ? LIMITE_MS : 0 }, { respaldo: js[0] })
            .then((j) => {
                if (!vigente) return;
                const legal = js.find((x) => x.camino.join() === j?.camino?.join() && x.capturas.length === j.capturas.length) ?? js[0];
                hacer(partida, legal);
            });
        return () => { vigente = false; };
    }, [turnoBot, estado, partida]);

    const tocar = (i: number) => {
        if (!listo || r.fin || turnoBot) return;
        const j = objetivos.get(i);
        if (j) { hacer(partida, j); return; }
        if (j === null) { setPaso([...paso, i]); setAnuncio(`Pasa por ${nombre(i)}.`); return; }
        if (movibles.has(i)) {
            if (sel === i) { setSel(null); setAnuncio(""); return; }
            setSel(i);
            const finales = legales.filter((x) => x.camino[0] === i).map((x) => x.camino[x.camino.length - 1]);
            const repetido = finales.find((f, k) => finales.indexOf(f) !== k);
            setAnuncio(repetido === undefined ? `${nombre(i)} elegida.` : `${nombre(i)} elegida. Hay más de una captura que termina en ${nombre(repetido)}: elige por dónde pasar.`);
            return;
        }
        if (colorDe(estado.tablero[i]) === PERSONA && obligadas.size) { setAnuncio("Tienes que comer con una de las piezas marcadas."); return; }
        setSel(null);
    };

    const alTecla = (e: KeyboardEvent<HTMLDivElement>) => {
        if (e.key === "Escape") { if (sel !== null) e.preventDefault(); setSel(null); return; }
        const n = moverEnRejilla(foco, e.key, 8, 8);
        if (n === null) return;
        e.preventDefault();
        setFoco(n);
        refTablero.current?.querySelector<HTMLButtonElement>(`[data-casilla="${n}"]`)?.focus();
    };

    const empezar = (a: Ajustes, t: string) => { setPartida(partidaDe(a)); setFin(null); setSel(null); setAnuncio(t); };
    const cambiar = (cambio: Partial<Ajustes>) => {
        const nuevos = { ...ajustes, ...cambio };
        setAjustes(nuevos);
        if (propias === 0 && !r.fin) empezar(nuevos, "");
    };
    const distintos = ajustes.nivel !== partida.nivel || (ajustes.empieza === "persona") !== (partida.empieza === PERSONA);
    const puedeDeshacer = listo && !turnoBot && !r.fin && propias > 0;

    const comidas = ultima?.capturas ?? [];
    const tablero = (
        <div ref={refTablero} className="dm" role="group" aria-label="Tablero de damas: tú llevas las claras, abajo" data-turno={!listo || r.fin ? undefined : turnoBot ? "bot" : "persona"} onKeyDown={alTecla}>
            {Array.from({ length: 64 }, (_, i) => {
                const p = estado.tablero[i];
                const destino = objetivos.get(i);
                const extras = [
                    obligadas.has(i) ? "tiene que comer" : "", sel === i ? "elegida" : "", paso.includes(i) ? "paso elegido" : "",
                    destino ? (destino.capturas.length ? `destino, come ${destino.capturas.length}` : "destino") : destino === null ? "paso de la captura" : "",
                ].filter(Boolean);
                return (
                    <button
                        key={i}
                        type="button"
                        className="dm-casilla"
                        data-casilla={i}
                        tabIndex={i === foco ? 0 : -1}
                        aria-label={`${nombre(i)}, ${oscura(i) ? describir(p) : "casilla clara"}${extras.length ? `, ${extras.join(", ")}` : ""}`}
                        data-clara={!oscura(i) || undefined}
                        data-movible={movibles.has(i) || undefined}
                        data-obliga={obligadas.has(i) || undefined}
                        data-elegida={sel === i || paso.includes(i) || undefined}
                        data-destino={destino ? (destino.capturas.length ? "come" : "") : destino === null ? "come" : undefined}
                        data-ultima={ultima?.camino.includes(i) || undefined}
                        onFocus={() => setFoco(i)}
                        onClick={() => tocar(i)}
                    >
                        {col(i) === 0 && <span className="dm-coord dm-coord-fila" aria-hidden="true">{8 - fila(i)}</span>}
                        {fila(i) === 7 && <span className="dm-coord dm-coord-col" aria-hidden="true">{String.fromCharCode(97 + col(i))}</span>}
                        {p && <Ficha p={p} />}
                        {comidas.includes(i) && <span key={`c${partida.jugadas.length}`} className="dm-comida" aria-hidden="true"><Ficha p={reconstruir(partida.empieza, partida.jugadas.slice(0, -1)).tablero[i]} /></span>}
                    </button>
                );
            })}
        </div>
    );

    const mias = estado.tablero.filter((x) => colorDe(x) === PERSONA).length, delBot = estado.tablero.filter((x) => colorDe(x) === BOT).length;
    const estadoTexto = r.fin ? (r.ganador === PERSONA ? "Ganaste." : r.ganador === BOT ? "Ganó el bot." : "Empate.")
        : turnoBot ? "El bot está pensando" : obligadas.size ? "Te toca: tienes que comer." : "Te toca.";

    return (
        <Partida
            juego="Damas"
            enVentana={enVentana}
            tablero={tablero}
            refTablero={refTablero}
            niveles={NIVELES}
            nivel={ajustes.nivel}
            alNivel={(v) => cambiar({ nivel: v as NivelDamas })}
            empieza={ajustes.empieza}
            alEmpieza={(v) => cambiar({ empieza: v })}
            cuenta={cuenta}
            estado={estadoTexto}
            anuncio={anuncio}
            pensando={turnoBot}
            puedeDeshacer={puedeDeshacer}
            alDeshacer={() => {
                if (!puedeDeshacer) return;
                const js = partida.jugadas.slice(0, -2);
                if (distintos && !js.some((_, k) => (k % 2 === 0) === (partida.empieza === PERSONA))) { empezar(ajustes, "Deshiciste tu última jugada y la del bot. Desde aquí valen los ajustes nuevos."); return; }
                setPartida({ ...partida, jugadas: js });
                setSel(null);
                setAnuncio("Deshiciste tu última jugada y la del bot.");
            }}
            alNueva={() => empezar(ajustes, "Partida nueva.")}
            fin={fin}
            alJugarOtra={() => empezar(ajustes, "Partida nueva.")}
            avisoAjustes={distintos && (propias > 0 || r.fin) ? "Los cambios se aplican en la partida siguiente." : undefined}
            pie={
                <>
                    <p className="dm-leyenda">
                        <span><Ficha p="b" /> Tú: {mias === 1 ? "1 pieza" : `${mias} piezas`}</span>
                        <span><Ficha p="n" /> El bot: {delBot === 1 ? "1 pieza" : `${delBot} piezas`}</span>
                    </p>
                    <p className="pt-nota">Comer es obligatorio y hay que tomar la jugada que más come. El peón come solo hacia adelante; la dama se mueve y come a cualquier distancia.</p>
                </>
            }
        />
    );
}

