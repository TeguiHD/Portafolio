"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as Puntero } from "react";
import { useCopiar } from "@/lib/tools/copiar";
import { azarCon } from "../comun/azar";
import { almacenSeguro, guardarEstado, leerEstado, leerMarcador, sumarResultado, type Almacen, type Cuenta } from "../comun/marcador";
import { mostrarJuego, Segmentos, type Opcion } from "../comun/Partida";
import { abrirSala, leerCodigo, nuevoCodigo, type EstadoSala, type Sala } from "../comun/sala";
import type { PropsEscena } from "../registro";
import { nuevoCerebro, pensar, type NivelBot } from "./bot";
import { Dibujo, PROPORCION, PROPORCION_ALTA } from "./dibujo";
import { esTecla, Mandos } from "./mandos";
import { equipoDe, nuevoPartido, paso, PASOS, QUIETO, reloj, type Entrada, type Estado, type Suceso } from "./motor";
import { Adelanto, desempacar, desempacarEntradas, empacar, empacarEntradas, Fila } from "./red";
import { despertar, sonar } from "./sonido";
import "./pichanga.css";

/**
 * Pichanga: fútbol de calle, dos contra dos. El partido vive fuera de React (motor + canvas, 60 pasos por segundo); aquí se
 * guarda solo lo que se lee: el marcador, el reloj y en qué momento está. Quien crea una sala lleva el partido; quien se
 * suma ve su propia jugada al instante y se corrige con lo que llega (red.ts).
 */
type Modo = "bot" | "duo" | "enlace";
type Momento = "antes" | "jugando" | "pausa" | "fin";
const MODOS: Opcion<Modo>[] = [{ valor: "bot", nombre: "Contra el bot" }, { valor: "duo", nombre: "De a dos" }, { valor: "enlace", nombre: "Por enlace" }];
const NIVELES: Opcion<NivelBot>[] = [{ valor: "facil", nombre: "Fácil" }, { valor: "medio", nombre: "Medio" }, { valor: "dificil", nombre: "Difícil" }];
interface Ajustes { v: 1; nivel: NivelBot; sonido: boolean }
const esAjustes = (x: unknown): x is Ajustes => { const a = x as Ajustes | null; return !!a && a.v === 1 && NIVELES.some((n) => n.valor === a.nivel) && typeof a.sonido === "boolean"; };
const SALA: Record<EstadoSala, string> = {
    conectando: "Conectando con la sala", lista: "", "sin-sala": "Esa sala no existe o ya se cerró.", llena: "Esa sala ya está completa.", "otra-pestana": "Esta sala se abrió en otra pestaña.",
    vencida: "La sala se cerró. Crea otra para seguir.", "sin-red": "No se pudo conectar con la sala. Revisa tu conexión e inténtalo de nuevo.",
};
const semilla = () => crypto.getRandomValues(new Uint32Array(1))[0];

