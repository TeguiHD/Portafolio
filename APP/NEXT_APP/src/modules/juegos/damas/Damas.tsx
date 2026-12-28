"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Partida, type Opcion } from "../comun/Partida";
import { pedirJugada } from "../comun/bot";
import { voz, type Comun, type Contra, type Lado } from "../comun/duelo";
import { almacenSeguro, guardarEstado, leerEstado, leerMarcador, sumarResultado, type Almacen, type Cuenta, type Resultado } from "../comun/marcador";
import { moverEnRejilla } from "../comun/rejilla";
import { codigoInvitado, useDuelo } from "../comun/useDuelo";
import type { PropsEscena } from "../registro";
import { esPartidaDamas, jugadas, jugadasCanonicas, jugadasDeTextos, reconstruir, resultado, type Color, type Jugada, type NivelDamas, type Pieza } from "./motor";
import "./damas.css";

/**
 * Damas contra el bot, de a dos o por enlace, con las reglas habituales en Chile: el peón come solo hacia adelante, la dama vuela y comer es
 * obligatorio (con la secuencia que más come). Quien juega (o quien creó la sala) lleva las claras; cada
 * quien ve las suyas abajo. Se elige la pieza y luego la casilla
 * final; las piezas que están obligadas a comer se marcan.
 */
