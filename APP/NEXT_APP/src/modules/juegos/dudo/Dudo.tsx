"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { azarCon } from "../comun/azar";
import { Glifo } from "../comun/glifos";
import { BotonAgrandar, creciendo, llenar } from "../comun/inmersion";
import { Invitacion, InvitarAlFin, Previa, SALA, SinMesa, useCompartirSala } from "../comun/Invitacion";
import { almacenSeguro, guardarEstado, leerEstado, leerMarcador, sumarResultado, type Almacen, type Cuenta } from "../comun/marcador";
import { mostrarJuego, Segmentos, type Opcion } from "../comun/Partida";
import { abrirSala, leerCodigo, type EstadoSala, type Sala } from "../comun/sala";
import type { PropsEscena } from "../registro";
import { pensar, probable, type NivelBot } from "./bot";
import { COLORES, Dibujo, REVUELVE } from "./dibujo";
import { cantar, cerrar, DADOS, enJuego, enPalabras, minimo, nombrePinta, nueva, PINTAS, retirar, seCalza, seDuda, sePuede, suma, tirar, ultimo, type Canto, type Cierre, type Mesa, type Pinta, type Respuesta } from "./motor";
import { comprobar, dadosDe, desempacar, desempacarPedido, empacar, empacarPedido, enMesa, esAnterior, inventar, publica, sellar, todos, type Pedido, type Publica } from "./red";
import { nombreDe, relatarCanto, relatarCierre, relatarRespuesta, type Modo } from "./relato";
import { despertar, sonarCanto, sonarCuenta, sonarFin, sonarLevantar, sonarRevolver } from "./sonido";
import "./dudo.css";

/**
 * Dudo: cinco dados por persona bajo el cacho y a cantar cuántos hay entre todos. La mesa vive fuera de React (motor + WebGL);
 * aquí se guarda solo lo que se lee. Por enlace, los dados salen de secretos sellados (red.ts): ni quien creó la sala puede
 * ver ni cambiar los de otra persona. «Solo el cacho» sirve para jugar en una mesa de verdad sin tener cachos.
 */
type Momento = "antes" | "jugando" | "fin";
/** Dentro de una ronda: se revuelve, se canta, se cuentan los dados y se mira cómo quedó. */
type Fase = "revuelve" | "canta" | "cuenta" | "mira";
const MODOS: Opcion<Modo>[] = [{ valor: "bot", nombre: "Contra bots" }, { valor: "enlace", nombre: "Por enlace" }, { valor: "cacho", nombre: "Solo el cacho" }];
const NIVELES: Opcion<NivelBot>[] = [{ valor: "facil", nombre: "Fácil" }, { valor: "medio", nombre: "Medio" }, { valor: "dificil", nombre: "Difícil" }];
const RIVALES: Opcion<string>[] = [1, 2, 3, 4, 5].map((n) => ({ valor: String(n), nombre: n === 1 ? "1 bot" : `${n} bots` }));
interface Ajustes { v: 1; modo: "bot" | "cacho"; nivel: NivelBot; rivales: number; sonido: boolean; ayuda: boolean; /** La partida a medias: la mesa como viaja por la red y las manos. */ partida: { mesa: string; manos: number[][] } | null }
const esAjustes = (x: unknown): x is Ajustes => { const a = x as Ajustes | null; return !!a && a.v === 1 && ["bot", "cacho"].includes(a.modo) && NIVELES.some((n) => n.valor === a.nivel) && RIVALES.some((r) => +r.valor === a.rivales) && typeof a.sonido === "boolean" && typeof a.ayuda === "boolean" && (a.partida === null || typeof a.partida?.mesa === "string"); };
/** Una partida guardada solo vale si la mesa se entiende y las manos calzan con ella. */
function leerPartida(p: Ajustes["partida"]): { mesa: Mesa; manos: number[][] } | null {
    const m = p && desempacar(p.mesa)?.mesa, h = p?.manos; if (!m || m.gana !== null || !m.dados[0] || !Array.isArray(h) || h.length !== m.dados.length) return null;
    return h.every((x, i) => Array.isArray(x) && x.length === m.dados[i] && x.every((d) => Number.isInteger(d) && d >= 1 && d <= 6)) ? { mesa: m, manos: h } : null;
}
const semilla = () => crypto.getRandomValues(new Uint32Array(1))[0]!;
const ordenar = (m: number[]) => [...m].sort((a, b) => a - b);
interface Vista { mesa: Mesa; mano: number[]; fase: Fase; cierre: Cierre | null; cuenta: number | null; yo: number }

const PUNTOS: Record<Pinta, [number, number][]> = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
const Cara = ({ de }: { de: Pinta }) => <svg className="du-cara" viewBox="0 0 24 24" aria-hidden="true" data-as={de === 1 || undefined}><rect x="1.5" y="1.5" width="21" height="21" rx="5.5" />{PUNTOS[de].map(([x, y]) => <circle key={`${x}${y}`} cx={12 + x * 5.4} cy={12 + y * 5.4} r={de === 1 ? 3.6 : 2.25} />)}</svg>;

