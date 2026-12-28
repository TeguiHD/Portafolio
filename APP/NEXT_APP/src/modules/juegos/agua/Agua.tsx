"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as Puntero } from "react";
import { modesto } from "@/modules/esquina/equipo";
import { azarCon } from "../comun/azar";
import { Glifo } from "../comun/glifos";
import { BotonAgrandar, creciendo, llenar } from "../comun/inmersion";
import { Invitacion, InvitarAlFin, Previa, SALA, useCompartirSala } from "../comun/Invitacion";
import { almacenSeguro, guardarEstado, leerEstado, leerMarcador, sumarResultado, type Almacen, type Cuenta } from "../comun/marcador";
import { mostrarJuego, Segmentos, type Opcion } from "../comun/Partida";
import { abrirSala, leerCodigo, type EstadoSala, type Sala } from "../comun/sala";
import { despertar } from "../comun/sonido";
import { BOTS } from "../dudo/relato";
import type { PropsEscena } from "../registro";
import { nuevoCerebro, pensar, type NivelBot } from "./bot";
import { Dibujo } from "./dibujo";
import { esTecla, Mandos } from "./mandos";
import { equipoDe, nuevoPartido, paso, PASOS, QUIETO, reloj, TOTAL, vivo, type Entrada, type Estado, type Suceso } from "./motor";
import { Adelanto, desempacar, desempacarEntradas, empacar, empacarEntradas, entreFotos, Fila } from "./red";
import { sonar, sonarChorro } from "./sonido";
import "../comun/cancha.css";
import "./agua.css";

/**
 * Guerra de agua: tres contra tres en un pasaje, contra bots o por enlace hasta seis. El partido vive fuera de React (motor y dibujo,
 * 60 pasos por segundo); aquí queda lo que se lee. Quien crea la sala lleva el partido y los puestos libres los juegan bots.
 */
type Modo = "bot" | "enlace"; type Momento = "antes" | "jugando" | "pausa" | "fin";
const MODOS: Opcion<Modo>[] = [{ valor: "bot", nombre: "Contra bots" }, { valor: "enlace", nombre: "Por enlace" }];
const NIVELES: Opcion<NivelBot>[] = [{ valor: "facil", nombre: "Fácil" }, { valor: "medio", nombre: "Medio" }, { valor: "dificil", nombre: "Difícil" }];
interface Ajustes { v: 1; nivel: NivelBot; sonido: boolean }
const esAjustes = (x: unknown): x is Ajustes => { const a = x as Ajustes | null; return !!a && a.v === 1 && NIVELES.some((n) => n.valor === a.nivel) && typeof a.sonido === "boolean"; };
const semilla = () => crypto.getRandomValues(new Uint32Array(1))[0]!, PUESTOS = Array.from({ length: TOTAL }, (_, i) => i), PERSONAS = ["Verde", "Naranjo", "Azul", "Rosado", "Amarillo", "Morado"];

