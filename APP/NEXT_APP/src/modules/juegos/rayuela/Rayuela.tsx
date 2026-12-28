"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as Puntero } from "react";
import { azarCon } from "../comun/azar";
import { Glifo } from "../comun/glifos";
import { BotonAgrandar, creciendo, llenar } from "../comun/inmersion";
import { Invitacion, InvitarAlFin, Previa, SALA, SinMesa, useCompartirSala } from "../comun/Invitacion";
import { almacenSeguro, guardarEstado, leerEstado, leerMarcador, sumarResultado, type Almacen, type Cuenta } from "../comun/marcador";
import { mostrarJuego, Segmentos, type Opcion } from "../comun/Partida";
import { abrirSala, leerCodigo, type EstadoSala, type Sala } from "../comun/sala";
import type { PropsEscena } from "../registro";
import { pensar, type NivelBot, type Tirada } from "./bot";
import { Dibujo } from "./dibujo";
import { ANCHO, apuntar, destino, DISTANCIA, enCancha, enMano, fuerzaPara, MANO, META, nuevo, PASO, paso, porLanzar, quema, seguir, TIROS, type Altura, type Juego, type Suceso, type Tejo, type V3 } from "./motor";
import { pulso } from "./pulso";
import { desempacarApunte, desempacarJuego, desempacarTiro, empacarApunte, empacarJuego, empacarTiro, redondear, vale, type Apunte, type Envio } from "./red";
import { cuentaDe, nombres, relatarMano, relatarTiro, type Modo } from "./relato";
import { despertar, sonar, sonarQuemada, sonarTiro } from "./sonido";
import "./rayuela.css";

/**
 * Rayuela: dos tejos por persona, un cajón de greda a catorce metros y una lienza al medio. La partida vive fuera de React
 * (motor + WebGL); aquí se guarda solo lo que se lee. Por enlace, cada equipo juega el tiro con la misma física y quien creó
 * la sala confirma cómo quedó la cancha (red.ts).
 */
