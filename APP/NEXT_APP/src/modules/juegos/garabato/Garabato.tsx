"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { claveCon, crearLlaves, type Llaves } from "../carioca/red";
import { azarCon } from "../comun/azar";
import { BarraJuego, BotonAgrandar, useInmersion } from "../comun/inmersion";
import { Invitacion, Previa, useCompartirSala } from "../comun/Invitacion";
import { almacenSeguro, guardarEstado, leerEstado, type Almacen } from "../comun/marcador";
import { limpiarNombre } from "../comun/mensajes";
import { Segmentos, type Opcion } from "../comun/Partida";
import { abrirSala, leerCodigo, type EstadoSala, type Sala } from "../comun/sala";
import type { PropsEscena } from "../registro";
import { Estuche, Hoja, type Mando } from "./Hoja";
import { Muestra } from "./Muestra";
import { ajustar, DIBUJA_MS, elegir, ELIGE_MS, empezar, ganadores, huecos, limpiar, MAX, pasar, probar, quienDibuja, vueltasPara, type Partida } from "./motor";
import { PALABRAS } from "./palabras";
import { agregar, desempacar, desempacarAcuse, desempacarElige, desempacarHola, desempacarIntento, desempacarPasos, empacar, empacarAcuse, empacarElige, empacarHola, empacarIntento, empacarPasos, type Foto } from "./red";
import { abrir, cerrar } from "./sobre";
import { despertar, sonarBien, sonarCasi, sonarFin, sonarTic, sonarTurno } from "./sonido";
import { TOPE } from "./trazos";
import "./garabato.css";

/**
 * Garabato. Por enlace, quien creó la sala lleva la partida (motor.ts) y manda la foto; el dibujo viaja aparte, por pasos con acuse
 * (red.ts). En un solo equipo juegan dos bandos: uno dibuja y el resto lo dice en voz alta.
 */
type Modo = "enlace" | "equipo";
const MODOS: Opcion<Modo>[] = [{ valor: "enlace", nombre: "Por enlace" }, { valor: "equipo", nombre: "En una pantalla" }];
const JUEGO = "garabato", AUSENTE_MS = 7000, NADIE = () => Array<number>(8).fill(0), azar = () => crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32;
interface Ajustes { v: 1; nombre: string }
const esAjustes = (x: unknown): x is Ajustes => { const a = x as Ajustes | null; return !!a && a.v === 1 && typeof a.nombre === "string" && limpiarNombre(a.nombre) === a.nombre; };
/** Dos bandos en un mismo equipo: cinco dibujos cada uno. */
interface Mesa { fase: "pasa" | "mira" | "dibuja" | "muestra" | "fin"; ronda: number; puntos: [number, number]; palabra: string; queda: number; bien: boolean }
const BANDOS = ["rojo", "azul"] as const, RONDAS = 10;

