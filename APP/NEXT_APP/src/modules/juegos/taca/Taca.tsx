"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as Puntero } from "react";
import { azarCon } from "../comun/azar";
import { Invitacion, InvitarAlFin, Previa, SALA, SinMesa, useCompartirSala } from "../comun/Invitacion";
import { almacenSeguro, guardarEstado, leerEstado, leerMarcador, sumarResultado, type Almacen, type Cuenta } from "../comun/marcador";
import { Glifo } from "../comun/glifos";
import { BotonAgrandar, creciendo, llenar } from "../comun/inmersion";
import { mostrarJuego, Segmentos, type Opcion } from "../comun/Partida";
import { abrirSala, leerCodigo, type EstadoSala, type Sala } from "../comun/sala";
import { despertar } from "../comun/sonido";
import type { PropsEscena } from "../registro";
import { nuevoCerebro, pensar, type NivelBot } from "./bot";
import { Dibujo } from "./dibujo";
import { esTecla, Mandos, type Asiento } from "./mandos";
import { GOLES_GANA, nuevoPartido, paso, PASOS, QUIETO, type Entrada, type Equipo, type Estado, type Suceso } from "./motor";
import { Adelanto, desempacar, desempacarEntradas, empacar, empacarEntradas, Fila } from "./red";
import { sonar } from "./sonido";
import "../comun/cancha.css";
import "./taca.css";

/**
 * Taca-taca: once monos por lado y una bola, a cinco goles. El partido vive fuera de React (motor + WebGL, 60 pasos por segundo);
 * aquí se guarda solo lo que se lee. Quien crea una sala lleva el partido; quien se suma ve moverse sus barras al instante y se
 * corrige con lo que llega (red.ts).
 */
type Modo = "bot" | "duo" | "enlace";
type Momento = "antes" | "jugando" | "pausa" | "fin";
const MODOS: Opcion<Modo>[] = [{ valor: "bot", nombre: "Contra el bot" }, { valor: "duo", nombre: "De a dos" }, { valor: "enlace", nombre: "Por enlace" }];
const NIVELES: Opcion<NivelBot>[] = [{ valor: "facil", nombre: "Fácil" }, { valor: "medio", nombre: "Medio" }, { valor: "dificil", nombre: "Difícil" }];
interface Ajustes { v: 1; nivel: NivelBot; sonido: boolean }
const esAjustes = (x: unknown): x is Ajustes => { const a = x as Ajustes | null; return !!a && a.v === 1 && NIVELES.some((n) => n.valor === a.nivel) && typeof a.sonido === "boolean"; };
const semilla = () => crypto.getRandomValues(new Uint32Array(1))[0];
/** Cuántos milímetros de mesa hay que mover el cursor, o el dedo, para llevar las barras de un tope al otro. */
const MOUSE = 235, DEDO = 165, PROPORCION = 1.871;