const PERSONA: Color = "b";
const BOT: Color = "n";
const LIMITE_MS = 1700;
const ladoDe = (c: Color): Lado => (c === PERSONA ? 0 : 1);
const COLORES = ["las claras", "las oscuras"] as const;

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
const claveDe = (p: PartidaDamas, contra: Contra) => (contra === "duo" ? "duo" : p.nivel);
/** La partida por enlace, como la entiende este juego. */
const deEnlace = (c: Comun, nivel: NivelDamas): PartidaDamas => { const empieza: Color = c.abre === 0 ? PERSONA : BOT; return { nivel, empieza, jugadas: jugadasDeTextos(empieza, c.jugadas) ?? [] }; };
const vale = (c: Comun) => !c.modo && jugadasDeTextos(c.abre === 0 ? PERSONA : BOT, c.jugadas) !== null;
const inicial = (t: string) => t[0]!.toUpperCase() + t.slice(1);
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
    const [contra, setContra] = useState<Contra>("bot");

    const estado = useMemo(() => reconstruir(partida.empieza, partida.jugadas), [partida]);
    const r = useMemo(() => resultado(estado), [estado]);
    const turno = ladoDe(estado.turno), turnoBot = listo && contra === "bot" && !r.fin && turno === 1;
    const duelo = useDuelo({
        slug: "damas", nombre: "Damas", invita: "Te invito a jugar damas", contra, terminada: r.fin, vale,
        alPoner(c, ultima) {
            const p = deEnlace(c, ajustes.nivel);
            if (ultima) { hacer({ ...p, jugadas: p.jugadas.slice(0, -1) }, p.jugadas.at(-1)!, false); return; }
            setPartida(p); setFin(null); setSel(null); setAnuncio(c.jugadas.length ? "Partida recuperada." : "Partida nueva.");
        },
        alRendirse(q) { terminar(q === 0 ? 1 : 0, q); },
        alInvitar: () => pasarA("enlace"),
    });
    const yo: Lado = contra === "enlace" ? duelo.yo : 0, v = voz(contra, yo, COLORES), parada = r.fin || (contra === "enlace" && (!duelo.comun || duelo.rendido !== null));
    const miTurno = listo && !parada && (contra === "duo" || turno === yo);
    /** Quien entró a la sala ve el tablero desde su lado. `ver` lleva de la casilla al lugar en pantalla, y al revés. */
    const girado = yo === 1, ver = (i: number) => (girado ? 63 - i : i);
    const describir = (p: Pieza) => { const c = colorDe(p); if (!c) return "vacía"; const q = ladoDe(c), que = p === "B" || p === "N" ? "dama" : "peón"; return v.mio(q) ? `tu ${que}` : `${que} ${v.de(q, "")}`; };
    const legales = useMemo(() => (miTurno ? jugadas(estado) : []), [miTurno, estado]);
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
        almacen.current = almacenSeguro();
        cargar(codigoInvitado() ? "enlace" : "bot");
        setListo(true);
        return () => { worker.current?.terminate(); worker.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al montar: lee lo guardado una vez.
    }, []);

    useEffect(() => { if (listo && contra !== "enlace") guardarEstado<Guardado>(almacen.current, "damas", { v: 1, partida, ajustes }, contra === "duo" ? ":duo" : ""); }, [listo, partida, ajustes, contra]);

    const clave = claveDe(partida, contra);

    useEffect(() => {
        if (!listo) return;
        const leer = () => setCuenta(leerMarcador(almacen.current, "damas", clave));
        leer();
        const alGuardar = (e: StorageEvent) => { if (e.key === "juegos:damas:marcador") leer(); };
        addEventListener("storage", alGuardar);
        return () => removeEventListener("storage", alGuardar);
    }, [listo, clave]);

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
        const s = girado ? -lado : lado, paso = (i: number) => `translate(${(col(i) - col(destino)) * s}px, ${(fila(i) - fila(destino)) * s}px)`;
        const tramos = j.camino.length - 1;
        el.animate(j.camino.map((i, k) => ({ transform: paso(i), offset: k / tramos })), { duration: 220 + tramos * 170, easing: "cubic-bezier(.3, .7, .4, 1)" });
    }, [partida, girado]);

    /** La partida que quedó a medias en ese modo, o una nueva. */
    function cargar(c: Contra) {
        const g = c === "enlace" ? null : leerEstado(almacen.current, "damas", esGuardado, c === "duo" ? ":duo" : ""), a = g?.ajustes ?? ajustes;
        if (g) setAjustes(a);
        // Se rehace con las jugadas del motor, no con los objetos guardados (esGuardado ya comprobó que son legales).
        const guardada = g && { ...g.partida, jugadas: jugadasCanonicas(g.partida.empieza, g.partida.jugadas)! };
        setPartida(guardada && !resultado(reconstruir(guardada.empieza, guardada.jugadas)).fin ? guardada : partidaDe(a));
    }
    function pasarA(c: Contra) {
        if (contra === "enlace" && c !== "enlace") duelo.salir();
        setContra(c); setFin(null); setSel(null); setAnuncio(""); cargar(c);
    }

    /** `quedan`: las piezas de quien perdió por las reglas; sin piezas o sin jugadas. */
    function terminar(g: Lado | null, rendido: Lado | null, quedan = 0, p = partida) {
        const res: Resultado = g === null ? "empate" : g === (contra === "enlace" ? duelo.yo : 0) ? "ganada" : "perdida", en = contra === "bot" ? ` en ${NOMBRE_NIVEL[p.nivel]}` : "";
        if (contra === "enlace") duelo.contar(res); else setCuenta(sumarResultado(almacen.current, "damas", claveDe(p, contra), res));
        const titulo = g === null ? "Empate" : v.gana(g), pierde: Lado = g === 0 ? 1 : 0;
        const detalle = rendido !== null ? (v.mio(rendido) ? "Te rendiste." : "Tu rival se rindió.")
            : g === null ? "Pasaron 25 jugadas de cada uno sin comer ni mover un peón."
                : quedan ? `${v.hace(pierde, "Te quedaste", "se quedó", "se quedaron")} sin jugadas${v.mio(g) ? en : ""}.`
                    : contra === "bot" ? (g === 0 ? `Le comiste todas las piezas al bot${en}.` : "El bot te comió todas las piezas.")
                        : `${v.hace(g, "Comiste", "comió", "comieron")} todas las piezas ${contra === "duo" ? "del otro lado" : v.mio(g) ? "de tu rival" : "que tenías"}.`;
        setFin({ titulo, detalle });
        return titulo;
    }

    function hacer(p: PartidaDamas, j: Jugada, mia = true) {
        const quien = ladoDe(reconstruir(p.empieza, p.jugadas).turno);
        const nueva: PartidaDamas = { ...p, jugadas: [...p.jugadas, j] };
        porMover.current = p.jugadas.length;
        setPartida(nueva);
        setSel(null);
        const come = j.capturas.length ? `, ${j.capturas.length === 1 ? "come una pieza" : `come ${j.capturas.length} piezas`}` : "";
        let anunciar = `${v.hace(quien, "Mueves", "mueve", "mueven")} ${texto(j)}${come}.`;
        if (contra === "enlace" && mia) duelo.jugar(j.camino.join("-"));
        const tras = reconstruir(nueva.empieza, nueva.jugadas), r2 = resultado(tras);
        if (r2.fin) anunciar += ` ${terminar(r2.ganador === null ? null : ladoDe(r2.ganador), null, tras.tablero.filter((x) => colorDe(x) === tras.turno).length, p)}.`;
        else if (!v.mio(quien) && jugadas(tras).some((x) => x.capturas.length)) anunciar += contra === "duo" ? " Hay que comer." : " Tienes que comer.";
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
    // eslint-disable-next-line react-hooks/exhaustive-deps -- «hacer» nace en cada pintada; solo importan el turno y la partida
    }, [turnoBot, estado, partida]);

    const tocar = (i: number) => {
        if (!miTurno) return;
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
        if (colorDe(estado.tablero[i]) === estado.turno && obligadas.size) { setAnuncio("Tienes que comer con una de las piezas marcadas."); return; }
        setSel(null);
    };

    const alTecla = (e: KeyboardEvent<HTMLDivElement>) => {
        if (e.key === "Escape") { if (sel !== null) e.preventDefault(); setSel(null); return; }
        const k = moverEnRejilla(ver(foco), e.key, 8, 8);
        if (k === null) return;
        const n = ver(k);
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
    const otraVez = () => {
        // De a dos se turnan para partir.
        const a: Ajustes = contra === "duo" && r.fin ? { ...ajustes, empieza: partida.empieza === PERSONA ? "bot" : "persona" } : ajustes;
        setAjustes(a); empezar(a, "Partida nueva.");
    };
    const distintos = contra === "bot" && (ajustes.nivel !== partida.nivel || (ajustes.empieza === "persona") !== (partida.empieza === PERSONA));
    const puedeDeshacer = listo && !turnoBot && !r.fin && (contra === "duo" ? partida.jugadas.length > 0 : propias > 0);

    const comidas = ultima?.capturas ?? [];
    const tablero = (
        <div ref={refTablero} className="dm" role="group" aria-label={contra === "duo" ? "Tablero de damas: las claras van abajo" : `Tablero de damas: tú llevas ${COLORES[yo]}, abajo`} data-turno={turnoBot ? "bot" : miTurno ? "persona" : undefined} onKeyDown={alTecla}>
            {Array.from({ length: 64 }, (_, k) => {
                const i = ver(k), p = estado.tablero[i];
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
                        {col(k) === 0 && <span className="dm-coord dm-coord-fila" aria-hidden="true">{8 - fila(i)}</span>}
                        {fila(k) === 7 && <span className="dm-coord dm-coord-col" aria-hidden="true">{String.fromCharCode(97 + col(i))}</span>}
                        {p && <Ficha p={p} />}
                        {comidas.includes(i) && <span key={`c${partida.jugadas.length}`} className="dm-comida" aria-hidden="true"><Ficha p={reconstruir(partida.empieza, partida.jugadas.slice(0, -1)).tablero[i]} /></span>}
                    </button>
                );
            })}
        </div>
    );

    const quedan = (q: Lado) => { const n = estado.tablero.filter((x) => { const c = colorDe(x); return c !== null && ladoDe(c) === q; }).length; return n === 1 ? "1 pieza" : `${n} piezas`; };
    const rendido = contra === "enlace" ? duelo.rendido : null;
    const estadoTexto = rendido !== null ? `${v.gana(rendido === 0 ? 1 : 0)}.` : r.fin ? (r.ganador ? `${v.gana(ladoDe(r.ganador))}.` : "Empate.")
        : obligadas.size ? (contra === "duo" ? `${v.turno(turno).slice(0, -1)}: tienen que comer.` : "Te toca: tienes que comer.") : v.turno(turno);

    return (
        <Partida
            juego="Damas"
            enVentana={enVentana}
            contra={contra}
            alContra={pasarA}
            duelo={duelo}
            termino={r.fin}
            rotulos={["Claras", "Oscuras"]}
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
            pensando={turnoBot || (contra === "enlace" && !parada && !miTurno)}
            puedeDeshacer={puedeDeshacer}
            alDeshacer={() => {
                if (!puedeDeshacer) return;
                if (contra === "duo") { setPartida({ ...partida, jugadas: partida.jugadas.slice(0, -1) }); setSel(null); setAnuncio("Se deshizo la última jugada."); return; }
                const js = partida.jugadas.slice(0, -2);
                if (distintos && !js.some((_, k) => (k % 2 === 0) === (partida.empieza === PERSONA))) { empezar(ajustes, "Deshiciste tu última jugada y la del bot. Desde aquí valen los ajustes nuevos."); return; }
                setPartida({ ...partida, jugadas: js });
                setSel(null);
                setAnuncio("Deshiciste tu última jugada y la del bot.");
            }}
            alNueva={otraVez}
            fin={fin}
            alJugarOtra={otraVez}
            avisoAjustes={distintos && (propias > 0 || r.fin) ? "Los cambios se aplican en la partida siguiente." : undefined}
            pie={
                <>
                    <p className="dm-leyenda">
                        <span><Ficha p="b" /> {inicial(v.quien(0))}: {quedan(0)}</span>
                        <span><Ficha p="n" /> {inicial(v.quien(1))}: {quedan(1)}</span>
                    </p>
                    <p className="pt-nota">Comer es obligatorio y hay que tomar la jugada que más come. El peón come solo hacia adelante; la dama se mueve y come a cualquier distancia.</p>
                </>
            }
        />
    );
}