export function Pichanga({ enVentana }: PropsEscena) {
    const [modo, setModo] = useState<Modo>("bot"), [nivel, setNivel] = useState<NivelBot>("facil"), [sonido, setSonido] = useState(true);
    const [momento, setMomento] = useState<Momento>("antes"), [tanteo, setTanteo] = useState<[number, number]>([0, 0]), [tiempo, setTiempo] = useState("2:00"), [oro, setOro] = useState(false);
    const [aviso, setAviso] = useState<{ texto: string; id: number } | null>(null), [anuncio, setAnuncio] = useState(""), [cuenta, setCuenta] = useState<Cuenta>({ ganadas: 0, perdidas: 0, empates: 0 });
    const [red, setRed] = useState<{ estado: EstadoSala; yo: number; estan: number[]; directas: number[]; espera: boolean } | null>(null), [codigo, setCodigo] = useState(""), [malCodigo, setMalCodigo] = useState(false);
    const [invitado, setInvitado] = useState(false), [llena, setLlena] = useState(false), [tactil, setTactil] = useState(false);
    const { copiado, fallo, copiar } = useCopiar();
    const lienzo = useRef<HTMLCanvasElement>(null), escenario = useRef<HTMLDivElement>(null), almacen = useRef<Almacen | null>(null);
    const j = useRef({
        e: nuevoPartido(1), mandos: new Mandos(), cerebros: [0, 1, 2, 3].map(nuevoCerebro), azar: azarCon(1), dibujo: null as Dibujo | null, sala: null as Sala | null,
        filas: new Map<number, Fila>(), adelanto: null as Adelanto | null, modo: "bot" as Modo, nivel: "facil" as NivelBot, sonido: true, momento: "antes" as Momento, visto: "", tick: 0, goles: "0-0",
    });
    const yo = red?.yo ?? 0, miEquipo = modo === "enlace" && yo > 0 ? equipoDe(yo) : 0, visita = modo === "enlace" && yo > 0;

    const pasarA = useCallback((m: Momento) => { j.current.momento = m; setMomento(m); }, []);
    const decir = useCallback((texto: string, voz = texto) => { setAviso({ texto, id: ++j.current.tick }); setAnuncio(voz); }, []);

    // ——— Medida, tema y temporada ———
    const medir = useCallback(() => {
        const c = lienzo.current, s = escenario.current, x = j.current;
        if (!c || !s) return;
        const r = s.getBoundingClientRect(); if (!r.width || !r.height) return;
        const z = r.width / (s.offsetWidth || r.width), W = s.clientWidth, H = s.clientHeight, alta = s.hasAttribute("data-llena") && H > W, p = alta ? PROPORCION_ALTA : PROPORCION, w = Math.min(W, H * p);
        c.style.width = `${w}px`; c.style.height = `${w / p}px`;
        x.dibujo?.medir(w * z, (w / p) * z, alta, x.modo === "enlace" && (x.sala?.yo ?? 0) % 2 === 1);
    }, []);
    useEffect(() => {
        const x = j.current, html = document.documentElement, d = (x.dibujo = new Dibujo(lienzo.current!, matchMedia("(prefers-reduced-motion: reduce)").matches));
        const ambiente = () => d.ambiente(html.dataset.tema !== "claro", html.dataset.temporada ?? null);
        ambiente(); medir();
        const mo = new MutationObserver(ambiente), ro = new ResizeObserver(medir);
        mo.observe(html, { attributes: true, attributeFilter: ["data-tema", "data-temporada"] }); ro.observe(escenario.current!);
        const a = (almacen.current = almacenSeguro()), g = leerEstado(a, "pichanga", esAjustes);
        if (g) { setNivel(g.nivel); setSonido(g.sonido); }
        setTactil(matchMedia("(pointer: coarse)").matches);
        const deEnlace = leerCodigo(new URLSearchParams(location.search).get("sala") ?? "");
        if (deEnlace) { setModo("enlace"); setCodigo(deEnlace); setInvitado(true); }
        return () => { mo.disconnect(); ro.disconnect(); x.sala?.cerrar(); x.sala = null; };
    }, [medir]);
    useEffect(() => { Object.assign(j.current, { modo, nivel, sonido }); guardarEstado<Ajustes>(almacen.current, "pichanga", { v: 1, nivel, sonido }); setCuenta(leerMarcador(almacen.current, "pichanga", nivel)); }, [modo, nivel, sonido]);

    // ——— Lo que pasa en la cancha ———
    const contar = useCallback((sucesos: Suceso[], e: Estado) => {
        const x = j.current, mio = x.modo === "enlace" ? equipoDe(Math.max(0, x.sala?.yo ?? 0)) : 0;
        for (const s of sucesos) {
            x.dibujo?.suceso(s, e); if (x.sonido) sonar(s);
            if (s.que === "gol") {
                const quien = x.modo === "duo" ? (s.equipo ? "Gol naranjo" : "Gol turquesa") : s.equipo === mio ? "¡Gol!" : "Gol rival";
                decir(quien, `${quien.replace(/[¡!]/g, "")}${s.propio ? ", en contra" : ""}. Van ${e.goles[mio]} a ${e.goles[1 - mio]}.`);
            } else if (s.que === "aviso") decir("¡Auto!", "Viene un auto: sal del carril marcado.");
            else if (s.que === "oro") decir("El que hace el gol gana");
            else if (s.que === "fin") {
                const gane = s.gana === mio;
                if (x.modo === "bot") setCuenta(sumarResultado(almacen.current, "pichanga", x.nivel, gane ? "ganada" : "perdida"));
                setAnuncio(`Terminó. ${x.modo === "duo" ? `Gana ${s.gana ? "naranjo" : "turquesa"}` : gane ? "Ganaste" : "Perdiste"} ${Math.max(...e.goles)} a ${Math.min(...e.goles)}.`);
                pasarA("fin");
            }
        }
    }, [decir, pasarA]);

    // ——— El partido, 60 pasos por segundo sin importar la pantalla ———
    useEffect(() => {
        let vivo = true, id = 0, antes = performance.now(), debe = 0;
        const x = j.current, listas: Entrada[] = [QUIETO, QUIETO, QUIETO, QUIETO];
        const mundo = (a: number, b: number) => x.dibujo!.haciaMundo(a, b);
        const unPaso = () => {
            x.tick++;
            const s = x.sala, enLinea = x.modo === "enlace" && s;
            if (enLinea && s.yo > 0) { // Quien se sumó.
                const mia = x.mandos.leer(0, false, mundo); if (!x.adelanto) return;
                contar(x.adelanto.avanzar(mia).filter((z) => z.que === "patada" || z.que === "rebote" || z.que === "pique"), x.adelanto.estado ?? x.e);
                if (x.tick % 2 === 0) s.enviar(empacarEntradas(x.adelanto.numero, x.adelanto.ultimas));
                return;
            }
            for (let i = 0; i < 4; i++) {
                const fila = enLinea && i > 0 && s.estan.has(i) ? x.filas.get(i) : undefined;
                listas[i] = i === 0 ? x.mandos.leer(0, x.modo === "duo", mundo) : x.modo === "duo" && i === 1 ? x.mandos.leer(1, true, mundo) : fila ? fila.tomar() : pensar(x.e, i, x.nivel, x.cerebros[i], x.azar);
            }
            contar(paso(x.e, listas), x.e);
            if (enLinea) { const todas = [...s.estan].every((p) => p === 0 || s.directa(p)); if (x.tick % (todas ? 2 : 4) === 0) s.enviar(empacar(x.e, listas, [0, 1, 2, 3].map((i) => x.filas.get(i)?.contada ?? 0))); }
        };
        const cuadro = (ms: number) => {
            if (!vivo) return;
            id = requestAnimationFrame(cuadro);
            debe = Math.min(debe + ms - antes, 250); antes = ms;
            const corre = x.momento === "jugando" || (x.momento === "fin" && !!x.sala);
            for (; debe >= 1000 / PASOS - 0.5; debe -= 1000 / PASOS) if (corre) unPaso();
            // La pantalla solo se vuelve a pintar si algo se mueve: en espera, un cuadro de cada seis.
            if (x.momento !== "jugando" && x.visto === "quieto" && ++x.tick % 6) return;
            const s = x.sala, en = x.modo === "enlace" && s, e = (en && s.yo > 0 && x.adelanto?.estado) || x.e, mio = en ? Math.max(0, s.yo) : 0;
            const marcas = [0, 1, 2, 3].map((i) => (x.modo === "duo" ? ["Jugador 1", "Jugador 2", null, null][i] : i === mio ? "Tú" : en && s.estan.has(i) ? (equipoDe(i) === equipoDe(mio) ? "Tu equipo" : "Rival") : null));
            x.dibujo?.pintar(e, { marcas, ms, corrido: en && s.yo > 0 ? x.adelanto?.corrido : undefined });
            x.visto = x.momento === "jugando" ? "" : "quieto";
            const oficial = `${e.goles[0]}-${e.goles[1]}`, t = reloj(e);
            if (oficial !== x.goles) { x.goles = oficial; setTanteo([e.goles[0], e.goles[1]]); }
            setTiempo(t); setOro(e.oro);
        };
        id = requestAnimationFrame(cuadro);
        return () => { vivo = false; cancelAnimationFrame(id); };
    }, [contar]);

    // ——— Pantalla completa en el teléfono: la capa superior del navegador, sin mover nada de lugar ———
    const agrandar = useCallback((si: boolean) => {
        const s = escenario.current; if (!s) return;
        if (si) { s.setAttribute("popover", "manual"); s.setAttribute("data-llena", ""); s.showPopover?.(); } else { if (s.matches(":popover-open")) s.hidePopover(); s.removeAttribute("popover"); s.removeAttribute("data-llena"); }
        setLlena(si); requestAnimationFrame(medir);
    }, [medir]);

    const empezar = useCallback(() => {
        const x = j.current;
        despertar(); x.e = nuevoPartido(semilla()); x.azar = azarCon(semilla()); x.cerebros = [0, 1, 2, 3].map(nuevoCerebro); x.mandos.soltarTodo();
        setAviso(null); pasarA("jugando"); setAnuncio("Empieza el partido.");
        const chica = matchMedia("(pointer: coarse) and (max-width: 900px), (pointer: coarse) and (max-height: 500px)").matches;
        if (chica && !enVentana) agrandar(true); else mostrarJuego(escenario.current);
        escenario.current?.focus({ preventScroll: true });
    }, [agrandar, enVentana, pasarA]);
    const pausar = useCallback(() => { if (j.current.momento === "jugando" && !j.current.sala) { j.current.mandos.soltarTodo(); pasarA("pausa"); setAnuncio("En pausa."); } }, [pasarA]);
    const seguir = () => { despertar(); pasarA("jugando"); escenario.current?.focus({ preventScroll: true }); };
    useEffect(() => { const f = () => { if (document.hidden) { j.current.mandos.soltarTodo(); pausar(); } }; document.addEventListener("visibilitychange", f); return () => document.removeEventListener("visibilitychange", f); }, [pausar]);

    // ——— Por enlace ———
    const salir = useCallback(() => {
        const x = j.current; x.sala?.cerrar(); x.sala = null; x.adelanto = null; x.filas.clear(); x.e = nuevoPartido(1); x.goles = ""; setRed(null); pasarA("antes");
        if (location.search.includes("sala=")) history.replaceState(history.state, "", location.pathname);
    }, [pasarA]);
    const entrar = useCallback((cod: string, crear: boolean) => {
        const x = j.current; x.sala?.cerrar(); despertar();
        const mirar = () => {
            const s = x.sala; if (!s) return;
            setRed((r) => ({ estado: s.estado, yo: s.yo, estan: [...s.estan].sort(), directas: [...s.estan].filter((p) => s.directa(p)), espera: r?.espera ?? true }));
            if (s.yo > 0 && !x.adelanto) { x.adelanto = new Adelanto(s.yo); medir(); }
            if (s.yo === 0) for (const p of [1, 2, 3]) { if (!s.estan.has(p)) x.filas.delete(p); else if (!x.filas.has(p)) x.filas.set(p, new Fila()); }
        };
        x.sala = abrirSala({ juego: "pichanga", codigo: cod, crear, max: 4, oyente: {
            alCambiar: mirar,
            alMensaje(de, t) {
                if (x.sala?.yo === 0) { const d = desempacarEntradas(t); if (d) x.filas.get(de)?.recibir(d.ultima, d.lista); return; }
                if (de !== 0 || !x.adelanto) return;
                const f = desempacar(t); if (!f) return;
                const antes = x.adelanto.oficial, e = f.estado;
                if (!x.adelanto.corregir(f)) return;
                if (x.momento !== "jugando" && e.fase !== "fin") { setRed((r) => r && { ...r, espera: false }); setAviso(null); pasarA("jugando"); const chica = matchMedia("(pointer: coarse) and (max-width: 900px), (pointer: coarse) and (max-height: 500px)").matches; if (chica) agrandar(true); }
                // Los goles, el auto y el final los cuenta quien lleva el partido: se reconocen comparando dos fotos.
                const s: Suceso[] = [];
                if (antes && e.goles[0] + e.goles[1] > antes.goles[0] + antes.goles[1]) { const eq = e.goles[0] > antes.goles[0] ? 0 : 1; s.push({ que: "gol", equipo: eq, quien: e.toco, propio: e.toco >= 0 && equipoDe(e.toco) !== eq }); }
                if (antes && !antes.auto && e.auto) s.push({ que: "aviso" });
                if (antes && !antes.oro && e.oro) s.push({ que: "oro" });
                if (e.fase === "fin" && x.momento === "jugando") s.push({ que: "fin", gana: e.goles[0] > e.goles[1] ? 0 : 1 });
                if (s.length) contar(s, e);
            },
        } });
        setCodigo(cod); setMalCodigo(false); setRed({ estado: "conectando", yo: crear ? 0 : -1, estan: crear ? [0] : [], directas: [], espera: true });
        history.replaceState(history.state, "", `${location.pathname}?sala=${cod}`);
    }, [agrandar, contar, medir, pasarA]);
    const cambiarModo = (m: Modo) => { salir(); setModo(m); setTanteo([0, 0]); };
    const invitacion = () => `${location.origin}/juegos/pichanga?sala=${codigo}`;
    const compartir = async () => { const url = invitacion(); if (tactil && typeof navigator.share === "function") { try { await navigator.share({ title: "Pichanga", text: "Te invito a una pichanga", url }); return; } catch (e) { if ((e as Error).name === "AbortError") return; } } void copiar(url, "sala"); };

    // ——— Teclado y dedos ———
    const alTeclear = (e: KeyboardEvent<HTMLDivElement>) => {
        if (e.ctrlKey || e.metaKey || e.altKey || e.target !== e.currentTarget) return;
        if (e.type === "keydown" && (e.code === "KeyP" || e.code === "Escape")) { if (momento === "jugando") { e.preventDefault(); pausar(); } else if (momento === "pausa") { e.preventDefault(); seguir(); } return; }
        if (!esTecla(e.code) || momento !== "jugando") return;
        e.preventDefault(); j.current.mandos.apretar(e.code, e.type === "keydown");
    };
    const toques = useRef(new Map<number, { x: number; y: number; de: 0 | 1 }>());
    const alTocar = (e: Puntero<HTMLDivElement>) => {
        if (e.pointerType === "mouse" || momento !== "jugando" || (e.target as Element).closest("button")) return;
        const r = e.currentTarget.getBoundingClientRect(), alta = r.height > r.width, de = modo === "duo" && (alta ? e.clientY < r.top + r.height / 2 : e.clientX > r.left + r.width / 2) ? 1 : 0;
        if ([...toques.current.values()].some((t) => t.de === de)) { j.current.mandos.dedos[de].pica = true; return; }
        toques.current.set(e.pointerId, { x: e.clientX, y: e.clientY, de }); e.currentTarget.setPointerCapture(e.pointerId);
    };
    const alMover = (e: Puntero<HTMLDivElement>) => {
        const t = toques.current.get(e.pointerId); if (!t) return;
        const dx = e.clientX - t.x, dy = e.clientY - t.y, l = Math.hypot(dx, dy), R = 46, d = j.current.mandos.dedos[t.de];
        if (l > R) { t.x = e.clientX - (dx / l) * R; t.y = e.clientY - (dy / l) * R; } // La palanca sigue al dedo.
        if (l < 7) { d.x = d.y = 0; } else { d.x = dx / Math.max(l, R); d.y = dy / Math.max(l, R); }
    };
    const alSoltar = (e: Puntero<HTMLDivElement>) => { const t = toques.current.get(e.pointerId); if (!t) return; toques.current.delete(e.pointerId); const d = j.current.mandos.dedos[t.de]; d.x = d.y = 0; if (modo === "duo") d.pulso = 15; };
    const boton = (que: "patea" | "pica") => ({
        onPointerDown: (e: Puntero<HTMLButtonElement>) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); j.current.mandos.dedos[0][que] = true; },
        onLostPointerCapture: () => { j.current.mandos.dedos[0][que] = false; },
    });

    const [a, b] = miEquipo ? [tanteo[1], tanteo[0]] : tanteo, nombres = modo === "duo" ? ["Turquesa", "Naranjo"] : ["Tú", modo === "bot" ? "Bot" : "Rival"];
    const conectada = red?.estado === "lista", cuantos = red?.estan.length ?? 0, lentas = red && conectada && cuantos > 1 && (visita ? !red.directas.includes(0) : red.estan.some((p) => p > 0 && !red.directas.includes(p)));
    const anfitrionAusente = visita && conectada && !red!.estan.includes(0);
    const gane = a > b, titular = modo === "duo" ? `Gana ${tanteo[0] > tanteo[1] ? "turquesa" : "naranjo"}` : gane ? "Ganaste" : "Perdiste";
    const estado = momento === "jugando" ? (oro ? "El que hace el gol gana" : "En juego") : momento === "pausa" ? "En pausa" : momento === "fin" ? titular
        : modo === "enlace" ? (!red ? "Invita o entra con un código" : !conectada ? SALA[red.estado] : visita ? "Adentro. Falta que empiece quien creó la sala" : cuantos > 1 ? "Ya pueden empezar" : "Comparte el enlace y espera a que lleguen") : "A dos minutos o cinco goles";

    return (
        <div className="pt" data-ventana={enVentana || undefined}>
            <div className="pt-cuerpo">
                <div className="pt-tablero">
                    <div ref={escenario} className="pi-escenario" tabIndex={0} role="group" aria-label={`Cancha. ${nombres[0]} ${a}, ${nombres[1]} ${b}. ${estado}`} data-momento={momento} data-modo={modo}
                        onKeyDown={alTeclear} onKeyUp={alTeclear} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) { j.current.mandos.soltarTodo(); pausar(); } }}
                        onPointerDown={alTocar} onPointerMove={alMover} onPointerUp={alSoltar} onLostPointerCapture={alSoltar} onContextMenu={(e) => { if (tactil) e.preventDefault(); }}>
                        <canvas ref={lienzo} aria-hidden="true" />
                        <div className="pi-tanteo" aria-hidden="true" data-oro={oro || undefined}><span data-e={miEquipo}>{nombres[0]}</span><b>{a}</b><time>{oro ? "Oro" : tiempo}</time><b>{b}</b><span data-e={1 - miEquipo}>{nombres[1]}</span></div>
                        {aviso && momento === "jugando" ? <p key={aviso.id} className="pi-aviso" aria-hidden="true">{aviso.texto}</p> : null}
                        {momento === "jugando" && tactil && modo !== "duo" ? <div className="pi-botones"><button type="button" tabIndex={-1} className="pi-pica" {...boton("pica")}>Pique</button><button type="button" tabIndex={-1} className="pi-patea" {...boton("patea")}>Patear</button></div> : null}
                        {momento === "jugando" && llena ? <button type="button" className="pi-pausa" aria-label={red ? "Salir de pantalla completa" : "Pausa"} onClick={() => (red ? agrandar(false) : pausar())}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" /></svg></button> : null}
                        {momento !== "jugando" ? (
                            <div className="pi-centro">
                                {momento === "fin" ? <p className="pi-final"><strong>{titular}</strong> {Math.max(a, b)} a {Math.min(a, b)}</p> : null}
                                {modo === "enlace" && (!red || visita || cuantos < 2) ? null
                                    : <button type="button" className="boton lleno" onClick={momento === "pausa" ? seguir : empezar}>{momento === "pausa" ? "Seguir" : momento === "fin" ? "La revancha" : "Empezar"}</button>}
                                {llena ? <button type="button" className="boton linea" onClick={() => agrandar(false)}>Salir</button> : null}
                            </div>
                        ) : null}
                    </div>
                </div>
                <div className="pt-panel">
                    <p className="pt-estado">{anfitrionAusente ? "Quien creó la sala perdió la conexión" : estado}</p>
                    <p className="pt-anuncio" aria-live="polite" aria-atomic="true">{anuncio}</p>
                    <Segmentos nombre="Cómo jugar" opciones={MODOS} valor={modo} alCambiar={cambiarModo} />
                    {modo === "enlace" ? (
                        red && (conectada || red.estado === "conectando") ? (
                            <div className="pi-sala">
                                <p className="pi-codigo"><span>Código</span> <output>{codigo.slice(0, 3)} {codigo.slice(3)}</output></p>
                                <div className="pt-botones">
                                    {visita ? null : <button type="button" className="boton lleno" onClick={() => void compartir()}>{copiado === "sala" ? "Enlace copiado" : "Compartir enlace"}</button>}
                                    <button type="button" className="boton" onClick={salir}>Salir de la sala</button>
                                </div>
                                <p className="pt-nota" role="status">{fallo === "sala" ? `No se pudo copiar. El enlace es ${invitacion()}` : cuantos > 1 ? `Son ${cuantos}. ${cuantos < 4 ? "Los puestos libres los juega el bot." : "Equipos completos."}` : "Caben hasta cuatro. Los puestos libres los juega el bot."}</p>
                                {lentas ? <p className="pt-nota">La conexión directa no resultó: el partido pasa por el servidor y puede sentirse lento.</p> : null}
                            </div>
                        ) : (
                            <div className="pi-sala">
                                <button type="button" className="boton lleno" onClick={() => entrar(nuevoCodigo(), true)}>Crear una sala</button>
                                <form onSubmit={(e) => { e.preventDefault(); const c = leerCodigo(codigo); if (c) entrar(c, false); else setMalCodigo(true); }}>
                                    <label htmlFor="pi-codigo">{invitado ? "Te invitaron con este código" : "¿Te invitaron? Escribe el código"}</label>
                                    <div><input id="pi-codigo" value={codigo} onChange={(e) => { setCodigo(e.target.value); setMalCodigo(false); setInvitado(false); }} autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={90} aria-invalid={malCodigo || undefined} aria-describedby={malCodigo ? "pi-mal" : undefined} /><button type="submit" className="boton">Entrar</button></div>
                                    {malCodigo ? <p id="pi-mal" className="pi-mal">El código tiene seis letras y números, como K7M 2QX.</p> : red ? <p className="pi-mal" role="alert">{SALA[red.estado]}</p> : null}
                                </form>
                                <p className="pt-nota">Los equipos se conectan directo entre ustedes, así que el navegador de cada uno conoce la dirección IP del otro. No hay chat y nada queda guardado.</p>
                            </div>
                        )
                    ) : <Segmentos nombre="Nivel del bot" opciones={NIVELES} valor={nivel} alCambiar={(v: NivelBot) => setNivel(v)} />}
                    {modo === "bot" ? <dl className="pt-marcador pi-cuenta" aria-label="Marcador en este nivel"><div><dt>Ganados</dt><dd>{cuenta.ganadas}</dd></div><div><dt>Perdidos</dt><dd>{cuenta.perdidas}</dd></div></dl> : null}
                    <label className="pi-sonido"><input type="checkbox" checked={sonido} onChange={(e) => setSonido(e.target.checked)} /> Sonido</label>
                </div>
            </div>
        </div>
    );
}