export function Garabato({ enVentana }: PropsEscena) {
    const [modo, setModo] = useState<Modo>("enlace"), [vista, setVista] = useState<{ f: Foto; yo: number } | null>(null), [mias, setMias] = useState<string[]>([]), [segundos, setSegundos] = useState(0), [mesa, setMesa] = useState<Mesa | null>(null);
    const [red, setRed] = useState<{ estado: EstadoSala; yo: number; estan: number[] } | null>(null), [codigo, setCodigo] = useState(""), [invitado, setInvitado] = useState(false), [tactil, setTactil] = useState(false), [nombre, setNombre] = useState(""), [nombres, setNombres] = useState<string[]>([]);
    const [color, setColor] = useState(0), [grosor, setGrosor] = useState(0), [vacia, setVacia] = useState(true), [texto, setTexto] = useState(""), [anuncio, setAnuncio] = useState(""), [eligio, setEligio] = useState(false);
    const raiz = useRef<HTMLDivElement>(null), campo = useRef<HTMLInputElement>(null), almacen = useRef<Almacen | null>(null), pasos = useRef<string[]>([]), mando = useRef<Mando | null>(null), { llena, entrar: agrandar, salir: achicar, crecer } = useInmersion(raiz, enVentana);
    const x = useRef({
        sala: null as Sala | null, yo: 0, p: null as Partida | null, f: null as Foto | null, n: 0, vez: 0, antes: 0, tFoto: 0, tHola: 0, tRepite: 0, seg: 0, nombre: "", cual: "",
        nombres: Array<string>(8).fill(""), leidos: NADIE(), dichos: [] as Foto["dichos"], idDicho: 0, ausentes: new Map<number, number>(), llaves: null as Llaves | null, publicas: new Map<number, string>(), sobre: "", selloDe: "",
        acuses: new Map<number, number>(), acuse: 0, elegida: -1, cola: [] as { turno: number; id: number; texto: string }[], id: 0, tengoMias: false,
    }).current;

    // ——— El dibujo ———
    const limpiarHoja = useCallback(() => { pasos.current = []; x.acuses.clear(); x.acuse = 0; setVacia(true); mando.current?.pintar(); }, [x]);
    const paso = (p: string) => { if (pasos.current.length >= TOPE) return; pasos.current = [...pasos.current, p]; mando.current?.pintar(); };

    // ——— Mostrar la partida ———
    /** Todo lo que cambia a la vista pasa por aquí, en el equipo que lleva la partida y en los demás. */
    const mostrar = useCallback((f: Foto) => {
        const v = x.f, otra = !v || v.vez !== f.vez || v.turno !== f.turno, yo = x.yo; x.f = f;
        if (otra) { limpiarHoja(); x.elegida = -1; x.cola = []; x.tengoMias = false; setMias([]); setTexto(""); setEligio(false); setColor(0); setGrosor(0); sonarTurno(); }
        if (!otra && v.fase === f.fase && f.dichos.at(-1)?.id === v.dichos.at(-1)?.id && f.palabra === v.palabra && f.gente.join() === v.gente.join() && f.acertaron.length === v.acertaron.length && f.nombres.join() === v.nombres.join() && f.dibuja === v.dibuja) return;
        const quien = (q: number) => (q === yo ? "tú" : f.nombres[q] || `Persona ${q + 1}`), d = f.dichos.at(-1), nuevo = d && d.id !== v?.dichos.at(-1)?.id && !otra;
        if (f.fase !== v?.fase || otra) {
            if (f.fase === "elige") setAnuncio(f.dibuja === yo ? "Te toca dibujar. Elige una palabra." : `Le toca dibujar a ${quien(f.dibuja)}.`);
            else if (f.fase === "dibuja") { setAnuncio(f.dibuja === yo ? "Dibuja." : `Adivina: ${[...f.palabra].filter((l) => l !== " ").length} letras.`); sonarTurno(); if (f.dibuja !== yo && !matchMedia("(pointer: coarse)").matches) setTimeout(() => campo.current?.focus({ preventScroll: true }), 60); }
            else if (f.fase === "muestra") setAnuncio(f.palabra ? `Era ${f.palabra}.` : "Se fue quien dibujaba."); else { setAnuncio("Se terminó la partida."); sonarFin(); }
        }
        if (nuevo) { if (d.r === "si") { setAnuncio(`${d.de === yo ? "La adivinaste" : `${quien(d.de)} la adivinó`}.`); sonarBien(); } else if (d.r === "casi" && d.de === yo) { setAnuncio(`«${d.texto}» está cerca.`); sonarCasi(); } }
        setVista({ f, yo });
    }, [limpiarHoja, x]);

    // ——— Quien lleva la partida ———
    const foto = useCallback((): Foto => {
        const p = x.p!; return { n: ++x.n, vez: x.vez, fase: p.fase, queda: p.queda, gente: p.gente, puntos: p.puntos, gano: p.gano, nombres: [...x.nombres], dibuja: quienDibuja(p) ?? -1, vuelta: p.vuelta, vueltas: p.vueltas, turno: p.turno, acertaron: p.acertaron, palabra: p.fase === "elige" ? "" : p.fase === "dibuja" ? huecos(p.palabra, p.vistas) : p.palabra, dichos: x.dichos, leidos: [...x.leidos], llave: x.llaves?.publica ?? "", sobre: x.sobre };
    }, [x]);
    const difundir = useCallback(() => { if (x.yo !== 0 || !x.p) return; const f = foto(); x.tFoto = performance.now(); x.sala?.enviar(empacar(f)); mostrar(f); }, [foto, mostrar, x]);
    /** Cierra para quien dibuja las palabras de este momento. */
    const cerrarSobre = useCallback(async () => {
        const p = x.p; if (!p || (p.fase !== "elige" && p.fase !== "dibuja")) { x.sobre = ""; return; } const d = quienDibuja(p), sello = `${x.vez}.${p.turno}.${p.fase}`, van = p.fase === "elige" ? p.opciones : [p.palabra];
        if (d === 0) { x.sobre = ""; setMias(van); return; } const de = `${sello}.${x.publicas.get(d) ?? ""}`; if (de === x.selloDe) return; x.selloDe = de; x.sobre = ""; const k = x.llaves && x.publicas.has(d) ? await claveCon(x.llaves.privada, x.publicas.get(d)!) : null; if (!k) return;
        const t = await cerrar(k, van, sello); if (x.selloDe === de) { x.sobre = t; difundir(); }
    }, [difundir, x]);
    const poner = useCallback((p: Partida) => { const v = x.p; x.p = p; if (!v || v.turno !== p.turno) x.dichos = []; if (!v || v.fase !== p.fase || v.turno !== p.turno) { x.sobre = ""; difundir(); void cerrarSobre(); } }, [cerrarSobre, difundir, x]);
    const intentar = useCallback((de: number, t: string) => { const p = x.p; if (!p || p.fase !== "dibuja" || de === quienDibuja(p) || p.acertaron.includes(de) || !p.gente.includes(de)) return; const { p: q, r } = probar(p, de, t); x.dichos = [...x.dichos, { id: ++x.idDicho, de, r, texto: r === "si" ? "" : t }].slice(-8); poner(q); difundir(); }, [difundir, poner, x]);
    const partir = useCallback(() => {
        const s = x.sala; if (!s || s.yo !== 0 || s.estan.size < 2) return; despertar(); x.vez++; x.p = null; x.dichos = []; x.selloDe = ""; x.ausentes.clear(); x.antes = performance.now();
        poner(empezar([...s.estan].sort((a, b) => a - b).slice(0, MAX), PALABRAS, azarCon(crypto.getRandomValues(new Uint32Array(1))[0]!))); crecer();
    }, [crecer, poner, x]);

    // ——— Los demás ———
    const hola = useCallback(() => { x.tHola = performance.now(); if (x.yo > 0 && x.llaves) x.sala?.enviar(empacarHola(x.nombre, x.llaves.publica)); }, [x]);
    const seguirFoto = useCallback((f: Foto) => {
        if (f.vez < x.vez || (f.vez === x.vez && f.n <= x.n)) return; const nueva = f.vez !== x.vez; x.vez = f.vez; x.n = f.n; x.antes = performance.now(); if (!x.f) x.id = f.leidos[x.yo] ?? 0;
        x.cola = x.cola.filter((c) => c.id > (f.leidos[x.yo] ?? 0) && c.turno === f.turno); mostrar(f); if (nueva) crecer();
        if (f.dibuja === x.yo && f.sobre && f.sobre !== x.selloDe && x.llaves) { x.selloDe = f.sobre; void claveCon(x.llaves.privada, f.llave).then((k) => (k ? abrir(k, f.sobre, `${f.vez}.${f.turno}.${f.fase}`) : null)).then((w) => { if (w && x.f?.turno === f.turno) { x.tengoMias = true; setMias(w); } }); }
    }, [crecer, mostrar, x]);
    const salir = useCallback(() => {
        x.sala?.cerrar(); Object.assign(x, { sala: null, p: null, f: null, yo: 0, vez: 0, n: 0, cola: [], dichos: [], selloDe: "", sobre: "", leidos: NADIE(), nombres: Array<string>(8).fill("") }); x.publicas.clear(); x.ausentes.clear(); limpiarHoja(); setRed(null); setVista(null); setMias([]);
        if (location.search.includes("sala=")) history.replaceState(history.state, "", location.pathname);
    }, [limpiarHoja, x]);
    const entrar = useCallback((cod: string, crear: boolean) => {
        salir(); despertar(); x.yo = crear ? 0 : -1; void crearLlaves().then((k) => { x.llaves ??= k; hola(); }).catch(() => undefined);
        x.sala = abrirSala({ juego: JUEGO, codigo: cod, crear, max: MAX, oyente: {
            alCambiar() { const s = x.sala; if (!s) return; if (s.yo >= 0) x.yo = s.yo; if (x.yo === 0) x.nombres[0] = x.nombre; setRed({ estado: s.estado, yo: s.yo, estan: [...s.estan].sort((a, b) => a - b) }); hola(); x.tFoto = 0; },
            alMensaje(de, t) {
                const s = x.sala, l = t[0]; if (!s) return;
                if (l === "D") {
                    const d = desempacarPasos(t), f = x.f; if (!d || !f || d.vez !== x.vez || d.turno !== f.turno || f.dibuja === x.yo || de !== (x.yo === 0 ? f.dibuja : 0)) return;
                    const antes = pasos.current; pasos.current = agregar(antes, d.desde, d.pasos); if (pasos.current !== antes) mando.current?.pintar(); s.enviar(empacarAcuse(x.vez, f.turno, pasos.current.length)); return;
                }
                if (l === "A") { const a = desempacarAcuse(t), f = x.f; if (!a || !f || a.vez !== x.vez || a.turno !== f.turno) return; if (x.yo === 0) x.acuses.set(de, Math.max(x.acuses.get(de) ?? 0, a.tengo)); else if (f.dibuja === x.yo) x.acuse = Math.max(x.acuse, Math.min(a.tengo, pasos.current.length)); return; }
                if (x.yo !== 0) { const f = de === 0 ? desempacar(t) : null; if (f) seguirFoto(f); return; }
                if (l === "H") { const h = desempacarHola(t); if (!h) return; if (x.nombres[de] !== h.nombre) { x.nombres[de] = h.nombre; setNombres([...x.nombres]); } if (h.llave && x.publicas.get(de) !== h.llave) x.publicas.set(de, h.llave); if (x.p && quienDibuja(x.p) === de) void cerrarSobre(); return; }
                const p = x.p; if (!p) return;
                if (l === "K") { const k = desempacarElige(t); if (k && k.turno === p.turno && p.fase === "elige" && quienDibuja(p) === de) poner(elegir(p, k.cual)); return; }
                const i = desempacarIntento(t); if (!i || i.id <= x.leidos[de]!) return; x.leidos[de] = i.id; if (i.turno === p.turno) intentar(de, i.texto);
            },
        } });
        setCodigo(cod); setRed({ estado: "conectando", yo: crear ? 0 : -1, estan: crear ? [0] : [] }); history.replaceState(history.state, "", `${location.pathname}?sala=${cod}`);
    }, [cerrarSobre, hola, intentar, poner, salir, seguirFoto, x]);
    useEffect(() => () => { x.sala?.cerrar(); }, [x]);

    // ——— El reloj, y repetir lo que pudo perderse ———
    const conSala = !!red;
    useEffect(() => {
        if (!conSala) return;
        const id = setInterval(() => {
            const t = performance.now(), s = x.sala, dt = t - x.antes; x.antes = t; if (!s) return; let queda = x.f?.queda ?? 0;
            if (x.yo === 0) {
                if (!x.p) return; let p = pasar(x.p, dt, PALABRAS, azar);
                const estan = [0, ...[...new Set([...p.gente, ...s.estan])].filter((g) => { if (g === 0 || g >= MAX) return false; if (s.estan.has(g)) { x.ausentes.delete(g); return true; } const d = x.ausentes.get(g) ?? t; x.ausentes.set(g, d); return t - d < AUSENTE_MS; })];
                if (estan.length > 1) p = ajustar(p, estan); const cambia = p.vistas.length !== x.p.vistas.length || p.gente.length !== x.p.gente.length; poner(p); queda = p.queda; if (cambia || t - x.tFoto > 420) difundir();
                // El dibujo va a todos desde donde quedó el más atrasado.
                const d = quienDibuja(p), faltan = [...s.estan].filter((g) => g !== 0 && g !== d), desde = Math.min(...faltan.map((g) => x.acuses.get(g) ?? 0)); if (p.fase !== "fin" && faltan.length && desde < pasos.current.length) s.enviar(empacarPasos(x.vez, p.turno, desde, pasos.current));
            } else if (x.yo > 0) {
                const f = x.f; if (!f || f.nombres[x.yo] !== x.nombre || (f.dibuja === x.yo && f.fase === "elige" && !x.tengoMias)) { if (t - x.tHola > 1500) hola(); }
                if (!f) return; f.queda = queda = f.fase === "fin" ? 0 : Math.max(1, f.queda - dt);
                if (f.dibuja === x.yo && x.acuse < pasos.current.length) s.enviar(empacarPasos(x.vez, f.turno, x.acuse, pasos.current));
                if (t - x.tRepite > 350) { x.tRepite = t; if (x.elegida >= 0 && f.fase === "elige") s.enviar(empacarElige(f.turno, x.elegida)); const c = x.cola[0]; if (c) s.enviar(empacarIntento(c.turno, c.id, c.texto)); }
            }
            const seg = Math.ceil(queda / 1000); if (seg !== x.seg) { x.seg = seg; setSegundos(seg); if (x.f?.fase === "dibuja" && seg <= 10 && seg > 0) sonarTic(); }
        }, 90);
        return () => clearInterval(id);
    }, [conSala, difundir, hola, poner, x]);

    // ——— En un solo equipo ———
    const usadas = useRef<string[]>([]), sacar = () => { const l = PALABRAS.filter((w) => !usadas.current.includes(w)), w = l[Math.floor(azar() * l.length)]!; usadas.current.push(w); return w; };
    const partirMesa = () => { despertar(); usadas.current = []; limpiarHoja(); setMesa({ fase: "pasa", ronda: 0, puntos: [0, 0], palabra: sacar(), queda: DIBUJA_MS, bien: false }); crecer(); };
    const cerrarMesa = useCallback((bien: boolean) => { setMesa((m) => (m?.fase === "dibuja" ? { ...m, fase: "muestra", bien, puntos: m.puntos.map((v, i) => v + (bien && i === m.ronda % 2 ? 1 : 0)) as [number, number] } : m)); if (bien) sonarBien(); }, []);
    const siguienteMesa = () => { limpiarHoja(); setMesa((m) => { if (!m) return m; if (m.ronda + 1 >= RONDAS) return { ...m, fase: "fin" }; return { ...m, fase: "pasa", ronda: m.ronda + 1, palabra: sacar(), queda: DIBUJA_MS, bien: false }; }); };
    const corre = mesa?.fase === "dibuja";
    useEffect(() => { if (!corre) return; const fin = performance.now() + DIBUJA_MS, id = setInterval(() => { const q = Math.ceil((fin - performance.now()) / 1000); setSegundos(Math.max(0, q)); if (q <= 10 && q > 0) sonarTic(); if (q <= 0) cerrarMesa(false); }, 1000); setSegundos(DIBUJA_MS / 1000); return () => clearInterval(id); }, [corre, cerrarMesa]);

    useEffect(() => {
        setTactil(matchMedia("(pointer: coarse)").matches); const g = leerEstado((almacen.current = almacenSeguro()), JUEGO, esAjustes); if (g) { setNombre(g.nombre); x.nombre = g.nombre; }
        const c = location.search.includes("sala=") ? leerCodigo(location.search) : null; if (c) { setCodigo(c); setInvitado(true); }
    }, [x]);
    const llamarse = (t: string) => { const n = limpiarNombre(t); setNombre(n); x.nombre = n.trim(); if (x.yo === 0) x.nombres[0] = x.nombre; guardarEstado<Ajustes>(almacen.current, JUEGO, { v: 1, nombre: n.trim() }); };
    const cambiarModo = (m: Modo) => { salir(); setMesa(null); setModo(m); };
    const compartir = useCompartirSala(JUEGO, "Garabato", "Te invito a jugar Garabato: uno dibuja y los demás adivinan.", codigo, tactil);

    // ——— Lo que se ve ———
    const f = vista?.f ?? null, yo = vista?.yo ?? 0, soy = !!f && f.dibuja === yo, dibujando = modo === "equipo" ? corre : !!f && f.fase === "dibuja" && soy, juega = !!f && f.gente.includes(yo), ya = !!f && f.acertaron.includes(yo), enlace = modo === "enlace", sinDueno = enlace && red?.estado === "lista" && yo > 0 && !!f && f.fase !== "fin" && !red.estan.includes(0);
    /** Con la partida andando el panel es solo para jugar. */
    const jugando = enlace ? !!f && f.fase !== "fin" : !!mesa && mesa.fase !== "fin";
    const quien = (q: number) => (q === yo ? "Tú" : f?.nombres[q] || `Persona ${q + 1}`), bando = mesa ? BANDOS[mesa.ronda % 2]! : "rojo", total = f?.fase === "elige" ? ELIGE_MS : DIBUJA_MS;
    const elegirla = (i: number) => { despertar(); setEligio(true); if (yo === 0 && x.p) poner(elegir(x.p, i)); else if (f) { x.elegida = i; x.tRepite = 0; } };
    const mandar = (e: FormEvent) => { e.preventDefault(); const t = limpiar(texto); setTexto(""); if (!t || !f) return; if (yo === 0) { intentar(0, t); return; } x.cola.push({ turno: f.turno, id: ++x.id, texto: t }); x.tRepite = 0; };
    const gana = f?.fase === "fin" ? ganadores(f) : [];
    const estado = enlace
        ? !f ? (red?.estado === "lista" ? (red.estan.length > 1 ? "Ya pueden empezar" : "Falta gente") : "Uno dibuja y los demás adivinan")
            : sinDueno ? "Quien creó la sala perdió la conexión" : f.fase === "fin" ? (gana.includes(yo) ? (gana.length > 1 ? "Empate" : "Ganaste") : gana.length ? `Gana ${gana.map(quien).join(" y ")}` : "Nadie sumó puntos") : !juega ? "Entras en el próximo dibujo" : f.fase === "muestra" ? (f.palabra ? `Era ${f.palabra}` : "Se fue quien dibujaba") : soy ? (f.fase === "elige" ? "Te toca dibujar" : "Que te entiendan") : f.fase === "elige" ? `${quien(f.dibuja)} está eligiendo` : ya ? "La adivinaste" : `Dibuja ${quien(f.dibuja)}`
        : !mesa ? "Dos equipos, una pantalla" : mesa.fase === "fin" ? (mesa.puntos[0] === mesa.puntos[1] ? "Empate" : `Gana el equipo ${BANDOS[mesa.puntos[0] > mesa.puntos[1] ? 0 : 1]}`) : mesa.fase === "muestra" ? `Era ${mesa.palabra}` : `Dibuja el equipo ${bando}`;
    const palabra = enlace ? (f?.fase === "dibuja" ? (soy ? mias[0] ?? "" : f.palabra) : "") : "", tiempo = (enlace ? f?.fase === "dibuja" || f?.fase === "elige" : corre) ? segundos : null, apura = tiempo !== null && tiempo <= 10;

    let encima: ReactNode = null; const recibe = enlace && !f && !red && !invitado;
    if (enlace) {
        if (!f || red?.estado !== "lista") encima = <Previa estado={red?.estado ?? null} invitado={invitado ? codigo : null} yo={red?.yo ?? 0} estan={red?.estan ?? []} max={MAX} todosContraTodos nombres={f?.nombres ?? nombres} alEntrar={entrar} alCompartir={compartir.compartir} copiado={compartir.copiado} alEmpezar={partir} />;
        else if (f.fase === "elige") encima = soy ? <div className="gb-elige"><p>{mias.length === 3 ? "Elige qué dibujar" : "Llegan tus palabras"}</p>{mias.length === 3 ? <div>{mias.map((w, i) => <button key={w} type="button" className="boton lleno" disabled={eligio} onClick={() => elegirla(i)}>{w}</button>)}</div> : null}</div> : <div className="gb-elige"><p>{quien(f.dibuja)} está eligiendo qué dibujar</p></div>;
        else if (f.fase === "fin") encima = <div className="gb-elige"><p>{estado}</p>{yo === 0 ? <div><button type="button" className="boton lleno" onClick={partir}>Jugar otra</button></div> : <span>Quien creó la sala puede empezar otra.</span>}</div>;
    } else if (!mesa) encima = <div className="gb-elige"><p>Armen dos equipos. Uno dibuja y los suyos lo dicen en voz alta.</p><div><button type="button" className="boton lleno" onClick={partirMesa}>Empezar</button></div></div>;
    else if (mesa.fase === "pasa") encima = <div className="gb-elige"><p>Pásale la pantalla a quien dibuja por el equipo {bando}</p><div><button type="button" className="boton lleno" onClick={() => setMesa({ ...mesa, fase: "mira" })}>Ver la palabra</button></div></div>;
    else if (mesa.fase === "mira") encima = <div className="gb-elige"><p>Que nadie más mire</p><strong>{mesa.palabra}</strong><div><button type="button" className="boton lleno" onClick={() => { limpiarHoja(); setColor(0); setGrosor(0); setMesa({ ...mesa, fase: "dibuja" }); sonarTurno(); }}>Dibujar</button><button type="button" className="boton" onClick={() => setMesa({ ...mesa, palabra: sacar() })}>Otra palabra</button></div></div>;
    else if (mesa.fase === "fin") encima = <div className="gb-elige"><p>{estado}, {Math.max(...mesa.puntos)} a {Math.min(...mesa.puntos)}</p><div><button type="button" className="boton lleno" onClick={partirMesa}>Jugar otra</button></div></div>;

    return (
        <div ref={raiz} className="pt gb" data-ventana={enVentana || undefined}>
            <BarraJuego nombre="Garabato" llena={llena} alSalir={achicar} />
            <div className="pt-cuerpo">
                <div className="pt-tablero">
                    <div className="gb-cinta" data-corre={!!(f || mesa) || undefined}>
                        <p className="gb-palabra" data-mia={(soy && !!palabra) || undefined} aria-label={palabra ? (soy ? `Tu palabra: ${palabra}` : `Palabra de ${[...palabra].filter((l) => l !== " ").length} letras`) : undefined}>{palabra ? (soy ? palabra : palabra.split(" ").map((w, i) => <span key={i}>{[...w].map((l, k) => <i key={k} data-hay={l !== "_" || undefined}>{l === "_" ? "" : l}</i>)}</span>)) : f?.fase === "muestra" ? f.palabra : mesa?.fase === "muestra" ? mesa.palabra : ""}</p>
                        <output className="gb-reloj" data-apura={apura || undefined} aria-label={tiempo === null ? "Sin tiempo corriendo" : `Quedan ${tiempo} segundos`}>{tiempo ?? ""}</output>
                        <i className="gb-barra" data-apura={apura || undefined} style={{ "--queda": tiempo === null ? 0 : (tiempo * 1000) / total } as CSSProperties} />
                    </div>
                    <div className="gb-hoja">
                        <Hoja pasos={pasos} mando={mando} activa={dibujando} color={color} grosor={grosor} alDibujar={() => setVacia(false)} dice={dibujando ? "Tu hoja para dibujar" : "El dibujo"} />
                        {encima ? <div className="pt-encima gb-encima" data-recibe={recibe || undefined}>{recibe ? <Muestra /> : null}{encima}</div> : null}
                    </div>
                    <div className="gb-mando" data-corre={!!(f || mesa) || undefined}>
                        {dibujando ? <div className="gb-estuche"><Estuche color={color} grosor={grosor} alColor={setColor} alGrosor={setGrosor} alPaso={paso} vacia={vacia} />{enlace ? null : <button type="button" className="boton lleno" onClick={() => cerrarMesa(true)}>Adivinaron</button>}</div>
                            : f?.fase === "dibuja" && juega ? <form className="gb-adivina" onSubmit={mandar}><input ref={campo} type="text" value={texto} onChange={(e) => setTexto(e.target.value)} disabled={ya} maxLength={24} placeholder={ya ? "Ya la tienes" : "¿Qué es?"} aria-label="Escribe qué es" autoComplete="off" autoCapitalize="none" spellCheck={false} enterKeyHint="send" /><button type="submit" className="boton lleno" disabled={ya}>Probar</button></form>
                                : mesa?.fase === "muestra" ? <div className="pt-botones"><button type="button" className="boton lleno" onClick={siguienteMesa}>{mesa.ronda + 1 >= RONDAS ? "Ver quién ganó" : "Sigue el otro equipo"}</button></div> : null}
                        {f && (f.fase === "dibuja" || f.fase === "muestra") ? <ul className="gb-dichos" aria-label="Lo que han probado">{f.dichos.slice(-5).reverse().map((d) => <li key={d.id} data-r={d.r === "casi" && d.de !== yo && !soy ? "no" : d.r}><b>{quien(d.de)}</b> {d.r === "si" ? (d.de === yo ? "la adivinaste" : "la adivinó") : d.texto}{d.r === "casi" && (d.de === yo || soy) ? <em>, cerca</em> : null}</li>)}</ul> : null}
                    </div>
                </div>
                <div className="pt-panel">
                    <p className="pt-estado">{estado}</p>
                    <p className="pt-anuncio" aria-live="polite" aria-atomic="true">{anuncio}</p>
                    {f ? <ol className="gb-gente" aria-label="Puntos">{f.gente.map((g, i) => ({ g, puntos: f.puntos[i]!, gano: f.gano[i]! })).sort((a, b) => b.puntos - a.puntos || a.g - b.g).map(({ g, puntos, gano }) => <li key={g} data-yo={g === yo || undefined} data-fue={(red && !red.estan.includes(g)) || undefined}><b>{quien(g)}</b><span>{f.fase === "fin" ? "" : g === f.dibuja ? "dibuja" : f.acertaron.includes(g) ? "adivinó" : red && !red.estan.includes(g) ? "se fue" : ""}</span><output>{f.fase === "muestra" && gano ? <em>+{gano}</em> : null} {puntos}</output></li>)}</ol> : null}
                    {f && f.fase !== "fin" ? <p className="pt-nota">Vuelta {f.vuelta} de {f.vueltas}. Adivinar antes vale más.</p> : null}
                    {mesa ? <dl className="pt-marcador"><div><dt>Rojo</dt><dd>{mesa.puntos[0]}</dd></div><div><dt>Azul</dt><dd>{mesa.puntos[1]}</dd></div><div><dt>Dibujo</dt><dd>{Math.min(mesa.ronda + 1, RONDAS)} de {RONDAS}</dd></div></dl> : null}
                    <div className="pt-botones"><BotonAgrandar llena={llena} enVentana={enVentana} alEntrar={agrandar} /></div>
                    {enlace && !jugando ? <label className="gb-nombre">Cómo te llamas en la sala<input type="text" value={nombre} onChange={(e) => llamarse(e.target.value)} maxLength={12} autoComplete="off" spellCheck={false} placeholder="Opcional" /></label> : null}
                    {jugando ? null : <Segmentos nombre="Cómo jugar" opciones={MODOS} valor={modo} alCambiar={cambiarModo} />}
                    {enlace ? <Invitacion yo={red?.yo ?? 0} estan={red?.estan ?? []} max={MAX} todosContraTodos nombres={f?.nombres ?? nombres} sinPuestos={!!f} compartir={compartir} tactil={tactil} estado={red?.estado ?? null} codigo={codigo} visita={(red?.yo ?? 0) > 0} invitado={invitado} alEntrar={entrar} alSalir={salir} nota="Los intentos y los dibujos los ven todos en la sala. Al salir no queda nada guardado.">{f ? null : <p className="pt-nota">Cada quien dibuja {vueltasPara(Math.max(2, red?.estan.length ?? 2))} {vueltasPara(Math.max(2, red?.estan.length ?? 2)) === 1 ? "vez" : "veces"}.</p>}</Invitacion> : null}
                </div>
            </div>
        </div>
    );
}