export function Taca({ enVentana }: PropsEscena) {
    const [modo, setModo] = useState<Modo>("bot"), [nivel, setNivel] = useState<NivelBot>("facil"), [sonido, setSonido] = useState(true);
    const [momento, setMomento] = useState<Momento>("antes"), [tanteo, setTanteo] = useState<[number, number]>([0, 0]);
    const [aviso, setAviso] = useState<{ texto: string; id: number } | null>(null), [anuncio, setAnuncio] = useState(""), [cuenta, setCuenta] = useState<Cuenta>({ ganadas: 0, perdidas: 0, empates: 0 });
    const [red, setRed] = useState<{ estado: EstadoSala; yo: number; estan: number[]; directas: number[] } | null>(null), [codigo, setCodigo] = useState("");
    const [invitado, setInvitado] = useState(false), [llena, setLlena] = useState(false), [tactil, setTactil] = useState(false), [sinGrafica, setSinGrafica] = useState(false), [intento, setIntento] = useState(0), [ayuda, setAyuda] = useState(0);
    const lienzo = useRef<HTMLCanvasElement>(null), escenario = useRef<HTMLDivElement>(null), almacen = useRef<Almacen | null>(null);
    const j = useRef({
        e: nuevoPartido(1), mandos: new Mandos(), cerebro: nuevoCerebro(), azar: azarCon(1), dibujo: null as Dibujo | null, sala: null as Sala | null, fila: null as Fila | null, adelanto: null as Adelanto | null,
        modo: "bot" as Modo, nivel: "facil" as NivelBot, sonido: true, momento: "antes" as Momento, visto: false, tick: 0, goles: "0-0", alta: false,
    });
    const compartir = useCompartirSala("taca-taca", "Taca-taca", "Te juego un taca-taca", codigo, tactil);
    const yo = red?.yo ?? 0, visita = modo === "enlace" && yo > 0, miEquipo: Equipo = visita ? 1 : 0;

    const pasarA = useCallback((m: Momento) => { j.current.momento = m; j.current.visto = false; setMomento(m); }, []);
    const decir = useCallback((texto: string, voz = texto) => { setAviso({ texto, id: ++j.current.tick }); setAnuncio(voz); }, []);

    // ——— Medida, tema y temporada ———
    const medir = useCallback(() => {
        const c = lienzo.current, s = escenario.current, x = j.current;
        if (!c || !s || creciendo(s)) return;
        const r = s.getBoundingClientRect(); if (!r.width || !r.height) return;
        const z = r.width / (s.offsetWidth || r.width), W = s.clientWidth, H = s.clientHeight, alta = H > W;
        c.style.width = `${W}px`; c.style.height = `${H}px`; x.alta = x.mandos.alta = alta; x.visto = false;
        x.dibujo?.medir(W * z, H * z, alta, x.modo === "enlace" && (x.sala?.yo ?? 0) === 1);
    }, []);
    useEffect(() => {
        const x = j.current, a = (almacen.current = almacenSeguro()), g = leerEstado(a, "taca-taca", esAjustes);
        if (g) { setNivel(g.nivel); setSonido(g.sonido); }
        setTactil(matchMedia("(pointer: coarse)").matches);
        const deEnlace = leerCodigo(new URLSearchParams(location.search).get("sala") ?? "");
        if (deEnlace) { setModo("enlace"); setCodigo(deEnlace); setInvitado(true); }
        return () => { x.sala?.cerrar(); x.sala = null; };
    }, []);
    // La mesa. Aparte de lo anterior para poder dibujarla de nuevo sin perder el partido si la tarjeta de video falló.
    useEffect(() => {
        const x = j.current, html = document.documentElement, c = lienzo.current!; let d: Dibujo;
        try { d = x.dibujo = new Dibujo(c, matchMedia("(prefers-reduced-motion: reduce)").matches); setSinGrafica(false); } catch { setSinGrafica(true); return; }
        const ambiente = () => { d.ambiente(html.dataset.tema !== "claro", html.dataset.temporada ?? null); x.visto = false; };
        ambiente(); medir();
        const mo = new MutationObserver(ambiente), ro = new ResizeObserver(medir), perdido = (e: Event) => { e.preventDefault(); setSinGrafica(true); };
        mo.observe(html, { attributes: true, attributeFilter: ["data-tema", "data-temporada"] }); ro.observe(escenario.current!); c.addEventListener("webglcontextlost", perdido);
        return () => { mo.disconnect(); ro.disconnect(); c.removeEventListener("webglcontextlost", perdido); x.dibujo = null; };
    }, [medir, intento]);
    useEffect(() => { Object.assign(j.current, { modo, nivel, sonido }); guardarEstado<Ajustes>(almacen.current, "taca-taca", { v: 1, nivel, sonido }); setCuenta(leerMarcador(almacen.current, "taca-taca", nivel)); }, [modo, nivel, sonido]);

    // ——— Lo que pasa en la mesa ———
    const contar = useCallback((sucesos: Suceso[], e: Estado) => {
        const x = j.current, mio = x.modo === "enlace" && x.sala?.yo === 1 ? 1 : 0;
        for (const s of sucesos) {
            x.dibujo?.suceso(s); if (x.sonido) sonar(s);
            if (s.que === "gol") {
                const quien = x.modo === "duo" ? (s.equipo ? "Gol naranjo" : "Gol turquesa") : s.equipo === mio ? "¡Gol!" : "Gol rival";
                decir(quien, `${quien.replace(/[¡!]/g, "")}. Van ${e.goles[mio]} a ${e.goles[1 - mio]}.`);
            } else if (s.que === "fin") {
                const gane = s.gana === mio;
                if (x.modo === "bot") setCuenta(sumarResultado(almacen.current, "taca-taca", x.nivel, gane ? "ganada" : "perdida"));
                setAnuncio(`Terminó. ${x.modo === "duo" ? `Gana ${s.gana ? "naranjo" : "turquesa"}` : gane ? "Ganaste" : "Perdiste"} ${Math.max(...e.goles)} a ${Math.min(...e.goles)}.`);
                pasarA("fin");
            }
        }
    }, [decir, pasarA]);

    // ——— El partido, 60 pasos por segundo sin importar la pantalla ———
    useEffect(() => {
        let vivo = true, id = 0, antes = performance.now(), debe = 0, lentos = 0, cuadros = 0;
        const x = j.current, PASO = 1000 / PASOS;
        /** Desde el otro lado de la mesa, arriba es hacia abajo; y con la mesa a lo largo, la derecha del equipo 0 es −y. */
        const leer = (a: Asiento, dos: boolean): Entrada => { const q = x.mandos.leer(a, dos), otro = x.sala?.yo === 1; return { ...q, y: otro !== x.alta ? -q.y : q.y }; };
        const unPaso = () => {
            x.tick++;
            const s = x.sala, enLinea = x.modo === "enlace" && s;
            if (enLinea && s.yo > 0) { // Quien se sumó.
                if (!x.adelanto) return;
                contar(x.adelanto.avanzar(leer(0, false)).filter((z) => z.que === "golpe" || z.que === "borde" || z.que === "toque"), x.adelanto.estado ?? x.e);
                if (x.tick % 2 === 0) s.enviar(empacarEntradas(x.adelanto.numero, x.adelanto.ultimas));
                return;
            }
            const duo = x.modo === "duo", rival = duo ? leer(1, true) : enLinea && s.estan.has(1) && x.fila ? x.fila.tomar() : enLinea ? QUIETO : pensar(x.e, 1, x.nivel, x.cerebro, x.azar), listas = [leer(0, duo), rival];
            contar(paso(x.e, listas), x.e);
            if (enLinea && x.tick % (s.directa(1) ? 2 : 4) === 0) s.enviar(empacar(x.e, listas, [0, x.fila?.contada ?? 0]));
        };
        const cuadro = (ms: number) => {
            if (!vivo) return;
            id = requestAnimationFrame(cuadro);
            const dt = Math.min(ms - antes, 250); antes = ms; debe = Math.min(debe + dt, 250);
            const corre = x.momento === "jugando" || (x.momento === "fin" && !!x.sala);
            for (; debe >= PASO - 0.5; debe -= PASO) if (corre) unPaso();
            // Quieta, la mesa no se vuelve a pintar.
            if (!corre && x.visto) return;
            const s = x.sala, e = (x.modo === "enlace" && s?.yo === 1 && x.adelanto?.estado) || x.e;
            x.dibujo?.pintar(e, { mios: x.modo === "duo" ? [0, 1] : [s?.yo === 1 ? 1 : 0], resto: corre ? Math.max(0, debe / PASO) : 0, dt: Math.min(dt, 50) / 1000, corrido: s?.yo === 1 ? x.adelanto?.corrido : undefined });
            x.visto = !corre;
            // Si el equipo no alcanza a 45 cuadros durante un par de segundos, baja la nitidez.
            if (corre && dt < 200) { cuadros++; if (dt > 23) lentos++; if (cuadros === 100) { if (lentos > 45) x.dibujo?.aliviar(); cuadros = lentos = 0; } }
            const van = `${e.goles[0]}-${e.goles[1]}`; if (van !== x.goles) { x.goles = van; setTanteo([e.goles[0], e.goles[1]]); }
        };
        id = requestAnimationFrame(cuadro);
        return () => { vivo = false; cancelAnimationFrame(id); };
    }, [contar]);

    // ——— A toda la ventana (comun/inmersion.tsx) ———
    const volver = useRef(() => {});
    const agrandar = useCallback((si: boolean) => {
        const s = escenario.current; if (!s) return;
        llenar(s, si, { alCambiar: () => setLlena(si), medir, alVolver: () => volver.current() });
    }, [medir]);

    const empezar = useCallback(() => {
        const x = j.current;
        despertar(); x.e = nuevoPartido(semilla()); x.azar = azarCon(semilla()); x.cerebro = nuevoCerebro(); x.mandos.soltarTodo(); x.mandos.altura = [0, 0]; x.dibujo?.reponer();
        setAviso(null); setAyuda((n) => n + 1); pasarA("jugando"); setAnuncio("Empieza el partido.");
        if (enVentana) mostrarJuego(escenario.current); else agrandar(true);
        escenario.current?.focus({ preventScroll: true });
    }, [agrandar, enVentana, pasarA]);
    const pausar = useCallback(() => { if (j.current.momento === "jugando" && !j.current.sala) { j.current.mandos.soltarTodo(); pasarA("pausa"); setAnuncio("En pausa."); } }, [pasarA]);
    useEffect(() => { volver.current = () => { pausar(); agrandar(false); }; }, [agrandar, pausar]);
    const seguir = () => { despertar(); pasarA("jugando"); escenario.current?.focus({ preventScroll: true }); };
    useEffect(() => { const f = () => { if (document.hidden) { j.current.mandos.soltarTodo(); pausar(); } }; document.addEventListener("visibilitychange", f); return () => document.removeEventListener("visibilitychange", f); }, [pausar]);

    // ——— Por enlace ———
    const salir = useCallback(() => {
        const x = j.current; x.sala?.cerrar(); x.sala = null; x.adelanto = null; x.fila = null; x.e = nuevoPartido(1); x.goles = ""; x.dibujo?.reponer(); setRed(null); pasarA("antes"); medir();
        if (location.search.includes("sala=")) history.replaceState(history.state, "", location.pathname);
    }, [medir, pasarA]);
    const entrar = useCallback((cod: string, crear: boolean) => {
        const x = j.current; x.sala?.cerrar(); despertar();
        const mirar = () => {
            const s = x.sala; if (!s) return;
            setRed({ estado: s.estado, yo: s.yo, estan: [...s.estan].sort(), directas: [...s.estan].filter((p) => s.directa(p)) });
            if (s.yo > 0 && !x.adelanto) { x.adelanto = new Adelanto(1); medir(); }
            if (s.yo === 0) { if (!s.estan.has(1)) x.fila = null; else x.fila ??= new Fila(); }
        };
        x.sala = abrirSala({ juego: "taca-taca", codigo: cod, crear, max: 2, oyente: {
            alCambiar: mirar,
            alMensaje(de, t) {
                if (x.sala?.yo === 0) { const d = desempacarEntradas(t); if (d) x.fila?.recibir(d.ultima, d.lista); return; }
                if (de !== 0 || !x.adelanto) return;
                const f = desempacar(t); if (!f) return;
                const antes = x.adelanto.oficial, e = f.estado;
                if (!x.adelanto.corregir(f)) return;
                if (x.momento !== "jugando" && e.fase !== "fin") { setAviso(null); setAyuda((n) => n + 1); x.dibujo?.reponer(); pasarA("jugando"); if (!enVentana) agrandar(true); }
                // Los goles y el final los cuenta quien lleva el partido: se reconocen comparando dos fotos.
                const s: Suceso[] = [];
                if (antes && e.goles[0] + e.goles[1] > antes.goles[0] + antes.goles[1]) s.push({ que: "gol", equipo: e.goles[0] > antes.goles[0] ? 0 : 1, y: e.bola.y, fuerza: 1 });
                if (e.fase === "fin" && x.momento === "jugando") s.push({ que: "fin", gana: e.goles[0] > e.goles[1] ? 0 : 1 });
                if (s.length) contar(s, e);
            },
        } });
        setCodigo(cod); setRed({ estado: "conectando", yo: crear ? 0 : -1, estan: crear ? [0] : [], directas: [] });
        history.replaceState(history.state, "", `${location.pathname}?sala=${cod}`);
    }, [agrandar, contar, enVentana, medir, pasarA]);
    const cambiarModo = (m: Modo) => { salir(); setModo(m); setTanteo([0, 0]); };

    // ——— Teclado, mouse y dedos ———
    const alTeclear = (e: KeyboardEvent<HTMLDivElement>) => {
        if (e.type === "keydown" && e.code === "Escape" && llena && (momento !== "jugando" || red)) { e.preventDefault(); agrandar(false); return; }
        if (e.ctrlKey || e.metaKey || e.altKey || e.target !== e.currentTarget) return;
        if (e.type === "keydown" && (e.code === "KeyP" || e.code === "Escape")) { if (momento === "jugando") { e.preventDefault(); pausar(); } else if (momento === "pausa") { e.preventDefault(); seguir(); } return; }
        if (!esTecla(e.code, j.current.alta) || momento !== "jugando") return;
        e.preventDefault(); j.current.mandos.apretar(e.code, e.type === "keydown");
    };
    /** Un punto de la pantalla, en milímetros de mesa a lo ancho, contados hacia donde «suben» las barras. */
    const anchoEn = (e: Puntero<HTMLDivElement>) => {
        const x = j.current, c = lienzo.current!.getBoundingClientRect(), y = x.dibujo?.haciaMesa(e.clientX - c.left, e.clientY - c.top)[1] ?? 0;
        return (x.sala?.yo === 1) !== x.alta ? -y : y;
    };
    const toques = useRef(new Map<number, { y: number; de: Asiento; golpe: boolean }>());
    const alTocar = (e: Puntero<HTMLDivElement>) => {
        if (momento !== "jugando" || (e.target as Element).closest("button")) return;
        const m = j.current.mandos;
        if (e.pointerType === "mouse") { if (e.button === 0) { m.patea[0] = true; e.currentTarget.setPointerCapture(e.pointerId); } return; }
        const r = e.currentTarget.getBoundingClientRect(), de = modo === "duo" && (r.height > r.width ? e.clientY < r.top + r.height / 2 : e.clientX > r.left + r.width / 2) ? 1 : 0;
        // Un segundo dedo del mismo lado es el golpe.
        const golpe = [...toques.current.values()].some((t) => t.de === de && !t.golpe); if (golpe) m.patea[de] = true;
        toques.current.set(e.pointerId, { y: anchoEn(e), de, golpe }); e.currentTarget.setPointerCapture(e.pointerId);
    };
    const alMover = (e: Puntero<HTMLDivElement>) => {
        if (momento !== "jugando") return;
        const m = j.current.mandos;
        if (e.pointerType === "mouse") { if (modo !== "duo") m.poner(0, (anchoEn(e) / MOUSE) * 100); return; }
        const t = toques.current.get(e.pointerId); if (!t || t.golpe) return;
        const y = anchoEn(e); m.poner(t.de, m.altura[t.de] + ((y - t.y) / DEDO) * 100); t.y = y;
    };
    const alSoltar = (e: Puntero<HTMLDivElement>) => {
        const m = j.current.mandos; if (e.pointerType === "mouse") { m.patea[0] = false; return; }
        const t = toques.current.get(e.pointerId); if (!t) return;
        toques.current.delete(e.pointerId); if (t.golpe) m.patea[t.de] = false; else if (modo === "duo") m.pulso[t.de] = 11;
    };

    const [a, b] = miEquipo ? [tanteo[1], tanteo[0]] : tanteo, nombres = modo === "duo" ? ["Turquesa", "Naranjo"] : ["Tú", modo === "bot" ? "Bot" : "Rival"];
    const conectada = red?.estado === "lista", cuantos = red?.estan.length ?? 0, lenta = conectada && cuantos > 1 && !red.directas.includes(visita ? 0 : 1), solo = conectada && momento !== "antes" && cuantos < 2;
    const titular = modo === "duo" ? `Gana ${tanteo[0] > tanteo[1] ? "turquesa" : "naranjo"}` : a > b ? "Ganaste" : "Perdiste";
    const estado = sinGrafica ? "Este navegador no puede dibujar la mesa en 3D" : momento === "jugando" ? "En juego" : momento === "pausa" ? "En pausa" : momento === "fin" ? titular
        : modo === "enlace" ? (!red ? "Invita o entra con un código" : !conectada ? SALA[red.estado] : visita ? "Adentro. Falta que empiece quien creó la sala" : cuantos > 1 ? "Ya pueden empezar" : "Comparte el enlace y espera a que llegue") : `A ${["cero", "uno", "dos", "tres", "cuatro", "cinco"][GOLES_GANA]} goles`;
    const como = modo === "duo" ? (tactil ? "Cada quien arrastra en su mitad; al soltar, pega" : "Turquesa: W, S y Espacio. Naranjo: flechas y Enter")
        : tactil ? "Arrastra para mover las barras. Mantén el botón y suéltalo para pegar" : "Mueve el mouse para llevar las barras. Mantén el clic y suéltalo para pegar";

    return (
        <div className="pt" data-ventana={enVentana || undefined}>
            <div className="pt-cuerpo">
                <div className="pt-tablero">
                    <div ref={escenario} className="pi-escenario tt" style={llena ? undefined : { aspectRatio: PROPORCION }} tabIndex={0} role="group" aria-label={`Mesa. ${nombres[0]} ${a}, ${nombres[1]} ${b}. ${estado}`} data-momento={momento} data-modo={modo} data-mouse={(!tactil && modo !== "duo") || undefined}
                        onKeyDown={alTeclear} onKeyUp={alTeclear} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) { j.current.mandos.soltarTodo(); pausar(); if (llena && e.relatedTarget) agrandar(false); } }}
                        onPointerDown={alTocar} onPointerMove={alMover} onPointerUp={alSoltar} onLostPointerCapture={alSoltar} onContextMenu={(e) => { if (tactil || momento === "jugando") e.preventDefault(); }}>
                        <canvas key={intento} ref={lienzo} aria-hidden="true" />
                        <div className="pi-tanteo tt-tanteo" aria-hidden="true"><span data-e={miEquipo}>{nombres[0]}</span><b>{a}</b><b>{b}</b><span data-e={1 - miEquipo}>{nombres[1]}</span></div>
                        {aviso && momento === "jugando" ? <p key={aviso.id} className="pi-aviso" aria-hidden="true">{aviso.texto}</p> : null}
                        {momento === "jugando" && ayuda === 1 ? <p className="tt-ayuda" aria-hidden="true">{como}</p> : null}
                        {momento === "jugando" && tactil && modo !== "duo" ? (
                            <div className="pi-botones"><button type="button" tabIndex={-1} className="pi-patea" onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); j.current.mandos.patea[0] = true; }} onLostPointerCapture={(e) => { e.stopPropagation(); j.current.mandos.patea[0] = false; }}>Pegar</button></div>
                        ) : null}
                        {momento === "jugando" && llena ? <button type="button" className="pi-pausa" aria-label={red ? "Salir de pantalla completa" : "Pausa"} onClick={() => (red ? agrandar(false) : pausar())}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" /></svg></button> : null}
                        {momento !== "jugando" || sinGrafica ? (
                            <div className="pi-centro">
                                {momento === "fin" ? <p className="pi-final"><strong>{titular}</strong> {Math.max(a, b)} a {Math.min(a, b)}</p> : null}
                                {sinGrafica ? <SinMesa alReintentar={() => setIntento((n) => n + 1)} /> : modo === "enlace"
                                    ? <Previa estado={red?.estado ?? null} invitado={invitado ? codigo : null} yo={yo} estan={red?.estan ?? []} max={2} alEntrar={entrar} alCompartir={compartir.compartir} copiado={compartir.copiado} alEmpezar={empezar} otra={momento === "fin"} />
                                    : <button type="button" className="boton lleno" onClick={momento === "pausa" ? seguir : empezar}><Glifo de="empezar" lado={18} />{momento === "pausa" ? "Seguir" : momento === "fin" ? "La revancha" : "Empezar"}</button>}
                                <InvitarAlFin si={modo === "bot" && momento === "fin"} alInvitar={() => cambiarModo("enlace")} />
                                {llena ? <button type="button" className="boton linea" onClick={() => agrandar(false)}>Salir</button> : null}
                            </div>
                        ) : null}
                    </div>
                </div>
                <div className="pt-panel">
                    <p className="pt-estado">{visita && solo ? "Quien creó la sala perdió la conexión" : solo ? "Tu rival perdió la conexión" : estado}</p>
                    <p className="pt-anuncio" aria-live="polite" aria-atomic="true">{anuncio}</p>
                    <Segmentos nombre="Cómo jugar" opciones={MODOS} valor={modo} alCambiar={cambiarModo} />
                    {modo === "enlace" ? (
                        <Invitacion yo={yo} estan={red?.estan ?? []} max={2} compartir={compartir} tactil={tactil} estado={red?.estado ?? null} codigo={codigo} visita={visita} invitado={invitado} alEntrar={entrar} alSalir={salir}>
                            <p className="pt-nota">Cada quien mira la mesa desde su lado. Al empezar, el juego llena la pantalla de los dos.</p>
                            {lenta ? <p className="pt-nota">La conexión directa no resultó: el partido pasa por el servidor y puede sentirse lento.</p> : null}
                        </Invitacion>
                    ) : modo === "bot" ? <Segmentos nombre="Nivel del bot" opciones={NIVELES} valor={nivel} alCambiar={(v: NivelBot) => setNivel(v)} /> : null}
                    <p className="pt-nota">{como}. Un toque corto es un pase; mientras más mantienes, más fuerte sale. Pegarle con la orilla del pie la manda en diagonal.</p>
                    {modo === "bot" ? <dl className="pt-marcador pi-cuenta" aria-label="Marcador en este nivel"><div><dt>Ganados</dt><dd>{cuenta.ganadas}</dd></div><div><dt>Perdidos</dt><dd>{cuenta.perdidas}</dd></div></dl> : null}
                    {enVentana || llena ? null : <div className="pt-botones"><BotonAgrandar llena={llena} alEntrar={() => { agrandar(true); escenario.current?.focus({ preventScroll: true }); }} /></div>}
                    <label className="pt-sonido"><input type="checkbox" checked={sonido} onChange={(e) => setSonido(e.target.checked)} /> Sonido</label>
                </div>
            </div>
        </div>
    );
}