export function Agua({ enVentana }: PropsEscena) {
    const [modo, setModo] = useState<Modo>("bot"), [nivel, setNivel] = useState<NivelBot>("facil"), [sonido, setSonido] = useState(true), [momento, setMomento] = useState<Momento>("antes");
    const [tanteo, setTanteo] = useState<[number, number]>([0, 0]), [tiempo, setTiempo] = useState("2:00"), [oro, setOro] = useState(false), [aviso, setAviso] = useState<{ texto: string; id: number; chico?: boolean } | null>(null), [anuncio, setAnuncio] = useState(""), [cuenta, setCuenta] = useState<Cuenta>({ ganadas: 0, perdidas: 0, empates: 0 });
    const [red, setRed] = useState<{ estado: EstadoSala; yo: number; estan: number[]; directas: number[] } | null>(null), [codigo, setCodigo] = useState(""), [invitado, setInvitado] = useState(false), [llena, setLlena] = useState(false), [tactil, setTactil] = useState(false), [sin3d, setSin3d] = useState(false), [tabla, setTabla] = useState<{ quien: number; suma: number }[]>([]);
    const lienzo = useRef<HTMLCanvasElement>(null), encima = useRef<HTMLCanvasElement>(null), escenario = useRef<HTMLDivElement>(null), almacen = useRef<Almacen | null>(null), palanca = useRef<HTMLSpanElement>(null), mirilla = useRef<HTMLSpanElement>(null);
    const j = useRef({ e: nuevoPartido(1), mandos: new Mandos(), cerebros: PUESTOS.map(nuevoCerebro), azar: azarCon(1), dibujo: null as Dibujo | null, sala: null as Sala | null, filas: new Map<number, Fila>(), adelanto: null as Adelanto | null, modo: "bot" as Modo, nivel: "facil" as NivelBot, sonido: true, momento: "antes" as Momento, tick: 0, id: 0, visto: "", mira: null as { x: number; y: number } | null, tactil: false }).current;
    const compartir = useCompartirSala("guerra-de-agua", "Guerra de agua", "Te invito a una guerra de agua", codigo, tactil), yo = Math.max(0, red?.yo ?? 0), visita = modo === "enlace" && yo > 0, mio = modo === "enlace" ? equipoDe(yo) : 0;
    const miPuesto = useCallback(() => (j.modo === "enlace" ? Math.max(0, j.sala?.yo ?? 0) : 0), [j]);
    const nombre = useCallback((i: number) => (i === miPuesto() ? "Tú" : j.modo === "enlace" && j.sala?.estan.has(i) ? PERSONAS[i]! : BOTS[i % BOTS.length]!), [j, miPuesto]);
    const pasarA = useCallback((m: Momento) => { j.momento = m; setMomento(m); }, [j]);
    const decir = useCallback((texto: string, voz = texto, chico = false) => { setAviso({ texto, id: ++j.id, chico }); if (voz) setAnuncio(voz); }, [j]);

    // ——— Medida, tema y equipo ———
    const medir = useCallback(() => { const s = escenario.current; if (!s || creciendo(s)) return; const r = s.getBoundingClientRect(), W = s.clientWidth, H = s.clientHeight, z = r.width / (s.offsetWidth || r.width || 1); if (!W || !H) return; const parada = H > W * 1.05, dedos = j.tactil && j.momento === "jugando"; j.dibujo?.medir(W * z, H * z, equipoDe(miPuesto()), { arriba: (s.hasAttribute("data-llena") ? 56 : 48) * z, abajo: (dedos && parada ? 150 : 4) * z }); }, [j, miPuesto]);
    useEffect(() => {
        const html = document.documentElement; let d: Dibujo | null = null;
        try { d = j.dibujo = new Dibujo(lienzo.current!, encima.current!, j.e, matchMedia("(prefers-reduced-motion: reduce)").matches, modesto()); } catch { j.dibujo = null; }
        const ambiente = () => d?.ambiente(html.dataset.tema !== "claro"), mo = new MutationObserver(ambiente), ro = new ResizeObserver(medir); ambiente(); mo.observe(html, { attributes: true, attributeFilter: ["data-tema"] }); ro.observe(escenario.current!);
        const id = requestAnimationFrame(() => {
            if (!d) setSin3d(true); j.tactil = matchMedia("(pointer: coarse)").matches; setTactil(j.tactil); const a = (almacen.current = almacenSeguro()), g = leerEstado(a, "guerra-de-agua", esAjustes); if (g) { setNivel(g.nivel); setSonido(g.sonido); }
            const c = leerCodigo(location.search); if (location.search.includes("sala=") && c) { j.modo = "enlace"; setModo("enlace"); setCodigo(c); setInvitado(true); } medir();
        });
        return () => { cancelAnimationFrame(id); mo.disconnect(); ro.disconnect(); j.sala?.cerrar(); j.sala = null; d?.cerrar(); j.dibujo = null; };
    }, [j, medir]);
    useEffect(() => { Object.assign(j, { modo, nivel, sonido }); const id = requestAnimationFrame(() => { if (almacen.current) guardarEstado<Ajustes>(almacen.current, "guerra-de-agua", { v: 1, nivel, sonido }); setCuenta(leerMarcador(almacen.current, "guerra-de-agua", nivel)); }); return () => cancelAnimationFrame(id); }, [modo, nivel, sonido, j]);
    useEffect(() => { medir(); }, [momento, tactil, red?.yo, medir]);

    // ——— Lo que pasa en el pasaje ———
    const contar = useCallback((sucesos: readonly Suceso[], e: Estado) => {
        const p = miPuesto(), eq = equipoDe(p);
        for (const s of sucesos) {
            j.dibujo?.suceso(s, e); if (j.sonido) sonar(s, p, s.que === "fin" ? s.gana === eq : s.que === "remojon" && equipoDe(s.quien) !== eq);
            if (s.que === "empieza") decir("¡Al agua!", "Empieza la guerra de agua.");
            else if (s.que === "remojon") { const quien = nombre(s.quien), por = s.por >= 0 ? nombre(s.por) : ""; if (s.quien === p) decir("Te empaparon", `Te empaparon${por ? `: fue ${por}` : ""}. Vuelves seco en tres segundos.`); else if (s.por === p) decir(`Empapaste a ${quien}`); else setAnuncio(`${por || "El balde"} empapó a ${quien}.`); }
            else if (s.que === "aviso") decir("¡Agua va!", "La vecina va a tirar un balde: sal del círculo amarillo.", true); else if (s.que === "oro") decir("El próximo remojón gana");
            else if (s.que === "fin") { const gane = s.gana === eq; if (j.modo === "bot") setCuenta(sumarResultado(almacen.current, "guerra-de-agua", j.nivel, gane ? "ganada" : "perdida")); setTabla(e.jugadores.map((x, i) => ({ quien: i, suma: x.suma })).sort((a, b) => b.suma - a.suma).slice(0, 3)); setAnuncio(`Terminó. ${gane ? "Ganaste" : "Perdiste"} ${Math.max(...e.puntos)} a ${Math.min(...e.puntos)}.`); j.mandos.soltarTodo(); pasarA("fin"); }
        }
    }, [decir, j, miPuesto, nombre, pasarA]);

    // ——— 60 pasos por segundo, sin importar la pantalla ———
    useEffect(() => {
        let vivoAun = true, id = 0, antes = performance.now(), debe = 0; const listas: Entrada[] = PUESTOS.map(() => QUIETO), mundo = (a: number, b: number) => j.dibujo?.haciaMundo(a, b) ?? [a, b];
        const leer = (e: Estado) => { const p = e.jugadores[miPuesto()]!, l = j.mandos.leer(p, mundo); j.mira = l.mira; if (j.sonido && l.entrada.riega && p.agua > 0 && vivo(p) && e.fase === "juego" && j.tick % 7 === 0) sonarChorro(); return l.entrada; };
        const unPaso = () => {
            j.tick++; const s = j.sala, enLinea = j.modo === "enlace" && s;
            if (enLinea && s.yo > 0) { if (!j.adelanto) return; contar(j.adelanto.avanzar(leer(j.adelanto.estado ?? j.e)).filter((x) => x.que === "lanza" || x.que === "revienta" || x.que === "balde"), j.adelanto.estado ?? j.e); if (j.tick % 2 === 0) s.enviar(empacarEntradas(j.adelanto.numero, j.adelanto.ultimas)); return; }
            for (const i of PUESTOS) { const fila = enLinea && i > 0 && s.estan.has(i) ? j.filas.get(i) : undefined; listas[i] = i === 0 ? leer(j.e) : fila ? fila.tomar() : pensar(j.e, i, enLinea ? "medio" : j.nivel, j.cerebros[i]!, j.azar); }
            contar(paso(j.e, listas), j.e);
            if (enLinea) { const todas = [...s.estan].every((p) => p === 0 || s.directa(p)); if (j.tick % (todas ? 2 : 4) === 0) s.enviar(empacar(j.e, listas, PUESTOS.map((i) => j.filas.get(i)?.contada ?? 0))); }
        };
        const cuadro = (ms: number) => {
            if (!vivoAun) return; id = requestAnimationFrame(cuadro); debe = Math.min(debe + ms - antes, 250); antes = ms; const corre = j.momento === "jugando" || (j.momento === "fin" && !!j.sala);
            for (; debe >= 1000 / PASOS - 0.5; debe -= 1000 / PASOS) if (corre) unPaso();
            // En espera, el grifo sigue corriendo, pero a menos cuadros; fuera de la vista, nada.
            if (j.momento !== "jugando" && ++j.tick % 3) return; const s = j.sala, en = j.modo === "enlace" && s, e = (en && s.yo > 0 && j.adelanto?.estado) || j.e; if (!j.dibujo || !ve || j.dibujo.perdido()) return;
            j.dibujo.pintar(e, { yo: miPuesto(), nombres: PUESTOS.map((i) => (i === miPuesto() ? "Tú" : en && s.estan.has(i) ? PERSONAS[i]! : null)), ms, corrido: en && s.yo > 0 ? j.adelanto?.corrido : undefined, mira: j.momento === "jugando" ? j.mira : null, rotulos: j.momento !== "antes" });
            const t = `${e.puntos.join("-")} ${reloj(e)} ${e.oro}`; if (t !== j.visto) { j.visto = t; setTanteo([e.puntos[0], e.puntos[1]]); setTiempo(reloj(e)); setOro(e.oro); }
        };
        let ve = true; const io = new IntersectionObserver((l) => { ve = l.at(-1)?.isIntersecting ?? true; }); if (escenario.current) io.observe(escenario.current); id = requestAnimationFrame(cuadro); return () => { vivoAun = false; io.disconnect(); cancelAnimationFrame(id); };
    }, [contar, j, miPuesto]);

    // ——— A toda la ventana, empezar y pausar ———
    const volver = useRef(() => undefined as void), agrandar = useCallback((si: boolean) => { const s = escenario.current; if (s) llenar(s, si, { alCambiar: () => setLlena(si), medir, alVolver: () => volver.current() }); }, [medir]);
    const empezar = useCallback(() => { despertar(); j.e = nuevoPartido(semilla()); j.azar = azarCon(semilla()); j.cerebros = PUESTOS.map(nuevoCerebro); j.mandos.soltarTodo(); setAviso(null); pasarA("jugando"); setAnuncio("Prepárate: parte en tres segundos."); if (enVentana) mostrarJuego(escenario.current); else agrandar(true); escenario.current?.focus({ preventScroll: true }); }, [agrandar, enVentana, j, pasarA]);
    const pausar = useCallback(() => { if (j.momento === "jugando" && !j.sala) { j.mandos.soltarTodo(); pasarA("pausa"); setAnuncio("En pausa."); } }, [j, pasarA]);
    useEffect(() => { volver.current = () => { pausar(); agrandar(false); }; }, [agrandar, pausar]);
    const seguir = () => { despertar(); pasarA("jugando"); if (!enVentana && !llena) agrandar(true); escenario.current?.focus({ preventScroll: true }); };
    useEffect(() => { const f = () => { if (document.hidden) { j.mandos.soltarTodo(); pausar(); } }; document.addEventListener("visibilitychange", f); return () => document.removeEventListener("visibilitychange", f); }, [j, pausar]);

    // ——— Por enlace ———
    const salir = useCallback(() => { j.sala?.cerrar(); j.sala = null; j.adelanto = null; j.filas.clear(); j.e = nuevoPartido(1); setRed(null); setTabla([]); pasarA("antes"); if (location.search.includes("sala=")) history.replaceState(history.state, "", location.pathname); }, [j, pasarA]);
    const entrar = useCallback((cod: string, crear: boolean) => {
        j.sala?.cerrar(); j.adelanto = null; j.filas.clear(); despertar();
        const mirar = () => { const s = j.sala; if (!s) return; setRed({ estado: s.estado, yo: s.yo, estan: [...s.estan].sort((a, b) => a - b), directas: [...s.estan].filter((p) => s.directa(p)) }); if (s.yo > 0 && !j.adelanto) j.adelanto = new Adelanto(s.yo); if (s.yo === 0) for (const p of PUESTOS.slice(1)) { if (!s.estan.has(p)) j.filas.delete(p); else if (!j.filas.has(p)) j.filas.set(p, new Fila()); } };
        j.sala = abrirSala({ juego: "guerra-de-agua", codigo: cod, crear, max: TOTAL, oyente: { alCambiar: mirar, alMensaje(de, t) {
            if (j.sala?.yo === 0) { const d = desempacarEntradas(t); if (d) j.filas.get(de)?.recibir(d.ultima, d.lista); return; } if (de !== 0 || !j.adelanto) return; const f = desempacar(t); if (!f) return; const antes = j.adelanto.oficial; if (!j.adelanto.corregir(f)) return;
            if (j.momento !== "jugando" && f.estado.fase !== "fin") { setAviso(null); pasarA("jugando"); if (!enVentana) agrandar(true); } const s = entreFotos(antes, f.estado).filter((x) => x.que !== "fin" || j.momento === "jugando"); if (s.length) contar(s, f.estado);
        } } });
        setCodigo(cod); setRed({ estado: "conectando", yo: crear ? 0 : -1, estan: crear ? [0] : [], directas: [] }); history.replaceState(history.state, "", `${location.pathname}?sala=${cod}`);
    }, [agrandar, contar, enVentana, j, pasarA]);
    const cambiarModo = (m: Modo) => { salir(); j.modo = m; setModo(m); setTanteo([0, 0]); };

    // ——— Teclado, mouse y dedos ———
    const alTeclear = (e: KeyboardEvent<HTMLDivElement>) => {
        if (e.type === "keydown" && e.code === "Escape" && llena && (momento !== "jugando" || red)) { e.preventDefault(); agrandar(false); return; } if (e.ctrlKey || e.metaKey || e.altKey || e.target !== e.currentTarget) return;
        if (e.type === "keydown" && (e.code === "KeyP" || e.code === "Escape")) { if (momento === "jugando") { e.preventDefault(); pausar(); } else if (momento === "pausa") { e.preventDefault(); seguir(); } return; }
        if (!esTecla(e.code) || momento !== "jugando") return; e.preventDefault(); j.mandos.apretar(e.code, e.type === "keydown");
    };
    const toques = useRef(new Map<number, { que: "corre" | "apunta" | "globo"; x: number; y: number; ax: number; ay: number; desde: number }>()), RADIO = 54;
    const local = (e: Puntero) => { const r = escenario.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, r }; };
    const perilla = (que: "corre" | "apunta", ax: number, ay: number, x: number, y: number, si: boolean) => { const n = (que === "corre" ? palanca : mirilla).current; if (!n) return; n.dataset.ve = si ? "si" : "no"; n.style.setProperty("--x", `${ax}px`); n.style.setProperty("--y", `${ay}px`); n.style.setProperty("--dx", `${x}px`); n.style.setProperty("--dy", `${y}px`); };
    const alBajar = (e: Puntero<HTMLDivElement>) => {
        if (momento !== "jugando" || (e.target as Element).closest("button:not(.ga-globo)")) return; const p = local(e), z = p.r.width / (escenario.current!.offsetWidth || p.r.width);
        if (e.pointerType === "mouse") { j.mandos.mueveCursor(j.dibujo!.alSuelo(p.x, p.y)); if (e.button === 2) j.mandos.derecho = true; else if (e.button === 0) j.mandos.clic = true; e.currentTarget.setPointerCapture(e.pointerId); e.currentTarget.focus({ preventScroll: true }); e.preventDefault(); return; }
        const enGlobo = !!(e.target as Element).closest(".ga-globo"), hay = (q: string) => [...toques.current.values()].some((t) => t.que === q), que = enGlobo ? "globo" : p.x < p.r.width / 2 ? (hay("corre") ? "apunta" : "corre") : hay("apunta") ? "corre" : "apunta"; if (hay(que)) return;
        toques.current.set(e.pointerId, { que, x: e.clientX, y: e.clientY, ax: p.x / z, ay: p.y / z, desde: e.timeStamp }); e.currentTarget.setPointerCapture(e.pointerId); e.preventDefault(); if (que !== "globo") perilla(que, p.x / z, p.y / z, 0, 0, true);
    };
    const alMover = (e: Puntero<HTMLDivElement>) => {
        if (e.pointerType === "mouse") { if (momento === "jugando" && j.dibujo) { const p = local(e); j.mandos.mueveCursor(j.dibujo.alSuelo(p.x, p.y)); } return; }
        const t = toques.current.get(e.pointerId); if (!t) return; let dx = e.clientX - t.x, dy = e.clientY - t.y; const l = Math.hypot(dx, dy); if (l > RADIO) { dx *= RADIO / l; dy *= RADIO / l; if (t.que === "corre") { t.ax += e.clientX - t.x - dx; t.ay += e.clientY - t.y - dy; t.x = e.clientX - dx; t.y = e.clientY - dy; } } const v = l < 9 ? null : { x: dx / RADIO, y: dy / RADIO };
        if (t.que === "corre") { j.mandos.corre = v ?? { x: 0, y: 0 }; perilla("corre", t.ax, t.ay, dx, dy, true); } else if (t.que === "apunta") { j.mandos.apunta = v; perilla("apunta", t.ax, t.ay, dx, dy, true); } else j.mandos.globo = v;
    };
    const alSoltar = (e: Puntero<HTMLDivElement>) => {
        if (e.pointerType === "mouse") { if (e.button === 2 || e.type === "lostpointercapture") j.mandos.derecho = false; if (e.button !== 2 || e.type === "lostpointercapture") j.mandos.clic = false; return; }
        const t = toques.current.get(e.pointerId); if (!t) return; toques.current.delete(e.pointerId); if (t.que === "corre") { j.mandos.corre = { x: 0, y: 0 }; perilla("corre", 0, 0, 0, 0, false); }
        // Un toque suelto a la derecha riega un momento y apunta solo; el globo sale al levantar el dedo.
        else if (t.que === "apunta") { if (!j.mandos.apunta && e.timeStamp - t.desde < 260) j.mandos.pulso = 24; j.mandos.apunta = null; perilla("apunta", 0, 0, 0, 0, false); } else { j.mandos.tira = { mira: j.mandos.globo, pasos: 3 }; j.mandos.globo = null; }
    };

    const [a, b] = mio ? [tanteo[1], tanteo[0]] : tanteo, conectada = red?.estado === "lista", cuantos = red?.estan.length ?? 0, ausente = visita && conectada && !red.estan.includes(0), lentas = red && conectada && cuantos > 1 && (visita ? !red.directas.includes(0) : red.estan.some((p) => p > 0 && !red.directas.includes(p))), titular = a > b ? "Ganaron" : "Perdieron";
    const estado = ausente ? "Quien creó la sala perdió la conexión" : momento === "jugando" ? (oro ? "El próximo remojón gana" : "En juego") : momento === "pausa" ? "En pausa" : momento === "fin" ? titular : modo === "enlace" ? (!red ? "Invita o entra con un código" : !conectada ? SALA[red.estado] : visita ? "Adentro. Falta que empiece quien creó la sala" : cuantos > 1 ? "Ya pueden empezar" : "Comparte el enlace y espera a que lleguen") : "Dos minutos, tres por lado";

    return (
        <div className="pt" data-ventana={enVentana || undefined}>
            <div className="pt-cuerpo">
                <div className="pt-tablero">
                    <div ref={escenario} className="pi-escenario ga-escenario" tabIndex={0} role="group" aria-label={`Pasaje. Tu equipo ${a}, el otro ${b}. ${estado}`} data-momento={momento} data-modo={modo} data-equipo={mio}
                        onKeyDown={alTeclear} onKeyUp={alTeclear} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) { j.mandos.soltarTodo(); pausar(); if (llena && e.relatedTarget) agrandar(false); } }}
                        onPointerDown={alBajar} onPointerMove={alMover} onPointerUp={alSoltar} onLostPointerCapture={alSoltar} onContextMenu={(e) => { if (momento === "jugando" || tactil) e.preventDefault(); }}>
                        <canvas ref={lienzo} aria-hidden="true" /><canvas ref={encima} className="ga-encima" aria-hidden="true" />
                        {sin3d ? <p className="ga-sin">Este juego se dibuja en 3D y tu navegador no tiene WebGL 2 activo. Prueba con otro navegador o activa la aceleración gráfica.</p> : null}
                        <div className="pi-tanteo" aria-hidden="true" data-oro={oro || undefined}><span data-e={mio}>Tu equipo</span><b>{a}</b><time>{oro ? "Oro" : tiempo}</time><b>{b}</b><span data-e={1 - mio}>Ellos</span></div>
                        {aviso && momento === "jugando" ? <p key={aviso.id} className="pi-aviso ga-aviso" data-chico={aviso.chico || undefined} aria-hidden="true">{aviso.texto}</p> : null}
                        <span ref={palanca} className="ga-palanca" aria-hidden="true" /><span ref={mirilla} className="ga-palanca" data-que="mira" aria-hidden="true" />
                        {momento === "jugando" && tactil ? <><button type="button" tabIndex={-1} className="ga-globo" aria-label="Tirar un globo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5c4 3.4 6.5 6.7 6.5 10a6.5 6.5 0 0 1-13 0c0-3.3 2.5-6.6 6.5-10Z" /><path d="M10.3 3.2h3.4" /></svg></button><p className="ga-ayuda" aria-hidden="true">Corre con el dedo izquierdo. Apunta y riega con el derecho.</p></> : null}
                        {momento === "jugando" && llena ? <button type="button" className="pi-pausa" aria-label={red ? "Salir de pantalla completa" : "Pausa"} onClick={() => (red ? agrandar(false) : pausar())}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" /></svg></button> : null}
                        {momento !== "jugando" && !sin3d ? (
                            <div className="pi-centro ga-centro">
                                {momento === "fin" ? <div className="pi-final"><strong>{titular}</strong> {a} a {b}{tabla.length ? <ol className="ga-tabla">{tabla.map((t) => <li key={t.quien} data-e={equipoDe(t.quien)}>{nombre(t.quien)}<b>{t.suma}</b></li>)}</ol> : null}</div> : null}
                                {modo === "enlace" ? <Previa estado={red?.estado ?? null} invitado={invitado ? codigo : null} yo={yo} estan={red?.estan ?? []} max={TOTAL} conBots alEntrar={entrar} alCompartir={compartir.compartir} copiado={compartir.copiado} alEmpezar={empezar} otra={momento === "fin"} />
                                    : <button type="button" className="boton lleno" onClick={momento === "pausa" ? seguir : empezar}><Glifo de="empezar" lado={18} />{momento === "pausa" ? "Seguir" : momento === "fin" ? "La revancha" : "Empezar"}</button>}
                                <InvitarAlFin si={modo === "bot" && momento === "fin"} alInvitar={() => cambiarModo("enlace")} />
                                {llena ? <button type="button" className="boton linea" onClick={() => agrandar(false)}>Salir</button> : null}
                            </div>
                        ) : null}
                    </div>
                </div>
                <div className="pt-panel">
                    <p className="pt-estado">{estado}</p>
                    <p className="pt-anuncio" aria-live="polite" aria-atomic="true">{anuncio}</p>
                    <Segmentos nombre="Cómo jugar" opciones={MODOS} valor={modo} alCambiar={cambiarModo} />
                    {modo === "enlace" ? <Invitacion yo={yo} estan={red?.estan ?? []} max={TOTAL} conBots compartir={compartir} tactil={tactil} estado={red?.estado ?? null} codigo={codigo} visita={visita} invitado={invitado} alEntrar={entrar} alSalir={salir}>
                        <p className="pt-nota" role="status">{cuantos > 1 ? `Son ${cuantos}. ${cuantos < TOTAL ? "Los puestos libres los juegan bots." : "Equipos completos."}` : "Caben hasta seis. Los puestos libres los juegan bots."}</p>
                        {lentas ? <p className="pt-nota">La conexión directa no resultó: el partido pasa por el servidor y puede sentirse lento.</p> : null}
                    </Invitacion> : <Segmentos nombre="Nivel de los bots" opciones={NIVELES} valor={nivel} alCambiar={(v) => setNivel(v)} />}
                    {modo === "bot" ? <dl className="pt-marcador pi-cuenta" aria-label="Marcador en este nivel"><div><dt>Ganadas</dt><dd>{cuenta.ganadas}</dd></div><div><dt>Perdidas</dt><dd>{cuenta.perdidas}</dd></div></dl> : null}
                    <ul className="ga-reglas">
                        <li>Moja a los del otro equipo. Quien se empapa pierde tres segundos secándose y le da un punto al rival.</li>
                        <li>El agua se acaba. En la llave de tu lado cargas tranquilo; en el grifo es el doble de rápido, pero salpica.</li>
                        <li>Los autos y las jardineras tapan el chorro. Los globos pasan por encima.</li>
                        <li>Si la vecina avisa, sal del círculo amarillo: el balde moja a cualquiera.</li>
                    </ul>
                    {enVentana || llena ? null : <div className="pt-botones"><BotonAgrandar llena={llena} alEntrar={() => { agrandar(true); escenario.current?.focus({ preventScroll: true }); }} /></div>}
                    <label className="pt-sonido"><input type="checkbox" checked={sonido} onChange={(e) => setSonido(e.target.checked)} /> Sonido</label>
                </div>
            </div>
        </div>
    );
}
