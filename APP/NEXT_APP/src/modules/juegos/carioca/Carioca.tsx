"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { sinMovimiento } from "@/lib/movimiento";
import { azarCon } from "../comun/azar";
import { Glifo } from "../comun/glifos";
import { BotonAgrandar, creciendo, llenar } from "../comun/inmersion";
import { Invitacion, InvitarAlFin, Previa, SALA, useCompartirSala } from "../comun/Invitacion";
import { almacenSeguro, guardarEstado, leerEstado, leerMarcador, sumarResultado, type Almacen, type Cuenta } from "../comun/marcador";
import { mostrarJuego, Segmentos, type Opcion } from "../comun/Partida";
import { abrirSala, leerCodigo, type EstadoSala, type Sala } from "../comun/sala";
import { nombreDe } from "../dudo/relato";
import type { PropsEscena } from "../registro";
import { llevas, pensar, type NivelBot } from "./bot";
import { acomodar, dentro, posicion, type Plano } from "./lugares";
import { bajada, calza, CARTAS, CUANTAS, esComodin, ganadores, jugar, LARGO, nueva, ordenar, puedePegar, RONDAS, siguienteRonda, tarea, totales, type Jugada, type Largo, type Mesa } from "./motor";
import { Naipe, nombreCarta } from "../comun/Naipe";
import { abrirMano, cerrarMano, claveCon, crearLlaves, desempacar, desempacarPedido, empacar, empacarPedido, mesaDe, publicar, type Llaves, type Pedido } from "./red";
import { despertar, sonarBaja, sonarCarta, sonarFin, sonarReparte, sonarToma } from "./sonido";
import "./carioca.css";

/**
 * Carioca, de dos a cuatro personas contra bots o por enlace. Cada carta es un mismo elemento que viaja entre la mano, el pozo y la
 * mesa: lugares.ts dice dónde va y la transición la lleva. Por enlace, quien creó la sala reparte y manda a cada quien su mano
 * cifrada (red.ts); si alguien se corta, el bot juega por esa persona hasta que vuelva.
 */
type Modo = "bot" | "enlace"; type Momento = "antes" | "jugando" | "fin"; type Orden = "pinta" | "valor" | null;
const MODOS: Opcion<Modo>[] = [{ valor: "bot", nombre: "Contra bots" }, { valor: "enlace", nombre: "Por enlace" }];
const NIVELES: Opcion<NivelBot>[] = [{ valor: "facil", nombre: "Fácil" }, { valor: "medio", nombre: "Medio" }, { valor: "dificil", nombre: "Difícil" }];
const RIVALES: Opcion<string>[] = [1, 2, 3].map((n) => ({ valor: String(n), nombre: n === 1 ? "1 bot" : `${n} bots` }));
const LARGOS: Opcion<Largo>[] = [{ valor: "corta", nombre: "3 rondas" }, { valor: "media", nombre: "6 rondas" }, { valor: "completa", nombre: "Las 9" }];
const COLORES = ["#5ed8a4", "#fb9a4c", "#7db2ff", "#ff9ac8"], AUSENTE_MS = 9000;
interface Ajustes { v: 1; nivel: NivelBot; rivales: number; largo: Largo; sonido: boolean; colores: boolean; partida: Mesa | null }
const enteros = (x: unknown, a: number, b: number): x is number[] => Array.isArray(x) && x.every((n) => Number.isInteger(n) && n >= a && n <= b);
/** Una partida guardada solo vale si están las 108 cartas, una vez cada una. */
function entera(m: Mesa | null): m is Mesa {
    if (!m || typeof m !== "object" || !Array.isArray(m.manos) || m.manos.length < 2 || m.manos.length > 4 || !Array.isArray(m.juegos) || !["roba", "bota", "ronda"].includes(m.paso) || !Array.isArray(m.cuentas)) return false;
    const n = m.manos.length, todas = [...m.manos.flat(), ...(m.mazo ?? []), ...(m.pozo ?? []), ...m.juegos.flatMap((j) => j?.cartas ?? [])];
    return enteros(todas, 0, CARTAS - 1) && todas.length === CARTAS && new Set(todas).size === CARTAS && enteros([m.turno, m.parte], 0, n - 1) && enteros([m.ronda], 0, RONDAS.length - 1) && enteros(m.bajo, -1, 1e4) && m.bajo.length === n && m.cuentas.length === n && m.cuentas.every((c) => enteros(c, 0, 2000)) && enteros([m.hasta], 1, RONDAS.length) && enteros([m.vuelta, m.turnos], 0, 1e4);
}
const esAjustes = (x: unknown): x is Ajustes => { const a = x as Ajustes | null; return !!a && a.v === 1 && NIVELES.some((n) => n.valor === a.nivel) && RIVALES.some((r) => +r.valor === a.rivales) && LARGOS.some((l) => l.valor === a.largo) && typeof a.sonido === "boolean" && typeof a.colores === "boolean"; };
const semilla = () => crypto.getRandomValues(new Uint32Array(1))[0]!;
/** Una carta que se va de la vista: la que alguien se lleva a su mano. */
interface Vuelo { id: number; c: number; x: number; y: number; s: number; hx: number; hy: number }
interface Origen { x: number; y: number; tapada: boolean; tarde: number }
interface Vista { mesa: Mesa; yo: number; mano: number[]; suple: number[]; n: number }