export function Dudo({ enVentana }: PropsEscena) {
    const [modo, setModo] = useState<Modo>("bot"), [nivel, setNivel] = useState<NivelBot>("facil"), [rivales, setRivales] = useState(3), [sonido, setSonido] = useState(true), [ayuda, setAyuda] = useState(true);
    const [momento, setMomento] = useState<Momento>("antes"), [vista, setVista] = useState<Vista>(() => ({ mesa: nueva(4), mano: [], fase: "canta", cierre: null, cuenta: null, yo: 0 }));
    const [aviso, setAviso] = useState<{ texto: string; id: number; chico?: string } | null>(null), [relato, setRelato] = useState(""), [cuenta, setCuenta] = useState<Cuenta>({ ganadas: 0, perdidas: 0, empates: 0 }), [guardada, setGuardada] = useState(false);
    const [elige, setElige] = useState<Canto>({ pinta: 5, cantidad: 1 }), [tapado, setTapado] = useState(false), [lugares, setLugares] = useState<{ x: number; y: number; en: number }[]>([]);
    const [red, setRed] = useState<{ estado: EstadoSala; yo: number; estan: number[] } | null>(null), [codigo, setCodigo] = useState(""), [invitado, setInvitado] = useState(false), [llena, setLlena] = useState(false), [tactil, setTactil] = useState(false), [sin, setSin] = useState(false), [intento, setIntento] = useState(0);
    const lienzo = useRef<HTMLCanvasElement>(null), escenario = useRef<HTMLDivElement>(null), mandos = useRef<HTMLDivElement>(null), almacen = useRef<Almacen | null>(null);
    const x = useRef({
        mesa: vista.mesa, manos: [] as (number[] | null)[], yo: 0, fase: "canta" as Fase, desde: 0, dicho: -1e9, alzas: [] as number[], cuenta: null as number | null, hay: 0, cierre: null as Cierre | null, sigue: null as Mesa | null, tics: 0,
        modo: "bot" as Modo, nivel: "facil" as NivelBot, rivales: 3, sonido: true, ayuda: true, momento: "antes" as Momento, tapado: false, quieto: false, sucio: true, dibujo: null as Dibujo | null, azar: azarCon(1), piensa: 0, apura: false, id: 0,
        sala: null as Sala | null, pub: null as Publica | null, cola: null as Publica | null, partida: 0, secreto: "", azarMio: "", sello: "", pedido: null as Pedido | null, tEnvio: 0, tMesa: 0, faltan: new Map<number, number>(), destapando: 0, cuadros: 0, lentos: 0,
    }).current;
    const compartir = useCompartirSala("dudo", "Dudo", "Te invito a jugar dudo", codigo, tactil);
    const visita = modo === "enlace" && (red?.yo ?? 0) > 0;

    // ——— Lo que se lee ———
    const mostrar = useCallback(() => { x.sucio = true; setVista({ mesa: x.mesa, mano: x.manos[x.yo] ?? [], fase: x.fase, cierre: x.cierre, cuenta: x.cuenta, yo: x.yo }); }, [x]);
    const pasarA = useCallback((m: Momento) => { x.momento = m; x.sucio = true; setMomento(m); }, [x]);
    const nombre = useCallback((p: number) => nombreDe(x.modo, p, x.yo), [x]);
    const guardar = useCallback(() => {
        const viva = x.modo === "bot" && x.momento === "jugando" && x.fase === "canta" && x.mesa.gana === null;
        guardarEstado<Ajustes>(almacen.current, "dudo", { v: 1, modo: x.modo === "cacho" ? "cacho" : "bot", nivel: x.nivel, rivales: x.rivales, sonido: x.sonido, ayuda: x.ayuda, partida: viva ? { mesa: empacar(publica(1, x.mesa, x.mesa.dados.map((_, i) => i))), manos: x.manos as number[][] } : null });
    }, [x]);

    // ——— Medida, tema y temporada ———
    const medir = useCallback(() => {
        const s = escenario.current, d = x.dibujo; if (!s || !d || creciendo(s)) return;
        const r = s.getBoundingClientRect(); if (!r.width || !r.height) return;
        // Dentro de un sitio con zoom se dibuja a la medida real de la pantalla.
        const z = r.width / (s.offsetWidth || r.width), n = x.mesa.dados.length; s.style.setProperty("--du-mandos", `${mandos.current?.offsetHeight ?? 0}px`); d.medir(r.width, r.height, { arriba: (n > 1 ? 34 : 10) * z, abajo: (mandos.current?.offsetHeight ?? 0) * z }, n);
        setLugares(x.mesa.dados.map((_, i) => { const a = d.enPantalla(i, x.yo, 1.2), b = d.enPantalla(i, x.yo, 0.5); return { x: a.x / z, y: a.y / z, en: b.y / z }; })); x.sucio = true;
    }, [x]);
    useEffect(() => {
        x.quieto = matchMedia("(prefers-reduced-motion: reduce)").matches; setTactil(matchMedia("(pointer: coarse)").matches); x.azar = azarCon(semilla());
        const a = (almacen.current = almacenSeguro()), g = leerEstado(a, "dudo", esAjustes);
        if (g) { setNivel(g.nivel); setRivales(g.rivales); setSonido(g.sonido); setAyuda(g.ayuda); setModo(g.modo); setGuardada(!!leerPartida(g.partida)); }
        const deEnlace = leerCodigo(new URLSearchParams(location.search).get("sala") ?? "");
        if (deEnlace) { setModo("enlace"); setCodigo(deEnlace); setInvitado(true); setGuardada(false); }
        return () => { x.sala?.cerrar(); x.sala = null; };
    }, [x]);
    useEffect(() => {
        const c = lienzo.current!, html = document.documentElement; let soltar = () => {};
        // Después del primer cuadro: compilar los sombreadores no debe atrasar la página.
        const id = requestAnimationFrame(() => {
            try { x.dibujo = new Dibujo(c, x.quieto); setSin(false); } catch {
                // A veces la tarjeta de video todavía está despertando: se prueba de nuevo una vez antes de decirlo.
                if (intento) setSin(true); else { const t = setTimeout(() => setIntento(1), 500); soltar = () => clearTimeout(t); } return;
            }
            const ambiente = () => { x.dibujo!.ambiente(html.dataset.tema !== "claro", html.dataset.temporada ?? null); x.sucio = true; }; ambiente(); medir();
            const mo = new MutationObserver(ambiente), ro = new ResizeObserver(medir), perdido = (e: Event) => { e.preventDefault(); setSin(true); };
            mo.observe(html, { attributes: true, attributeFilter: ["data-tema", "data-temporada"] }); ro.observe(escenario.current!); if (mandos.current) ro.observe(mandos.current); c.addEventListener("webglcontextlost", perdido);
            soltar = () => { mo.disconnect(); ro.disconnect(); c.removeEventListener("webglcontextlost", perdido); };
        });
        return () => { cancelAnimationFrame(id); soltar(); };
    }, [medir, x, intento]);

    // ——— Una ronda ———
    /** Todos revuelven. En la partida contra los bots los dados se tiran aquí; por enlace llegan cuando están todos los sellos. */
    const abrirRonda = useCallback((mesa: Mesa, manos?: number[][]) => {
        const otra = mesa.dados.length !== x.mesa.dados.length; x.mesa = mesa; x.manos = manos ?? mesa.dados.map(() => null); x.alzas = mesa.dados.map(() => 0); x.cuenta = null; x.cierre = null; x.sigue = null; x.apura = false; x.tapado = false; setTapado(false);
        x.fase = "revuelve"; x.desde = performance.now(); if (x.sonido && !x.quieto) sonarRevolver();
        setAviso(null); if (mesa.obliga) setAviso({ texto: "Se obliga", chico: "Los ases no son comodines y la pinta no cambia", id: ++x.id });
        mostrar(); if (otra) medir();
    }, [medir, mostrar, x]);
    /** Alguien cantó. */
    const anotar = useCallback((mesa: Mesa) => {
        x.mesa = mesa; x.dicho = performance.now(); x.piensa = 0; const c = ultimo(mesa)!; if (x.sonido) sonarCanto();
        setRelato(relatarCanto(nombre(c.de), c)); setAviso(null); mostrar(); guardar();
    }, [guardar, mostrar, nombre, x]);
    /** Se levantan los cachos: se cuenta dado por dado. `mesa` es la de antes de contar. */
    const destapar = useCallback((mesa: Mesa, manos: number[][], que: Respuesta) => {
        const { mesa: sigue, cierre } = cerrar(mesa, manos, que); x.manos = manos; x.cierre = cierre; x.sigue = sigue; x.hay = cierre.hay; x.cuenta = 0; x.tics = 0; x.fase = "cuenta"; x.desde = performance.now(); if (x.sonido) sonarLevantar();
        setAviso({ texto: que === "duda" ? "Dudo" : "Calzo", chico: cierre.quien === x.yo ? undefined : nombre(cierre.quien), id: ++x.id }); setRelato(relatarRespuesta(nombre(cierre.quien), que)); mostrar();
    }, [mostrar, nombre, x]);
    const terminar = useCallback((mesa: Mesa, gane: boolean) => {
        x.mesa = mesa; if (x.modo === "bot") setCuenta(sumarResultado(almacen.current, "dudo", x.nivel, gane ? "ganada" : "perdida")); if (x.sonido) sonarFin(gane);
        setAviso(null); pasarA("fin"); mostrar(); guardar();
    }, [guardar, mostrar, pasarA, x]);

    // ——— Por enlace: la mesa la lleva quien creó la sala; los dados, cada uno ———
    const enviarMesa = useCallback(() => { if (x.sala && x.pub && x.sala.yo === 0) { x.tMesa = performance.now(); x.sala.enviar(empacar(x.pub)); } }, [x]);
    /** La mesa cambió: se muestra lo que corresponda. Sirve igual para quien la lleva y para quien la recibe. */
    const seguir = useCallback((p: Publica) => {
        const a = x.pub, nuevaRonda = !a || a.partida !== p.partida || a.mesa.ronda !== p.mesa.ronda; x.pub = p; x.yo = Math.max(0, p.asientos.indexOf(x.sala?.yo ?? 0));
        if (nuevaRonda) {
            x.pedido = null; x.destapando = 0; x.partida = p.partida;
            if (p.etapa === "fin") { terminar(p.mesa, p.mesa.gana === x.yo); return; }
            // Un secreto nuevo por ronda. El sello se calcula aparte y se manda apenas está.
            const s = (x.secreto = inventar()); x.azarMio = inventar(); x.sello = ""; void sellar(s, p.partida, p.mesa.ronda, x.yo).then((q) => { if (x.secreto === s) x.sello = q; });
            if (x.momento !== "jugando") pasarA("jugando"); abrirRonda(p.mesa);
        }
        // Mis dados: apenas están los azares de todos.
        if ((p.etapa === "canta" || p.etapa === "muestra") && !x.manos[x.yo] && p.mesa.dados[x.yo]! > 0) { const s = x.secreto; x.manos[x.yo] = []; void dadosDe(p, x.yo, s).then((m) => { if (x.secreto === s) { x.manos[x.yo] = ordenar(m); mostrar(); } }); }
        if (p.mesa.dichos.length > x.mesa.dichos.length) { x.pedido = null; anotar(p.mesa); } else { x.mesa = p.mesa; x.sucio = true; }
        if (p.etapa === "muestra" && todos(p.mesa, p.secretos) && !x.destapando) {
            x.destapando = p.mesa.ronda; x.pedido = null;
            void comprobar(p).then(({ manos, falsos }) => {
                if (x.pub?.partida !== p.partida || x.pub.mesa.ronda !== p.mesa.ronda || !p.respuesta) return;
                destapar({ ...p.mesa, turno: p.respuesta.quien }, manos.map(ordenar), p.respuesta.que);
                const cambiados = p.mesa.dados[x.yo]! > 0 && String(x.manos[x.yo]) !== String(ordenar(manos[x.yo]!)); if (falsos.length || cambiados) setRelato(`Ojo: los dados de ${falsos.length ? falsos.map(nombre).join(" y ") : "la mesa"} no calzan con lo que se selló.`);
            });
        }
    }, [abrirRonda, anotar, destapar, mostrar, nombre, pasarA, terminar, x]);
    /** Solo quien lleva la mesa: cambia algo y lo cuenta. */
    const mover = useCallback((p: Publica) => { seguir(p); enviarMesa(); }, [enviarMesa, seguir]);
    /** Un pedido de alguien (o mío, si llevo la mesa). Lo que no corresponde se ignora. */
    const atender = useCallback((q: Pedido, puesto: number) => {
        const p = x.pub; if (!p || puesto < 0 || q.partida !== p.partida || q.ronda !== p.mesa.ronda || !p.mesa.dados[puesto]) return;
        const con = (l: string[]) => l.map((v, i) => (i === puesto ? (q as { valor: string }).valor : v));
        if (q.que === "sello") { if (p.etapa === "sella" && !p.sellos[puesto]) { const sellos = con(p.sellos); mover({ ...p, sellos, etapa: todos(p.mesa, sellos) ? "azar" : "sella" }); } return; }
        if (q.que === "azar") { if (p.etapa === "azar" && !p.azares[puesto]) { const azares = con(p.azares); mover({ ...p, azares, etapa: todos(p.mesa, azares) ? "canta" : "azar" }); } return; }
        if (q.que === "secreto") { if (p.etapa === "muestra" && !p.secretos[puesto]) mover({ ...p, secretos: con(p.secretos) }); return; }
        if (!("n" in q) || p.etapa !== "canta" || p.mesa.turno !== puesto || q.n !== p.mesa.dichos.length) return;
        if (q.que === "canta") { if (sePuede(p.mesa, q)) mover({ ...p, mesa: cantar(p.mesa, { cantidad: q.cantidad, pinta: q.pinta }) }); return; }
        if (q.que === "duda" ? seDuda(p.mesa) : seCalza(p.mesa)) mover({ ...p, etapa: "muestra", respuesta: { que: q.que, quien: puesto } });
    }, [mover, x]);

    // ——— Las jugadas ———
    const jugar = useCallback((j: { que: "canta"; canto: Canto } | { que: Respuesta }) => {
        const m = x.mesa; if (x.momento !== "jugando" || x.fase !== "canta") return;
        if (j.que === "canta" ? !sePuede(m, j.canto) : j.que === "duda" ? !seDuda(m) : !seCalza(m)) return;
        if (x.modo === "enlace") {
            const p = x.pub; if (!p || !x.sala || m.turno !== x.yo || p.etapa !== "canta" || x.pedido) return; const base = { partida: p.partida, ronda: m.ronda, n: m.dichos.length }, q: Pedido = j.que === "canta" ? { que: "canta", ...base, ...j.canto } : { que: j.que, ...base };
            if (x.sala.yo === 0) atender(q, x.yo); else { x.pedido = q; x.tEnvio = 0; mostrar(); } return;
        }
        if (j.que === "canta") anotar(cantar(m, j.canto)); else destapar(m, x.manos as number[][], j.que);
    }, [anotar, atender, destapar, mostrar, x]);
    /** Se miró lo suficiente: la ronda que sigue, o el final. */
    const continuar = useCallback(() => {
        const s = x.sigue; if (x.fase !== "mira" || !s) return;
        if (x.modo === "enlace") { if (x.cola) { const c = x.cola; x.cola = null; seguir(c); } else if (x.sala?.yo === 0 && x.pub) mover(publica(x.pub.partida, s, x.pub.asientos)); return; }
        if (s.gana !== null || !s.dados[0]) terminar(s, s.gana === 0); else abrirRonda(s, s.dados.map((d) => ordenar(tirar(d, x.azar))));
    }, [abrirRonda, mover, seguir, terminar, x]);

    // ——— El reloj ———
    useEffect(() => {
        let id = 0, vivo = true, antes = performance.now();
        const cuadro = (ms: number) => {
            if (!vivo) return; id = requestAnimationFrame(cuadro);
            const pasaron = ms - antes, dt = Math.min(0.05, Math.max(0, pasaron / 1000)); antes = ms; const d = x.dibujo; if (!d) return;
            const jugando = x.momento === "jugando", s = x.modo === "enlace" ? x.sala : null, p = x.pub, t = ms - x.desde;
            // La red: cada quien repite lo suyo hasta verlo en la mesa.
            if (s && p && jugando) {
                const base = { partida: p.partida, ronda: p.mesa.ronda }, falta: Pedido | null = !p.mesa.dados[x.yo] ? null : p.etapa === "sella" && !p.sellos[x.yo] && x.sello ? { que: "sello", ...base, valor: x.sello } : p.etapa === "azar" && !p.azares[x.yo] ? { que: "azar", ...base, valor: x.azarMio } : p.etapa === "muestra" && !p.secretos[x.yo] ? { que: "secreto", ...base, valor: x.secreto } : x.pedido;
                if (s.yo === 0) {
                    if (falta) atender(falta, x.yo); if (ms - x.tMesa > 700) enviarMesa();
                    // Quien se fue y no vuelve en diez segundos sale de la partida; la ronda se juega de nuevo sin sus dados.
                    for (const q of enMesa(p.mesa)) { if (s.estan.has(p.asientos[q]!)) { x.faltan.delete(q); continue; } const a = x.faltan.get(q) ?? ms; x.faltan.set(q, a); if (ms - a > 10_000 && x.fase !== "cuenta" && x.fase !== "mira") { x.faltan.delete(q); setRelato(`${nombre(q)} se fue de la mesa.`); mover(publica(p.partida, retirar(p.mesa, q), p.asientos)); break; } }
                } else if (falta && ms - x.tEnvio > 350) { x.tEnvio = ms; s.enviar(empacarPedido(falta)); }
            } else if (s?.yo === 0 && p && x.momento === "fin" && ms - x.tMesa > 900) enviarMesa();
            // La ronda.
            const revuelve = jugando && x.fase === "revuelve" ? t / 1000 : null;
            if (jugando && x.fase === "revuelve" && t > (x.quieto ? 250 : REVUELVE * 1000 + 120) && (x.modo !== "enlace" || !x.mesa.dados[x.yo] || (x.manos[x.yo]?.length ?? 0) > 0)) { x.fase = "canta"; x.desde = ms; x.piensa = 0; mostrar(); guardar(); }
            else if (jugando && x.fase === "canta" && x.modo === "bot" && x.mesa.turno !== 0) {
                x.piensa ||= ms + (x.mesa.dichos.length ? 1050 : 700) + x.azar() * 700;
                if (ms > x.piensa || (x.apura && ms > x.dicho + 260)) { const yo = x.mesa.turno; jugar(pensar({ mesa: x.mesa, yo, mano: x.manos[yo]! }, x.nivel, x.azar)); }
            } else if (jugando && x.fase === "cuenta") {
                const n = Math.max(0, Math.floor((t - 1050) / (x.hay > 9 ? 120 : 190)) + 1); if (n > (x.cuenta ?? 0) && x.cuenta! < x.hay) { x.cuenta = Math.min(n, x.hay); if (x.sonido) sonarCuenta(x.cuenta); setAviso({ texto: String(x.cuenta), id: x.id }); mostrar(); }
                if (n > x.hay + 2) { x.fase = "mira"; x.desde = ms; const r = relatarCierre(x.cierre!, nombre, x.sigue!); setAviso({ texto: r.corto, chico: r.largo.slice(r.largo.indexOf(". ") + 2), id: ++x.id }); setRelato((v) => (v.startsWith("Ojo") ? v : r.largo)); if (x.sonido) sonarFin(x.cierre!.pierde !== x.yo); mostrar(); }
            } else if (jugando && x.fase === "mira" && (t > 3600 || (x.cola && t > 1500))) continuar();
            // Los cachos suben y bajan.
            let anda = revuelve !== null || (x.mesa.dichos.length > 0 && ms - x.dicho < 1200); const destapa = x.fase === "cuenta" || x.fase === "mira";
            x.alzas = x.mesa.dados.map((n, i) => { const meta = !jugando ? (x.momento === "fin" && x.manos[i]?.length ? 1 : 0) : !n && !destapa ? 0 : destapa ? (t > i * 70 ? 1 : 0) : x.fase === "canta" && i === x.yo && !x.tapado ? 1 : 0, a = x.alzas[i] ?? 0; if (a === meta) return a; anda = true; const paso = x.quieto ? 1 : dt / 0.55; return a < meta ? Math.min(meta, a + paso) : Math.max(meta, a - paso); });
            if (!anda && !x.sucio) return; x.sucio = false;
            const c = ultimo(x.mesa);
            d.pintar({ puestos: x.mesa.dados.map((n, i) => ({ mano: x.manos[i]?.length ? x.manos[i]! : null, alza: x.alzas[i]!, revuelve: revuelve === null || !n ? null : Math.max(0, revuelve - ((i * 5) % 7) * 0.012), fuera: !n && !destapa })), yo: x.yo, turno: jugando && x.modo !== "cacho" && x.fase === "canta" ? x.mesa.turno : null, canto: x.momento === "antes" ? null : c, dicho: ms - x.dicho, obliga: x.mesa.obliga, cuenta: x.cuenta, hay: x.hay });
            // Si el equipo no alcanza a 45 cuadros mientras algo se mueve, baja la nitidez.
            if (jugando && pasaron < 200) { x.cuadros++; if (pasaron > 23) x.lentos++; if (x.cuadros === 60) { if (x.lentos > 28 && d.aliviar()) x.sucio = true; x.cuadros = x.lentos = 0; } }
        };
        id = requestAnimationFrame(cuadro); return () => { vivo = false; cancelAnimationFrame(id); };
    }, [atender, continuar, enviarMesa, guardar, jugar, mostrar, mover, nombre, x]);

    // ——— A toda la ventana y los botones ———
    const volver = useRef(() => {});
    const agrandar = useCallback((si: boolean) => { const s = escenario.current; if (s) llenar(s, si, { alCambiar: () => setLlena(si), medir, alVolver: () => volver.current() }); }, [medir]);
    useEffect(() => { volver.current = () => agrandar(false); }, [agrandar]);
    const alFrente = useCallback(() => { if (enVentana) mostrarJuego(escenario.current); else agrandar(true); escenario.current?.focus({ preventScroll: true }); }, [agrandar, enVentana]);
    useEffect(() => { Object.assign(x, { modo, nivel, rivales, sonido, ayuda, sucio: true }); if (almacen.current && momento !== "antes") guardar(); setCuenta(leerMarcador(almacen.current, "dudo", nivel)); }, [modo, nivel, rivales, sonido, ayuda, momento, guardar, x]);
    // Antes de empezar, la mesa ya muestra a cuántos se van a sentar.
    useEffect(() => { if (momento !== "antes") return; const n = modo === "cacho" ? 1 : modo === "bot" ? rivales + 1 : Math.max(2, red?.estan.length ?? 4); x.yo = 0; x.mesa = nueva(n); x.manos = []; x.alzas = []; x.cuenta = null; medir(); mostrar(); }, [modo, rivales, momento, red?.estan.length, medir, mostrar, x]);

    const empezar = useCallback(() => {
        despertar(); setGuardada(false); setRelato(""); x.yo = 0; x.cola = null;
        if (x.modo === "enlace") {
            const s = x.sala; if (!s || s.yo !== 0) return; const asientos = [...s.estan].sort((a, b) => a - b).slice(0, 6); if (asientos.length < 2) return;
            x.partida = x.partida ? x.partida + 1 : 1 + (semilla() % 1e6); x.faltan.clear(); pasarA("jugando"); mover(publica(x.partida, nueva(asientos.length, Math.floor(x.azar() * asientos.length)), asientos)); alFrente(); return;
        }
        const n = x.modo === "cacho" ? 1 : x.rivales + 1, m = nueva(n, x.modo === "cacho" ? 0 : Math.floor(x.azar() * n)); pasarA("jugando"); abrirRonda(m, m.dados.map((d) => ordenar(tirar(d, x.azar)))); alFrente();
    }, [abrirRonda, alFrente, mover, pasarA, x]);
    const seguirGuardada = () => { const g = leerPartida(leerEstado(almacen.current, "dudo", esAjustes)?.partida ?? null); setGuardada(false); if (!g) return; despertar(); pasarA("jugando"); x.yo = 0; x.mesa = g.mesa; x.manos = g.manos; x.alzas = []; x.cuenta = null; x.cierre = null; x.fase = "canta"; x.piensa = 0; x.dicho = performance.now(); medir(); mostrar(); alFrente(); };
    const salir = useCallback(() => {
        x.sala?.cerrar(); x.sala = null; x.pub = null; x.cola = null; x.pedido = null; x.partida = 0; setRed(null); setGuardada(false); setRelato(""); setAviso(null); pasarA("antes");
        if (location.search.includes("sala=")) history.replaceState(history.state, "", location.pathname);
    }, [pasarA, x]);
    const entrar = useCallback((cod: string, crear: boolean) => {
        x.sala?.cerrar(); despertar(); x.partida = 0; x.pub = null; x.cola = null;
        const mirarSala = () => { const s = x.sala; if (s) { setRed({ estado: s.estado, yo: s.yo, estan: [...s.estan].sort((a, b) => a - b) }); x.tMesa = 0; } };
        x.sala = abrirSala({ juego: "dudo", codigo: cod, crear, max: 6, oyente: {
            alCambiar: mirarSala,
            alMensaje(de, t) {
                const s = x.sala; if (!s) return;
                if (s.yo === 0) { if (t === "R") { if (x.momento === "fin") empezar(); return; } const q = desempacarPedido(t); if (q && x.pub) atender(q, x.pub.asientos.indexOf(de)); return; }
                const p = de === 0 ? desempacar(t) : null; if (!p || !p.asientos.includes(s.yo) || (x.pub && esAnterior(p, x.pub))) return;
                const otra = !x.pub || x.pub.partida !== p.partida;
                // Mientras se cuentan los dados, lo que sigue espera: así todos ven cómo terminó la ronda.
                if (!otra && p.mesa.ronda !== x.pub!.mesa.ronda && (x.fase === "cuenta" || x.fase === "mira") && x.momento === "jugando") { x.cola = p; return; }
                seguir(p); if (otra && p.etapa !== "fin") alFrente();
            },
        } });
        setCodigo(cod); setRed({ estado: "conectando", yo: crear ? 0 : -1, estan: crear ? [0] : [] }); history.replaceState(history.state, "", `${location.pathname}?sala=${cod}`);
    }, [alFrente, atender, empezar, seguir, x]);
    const cambiarModo = (m: Modo) => { salir(); x.modo = m; setModo(m); if (llena) agrandar(false); };

    // ——— El canto que se está armando ———
    const { mesa, mano, fase, cierre, yo } = vista, jugando = momento === "jugando", cachoSolo = modo === "cacho", conectada = red?.estado === "lista", cuantosHay = red?.estan.length ?? 0;
    const meToca = jugando && !cachoSolo && fase === "canta" && mesa.turno === yo && mano.length > 0 && !(modo === "enlace" && x.pedido), c = ultimo(mesa), base = meToca ? mesa : { ...mesa, turno: yo };
    const min = (p: Pinta) => minimo(base, p), pinta = min(elige.pinta) === null ? PINTAS.find((p) => min(p) !== null) ?? elige.pinta : elige.pinta, desde = min(pinta), tope = enJuego(mesa), cantidad = desde === null ? elige.cantidad : Math.max(desde, Math.min(tope, elige.cantidad));
    const listo: Canto | null = desde === null ? null : { pinta, cantidad }, tengo = (p: Pinta) => mano.filter((d) => suma(d, p, mesa.obliga)).length;
    const llave = `${mesa.ronda}-${mesa.dichos.length}-${meToca}`, [vistaLlave, setVistaLlave] = useState("");
    // Al tocarme, se propone lo más probable entre lo mínimo que puedo cantar.
    if (meToca && llave !== vistaLlave) { setVistaLlave(llave); let mejor: Canto | null = null, q = -1; for (const p of PINTAS) { const n = minimo(mesa, p); if (n === null) continue; const v = probable(mesa, mano, { pinta: p, cantidad: n }) + tengo(p) * 0.01; if (v > q) { q = v; mejor = { pinta: p, cantidad: n }; } } if (mejor) setElige(mejor); }
    const elegirPinta = (p: Pinta) => { const n = min(p); if (n !== null) setElige({ pinta: p, cantidad: n }); };
    const variar = (d: number) => setElige({ pinta, cantidad: Math.max(desde ?? 1, Math.min(tope, cantidad + d)) });
    const enfocar = () => escenario.current?.focus({ preventScroll: true });
    const hacer = (j: Parameters<typeof jugar>[0]) => { if (meToca) { jugar(j); enfocar(); } };
    const revolver = () => { const n = x.mesa.dados[0]!; abrirRonda({ ...nueva(1), dados: [n] }, [ordenar(tirar(n, x.azar))]); enfocar(); };
    const ponerDados = (d: number) => { const n = Math.max(1, Math.min(DADOS, mesa.dados[0]! + d)); abrirRonda({ ...nueva(1), dados: [n] }, [ordenar(tirar(n, x.azar))]); };
    const tapar = (si: boolean) => { x.tapado = si; x.sucio = true; setTapado(si); };
    const alTeclear = (e: KeyboardEvent<HTMLDivElement>) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase();
        if (k === "escape") { if (llena) agrandar(false); return; }
        if (!jugando || (e.target as Element).closest("button, input") && (k === "enter" || k === " " || k.startsWith("arrow"))) return;
        if (fase === "mira" && (k === "enter" || k === " ")) { e.preventDefault(); if (!e.repeat) continuar(); return; }
        if (cachoSolo) { if (e.repeat) return; if (k === "r") revolver(); else if (k === " " || k === "t") { e.preventDefault(); tapar(!tapado); } return; }
        if (!meToca) { if (k === "enter" || k === " ") { e.preventDefault(); x.apura = true; } return; }
        if (k === "arrowleft" || k === "arrowright") { e.preventDefault(); const s = k === "arrowright" ? 1 : -1; for (let i = 1; i <= 6; i++) { const p = (((pinta - 1 + s * i + 36) % 6) + 1) as Pinta; if (min(p) !== null) { elegirPinta(p); break; } } }
        else if (k === "arrowup" || k === "arrowdown") { e.preventDefault(); variar(k === "arrowup" ? 1 : -1); }
        else if (k === "enter") { e.preventDefault(); if (listo && !e.repeat) hacer({ que: "canta", canto: listo }); }
        else if (k === "d" && !e.repeat) hacer({ que: "duda" }); else if (k === "c" && !e.repeat) hacer({ que: "calza" });
    };
    const alTocar = (e: { target: EventTarget }) => { if (!jugando || (e.target as Element).closest(".du-mandos, button")) return; if (fase === "mira") continuar(); else if (!meToca && !cachoSolo) x.apura = true; else if (cachoSolo && fase === "canta") tapar(!tapado); };

    const quien = (p: number) => nombreDe(modo, p, yo), solo = conectada && momento !== "antes" && !red.estan.includes(0), sacaron = mesa.dados.filter((d) => d > 0).length;
    const lugar = momento === "fin" && mesa.gana !== null ? (mesa.gana === yo ? "Ganaste" : modo === "enlace" ? `Gana ${quien(mesa.gana)}` : "Quedaste fuera") : momento === "fin" ? "Quedaste fuera" : "";
    const estado = solo ? "Quien creó la sala perdió la conexión" : jugando ? (cachoSolo ? (fase === "revuelve" ? "Revolviendo" : tapado ? "Tus dados están tapados" : `Tienes ${mano.join(", ")}`) : fase === "revuelve" ? (mesa.obliga ? "Ronda de obligar" : "Todos revuelven") : fase === "cuenta" || fase === "mira" ? (cierre ? `${relatarRespuesta(quien(cierre.quien), cierre.que).slice(0, -1)} de ${enPalabras(cierre.dicho)}` : "") : meToca ? (c ? `${quien(c.de)} cantó ${enPalabras(c)}. Te toca` : "Partes tú: canta cuántos hay entre todos") : mesa.dados[yo] ? (mesa.turno === yo ? "Mandando tu jugada" : `Le toca a ${quien(mesa.turno)}`) : `Miras la partida. Le toca a ${quien(mesa.turno)}`)
        : momento === "fin" ? lugar : modo === "enlace" ? (!red ? "Invita o entra con un código" : !conectada ? SALA[red.estado] : visita ? "Adentro. Falta que empiece quien creó la sala" : cuantosHay > 1 ? "Ya pueden empezar" : "Comparte el enlace y espera a que lleguen") : cachoSolo ? "Un cacho para jugar en tu mesa" : `Dudo contra ${rivales === 1 ? "un bot" : `${rivales} bots`}`;
    const por = (k: number) => `${Math.round(k * 100)} %`, activo = meToca && listo !== null;

    return (
        <div className="pt" data-ventana={enVentana || undefined}>
            <div className="pt-cuerpo">
                <div className="pt-tablero">
                    <div ref={escenario} className="du-escenario" tabIndex={0} role="group" aria-label={`Mesa de dudo. ${estado}`} data-momento={momento} data-modo={modo} data-fase={fase} data-turno={mesa.turno} data-ronda={mesa.ronda} data-mia={meToca || undefined} data-llena={llena || undefined} onKeyDown={alTeclear} onClick={alTocar}>
                        <canvas key={intento} ref={lienzo} aria-hidden="true" />
                        {cachoSolo ? null : <div className="du-gente" aria-hidden="true">{lugares.map((l, i) => {
                            if (i === yo || i >= mesa.dados.length) return null; const dijo = [...mesa.dichos].reverse().find((q) => q.de === i), n = mesa.dados[i]!;
                            return <div key={i} data-turno={(jugando && fase === "canta" && mesa.turno === i) || undefined} data-fuera={!n || undefined} style={{ ["--c" as string]: COLORES[i % 6] }}>
                                <p style={{ ["--en-x" as string]: `${l.x}px`, top: l.y }}><b>{quien(i)}</b><i>{Array.from({ length: DADOS }, (_, k) => <s key={k} data-queda={k < n || undefined} />)}</i></p>
                                {dijo && jugando && (fase === "canta") ? <span key={`${mesa.ronda}-${dijo.cantidad}-${dijo.pinta}`} className="du-dicho" data-ultimo={dijo === c || undefined} style={{ left: l.x, top: l.en }}>{dijo.cantidad}<Cara de={dijo.pinta} /></span> : null}
                            </div>;
                        })}</div>}
                        {aviso && jugando ? <p key={aviso.id} className="du-aviso" data-cuenta={fase === "cuenta" || undefined} aria-hidden="true">{aviso.texto}{aviso.chico ? <small>{aviso.chico}</small> : null}</p> : null}
                        <div ref={mandos} className="du-mandos" data-modo={modo} inert={!jugando}>
                            <p className="du-estado">{estado}</p>
                            {cachoSolo ? (
                                <div className="du-solo">
                                    <button type="button" className="du-boton lleno" onClick={revolver}>Revolver</button>
                                    <button type="button" className="du-boton" onClick={() => tapar(!tapado)}>{tapado ? "Mirar" : "Tapar"}</button>
                                    <div className="du-pasos"><button type="button" aria-label="Sacar un dado" disabled={mesa.dados[0]! <= 1} onClick={() => ponerDados(-1)}>−</button><output aria-label="Dados en tu cacho">{mesa.dados[0]}</output><button type="button" aria-label="Poner un dado" disabled={mesa.dados[0]! >= DADOS} onClick={() => ponerDados(1)}>+</button></div>
                                </div>
                            ) : (
                                <>
                                    <fieldset className="du-pintas" disabled={!meToca}>
                                        <legend className="pt-anuncio">Pinta</legend>
                                        {PINTAS.map((p) => { const n = tengo(p); return <label key={p} title={nombrePinta(p)}><input type="radio" name="du-pinta" value={p} checked={pinta === p} disabled={min(p) === null} onChange={() => elegirPinta(p)} aria-label={`${nombrePinta(p)}, ${n === 1 ? "tienes 1" : `tienes ${n}`}`} /><span><Cara de={p} /><i aria-hidden="true">{Array.from({ length: n }, (_, k) => <s key={k} />)}</i></span></label>; })}
                                    </fieldset>
                                    <div className="du-pasos"><button type="button" aria-label="Menos" disabled={!activo || cantidad <= desde!} onClick={() => variar(-1)}>−</button><output aria-label="Cantidad">{cantidad}</output><button type="button" aria-label="Más" disabled={!activo || cantidad >= tope} onClick={() => variar(1)}>+</button></div>
                                    <button type="button" className="du-boton lleno du-canta" disabled={!activo} onClick={() => listo && hacer({ que: "canta", canto: listo })}><b>Cantar</b> <span>{enPalabras({ pinta, cantidad })}</span></button>
                                    <button type="button" className="du-boton du-duda" disabled={!meToca || !seDuda(mesa)} onClick={() => hacer({ que: "duda" })}>Dudo</button>
                                    <button type="button" className="du-boton du-calza" disabled={!meToca || !seCalza(mesa)} onClick={() => hacer({ que: "calza" })}>Calzo</button>
                                    {ayuda ? <p className="du-suerte">{meToca ? <>{c ? <span>Lo cantado: <b>{por(probable(mesa, mano, c))}</b> probable</span> : null}{listo ? <span>Lo tuyo: <b>{por(probable(mesa, mano, listo))}</b></span> : null}</> : " "}</p> : null}
                                </>
                            )}
                        </div>
                        {llena ? <button type="button" className="du-salir" aria-label="Salir de pantalla completa" onClick={() => agrandar(false)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button> : null}
                        {!jugando || sin ? (
                            <div className="du-centro">
                                {momento === "fin" ? <p className="du-final"><strong>{lugar}</strong> {mesa.gana === yo ? `con ${mesa.dados[yo] === 1 ? "un dado" : `${mesa.dados[yo]} dados`}, en ${mesa.ronda - 1} rondas` : modo === "bot" ? `en el lugar ${sacaron + 1} de ${mesa.dados.length}` : `en ${mesa.ronda - 1} rondas`}</p> : null}
                                {sin ? <SinMesa alReintentar={() => setIntento((n) => n + 1)} />
                                    : modo === "enlace" && !(visita && momento === "fin" && cuantosHay > 1) ? <Previa estado={red?.estado ?? null} invitado={invitado ? codigo : null} yo={red?.yo ?? 0} estan={red?.estan ?? []} max={6} todosContraTodos alEntrar={entrar} alCompartir={compartir.compartir} copiado={compartir.copiado} alEmpezar={empezar} otra={momento === "fin"} />
                                        : visita ? <button type="button" className="boton lleno" onClick={() => x.sala?.enviar("R")}>Pedir la revancha</button>
                                            : <>{guardada && modo === "bot" && momento === "antes" ? <button type="button" className="boton lleno" onClick={seguirGuardada}>Seguir donde quedaste</button> : null}
                                                <button type="button" className={`boton ${guardada && modo === "bot" && momento === "antes" ? "linea" : "lleno"}`} onClick={empezar}><Glifo de="empezar" lado={18} />{momento === "fin" ? "La revancha" : guardada && modo === "bot" ? "Empezar otra" : cachoSolo ? "Revolver" : "Empezar"}</button><InvitarAlFin si={modo === "bot" && momento === "fin"} alInvitar={() => cambiarModo("enlace")} /></>}
                            </div>
                        ) : null}
                    </div>
                </div>
                <div className="pt-panel">
                    <p className="pt-estado">{estado}</p>
                    <p className="pt-nota" aria-live="polite" aria-atomic="true">{momento === "antes" ? "" : `${relato}${meToca ? " Te toca." : ""}`}</p>
                    <Segmentos nombre="Cómo jugar" opciones={MODOS} valor={modo} alCambiar={cambiarModo} />
                    {modo === "enlace" ? (
                        <Invitacion yo={red?.yo ?? 0} estan={red?.estan ?? []} max={6} todosContraTodos compartir={compartir} tactil={tactil} estado={red?.estado ?? null} codigo={codigo} visita={visita} invitado={invitado} alEntrar={entrar} alSalir={salir}>
                            <p className="pt-nota">Caben hasta seis. Los dados de cada uno se sellan antes de empezar la ronda: nadie puede verlos ni cambiarlos, y al final todos los equipos lo comprueban.</p>
                        </Invitacion>
                    ) : null}
                    {modo === "bot" ? <><Segmentos nombre="Nivel del bot" opciones={NIVELES} valor={nivel} alCambiar={(v: NivelBot) => setNivel(v)} /><Segmentos nombre="Contra cuántos" opciones={RIVALES} valor={String(rivales)} alCambiar={(v) => setRivales(+v)} />{jugando && rivales !== mesa.dados.length - 1 ? <p className="pt-nota">Vale desde la partida que viene.</p> : null}</> : null}
                    {modo === "bot" ? <dl className="pt-marcador du-cuenta" aria-label="Marcador en este nivel"><div><dt>Ganadas</dt><dd>{cuenta.ganadas}</dd></div><div><dt>Perdidas</dt><dd>{cuenta.perdidas}</dd></div></dl> : null}
                    {cachoSolo ? <p className="pt-nota">Para cuando hay mesa, gente y ganas, pero no cachos: cada persona abre esta página en su teléfono, revuelve y tapa sus dados.</p> : (
                        <ul className="du-reglas">
                            <li>Canta cuántos dados de una pinta hay entre todos los cachos. Quien sigue sube, duda o calza.</li>
                            <li>Los ases son comodines: sirven para cualquier pinta.</li>
                            <li>Para subir, di más dados de cualquier pinta, o los mismos de una pinta más alta. Hacia los ases se baja a la mitad más uno; desde los ases se sube al doble más uno.</li>
                            <li>Si dudas y era verdad, pierdes un dado; si no, lo pierde quien cantó. Si calzas justo, recuperas uno.</li>
                            <li>Al quedar por primera vez con un dado se juega una ronda de obligar: los ases no son comodines y la pinta no cambia.</li>
                        </ul>
                    )}
                    {jugando && !red ? <div className="pt-botones"><button type="button" className="boton" onClick={empezar}>{cachoSolo ? "Partir con cinco dados" : "Empezar otra"}</button></div> : null}
                    {enVentana || llena ? null : <div className="pt-botones"><BotonAgrandar llena={llena} alEntrar={() => { agrandar(true); enfocar(); }} /></div>}
                    {cachoSolo ? null : <label className="pt-sonido"><input type="checkbox" checked={ayuda} onChange={(e) => setAyuda(e.target.checked)} /> Mostrar qué tan probable es cada canto</label>}
                    <label className="pt-sonido"><input type="checkbox" checked={sonido} onChange={(e) => setSonido(e.target.checked)} /> Sonido</label>
                </div>
            </div>
        </div>
    );
}