type Momento = "antes" | "jugando" | "fin";
/** Dentro de un partido: se apunta, el tejo vuela, o se mira cómo quedó. */
type Fase = "apunta" | "vuela" | "mira";
const MODOS: Opcion<Modo>[] = [{ valor: "bot", nombre: "Contra el bot" }, { valor: "duo", nombre: "De a dos" }, { valor: "enlace", nombre: "Por enlace" }];
const NIVELES: Opcion<NivelBot>[] = [{ valor: "facil", nombre: "Fácil" }, { valor: "medio", nombre: "Medio" }, { valor: "dificil", nombre: "Difícil" }];
const ALTURAS: { valor: Altura; nombre: string; dice: string }[] = [{ valor: "rasante", nombre: "Rasante", dice: "corre y empuja" }, { valor: "normal", nombre: "Normal", dice: "ni alto ni bajo" }, { valor: "globo", nombre: "Globo", dice: "cae y se queda" }];
interface Ajustes { v: 1; nivel: NivelBot; sonido: boolean; altura: Altura; /** El partido a medias, como viaja por la red. */ partida: { modo: "bot" | "duo"; juego: string } | null }
const esAjustes = (x: unknown): x is Ajustes => { const a = x as Ajustes | null; return !!a && a.v === 1 && NIVELES.some((n) => n.valor === a.nivel) && typeof a.sonido === "boolean" && Object.hasOwn(TIROS, a.altura) && (a.partida === null || (["bot", "duo"].includes(a.partida?.modo) && typeof a.partida.juego === "string")); };
const semilla = () => crypto.getRandomValues(new Uint32Array(1))[0]!;
const acotar = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function Rayuela({ enVentana }: PropsEscena) {
    const [modo, setModo] = useState<Modo>("bot"), [nivel, setNivel] = useState<NivelBot>("facil"), [sonido, setSonido] = useState(true), [altura, setAltura] = useState<Altura>("normal");
    const [momento, setMomento] = useState<Momento>("antes"), [fase, setFase] = useState<Fase>("apunta"), [juego, setJuego] = useState<Juego>(() => nuevo());
    const [aviso, setAviso] = useState<{ texto: string; id: number; fuerte: boolean } | null>(null), [relato, setRelato] = useState(""), [cuenta, setCuenta] = useState<Cuenta>({ ganadas: 0, perdidas: 0, empates: 0 }), [guardada, setGuardada] = useState<Modo | null>(null);
    const [red, setRed] = useState<{ estado: EstadoSala; yo: number; estan: number[] } | null>(null), [codigo, setCodigo] = useState(""), [invitado, setInvitado] = useState(false), [llena, setLlena] = useState(false), [tactil, setTactil] = useState(false), [retrato, setRetrato] = useState(false), [sin, setSin] = useState(false), [intento, setIntento] = useState(0), [aprendio, setAprendio] = useState(false);
    const lienzo = useRef<HTMLCanvasElement>(null), escenario = useRef<HTMLDivElement>(null), lupa = useRef<HTMLDivElement>(null), almacen = useRef<Almacen | null>(null);
    const x = useRef({
        j: juego, tejos: [] as Tejo[], antes: [] as Tejo[], fase: "apunta" as Fase, hasta: 0, debe: 0, sucesos: [] as Suceso[], medido: null as number | null,
        lado: 0.2, fuerza: 0.5, altura: "normal" as Altura, toma: null as number | null, ahora: { lado: 0.2, fuerza: 0.5 },
        modo: "bot" as Modo, nivel: "facil" as NivelBot, sonido: true, momento: "antes" as Momento, quieto: false, sucio: true, dibujo: null as Dibujo | null, azar: azarCon(1),
        bot: null as { idea: Tirada; t: number; lado: number; fuerza: number } | null,
        sala: null as Sala | null, partido: 0, envio: null as Envio | null, pendiente: null as Juego | null, rival: null as Apunte | null, tEnvio: 0, tJuego: 0, tApunte: 0, cuadros: 0, lentos: 0,
    }).current;
    const compartir = useCompartirSala("rayuela", "Rayuela", "Te invito a jugar rayuela", codigo, tactil);
    const yo: 0 | 1 = modo === "enlace" && (red?.yo ?? 0) > 0 ? 1 : 0, visita = yo === 1;

    const pasarA = useCallback((m: Momento) => { x.momento = m; x.sucio = true; setMomento(m); }, [x]);
    const pasarFase = useCallback((f: Fase) => { x.fase = f; x.sucio = true; setFase(f); }, [x]);
    const soy = useCallback((): 0 | 1 => (x.modo === "enlace" && (x.sala?.yo ?? 0) > 0 ? 1 : 0), [x]);
    const mio = useCallback(() => x.modo === "duo" || x.j.turno === soy(), [soy, x]);
    const puedo = useCallback(() => x.momento === "jugando" && x.fase === "apunta" && x.j.gana === null && mio() && (x.modo !== "enlace" || !!x.sala), [mio, x]);
    const guardar = useCallback(() => {
        const viva = x.modo !== "enlace" && x.momento === "jugando" && x.j.gana === null && x.j.tiros > 0;
        guardarEstado<Ajustes>(almacen.current, "rayuela", { v: 1, nivel: x.nivel, sonido: x.sonido, altura: x.altura, partida: viva ? { modo: x.modo as "bot" | "duo", juego: empacarJuego(0, x.j) } : null });
    }, [x]);

    /** Deja la cancha lista para el tiro que viene. La puntería parte corrida: hay que llevarla a la lienza. */
    const preparar = useCallback(() => {
        const nuevos = enCancha(x.j); if (!nuevos.length) x.dibujo?.alisar();
        x.tejos = nuevos.map((t) => ({ ...t })); x.medido = null; x.bot = null; x.rival = null; x.toma = null;
        x.lado = (x.azar() - 0.5) * 0.9; x.fuerza = fuerzaPara(DISTANCIA + (x.azar() < 0.5 ? -1 : 1) * (0.25 + x.azar() * 0.3)); pasarFase("apunta");
    }, [pasarFase, x]);
    const poner = useCallback((j: Juego) => { x.j = j; x.pendiente = null; setJuego(j); preparar(); x.dibujo?.reponer(x.tejos); }, [preparar, x]);

    // ——— Medida, tema y temporada ———
    const medir = useCallback(() => {
        const s = escenario.current; if (!s || !x.dibujo || creciendo(s)) return;
        const r = s.getBoundingClientRect(); if (!r.width || !r.height) return;
        // Dentro de un sitio con zoom (la portada y /juegos lo usan), se dibuja a la medida real de la pantalla.
        const z = r.width / (s.offsetWidth || r.width); x.dibujo.medir(r.width, r.height, 66 * z); setRetrato(r.height > r.width * 1.02); x.sucio = true;
        const q = x.dibujo.recuadro(), l = lupa.current; s.style.setProperty("--ra-lupa", `${q ? (q.y + q.lado) / z : 0}px`); if (l) { l.hidden = !q; if (q) for (const [k, v] of [["left", q.x], ["top", q.y], ["width", q.lado], ["height", q.lado]] as const) l.style[k] = `${v / z}px`; }
    }, [x]);
    useEffect(() => {
        x.quieto = matchMedia("(prefers-reduced-motion: reduce)").matches; setTactil(matchMedia("(pointer: coarse)").matches); x.azar = azarCon(semilla());
        const a = (almacen.current = almacenSeguro()), g = leerEstado(a, "rayuela", esAjustes);
        if (g) { setNivel(g.nivel); setSonido(g.sonido); setAltura(g.altura); if (g.partida && desempacarJuego(g.partida.juego)) { setGuardada(g.partida.modo); setModo(g.partida.modo); } }
        const deEnlace = leerCodigo(new URLSearchParams(location.search).get("sala") ?? "");
        if (deEnlace) { setModo("enlace"); setCodigo(deEnlace); setInvitado(true); setGuardada(null); }
        return () => { x.sala?.cerrar(); x.sala = null; };
    }, [x]);
    // La cancha. Aparte de lo anterior para poder dibujarla de nuevo sin perder el partido si la tarjeta de video falló.
    useEffect(() => {
        const c = lienzo.current!, html = document.documentElement; let soltar = () => {};
        // Después del primer cuadro: compilar los sombreadores no debe atrasar la página.
        const id = requestAnimationFrame(() => {
            try { x.dibujo = new Dibujo(c, x.quieto); setSin(false); } catch {
                // A veces la tarjeta de video todavía está despertando: se prueba de nuevo una vez antes de decirlo.
                if (intento) setSin(true); else { const t = setTimeout(() => setIntento(1), 500); soltar = () => clearTimeout(t); } return;
            }
            const ambiente = () => { x.dibujo!.ambiente(html.dataset.tema !== "claro", html.dataset.temporada ?? null); x.sucio = true; }; ambiente(); medir(); x.dibujo.reponer(x.tejos);
            const mo = new MutationObserver(ambiente), ro = new ResizeObserver(medir), perdido = (e: Event) => { e.preventDefault(); setSin(true); };
            mo.observe(html, { attributes: true, attributeFilter: ["data-tema", "data-temporada"] }); ro.observe(escenario.current!); c.addEventListener("webglcontextlost", perdido);
            soltar = () => { mo.disconnect(); ro.disconnect(); c.removeEventListener("webglcontextlost", perdido); };
        });
        return () => { cancelAnimationFrame(id); soltar(); };
    }, [medir, x, intento]);
    useEffect(() => { Object.assign(x, { modo, nivel, sonido, altura, sucio: true }); if (almacen.current && momento !== "antes") guardar(); setCuenta(leerMarcador(almacen.current, "rayuela", nivel)); }, [modo, nivel, sonido, altura, momento, guardar, x]);

    // ——— Un tiro ———
    const lanzar = useCallback((v: V3) => {
        x.antes = x.tejos.map((t) => ({ ...t })); x.tejos = [...x.tejos, enMano(x.j.turno, v)]; x.debe = 0; x.sucesos = []; x.toma = null; x.bot = null; x.rival = null;
        if (x.sonido) sonarTiro();
        setAviso(null); pasarFase("vuela");
    }, [pasarFase, x]);
    /** El tiro de quien está en este equipo: sale con la puntería de ese instante, temblor incluido. Por enlace, además se manda. */
    const lanzarYo = useCallback(() => {
        if (!puedo() || x.toma === null) return;
        const v = apuntar(x.ahora.lado, x.ahora.fuerza, x.altura); setAprendio(true);
        if (x.modo === "enlace" && x.sala) { x.envio = { partido: x.partido, numero: x.j.tiros, v }; x.tEnvio = 0; }
        lanzar(v);
    }, [lanzar, puedo, x]);
    /** Todo se detuvo: se cuenta, se cierra la mano si tocaba y se da un momento para mirar. */
    const cerrar = useCallback((ms: number) => {
        const antes = x.antes, { juego: crudo, cierre } = seguir(x.j, x.tejos), local = redondear(crudo), j = x.pendiente ?? local, yoSoy = soy();
        x.pendiente = null; x.j = j; x.tejos = j.tejos.map((t) => ({ ...t })); setJuego(j);
        const t = relatarTiro(antes, x.tejos, x.modo, yoSoy), m = cierre ? relatarMano(j, cierre, x.tejos, x.modo, yoSoy) : null, ultimo = x.tejos[x.tejos.length - 1];
        if (ultimo && quema(ultimo)) { x.dibujo?.quemada(ultimo.x); if (x.sonido) sonarQuemada(); }
        x.medido = cierre?.cerca ?? null; setRelato(m ? `${t.largo} ${m.largo}` : t.largo);
        setAviso({ texto: t.corto, id: j.tiros * 2, fuerte: !!ultimo && quema(ultimo) });
        if (m && j.gana === null) setTimeout(() => { if (x.j === j && x.fase === "mira") setAviso({ texto: m.corto, id: j.tiros * 2 + 1, fuerte: false }); }, 1250);
        if (x.sala && yoSoy === 0) x.tJuego = 0;
        x.hasta = ms + (cierre ? 3100 : 1300); pasarFase("mira"); guardar();
    }, [guardar, pasarFase, soy, x]);
    /** Se miró lo suficiente (o alguien tocó para seguir). */
    const continuar = useCallback(() => {
        if (x.fase !== "mira") return;
        if (x.j.gana === null) { preparar(); setAviso(null); return; }
        if (x.modo === "bot") setCuenta(sumarResultado(almacen.current, "rayuela", x.nivel, x.j.gana === 0 ? "ganada" : "perdida"));
        setAviso(null); pasarFase("apunta"); pasarA("fin"); guardar();
    }, [guardar, pasarA, pasarFase, preparar, x]);

    // ——— El reloj ———
    useEffect(() => {
        let id = 0, vivo = true, antes = performance.now();
        const cuadro = (ms: number) => {
            if (!vivo) return;
            id = requestAnimationFrame(cuadro);
            const dt = Math.min(0.05, Math.max(0, (ms - antes) / 1000)); const pasaron = ms - antes; antes = ms;
            const d = x.dibujo; if (!d) return;
            const s = x.modo === "enlace" ? x.sala : null, anfitrion = s?.yo === 0, jugando = x.momento === "jugando";
            // La red: el tiro y la cancha se repiten hasta que el otro lado los tiene.
            if (s?.estado === "lista" && x.momento !== "antes") {
                if (x.envio && ms - x.tEnvio > 400) { x.tEnvio = ms; s.enviar(empacarTiro(x.envio)); if (anfitrion && x.j.tiros > x.envio.numero) x.envio = null; }
                if (anfitrion && x.fase !== "vuela" && ms - x.tJuego > 900) { x.tJuego = ms; s.enviar(empacarJuego(x.partido, x.j)); }
                if (puedo() && ms - x.tApunte > 90) { x.tApunte = ms; s.enviar(empacarApunte({ partido: x.partido, numero: x.j.tiros, ...x.ahora })); }
            }
            // La puntería: la mía tiembla; la del bot va hacia donde decidió; la del rival llega por la red.
            let marca: { x: number; y: number; de: 0 | 1; firme: number } | null = null, atras = 0;
            if (jugando && x.fase === "apunta") {
                if (mio()) {
                    const q = x.toma === null ? null : Math.max(0, ms - x.toma) / 1000, p = pulso(ms / 1000, q); x.ahora = { lado: acotar(x.lado + p.x / ANCHO, -1, 1), fuerza: acotar(x.fuerza + p.y / (destino(0, 1).y - destino(0, 0).y), 0, 1) };
                    marca = { ...destino(x.ahora.lado, x.ahora.fuerza), de: x.j.turno, firme: q === null ? 0 : 1 }; atras = q === null ? 0 : Math.min(1, q * 2.2);
                } else if (x.modo === "bot") {
                    x.bot ??= { idea: pensar(x.j, x.nivel, x.azar), t: ms + 450, lado: x.lado, fuerza: x.fuerza };
                    const b = x.bot, k = acotar((ms - b.t) / 900, 0, 1), q = k * k * (3 - 2 * k), p = pulso(ms / 1000, k * 1.2), w = 1 - q * 0.9;
                    marca = { ...destino(b.lado + (b.idea.lado - b.lado) * q, b.fuerza + (b.idea.fuerza - b.fuerza) * q), de: 1, firme: k > 0 ? 1 : 0 }; marca.x += p.x * w; marca.y += p.y * w; atras = k;
                    if (ms - b.t > 1250) { lanzar(b.idea.v); marca = null; }
                } else if (x.rival) { marca = { ...destino(x.rival.lado, x.rival.fuerza), de: x.j.turno, firme: 1 }; atras = 0.5; }
            } else if (jugando && x.fase === "vuela") {
                x.debe += dt; const n = x.sucesos.length; let sigue = true;
                while (x.debe >= PASO && sigue) { x.debe -= PASO; sigue = paso(x.tejos, x.sucesos); }
                for (const q of x.sucesos.slice(n)) { if (x.sonido) sonar(q); d.suceso(q); }
                if (!sigue) cerrar(ms);
            } else if (jugando && ms > x.hasta) continuar();
            if (!jugando && !x.sucio && !d.movida) return;
            x.sucio = false;
            const turno = x.j.turno, mano = jugando && x.fase === "apunta" ? { x: MANO.x + (marca ? marca.x * 0.05 : 0), y: MANO.y, z: MANO.z, de: turno, atras } : null;
            d.pintar(x.tejos, { lugar: !jugando ? "raya" : x.fase === "vuela" ? "vuelo" : x.fase === "mira" ? "cajon" : "raya", dt, ms, resto: x.fase === "vuela" ? x.debe : 0, marca, mano, medido: x.fase === "mira" ? x.medido : null });
            if (lupa.current) lupa.current.style.opacity = String(d.abierto);
            // Si el equipo no alcanza a 45 cuadros durante un par de segundos, baja la nitidez.
            if (jugando && pasaron < 200) { x.cuadros++; if (pasaron > 23) x.lentos++; if (x.cuadros === 100) { if (x.lentos > 45) d.aliviar(); x.cuadros = x.lentos = 0; } }
        };
        id = requestAnimationFrame(cuadro);
        return () => { vivo = false; cancelAnimationFrame(id); };
    }, [cerrar, continuar, lanzar, mio, puedo, x]);

    // ——— A toda la ventana (comun/inmersion.tsx) ———
    const volver = useRef(() => {});
    const agrandar = useCallback((si: boolean) => {
        const s = escenario.current; if (!s) return;
        llenar(s, si, { alCambiar: () => setLlena(si), medir, alVolver: () => volver.current() });
    }, [medir]);
    useEffect(() => { volver.current = () => agrandar(false); }, [agrandar]);
    const alFrente = useCallback(() => { if (enVentana) mostrarJuego(escenario.current); else agrandar(true); escenario.current?.focus({ preventScroll: true }); }, [agrandar, enVentana]);
    const empezar = useCallback(() => {
        despertar(); x.partido = x.partido ? x.partido + 1 : 1 + (semilla() % 1e6); x.envio = null; x.tJuego = 0;
        // La revancha la abre quien perdió.
        poner(nuevo(x.j.gana !== null ? ((1 - x.j.gana) as 0 | 1) : 0)); setGuardada(null); setAviso(null); setRelato(""); pasarA("jugando"); alFrente(); guardar();
    }, [alFrente, guardar, pasarA, poner, x]);
    const seguirGuardada = () => { const g = leerEstado(almacen.current, "rayuela", esAjustes), m = g?.partida && desempacarJuego(g.partida.juego); if (!m) { setGuardada(null); return; } despertar(); poner(m.juego); setGuardada(null); setAviso(null); pasarA("jugando"); alFrente(); };

    // ——— Por enlace ———
    const salir = useCallback(() => {
        x.sala?.cerrar(); x.sala = null; x.envio = null; x.partido = 0; setRed(null); setGuardada(null); poner(nuevo()); setRelato(""); setAviso(null); pasarA("antes");
        if (location.search.includes("sala=")) history.replaceState(history.state, "", location.pathname);
    }, [pasarA, poner, x]);
    const entrar = useCallback((cod: string, crear: boolean) => {
        x.sala?.cerrar(); despertar(); x.partido = 0; x.envio = null;
        const mirarSala = () => { const s = x.sala; if (s) { setRed({ estado: s.estado, yo: s.yo, estan: [...s.estan].sort() }); x.tJuego = 0; x.sucio = true; } };
        x.sala = abrirSala({ juego: "rayuela", codigo: cod, crear, max: 2, oyente: {
            alCambiar: mirarSala,
            alMensaje(de, t) {
                const s = x.sala; if (!s) return;
                const a = desempacarApunte(t);
                if (a) { if (a.partido === x.partido && a.numero === x.j.tiros && !mio()) x.rival = a; return; }
                const e = desempacarTiro(t), quien: 0 | 1 = s.yo === 0 ? 1 : 0;
                if (e) {
                    if (s.yo === 0 && e.partido === x.partido && e.numero < x.j.tiros) x.tJuego = 0;
                    if (x.momento === "jugando" && vale(x.j, x.partido, e, quien)) { if (x.fase === "mira") continuar(); if (x.fase === "apunta") lanzar(e.v); }
                    return;
                }
                if (t === "R") { if (s.yo === 0 && x.momento === "fin") empezar(); return; }
                const d = s.yo > 0 && de === 0 ? desempacarJuego(t) : null; if (!d) return;
                if (x.envio && d.juego.tiros > x.envio.numero) x.envio = null;
                if (d.partido !== x.partido) { x.partido = d.partido; x.envio = null; poner(d.juego); setAviso(null); setRelato(""); pasarA(d.juego.gana === null ? "jugando" : "fin"); if (d.juego.gana === null) alFrente(); return; }
                if (x.fase === "vuela") { if (d.juego.tiros === x.j.tiros + 1) { x.pendiente = d.juego; return; } if (d.juego.tiros <= x.j.tiros) return; }
                // Quien lleva la cuenta manda: si aquí se perdió un tiro, se salta directo a como quedó.
                if (d.juego.tiros > x.j.tiros) { poner(d.juego); setAviso(null); pasarA(d.juego.gana === null ? "jugando" : "fin"); }
            },
        } });
        setCodigo(cod); setRed({ estado: "conectando", yo: crear ? 0 : -1, estan: crear ? [0] : [] }); history.replaceState(history.state, "", `${location.pathname}?sala=${cod}`);
    }, [alFrente, continuar, empezar, lanzar, mio, pasarA, poner, x]);
    const cambiarModo = (m: Modo) => { salir(); x.modo = m; setModo(m); if (llena) agrandar(false); };

    // ——— Mouse, dedos y teclado: se toma el tejo, se lleva la marca a la lienza y se suelta ———
    const gesto = useRef<{ id: number; x: number; y: number; lado: number; fuerza: number } | null>(null);
    const alTocar = (e: Puntero<HTMLDivElement>) => {
        if (x.momento !== "jugando" || gesto.current || e.button > 0 || (e.target as Element).closest("button, label")) return;
        if (x.fase === "mira") { continuar(); return; }
        if (!puedo()) return;
        gesto.current = { id: e.pointerId, x: e.clientX, y: e.clientY, lado: x.lado, fuerza: x.fuerza }; x.toma = e.timeStamp; e.currentTarget.setPointerCapture(e.pointerId);
    };
    const alMover = (e: Puntero<HTMLDivElement>) => {
        const g = gesto.current; if (!g || g.id !== e.pointerId || x.toma === null) return;
        // La marca se mueve lo mismo que se ve moverse en el recuadro del cajón.
        const r = e.currentTarget.getBoundingClientRect(), porMetro = Math.min(r.width, r.height) * 0.42; x.lado = acotar(g.lado + (e.clientX - g.x) / porMetro / ANCHO, -1, 1); x.fuerza = acotar(g.fuerza - (e.clientY - g.y) / porMetro / (destino(0, 1).y - destino(0, 0).y), 0, 1);
    };
    const alSoltar = (e: Puntero<HTMLDivElement>) => {
        const g = gesto.current; if (!g || g.id !== e.pointerId) return; gesto.current = null;
        // Un toque corto, o si el teléfono canceló el gesto: el tejo vuelve a la mano. Se mide con la hora del evento: en un
        // equipo lento el manejador corre tarde y un toque parecía sostenido.
        if (e.type !== "pointerup" || x.toma === null || e.timeStamp - x.toma < 220) { x.toma = null; return; }
        lanzarYo();
    };
    const alTeclear = (e: KeyboardEvent<HTMLDivElement>) => {
        if (e.ctrlKey || e.metaKey || e.altKey || (e.target as Element).closest("button, input")) return;
        const k = e.key;
        // Con el tejo tomado, Escape lo devuelve a la mano; sin `preventDefault` el navegador además cerraba la pantalla completa.
        if (k === "Escape") { if (x.toma !== null) { e.preventDefault(); x.toma = null; gesto.current = null; return; } if (llena) agrandar(false); return; }
        if (momento !== "jugando" || !(k.startsWith("Arrow") || k === " " || k === "Enter" || "123".includes(k))) return;
        e.preventDefault();
        if (x.fase === "mira" && (k === " " || k === "Enter")) { if (!e.repeat) continuar(); return; }
        if (!puedo()) return;
        if ("123".includes(k)) { setAltura(ALTURAS[+k - 1]!.valor); return; }
        if (k === " " || k === "Enter") { if (!e.repeat && x.toma === null) x.toma = e.timeStamp; return; }
        const fino = e.shiftKey ? 0.35 : 1; if (k === "ArrowLeft" || k === "ArrowRight") x.lado = acotar(x.lado + (k === "ArrowRight" ? 1 : -1) * 0.045 * fino, -1, 1); else x.fuerza = acotar(x.fuerza + (k === "ArrowUp" ? 1 : -1) * 0.013 * fino, 0, 1);
    };
    const alLevantar = (e: KeyboardEvent<HTMLDivElement>) => { if ((e.key === " " || e.key === "Enter") && !gesto.current && x.toma !== null) { e.preventDefault(); if (e.timeStamp - x.toma < 160) x.toma = null; else lanzarYo(); } };

    const conectada = red?.estado === "lista", cuantos = red?.estan.length ?? 0, solo = conectada && momento !== "antes" && cuantos < 2, miTurno = momento === "jugando" && (modo === "duo" || juego.turno === yo), quien = nombres(modo, yo);
    const turno = fase === "vuela" ? "Va el tejo" : fase === "mira" ? "Así quedó" : !miTurno ? (modo === "bot" ? "Lanza el bot" : "Lanza tu rival") : modo === "duo" ? `Lanza el jugador ${juego.turno + 1}` : "Te toca lanzar";
    const titular = juego.gana === null ? "" : modo === "duo" ? `Gana el jugador ${juego.gana + 1}` : juego.gana === yo ? "Ganaste" : "Perdiste";
    const estado = solo ? (visita ? "Quien creó la sala perdió la conexión" : "Tu rival perdió la conexión") : momento === "jugando" ? turno : momento === "fin" ? titular
        : modo === "enlace" ? (!red ? "Invita o entra con un código" : !conectada ? SALA[red.estado] : visita ? "Adentro. Falta que empiece quien creó la sala" : cuantos > 1 ? "Ya pueden empezar" : "Comparte el enlace y espera a que llegue") : modo === "duo" ? "Dos en este equipo, por turnos" : "Rayuela contra el bot";
    const lado = (q: 0 | 1) => (
        <div data-turno={(momento === "jugando" && fase === "apunta" && juego.turno === q) || undefined} data-equipo={q}>
            <span>{quien[q]}</span><b>{juego.puntos[q]}</b>
            <i>{[0, 1].map((n) => <s key={n} data-queda={(momento === "jugando" && n < porLanzar(fase === "mira" && juego.tejos.length === 4 ? { ...juego, tejos: [] } : juego, q)) || undefined} />)}</i>
        </div>
    );
    const ayuda = momento === "jugando" && fase === "apunta" && miTurno && !aprendio;

    return (
        <div className="pt" data-ventana={enVentana || undefined}>
            <div className="pt-cuerpo">
                <div className="pt-tablero">
                    <div ref={escenario} className="ra-escenario" tabIndex={0} role="group" aria-label={`Cancha de rayuela. ${estado}`} data-momento={momento} data-modo={modo} data-fase={fase} data-turno={juego.turno} data-tiros={juego.tiros} data-retrato={retrato || undefined} data-esperando={momento !== "jugando" || fase !== "apunta" || !miTurno || undefined}
                        onKeyDown={alTeclear} onKeyUp={alLevantar} onPointerDown={alTocar} onPointerMove={alMover} onPointerUp={alSoltar} onLostPointerCapture={alSoltar} onContextMenu={(e) => { if (tactil) e.preventDefault(); }}>
                        <canvas key={intento} ref={lienzo} aria-hidden="true" />
                        <div ref={lupa} className="ra-lupa" aria-hidden="true" style={{ opacity: 0 } as CSSProperties} />
                        <div className="ra-tanteo" aria-hidden="true">{lado(0)}{lado(1)}</div>
                        {aviso && momento === "jugando" ? <p key={aviso.id} className="ra-aviso" data-fuerte={aviso.fuerte || undefined} aria-hidden="true">{aviso.texto}</p> : null}
                        {ayuda ? <p className="ra-ayuda">{tactil ? "Mantén el dedo, lleva la marca a la lienza y suelta" : "Mantén apretado, lleva la marca a la lienza y suelta"}</p> : null}
                        {momento === "jugando" ? (
                            <fieldset className="ra-alturas" disabled={!miTurno || fase !== "apunta"}>
                                <legend className="pt-anuncio">Altura del tiro</legend>
                                {ALTURAS.map((a) => <label key={a.valor} title={`${a.nombre}: ${a.dice}`}><input type="radio" name="ra-altura" value={a.valor} checked={altura === a.valor} onChange={() => { setAltura(a.valor); escenario.current?.focus({ preventScroll: true }); }} /><span><svg viewBox="0 0 40 24" aria-hidden="true"><path d={a.valor === "rasante" ? "M3 20Q20 8 37 20" : a.valor === "normal" ? "M3 20Q20 -4 37 20" : "M7 20C11 -6 29 -6 33 20"} /></svg>{a.nombre}</span></label>)}
                            </fieldset>
                        ) : null}
                        {llena ? <button type="button" className="ra-salir" aria-label="Salir de pantalla completa" onClick={() => agrandar(false)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button> : null}
                        {momento !== "jugando" || sin ? (
                            <div className="ra-centro">
                                {momento === "fin" ? <p className="ra-final"><strong>{titular}</strong> {modo === "duo" ? `${Math.max(...juego.puntos)} a ${Math.min(...juego.puntos)}` : `${juego.puntos[yo]} a ${juego.puntos[1 - yo]}`}, en {juego.mano} manos</p> : null}
                                {sin ? <SinMesa alReintentar={() => setIntento((n) => n + 1)} />
                                    : modo === "enlace" && !(visita && momento === "fin" && cuantos > 1) ? <Previa estado={red?.estado ?? null} invitado={invitado ? codigo : null} yo={yo} estan={red?.estan ?? []} max={2} alEntrar={entrar} alCompartir={compartir.compartir} copiado={compartir.copiado} alEmpezar={empezar} otra={momento === "fin"} />
                                        : visita ? <button type="button" className="boton lleno" onClick={() => x.sala?.enviar("R")}>Pedir la revancha</button>
                                            : <>{guardada === modo && momento === "antes" ? <button type="button" className="boton lleno" onClick={seguirGuardada}>Seguir donde quedaste</button> : null}
                                                <button type="button" className={`boton ${guardada === modo && momento === "antes" ? "linea" : "lleno"}`} onClick={empezar}><Glifo de="empezar" lado={18} />{momento === "fin" ? "La revancha" : guardada === modo ? "Empezar otro" : "Empezar"}</button><InvitarAlFin si={modo === "bot" && momento === "fin"} alInvitar={() => cambiarModo("enlace")} /></>}
                            </div>
                        ) : null}
                    </div>
                </div>
                <div className="pt-panel">
                    <p className="pt-estado">{estado}</p>
                    <p className="pt-nota" aria-live="polite" aria-atomic="true">{momento === "jugando" ? `${relato} ${cuentaDe(juego, modo, yo)}`.trim() : momento === "fin" ? relato : ""}</p>
                    <Segmentos nombre="Cómo jugar" opciones={MODOS} valor={modo} alCambiar={cambiarModo} />
                    {modo === "enlace" ? (
                        <Invitacion yo={yo} estan={red?.estan ?? []} max={2} compartir={compartir} tactil={tactil} estado={red?.estado ?? null} codigo={codigo} visita={visita} invitado={invitado} alEntrar={entrar} alSalir={salir}>
                            <p className="pt-nota">Al empezar, el juego llena la pantalla de los dos.</p>
                        </Invitacion>
                    ) : null}
                    {modo === "bot" ? <Segmentos nombre="Nivel del bot" opciones={NIVELES} valor={nivel} alCambiar={(v: NivelBot) => setNivel(v)} /> : null}
                    {modo === "bot" ? <dl className="pt-marcador ra-cuenta" aria-label="Marcador en este nivel"><div><dt>Ganadas</dt><dd>{cuenta.ganadas}</dd></div><div><dt>Perdidas</dt><dd>{cuenta.perdidas}</dd></div></dl> : null}
                    <ul className="ra-reglas">
                        <li>Mantén apretado para tomar el tejo, lleva la marca a la lienza y suelta. El pulso se afirma un momento y después se cansa.</li>
                        <li>El tejo que toca la lienza es quemada y vale 2 puntos. Si nadie quema, el más cercano vale 1.</li>
                        <li>Dos tejos cada uno por mano. Gana quien llegue a {META} con ventaja.</li>
                        <li>Rasante corre sobre la greda y puede sacar la quemada del otro. Globo cae de arriba y se queda.</li>
                    </ul>
                    {momento === "jugando" && !red ? <div className="pt-botones"><button type="button" className="boton" onClick={empezar}>Empezar otro</button></div> : null}
                    {enVentana || llena ? null : <div className="pt-botones"><BotonAgrandar llena={llena} alEntrar={() => { agrandar(true); escenario.current?.focus({ preventScroll: true }); }} /></div>}
                    <label className="pt-sonido"><input type="checkbox" checked={sonido} onChange={(e) => setSonido(e.target.checked)} /> Sonido</label>
                </div>
            </div>
        </div>
    );
}