export function Carioca({ enVentana }: PropsEscena) {
    const [modo, setModo] = useState<Modo>("bot"), [nivel, setNivel] = useState<NivelBot>("facil"), [rivales, setRivales] = useState(2), [largo, setLargo] = useState<Largo>("corta"), [sonido, setSonido] = useState(true), [colores, setColores] = useState(false);
    const [momento, setMomento] = useState<Momento>("antes"), [vista, setVista] = useState<Vista>(() => ({ mesa: nueva(3, "corta", 0, azarCon(815)), yo: 0, mano: [], suple: [], n: 0 })), [elegidas, setElegidas] = useState<ReadonlySet<number>>(new Set()), [orden, setOrden] = useState<Orden>("valor");
    const [aviso, setAviso] = useState<{ t: string; id: number } | null>(null), [relato, setRelato] = useState(""), [cuenta, setCuenta] = useState<Cuenta>({ ganadas: 0, perdidas: 0, empates: 0 }), [guardada, setGuardada] = useState(false), [medidas, setMedidas] = useState({ W: 0, H: 0, abajo: 150 }), [vuelos, setVuelos] = useState<Vuelo[]>([]), [encima, setEncima] = useState<string | null>(null), [foco, setFoco] = useState(0);
    const [red, setRed] = useState<{ estado: EstadoSala; yo: number; estan: number[] } | null>(null), [codigo, setCodigo] = useState(""), [invitado, setInvitado] = useState(false), [llena, setLlena] = useState(false), [tactil, setTactil] = useState(false);
    const escenario = useRef<HTMLDivElement>(null), mandos = useRef<HTMLDivElement>(null), almacen = useRef<Almacen | null>(null), cartas = useRef(new Map<number, HTMLButtonElement>());
    const x = useRef({
        mesa: vista.mesa, yo: 0, mano: [] as number[], modo: "bot" as Modo, nivel: "facil" as NivelBot, rivales: 2, largo: "corta" as Largo, sonido: true, colores: false, orden: "valor" as Orden, momento: "antes" as Momento, azar: azarCon(1), n: 0, apura: false, id: 0, plano: null as Plano | null, W: 0,
        origen: new Map<number, Origen>(), sala: null as Sala | null, partida: 0, asientos: [] as number[], suple: [] as number[], ausentes: new Map<number, number>(), llaves: null as Llaves | null, claves: new Map<number, { publica: string; k: CryptoKey }>(), publica: "", conQuien: "", conClave: null as CryptoKey | null, pedido: null as Pedido | null, tEnvio: 0, conMano: false, mira: 0,
        toca: null as { c: number; x: number; y: number; z: number; mueve: boolean } | null,
    }).current;
    const compartir = useCompartirSala("carioca", "Carioca", "Te invito a jugar carioca", codigo, tactil), visita = modo === "enlace" && (red?.yo ?? 0) > 0;
    const nombre = useCallback((p: number) => nombreDe(x.modo, x.modo === "bot" ? p : x.asientos[p] ?? p, x.modo === "bot" ? x.yo : x.asientos[x.yo] ?? -1), [x]);
    const avisar = useCallback((t: string) => setAviso({ t, id: ++x.id }), [x]);
    useEffect(() => { if (!aviso) return; const id = setTimeout(() => setAviso(null), 2600); return () => clearTimeout(id); }, [aviso]);

    // ——— La mesa cambia: de dónde viene cada carta, qué se cuenta y qué suena ———
    const poner = useCallback((m: Mesa, mano: readonly number[]) => {
        const v = x.mesa, p = x.plano, yo = x.yo, rep = m.turnos === 0 && m.paso === "roba" && (v.ronda !== m.ronda || v.turnos > 0 || !x.mano.length), quieto = sinMovimiento(), gente = (q: number) => p?.gente[(q - yo - 1 + m.manos.length) % m.manos.length] ?? { x: 0, y: 0 };
        // La mano conserva el orden de quien juega; lo nuevo entra donde corresponde, o al final.
        const quedan = rep ? [] : x.mano.filter((c) => mano.includes(c)), llegan = mano.filter((c) => !quedan.includes(c)), lista = x.orden ? ordenar(mano, x.orden) : [...quedan, ...llegan];
        x.origen.clear();
        if (p && !quieto) {
            const antes = new Set([...x.mano, ...v.pozo.slice(-2), ...v.juegos.flatMap((j) => j.cartas)]), quien = v.turno === yo ? null : gente(v.turno);
            if (rep) lista.forEach((c, i) => x.origen.set(c, { x: p.mazo.x, y: p.mazo.y, tapada: true, tarde: i * 38 }));
            else {
                for (const c of llegan) if (!antes.has(c)) x.origen.set(c, { x: p.mazo.x, y: p.mazo.y, tapada: true, tarde: 0 });
                if (quien) for (const c of [...m.pozo.slice(-1), ...m.juegos.flatMap((j) => j.cartas)]) if (!antes.has(c)) x.origen.set(c, { ...quien, tapada: true, tarde: 0 });
                // Alguien más saca: se ve la carta irse hacia su lado, tapada si es del mazo.
                if (quien && v.paso === "roba" && m.paso === "bota") { const de = m.delPozo ? p.pozo : p.mazo; setVuelos((s) => [...s.slice(-3), { id: ++x.id, c: m.delPozo ? v.pozo.at(-1)! : -1, x: de.x, y: de.y, s: de.s, hx: quien.x, hy: quien.y }]); }
            }
        }
        const abajo = m.bajo.findIndex((b, q) => b >= 0 && v.bajo[q]! < 0 && !rep), cerrada = (m.paso === "ronda" || m.paso === "fin") && v.paso !== m.paso;
        if (x.sonido) { if (rep) sonarReparte(quieto ? 1 : 12); else if (cerrada) sonarFin(m.gano === yo); else if (abajo >= 0) sonarBaja(); else if (v.paso !== m.paso || v.turno !== m.turno) { if (m.paso === "bota") sonarToma(); else sonarCarta(); } else if (m.juegos.flatMap((j) => j.cartas).length > v.juegos.flatMap((j) => j.cartas).length) sonarCarta(); }
        const di = (q: number, tu: string, otro: string) => (q === yo ? tu : `${nombre(q)} ${otro}`);
        if (rep) setRelato(`Ronda ${m.ronda + 1}: ${RONDAS[m.ronda]!.nombre.toLowerCase()}. ${di(m.turno, "Partes tú.", "parte.")}`);
        else if (cerrada) setRelato(m.gano < 0 ? "Se acabaron los turnos: la ronda se cierra así." : di(m.gano, "Cerraste la ronda.", "cerró la ronda."));
        else if (abajo >= 0) { setRelato(di(abajo, "Te bajaste. Desde tu próximo turno puedes botar cartas en la mesa.", "se bajó.")); avisar(di(abajo, "Te bajaste", "se bajó")); }
        else if (v.paso === "bota" && m.paso === "roba") setRelato(di(v.turno, `Botaste ${nombreCarta(m.pozo.at(-1)!)}.`, `botó ${nombreCarta(m.pozo.at(-1)!)}.`));
        else if (m.paso === "bota" && v.paso === "roba" && m.turno !== yo && m.delPozo) setRelato(`${nombre(m.turno)} sacó del pozo ${nombreCarta(v.pozo.at(-1)!)}.`);
        else if (m.paso === "bota" && v.paso === "roba" && m.turno === yo && llegan.length) setRelato(`Sacaste ${nombreCarta(llegan[0]!)}.`);
        x.mesa = m; x.mano = lista; x.apura = false; setElegidas((e) => { const s = new Set([...e].filter((c) => mano.includes(c))); return s.size === e.size ? e : s; }); setVista({ mesa: m, yo, mano: lista, suple: x.suple, n: x.n });
        if (m.paso === "fin" && x.momento === "jugando") { x.momento = "fin"; setMomento("fin"); if (x.modo === "bot") { const g = ganadores(m); setCuenta(sumarResultado(almacen.current, "carioca", `${x.nivel}-${m.hasta}`, g.includes(yo) ? (g.length > 1 ? "empate" : "ganada") : "perdida")); } }
    }, [avisar, nombre, x]);
    const guardar = useCallback(() => guardarEstado<Ajustes>(almacen.current, "carioca", { v: 1, nivel: x.nivel, rivales: x.rivales, largo: x.largo, sonido: x.sonido, colores: x.colores, partida: x.modo === "bot" && x.momento === "jugando" ? x.mesa : null }), [x]);

    // ——— Por enlace ———
    const difundir = useCallback(async () => {
        const s = x.sala, m = x.mesa, n = x.n; if (!s || s.yo !== 0 || !x.partida || !x.llaves) return;
        const manos = await Promise.all(m.manos.map(async (mano, p) => { const k = p ? x.claves.get(x.asientos[p]!) : null; return k ? cerrarMano(k.k, mano, n) : ""; }));
        if (x.n === n && x.sala === s && x.mesa === m) s.enviar(empacar(publicar(m, { n, partida: x.partida, asientos: x.asientos, suple: x.suple, llave: x.llaves.publica, manos })));
    }, [x]);
    /** Quien lleva la mesa (aquí mismo, o quien creó la sala) aplica una jugada. */
    const aplicar = useCallback((j: Jugada): boolean => {
        const s = jugar(x.mesa, j, x.azar); if (typeof s === "string") { avisar(s); return false; }
        x.n++; poner(s, s.manos[x.yo]!); if (x.modo === "enlace") void difundir(); else guardar(); return true;
    }, [avisar, difundir, guardar, poner, x]);
    const hacer = useCallback((j: Jugada) => {
        if (x.momento !== "jugando" || x.mesa.turno !== x.yo || x.pedido) return;
        // La carta se va de la mano: el foco no se va con ella.
        if (j.que !== "mazo" && j.que !== "pozo" && document.activeElement?.closest(".cc-naipe, .cc-juego, .cc-pozo")) escenario.current?.focus({ preventScroll: true });
        if (x.modo === "bot" || x.yo === 0) { aplicar(j); return; }
        // Un invitado revisa la jugada antes de mandarla; la carta aparece cuando responde quien lleva la mesa.
        if (j.que !== "mazo" && j.que !== "pozo") { const s = jugar(x.mesa, j, x.azar); if (typeof s === "string") { avisar(s); return; } }
        x.pedido = { partida: x.partida, n: x.n, jugada: j }; x.tEnvio = performance.now(); x.sala?.enviar(empacarPedido(x.pedido)); setVista((v) => ({ ...v }));
    }, [aplicar, avisar, x]);
    const seguir = useCallback(async (t: string) => {
        const p = desempacar(t), s = x.sala; if (!p || !s) return; const yo = p.asientos.indexOf(s.yo); if (yo < 0) { x.partida = 0; return; }
        if (p.partida === x.partida && (p.n < x.n || (p.n === x.n && x.conMano))) { return; }
        if (!x.llaves) return; if (x.conQuien !== p.llave) { x.conClave = await claveCon(x.llaves.privada, p.llave); x.conQuien = p.llave; }
        const mano = p.manos[yo] && x.conClave ? await abrirMano(x.conClave, p.manos[yo]!, p.n) : null; if (x.sala !== s) return;
        // Todavía no tiene mi llave, o la mano es de otra: se la mando de nuevo y espero la siguiente.
        if (!mano || mano.length !== p.cuantas[yo]) { s.enviar(`K${x.llaves.publica}`); return; }
        if (p.partida === x.partida && p.n < x.n) return; const otra = p.partida !== x.partida;
        x.partida = p.partida; x.n = p.n; x.yo = yo; x.asientos = p.asientos; x.suple = p.suple; x.conMano = true; x.pedido = null; if (otra) { x.mano = []; x.momento = "jugando"; setMomento("jugando"); setElegidas(new Set()); escenario.current?.focus({ preventScroll: true }); }
        poner(mesaDe(p, yo, mano), mano);
    }, [poner, x]);
    const empezar = useCallback(() => {
        despertar(); setGuardada(false); setAviso(null); setElegidas(new Set()); x.yo = 0; x.mano = [];
        const n = x.modo === "bot" ? x.rivales + 1 : Math.min(4, x.sala?.estan.size ?? 0); if (n < 2 || (x.modo === "enlace" && x.sala?.yo !== 0)) return;
        if (x.modo === "enlace") { x.asientos = [...x.sala!.estan].sort((a, b) => a - b).slice(0, 4); x.partida = x.partida ? x.partida + 1 : 1 + (semilla() % 1e6); x.suple = []; x.ausentes.clear(); }
        x.momento = "jugando"; setMomento("jugando"); x.n++; const m = nueva(n, x.largo, Math.floor(x.azar() * n), x.azar); x.orden = m.ronda || tarea(m)[0] === "trio" ? "valor" : "pinta"; setOrden(x.orden); poner(m, m.manos[0]!);
        if (x.modo === "enlace") void difundir(); else guardar(); const e = escenario.current; mostrarJuego(e); e?.focus({ preventScroll: true });
    }, [difundir, guardar, poner, x]);
    const otraRonda = useCallback(() => {
        if (x.mesa.paso !== "ronda" || (x.modo === "enlace" && x.yo !== 0)) return; const m = siguienteRonda(x.mesa, x.azar); x.n++; x.mano = [];
        const e = tarea(m).filter((c) => c !== "trio").length; if (x.orden) { x.orden = e > tarea(m).length / 2 && m.ronda < 8 ? "pinta" : "valor"; setOrden(x.orden); } poner(m, m.manos[x.yo]!); if (x.modo === "enlace") void difundir(); else guardar(); escenario.current?.focus({ preventScroll: true });
    }, [difundir, guardar, poner, x]);
    const seguirGuardada = () => { const g = leerEstado(almacen.current, "carioca", esAjustes)?.partida ?? null; setGuardada(false); if (!entera(g)) return; despertar(); x.yo = 0; x.mano = []; x.momento = "jugando"; setMomento("jugando"); x.n++; x.mesa = g; poner(g, g.manos[0]!); setRelato(`Ronda ${g.ronda + 1}: ${RONDAS[g.ronda]!.nombre.toLowerCase()}.`); escenario.current?.focus({ preventScroll: true }); };
    const salir = useCallback(() => {
        x.sala?.cerrar(); x.sala = null; x.partida = 0; x.pedido = null; x.conMano = false; x.claves.clear(); x.conClave = null; x.conQuien = ""; x.asientos = []; x.suple = []; x.yo = 0; x.momento = "antes"; setRed(null); setMomento("antes"); setGuardada(false); setRelato(""); setAviso(null); setElegidas(new Set());
        if (location.search.includes("sala=")) history.replaceState(history.state, "", location.pathname);
    }, [x]);
    const entrar = useCallback((cod: string, crear: boolean) => {
        x.sala?.cerrar(); despertar(); x.partida = 0; x.n = 0; x.conMano = false; x.pedido = null; x.claves.clear(); x.conQuien = ""; x.llaves = null; void crearLlaves().then((k) => { x.llaves = k; });
        const mirar = () => { const s = x.sala; if (s) { setRed({ estado: s.estado, yo: s.yo, estan: [...s.estan].sort((a, b) => a - b) }); x.tEnvio = 0; } };
        x.sala = abrirSala({ juego: "carioca", codigo: cod, crear, max: 4, oyente: { alCambiar: mirar, alMensaje(de, t) {
            const s = x.sala; if (!s) return; if (s.yo !== 0) { if (de === 0) void seguir(t); return; }
            if (t[0] === "K") { const publica = t.slice(1); if (publica.length > 120 || x.claves.get(de)?.publica === publica || !x.llaves) { void difundir(); return; } void claveCon(x.llaves.privada, publica).then((k) => { if (k) { x.claves.set(de, { publica, k }); void difundir(); } }); return; }
            // La jugada de alguien: solo vale en su turno y sobre la mesa que estaba mirando.
            const q = desempacarPedido(t), p = x.asientos.indexOf(de); if (!q || p < 1 || q.partida !== x.partida || q.n !== x.n || x.mesa.turno !== p || x.momento !== "jugando") { if (q) void difundir(); return; }
            const m = jugar(x.mesa, q.jugada, x.azar); if (typeof m !== "string") { x.n++; poner(m, m.manos[x.yo]!); } void difundir();
        } } });
        setCodigo(cod); setRed({ estado: "conectando", yo: crear ? 0 : -1, estan: crear ? [0] : [] }); history.replaceState(history.state, "", `${location.pathname}?sala=${cod}`);
    }, [difundir, poner, seguir, x]);
    // Lo que puede haberse perdido se repite; y a quien se fue lo suple el bot.
    useEffect(() => {
        if (modo !== "enlace") return;
        const id = setInterval(() => {
            const s = x.sala, t = performance.now(); if (!s || s.estado !== "lista") return;
            if (s.yo > 0) { if (x.llaves && !x.conMano) s.enviar(`K${x.llaves.publica}`); if (x.pedido && t - x.tEnvio > 700) { x.tEnvio = t; s.enviar(empacarPedido(x.pedido)); } return; }
            if (!x.partida) return; let cambia = false;
            x.asientos.forEach((a, p) => { if (!p) return; if (s.estan.has(a)) { x.ausentes.delete(p); if (x.suple.includes(p)) { x.suple = x.suple.filter((q) => q !== p); cambia = true; } return; } const d = x.ausentes.get(p) ?? t; x.ausentes.set(p, d); if (t - d > AUSENTE_MS && !x.suple.includes(p)) { x.suple = [...x.suple, p]; cambia = true; } });
            if (cambia) { x.n++; setVista((v) => ({ ...v, suple: x.suple, n: x.n })); } if (cambia || t - x.tEnvio > 1600) { x.tEnvio = t; void difundir(); }
        }, 350);
        return () => clearInterval(id);
    }, [modo, difundir, x]);
    useEffect(() => () => { x.sala?.cerrar(); }, [x]);

    // ——— Los bots ———
    const { mesa, yo, mano, suple } = vista, jugando = momento === "jugando", manda = modo === "bot" || yo === 0, deBot = jugando && manda && (mesa.paso === "roba" || mesa.paso === "bota") && (modo === "bot" ? mesa.turno !== yo : suple.includes(mesa.turno));
    useEffect(() => {
        if (!deBot) return; const pausa = sinMovimiento() ? 420 : mesa.paso === "roba" ? (mesa.turnos ? 760 : 1500) : 820, desde = performance.now(); let id = 0;
        const mirar = () => { if (performance.now() - desde >= (x.apura ? 90 : pausa)) aplicar(pensar(x.mesa, x.modo === "bot" ? x.nivel : "medio", x.azar)); else id = window.setTimeout(mirar, 60); };
        id = window.setTimeout(mirar, 60); return () => clearTimeout(id);
    }, [deBot, mesa, aplicar, x]);

    // ——— Medidas, tema y preferencias ———
    const medir = useCallback(() => { const s = escenario.current; if (!s || creciendo(s)) return; const W = s.clientWidth, H = s.clientHeight, abajo = mandos.current?.offsetHeight ?? 150; if (W && H) { x.W = W; setMedidas((m) => (m.W === W && m.H === H && m.abajo === abajo ? m : { W, H, abajo })); } }, [x]);
    useLayoutEffect(() => { medir(); });
    useEffect(() => { const o = new ResizeObserver(medir); if (escenario.current) o.observe(escenario.current); return () => o.disconnect(); }, [medir]);
    useEffect(() => {
        const id = requestAnimationFrame(() => {
            setTactil(matchMedia("(pointer: coarse)").matches); x.azar = azarCon(semilla()); const a = (almacen.current = almacenSeguro()), g = leerEstado(a, "carioca", esAjustes);
            if (g) { setNivel(g.nivel); setRivales(g.rivales); setLargo(g.largo); setSonido(g.sonido); setColores(g.colores); setGuardada(entera(g.partida)); }
            const c = leerCodigo(location.search); if (location.search.includes("sala=") && c) { x.modo = "enlace"; setModo("enlace"); setCodigo(c); setInvitado(true); }
        });
        return () => cancelAnimationFrame(id);
    }, [x]);
    useEffect(() => { Object.assign(x, { modo, nivel, rivales, largo, sonido, colores }); if (almacen.current && momento !== "antes") guardar(); const id = requestAnimationFrame(() => setCuenta(leerMarcador(almacen.current, "carioca", `${nivel}-${CUANTAS[largo]}`))); return () => cancelAnimationFrame(id); }, [modo, nivel, rivales, largo, sonido, colores, momento, guardar, x]);
    const volver = useRef(() => undefined as void), agrandar = useCallback((si: boolean) => { const s = escenario.current; if (s) llenar(s, si, { alCambiar: () => setLlena(si), medir, alVolver: () => volver.current() }); }, [medir]);
    useEffect(() => { volver.current = () => agrandar(false); }, [agrandar]);
    const partir = () => { empezar(); if (!enVentana && !llena) agrandar(true); };
    const cambiarModo = (m: Modo) => { salir(); x.modo = m; setModo(m); if (llena) agrandar(false); };

    // ——— Mi mano ———
    const { W, H, abajo } = medidas, meToca = jugando && mesa.turno === yo && (mesa.paso === "roba" || mesa.paso === "bota") && !(modo === "enlace" && yo > 0 && x.pedido), roba = meToca && mesa.paso === "roba", bota = meToca && mesa.paso === "bota";
    const pide = tarea(mesa), abajoYa = mesa.bajo[yo]! >= 0, pega = bota && puedePegar(mesa, yo), una = elegidas.size === 1 ? [...elegidas][0]! : null, pozo = mesa.pozo.slice(-2).filter((c) => c >= 0), arriba = W < 640 ? 54 : 66;
    const p = W ? acomodar({ W, H, arriba, abajo, mano, pozo, juegos: mesa.juegos, elegidas, rivales: mesa.manos.length - 1 }) : null; useLayoutEffect(() => { x.plano = p; });
    const total = pide.reduce((a, c) => a + LARGO[c], 0), puedoBajar = bota && !abajoYa ? (elegidas.size === total ? bajada(pide, [...elegidas]) : null) ?? bajada(pide, mano) : null, donde = pega && una !== null ? mesa.juegos.map((j) => !!calza(j, una)) : [];
    const llevo = !abajoYa && jugando ? llevas(pide, mano) : [], comodines = mano.filter(esComodin).length;
    const elegir = (c: number) => setElegidas((e) => { const s = new Set(e); if (s.has(c)) s.delete(c); else s.add(c); return s; });
    const soltar = (c: number, px: number, py: number) => {
        if (!p) return; const i = mesa.juegos.findIndex((_, k) => dentro(p.juegos[k]!, px, py, 10)), po = p.pozo, enPozo = dentro({ x: po.x - (p.w * po.s) / 2, y: po.y - (p.h * po.s) / 2, w: p.w * po.s, h: p.h * po.s }, px, py, 14);
        if (i >= 0 && bota) return hacer({ que: "pega", carta: c, juego: i }); if (enPozo && bota) return hacer({ que: "bota", carta: c });
        if (py < p.mano.y - p.h * 0.35) return; const k = posicion(p, W, mano.length, px, py); mover(c, k);
    };
    const mover = (c: number, k: number) => { const l = x.mano.filter((v) => v !== c); l.splice(k, 0, c); x.mano = l; x.orden = null; setOrden(null); setVista((v) => ({ ...v, mano: l })); };
    const ordenarPor = (o: Orden) => { x.orden = o; setOrden(o); if (o) { x.mano = ordenar(x.mano, o); setVista((v) => ({ ...v, mano: x.mano })); } };
    const local = (e: PointerEvent) => { const r = escenario.current!.getBoundingClientRect(), z = r.width / (escenario.current!.offsetWidth || r.width); return { x: (e.clientX - r.left) / z, y: (e.clientY - r.top) / z, z }; };
    const bajaDedo = (e: PointerEvent<HTMLButtonElement>, c: number) => { if (e.button || !jugando) return; const q = local(e); x.toca = { c, ...q, mueve: false }; e.currentTarget.setPointerCapture(e.pointerId); };
    const mueveDedo = (e: PointerEvent<HTMLButtonElement>) => {
        const t = x.toca; if (!t || !p) return; const q = local(e), dx = q.x - t.x, dy = q.y - t.y; if (!t.mueve && Math.hypot(dx, dy) < 9) return; t.mueve = true; const b = e.currentTarget; b.dataset.arrastra = ""; b.style.setProperty("--ax", `${dx}px`); b.style.setProperty("--ay", `${dy}px`);
        const i = bota ? mesa.juegos.findIndex((j, k) => dentro(p.juegos[k]!, q.x, q.y, 10) && calza(j, t.c)) : -1, po = p.pozo; setEncima(i >= 0 ? `j${i}` : bota && dentro({ x: po.x - (p.w * po.s) / 2, y: po.y - (p.h * po.s) / 2, w: p.w * po.s, h: p.h * po.s }, q.x, q.y, 14) ? "pozo" : null);
    };
    const sueltaDedo = (e: PointerEvent<HTMLButtonElement>, cancela = false) => { const t = x.toca, b = e.currentTarget; x.toca = null; setEncima(null); if (!t?.mueve) return; delete b.dataset.arrastra; b.style.removeProperty("--ax"); b.style.removeProperty("--ay"); b.dataset.solto = "1"; if (!cancela) { const q = local(e); soltar(t.c, q.x, q.y); } };
    const alClic = (e: { currentTarget: HTMLButtonElement }, c: number) => { if (e.currentTarget.dataset.solto) { delete e.currentTarget.dataset.solto; return; } if (jugando) elegir(c); };
    const botarla = () => { if (una !== null) hacer({ que: "bota", carta: una }); }, bajarme = () => { if (puedoBajar) hacer({ que: "baja", juegos: puedoBajar }); };
    const pegarla = () => { const i = donde.indexOf(true); if (una !== null && i >= 0) hacer({ que: "pega", carta: una, juego: i }); };
    const alTeclear = (e: KeyboardEvent<HTMLDivElement>) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key, en = (e.target as Element).closest<HTMLElement>("[data-mano]"), i = en ? mano.indexOf(+en.dataset.mano!) : -1;
        if (k === "Escape") { if (elegidas.size) setElegidas(new Set()); else if (llena) agrandar(false); return; } if (!jugando) return;
        if (k === "ArrowLeft" || k === "ArrowRight" || k === "Home" || k === "End") {
            if (!mano.length || (e.target as Element).closest("input")) return; e.preventDefault(); const d = k === "ArrowRight" ? 1 : -1, a = k === "Home" ? 0 : k === "End" ? mano.length - 1 : i < 0 ? foco : Math.max(0, Math.min(mano.length - 1, i + d));
            if (e.shiftKey && i >= 0) { mover(mano[i]!, a); setFoco(a); } else { setFoco(a); cartas.current.get(mano[a]!)?.focus({ preventScroll: true }); } return;
        }
        if (e.repeat || (e.target as Element).closest("input")) return; const t = k.toLowerCase();
        if (t === "m" && roba) hacer({ que: "mazo" }); else if (t === "p" && roba) hacer({ que: "pozo" }); else if (t === "b" && bota) botarla(); else if (t === "j") bajarme(); else if (t === "c") pegarla();
    };

    const quien = (q: number) => nombreDe(modo, modo === "bot" ? q : x.asientos[q] ?? q, modo === "bot" ? yo : x.asientos[yo] ?? -1), conectada = red?.estado === "lista", cuantos = red?.estan.length ?? 0, sola = conectada && momento !== "antes" && !red.estan.includes(0), tot = totales(mesa), gana = momento === "fin" ? ganadores(mesa) : [];
    const estado = sola ? "Quien creó la sala perdió la conexión" : jugando ? (mesa.paso === "ronda" ? (mesa.gano < 0 ? "La ronda se cerró sin ganador" : mesa.gano === yo ? "Cerraste la ronda" : `${quien(mesa.gano)} cerró la ronda`) : roba ? "Te toca: saca del mazo o del pozo" : bota ? (puedoBajar ? "Ya puedes bajarte" : pega ? "Bota en la mesa lo que calce y termina con una al pozo" : "Elige una carta y bótala") : mesa.turno === yo ? "Mandando tu jugada" : `Le toca a ${quien(mesa.turno)}`)
        : momento === "fin" ? (gana.includes(yo) ? (gana.length > 1 ? "Empate" : "Ganaste") : `Gana ${gana.map(quien).join(" y ")}`) : modo === "enlace" ? (!red ? "Invita o entra con un código" : !conectada ? SALA[red.estado] : visita ? "Adentro. Falta que empiece quien creó la sala" : cuantos > 1 ? "Ya pueden empezar" : "Comparte el enlace y espera a que lleguen") : `Carioca contra ${rivales === 1 ? "un bot" : `${rivales} bots`}`;
    const lugar = (c: number): CSSProperties => { const l = p!.cartas.get(c)!, o = x.origen.get(c); return { translate: `${l.x - p!.w / 2}px ${l.y - p!.h / 2}px`, scale: String(l.s), rotate: `${l.r}deg`, zIndex: l.z, ...(o ? { "--dx": `${(o.x - l.x) / l.s}px`, "--dy": `${(o.y - l.y) / l.s}px`, "--tarde": `${o.tarde}ms` } : {}) } as CSSProperties; };
    // Todas en una lista con su número como llave: al cambiar de lugar, la misma carta viaja.
    const visibles = p && jugando ? [...mano.map((c) => ({ c, en: "mano" as const, j: -1 })), ...pozo.map((c) => ({ c, en: "pozo" as const, j: -1 })), ...mesa.juegos.flatMap((g, j) => g.cartas.map((c) => ({ c, en: "juego" as const, j })))] : [];
    const caja = (l: { x: number; y: number; s: number }): CSSProperties => ({ left: l.x - (p!.w * l.s) / 2, top: l.y - (p!.h * l.s) / 2, width: p!.w * l.s, height: p!.h * l.s });
    const otros = Array.from({ length: mesa.manos.length - 1 }, (_, i) => (yo + 1 + i) % mesa.manos.length), cerrada = jugando && mesa.paso === "ronda";

    return (
        <div className="pt" data-ventana={enVentana || undefined}>
            <div className="pt-cuerpo">
                <div className="pt-tablero">
                    <div ref={escenario} className="cc-escenario" tabIndex={0} role="group" aria-label={`Mesa de carioca. ${estado}`} data-momento={momento} data-paso={mesa.paso} data-turno={mesa.turno} data-ronda={mesa.ronda} data-mia={meToca || undefined} data-colores={colores || undefined} data-llena={llena || undefined} data-encima={encima ?? undefined}
                        style={p ? ({ "--w": `${p.w}px`, "--h": `${p.h}px` } as CSSProperties) : undefined} onKeyDown={alTeclear} onClick={(e) => { if (jugando && !meToca && !(e.target as Element).closest("button, input, .cc-mandos")) x.apura = true; }}>
                        {jugando ? <div className="cc-gente" style={{ height: arriba }}>{otros.map((q) => (
                            <p key={q} data-turno={(mesa.turno === q && !cerrada) || undefined} style={{ "--c": COLORES[(modo === "bot" ? q : x.asientos[q] ?? q) % 4] } as CSSProperties}><b>{quien(q)}{suple.includes(q) ? <small> (juega el bot)</small> : null}</b><span data-bajo={mesa.bajo[q]! >= 0 || undefined}>{mesa.manos[q]!.length}<i> {mesa.manos[q]!.length === 1 ? "carta" : "cartas"}</i>{mesa.bajo[q]! >= 0 ? ", se bajó" : ""}</span></p>
                        ))}</div> : null}
                        {p && jugando ? <>
                            <button type="button" className="cc-monton cc-mazo" style={caja(p.mazo)} disabled={!roba} onClick={() => hacer({ que: "mazo" })} aria-label={`Sacar del mazo. Quedan ${mesa.mazo.length}`}><i className="cc-lomo" /></button>
                            <button type="button" className="cc-monton cc-pozo" style={caja(p.pozo)} disabled={!(roba && pozo.length) && !(bota && una !== null)} onClick={() => (roba ? hacer({ que: "pozo" }) : botarla())} aria-label={roba ? `Sacar del pozo ${pozo.length ? nombreCarta(pozo.at(-1)!) : ""}` : una !== null ? `Botar ${nombreCarta(una)} al pozo` : "El pozo"}>{pozo.length ? null : <span>Pozo</span>}</button>
                            {mesa.juegos.map((g, j) => { const b = p.juegos[j]!; return <button key={j} type="button" className="cc-juego" style={{ left: b.x - 5, top: b.y - 5, width: b.w + 10, height: b.h + 10, "--c": g.de === yo ? "#ffc65c" : COLORES[(modo === "bot" ? g.de : x.asientos[g.de] ?? g.de) % 4] } as CSSProperties} data-calza={donde[j] || undefined} data-encima={encima === `j${j}` || undefined} disabled={!donde[j]} onClick={() => una !== null && hacer({ que: "pega", carta: una, juego: j })} aria-label={`${g.clase === "trio" ? "Trío" : "Escala"} de ${g.de === yo ? "tu bajada" : quien(g.de)}: ${g.cartas.map(nombreCarta).join(", ")}`} />; })}
                            {visibles.map(({ c, en }) => { const i = en === "mano" ? mano.indexOf(c) : -1, mia = en === "mano"; return (
                                <button key={c} ref={(n) => { if (n) cartas.current.set(c, n); else cartas.current.delete(c); }} type="button" className="cc-naipe" data-en={en} data-mano={mia ? c : undefined} data-elegida={elegidas.has(c) || undefined} data-nueva={(mia && bota && mesa.robada === c) || undefined} data-llega={x.origen.has(c) ? (x.origen.get(c)!.tapada ? "tapada" : "vista") : undefined} style={lugar(c)}
                                    aria-hidden={mia ? undefined : true} tabIndex={mia && i === Math.min(foco, mano.length - 1) ? 0 : -1} aria-pressed={mia ? elegidas.has(c) : undefined} aria-label={mia ? nombreCarta(c) : undefined}
                                    onFocus={mia ? () => setFoco(i) : undefined} onPointerDown={mia ? (e) => bajaDedo(e, c) : undefined} onPointerMove={mia ? mueveDedo : undefined} onPointerUp={mia ? (e) => sueltaDedo(e) : undefined} onPointerCancel={mia ? (e) => sueltaDedo(e, true) : undefined} onClick={mia ? (e) => alClic(e, c) : undefined}>
                                    <span className="cc-cara"><Naipe c={c} /><i className="cc-lomo" /></span>
                                </button>
                            ); })}
                            {vuelos.map((v) => <span key={v.id} className="cc-vuelo" aria-hidden="true" style={{ left: v.x - p.w / 2, top: v.y - p.h / 2, scale: String(v.s), "--hx": `${v.hx - v.x}px`, "--hy": `${v.hy - v.y}px` } as CSSProperties} onAnimationEnd={() => setVuelos((s) => s.filter((q) => q.id !== v.id))}><Naipe c={v.c} /></span>)}
                        </> : null}
                        {aviso && jugando ? <p key={aviso.id} className="cc-aviso" role="status">{aviso.t}</p> : null}
                        <div ref={mandos} className="cc-mandos" inert={!jugando || cerrada}>
                            <div className="cc-tarea"><p><b>{RONDAS[mesa.ronda]!.nombre}</b> <span className="cc-ronda">Ronda {mesa.ronda + 1} de {mesa.hasta}</span></p>
                                {abajoYa ? null : <p className="cc-llevo" aria-label={`Llevas ${pide.map((c, i) => `${Math.min(LARGO[c], llevo[i] ?? 0)} de ${LARGO[c]} para ${c === "trio" ? "un trío" : "una escala"}`).join(", ")}${comodines ? `, y ${comodines === 1 ? "un comodín" : `${comodines} comodines`}` : ""}`}>{pide.map((c, i) => <span key={i} data-lista={(llevo[i] ?? 0) >= LARGO[c] || undefined}>{Array.from({ length: LARGO[c] }, (_, k) => <i key={k} data-hay={k < (llevo[i] ?? 0) || undefined} />)}</span>)}</p>}</div>
                            <div className="cc-ordena" role="group" aria-label="Ordenar la mano"><button type="button" aria-pressed={orden === "valor"} onClick={() => ordenarPor("valor")}>Por número</button><button type="button" aria-pressed={orden === "pinta"} onClick={() => ordenarPor("pinta")}>Por pinta</button></div>
                            <p className="cc-estado">{estado}</p>
                            <div className="cc-botones">
                                {!bota ? <><button type="button" className="cc-boton lleno" disabled={!roba} onClick={() => hacer({ que: "mazo" })}>Sacar del mazo</button><button type="button" className="cc-boton" disabled={!roba || !pozo.length} onClick={() => hacer({ que: "pozo" })}>{pozo.length && roba ? <>Sacar <b>{nombreCarta(pozo.at(-1)!)}</b></> : "Sacar del pozo"}</button></>
                                    : <>{abajoYa ? <button type="button" className="cc-boton lleno" disabled={!donde.includes(true)} onClick={pegarla}>Botar en la mesa</button> : <button type="button" className="cc-boton lleno" disabled={!puedoBajar} onClick={bajarme}>Bajarme</button>}<button type="button" className="cc-boton" disabled={una === null} onClick={botarla}>{una === null ? "Botar una carta" : <>Botar <b>{nombreCarta(una)}</b></>}</button></>}
                            </div>
                        </div>
                        {llena ? <button type="button" className="cc-salir" aria-label="Salir de pantalla completa" onClick={() => agrandar(false)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button> : null}
                        {!jugando || cerrada ? (
                            <div className="cc-centro">
                                {momento === "antes" ? <div className="cc-muestra" aria-hidden="true">{[25, 36, 11, 105].map((c, i) => <span key={c} style={{ "--i": i } as CSSProperties}><Naipe c={c} /></span>)}</div> : (
                                    <div className="cc-cierre">
                                        <h3>{estado}</h3>
                                        <div className="cc-tabla"><table><caption className="pt-anuncio">Puntos por ronda: gana quien junta menos</caption><thead><tr><th scope="col"><span className="pt-anuncio">Quién</span></th>{mesa.cuentas[0]!.map((_, i) => <th key={i} scope="col">{i + 1}.ª</th>)}<th scope="col">Total</th></tr></thead>
                                            <tbody>{mesa.manos.map((_, q) => <tr key={q} data-yo={q === yo || undefined}><th scope="row">{quien(q)}</th>{mesa.cuentas[q]!.map((v, i) => <td key={i}>{v}</td>)}<td><b>{tot[q]}</b></td></tr>)}</tbody></table></div>
                                        {cerrada ? <p>{mesa.manos.map((m, q) => (m.length && q !== yo ? `A ${quien(q)} le quedaron ${m.length === 1 ? "una carta" : `${m.length} cartas`}.` : "")).filter(Boolean).join(" ")} Sigue: {RONDAS[mesa.ronda + 1]!.nombre.toLowerCase()}.</p> : null}
                                    </div>
                                )}
                                {cerrada ? (manda ? <button type="button" className="boton lleno" onClick={otraRonda}><Glifo de="empezar" lado={18} />Repartir la siguiente</button> : <p>Espera a que reparta quien creó la sala</p>)
                                    : modo === "enlace" ? <Previa estado={red?.estado ?? null} invitado={invitado ? codigo : null} yo={red?.yo ?? 0} estan={red?.estan ?? []} max={4} todosContraTodos alEntrar={entrar} alCompartir={compartir.compartir} copiado={compartir.copiado} alEmpezar={partir} otra={momento === "fin"} />
                                        : <>{guardada && momento === "antes" ? <button type="button" className="boton lleno" onClick={() => { seguirGuardada(); if (!enVentana && !llena) agrandar(true); }}>Seguir donde quedaste</button> : null}<button type="button" className={`boton ${guardada && momento === "antes" ? "linea" : "lleno"}`} onClick={partir}><Glifo de="empezar" lado={18} />{momento === "fin" ? "La revancha" : guardada ? "Empezar otra" : "Empezar"}</button><InvitarAlFin si={modo === "bot" && momento === "fin"} alInvitar={() => cambiarModo("enlace")} /></>}
                            </div>
                        ) : null}
                    </div>
                </div>
                <div className="pt-panel">
                    <p className="pt-estado">{estado}</p>
                    <p className="pt-nota" aria-live="polite" aria-atomic="true">{momento === "antes" ? "" : `${relato}${meToca && mesa.paso === "roba" ? " Te toca." : ""}`}</p>
                    <Segmentos nombre="Cómo jugar" opciones={MODOS} valor={modo} alCambiar={cambiarModo} />
                    {modo === "enlace" ? <Invitacion yo={red?.yo ?? 0} estan={red?.estan ?? []} max={4} todosContraTodos compartir={compartir} tactil={tactil} estado={red?.estado ?? null} codigo={codigo} visita={visita} invitado={invitado} alEntrar={entrar} alSalir={salir}>
                        <p className="pt-nota">Caben hasta cuatro. Reparte quien creó la sala, y a cada persona le llega su mano cifrada: nadie más del grupo la ve. Si alguien se corta, el bot juega por esa persona hasta que vuelva.</p>
                    </Invitacion> : <><Segmentos nombre="Nivel del bot" opciones={NIVELES} valor={nivel} alCambiar={(v) => setNivel(v)} /><Segmentos nombre="Contra cuántos" opciones={RIVALES} valor={String(rivales)} alCambiar={(v) => setRivales(+v)} /></>}
                    {visita ? null : <Segmentos nombre="Cuántas rondas" opciones={LARGOS} valor={largo} alCambiar={(v) => setLargo(v)} />}
                    {jugando && !visita && (CUANTAS[largo] !== mesa.hasta || (modo === "bot" && rivales !== mesa.manos.length - 1)) ? <p className="pt-nota">Vale desde la partida que viene.</p> : null}
                    {modo === "bot" ? <dl className="pt-marcador cc-cuenta" aria-label="Marcador en este nivel"><div><dt>Ganadas</dt><dd>{cuenta.ganadas}</dd></div><div><dt>Perdidas</dt><dd>{cuenta.perdidas}</dd></div></dl> : null}
                    <ul className="cc-reglas">
                        <li>En tu turno sacas una carta, del mazo o la de arriba del pozo, y terminas botando una.</li>
                        <li>Un trío son tres del mismo número. Una escala son cuatro seguidas de la misma pinta, y puede dar la vuelta: Q, K, as, 2.</li>
                        <li>Cuando juntas lo que pide la ronda, te bajas. Desde tu próximo turno puedes botar cartas en los juegos de cualquiera.</li>
                        <li>El comodín reemplaza a cualquiera, uno por juego al bajarse, y no se bota al pozo.</li>
                        <li>La ronda termina cuando alguien se queda sin cartas. A los demás les suman las suyas: el as vale 20, el comodín 30, y J, Q y K, 10. Gana quien junta menos.</li>
                    </ul>
                    {jugando && !red ? <div className="pt-botones"><button type="button" className="boton" onClick={empezar}>Empezar otra</button></div> : null}
                    {enVentana || llena ? null : <div className="pt-botones"><BotonAgrandar llena={llena} alEntrar={() => { agrandar(true); escenario.current?.focus({ preventScroll: true }); }} /></div>}
                    <label className="pt-sonido"><input type="checkbox" checked={colores} onChange={(e) => setColores(e.target.checked)} /> Un color por pinta</label>
                    <label className="pt-sonido"><input type="checkbox" checked={sonido} onChange={(e) => setSonido(e.target.checked)} /> Sonido</label>
                </div>
            </div>
        </div>
    );
}
