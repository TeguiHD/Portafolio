"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as Puntero } from "react";
import { azarCon } from "../comun/azar";
import { Invitacion, InvitarAlFin, Previa, SALA, SinMesa, useCompartirSala } from "../comun/Invitacion";
import { almacenSeguro, guardarEstado, leerEstado, leerMarcador, sumarResultado, type Almacen, type Cuenta } from "../comun/marcador";
import { Glifo } from "../comun/glifos";
import { BotonAgrandar, creciendo, llenar } from "../comun/inmersion";
import { mostrarJuego, Segmentos, type Opcion } from "../comun/Partida";
import { abrirSala, leerCodigo, type EstadoSala, type Sala } from "../comun/sala";
import { vigilarGrafica } from "../comun/tresd";
import { Ritmo } from "../comun/ritmo";
import type { PropsEscena } from "../registro";
import { pensar, type Jugada, type NivelBot } from "./bot";
import { Dibujo, type Camara } from "./dibujo";
import { Muestras } from "./Muestras";
import { alAzar, DE_FABRICA, leerGusto, vestir, type Gusto, type Parte } from "./gustos";
import { lugarLibre, mirar, paso, PASO, pegar, SAQUE_X, V_MAX, type Mesa, type Suceso, type Tiro } from "./motor";
import { desempacarApunte, desempacarMesa, desempacarTiro, empacarApunte, empacarMesa, empacarTiro, redondear, vale, type Apunte, type Envio } from "./red";
import { cerrarTiro, grupoDelJugador, legales, nuevoJuego, ponerBlanca, resumir, type Juego } from "./reglas";
import { cuentaDe, nombres, relatar, type Modo } from "./relato";
import { despertar, sonar, sonarTaco } from "./sonido";
import "./pool.css";

/**
 * Pool: bola 8 sobre una mesa en 3D. La partida vive fuera de React (motor + WebGL); aquí se guarda solo lo que se lee.
 * Por enlace, cada equipo juega el tiro con la misma física y quien creó la sala confirma cómo quedó la mesa (red.ts).
 */
type Momento = "antes" | "jugando" | "fin";
const MODOS: Opcion<Modo>[] = [{ valor: "bot", nombre: "Contra el bot" }, { valor: "duo", nombre: "De a dos" }, { valor: "enlace", nombre: "Por enlace" }];
const NIVELES: Opcion<NivelBot>[] = [{ valor: "facil", nombre: "Fácil" }, { valor: "medio", nombre: "Medio" }, { valor: "dificil", nombre: "Difícil" }];
interface Ajustes { v: 1; nivel: NivelBot; sonido: boolean; camara: Camara; /** Cómo eligió la mesa; en lo guardado antes de que existiera, no viene. */ gusto?: Gusto; /** La partida a medias, como viaja por la red. */ partida: { modo: "bot" | "duo"; mesa: string } | null }
const esAjustes = (x: unknown): x is Ajustes => { const a = x as Ajustes | null; return !!a && a.v === 1 && NIVELES.some((n) => n.valor === a.nivel) && typeof a.sonido === "boolean" && (a.camara === "mesa" || a.camara === "taco") && (a.partida === null || (["bot", "duo"].includes(a.partida?.modo) && typeof a.partida.mesa === "string")); };
/** Dónde queda la punta del taco cuando se está eligiendo: tendido al lado de las bolas, entero a la vista. */
const EXHIBE = [0.8, -0.36] as const;
const semilla = () => crypto.getRandomValues(new Uint32Array(1))[0];
const velocidad = (f: number) => 0.35 + (V_MAX - 0.35) * f ** 1.7;

export function Pool({ enVentana }: PropsEscena) {
    const [modo, setModo] = useState<Modo>("bot"), [nivel, setNivel] = useState<NivelBot>("facil"), [sonido, setSonido] = useState(true), [camara, setCamara] = useState<Camara>("mesa");
    const [momento, setMomento] = useState<Momento>("antes"), [juego, setJuego] = useState<Juego>(() => nuevoJuego(azarCon(8))), [corre, setCorre] = useState(false), [fuerza, setFuerza] = useState(45), [efecto, setEfecto] = useState<[number, number]>([0, 0]);
    const [aviso, setAviso] = useState<{ texto: string; id: number } | null>(null), [relato, setRelato] = useState(""), [cuenta, setCuenta] = useState<Cuenta>({ ganadas: 0, perdidas: 0, empates: 0 }), [guardada, setGuardada] = useState<Modo | null>(null);
    const [red, setRed] = useState<{ estado: EstadoSala; yo: number; estan: number[] } | null>(null), [codigo, setCodigo] = useState(""), [invitado, setInvitado] = useState(false), [llena, setLlena] = useState(false), [tactil, setTactil] = useState(false), [retrato, setRetrato] = useState(false), [sin, setSin] = useState(false), [intento, setIntento] = useState(0);
    const [gusto, setGusto] = useState<Gusto>(DE_FABRICA), [eligiendo, setEligiendo] = useState<Parte | null>(null), botonGustos = useRef<HTMLButtonElement>(null), bolas = vestir(gusto).bolas;
    const lienzo = useRef<HTMLCanvasElement>(null), escenario = useRef<HTMLDivElement>(null), almacen = useRef<Almacen | null>(null);
    const x = useRef({
        j: juego, mesa: juego.mesa as Mesa, sucesos: [] as Suceso[], corre: false, debe: 0, corrido: 0, dx: 1, dy: 0, f: 0.45, jala: null as number | null, ex: 0, ey: 0, golpe: null as { t: number; tiro: Tiro; desde: number } | null,
        modo: "bot" as Modo, nivel: "facil" as NivelBot, sonido: true, camara: "mesa" as Camara, momento: "antes" as Momento, quieto: false, sucio: true, dibujo: null as Dibujo | null, azar: azarCon(1),
        bot: null as { idea: Generator<void, Jugada, void>; jugada: Jugada | null; t: number; dx: number; dy: number } | null,
        sala: null as Sala | null, partida: 0, envio: null as Envio | null, pendiente: null as Juego | null, rival: null as Apunte | null, tEnvio: 0, tMesa: 0, tApunte: 0, apuntado: "",
        gusto: DE_FABRICA, eligiendo: null as Parte | null, franja: 0, /** Se llenó la pantalla solo para elegir: al terminar vuelve a su tamaño. */ porElegir: false,
    }).current;
    const compartir = useCompartirSala("pool", "Pool", "Te invito a jugar pool", codigo, tactil);
    const yo: 0 | 1 = modo === "enlace" && (red?.yo ?? 0) > 0 ? 1 : 0, visita = yo === 1;

    const pasarA = useCallback((m: Momento) => { x.momento = m; x.sucio = true; setMomento(m); }, [x]);
    const mio = useCallback((j: Juego = x.j) => x.modo === "duo" || j.turno === (x.modo === "enlace" && (x.sala?.yo ?? 0) > 0 ? 1 : 0), [x]);
    const puedo = useCallback(() => x.momento === "jugando" && !x.eligiendo && !x.corre && !x.golpe && x.j.gana === null && mio() && (x.modo !== "enlace" || !!x.sala), [mio, x]);
    const guardar = useCallback(() => {
        const viva = x.modo !== "enlace" && x.momento === "jugando" && x.j.gana === null && x.j.tiros > 0;
        guardarEstado<Ajustes>(almacen.current, "pool", { v: 1, nivel: x.nivel, sonido: x.sonido, camara: x.camara, gusto: x.gusto, partida: viva ? { modo: x.modo as "bot" | "duo", mesa: empacarMesa(0, x.j) } : null });
    }, [x]);

    /** Apunta de entrada a la bola que tenga más cerca de las que valen. */
    const apuntarSolo = useCallback(() => {
        const b = x.j.mesa.bolas[0], v = legales(x.j).map((n) => x.j.mesa.bolas.find((q) => q.n === n)!).sort((p, q) => (p.x - b.x) ** 2 + (p.y - b.y) ** 2 - ((q.x - b.x) ** 2 + (q.y - b.y) ** 2))[0]; if (!v) return;
        const l = Math.hypot(v.x - b.x, v.y - b.y) || 1; x.dx = (v.x - b.x) / l; x.dy = (v.y - b.y) / l; x.sucio = true;
    }, [x]);
    const poner = useCallback((j: Juego, limpia = false) => {
        x.j = j; x.mesa = { bolas: j.mesa.bolas.map((b) => ({ ...b })) }; x.corre = false; x.golpe = null; x.sucesos = []; x.bot = null; x.rival = null; x.pendiente = null; x.ex = x.ey = 0; x.sucio = true;
        if (limpia) x.dibujo?.reponer();
        setJuego(j); setCorre(false); setEfecto([0, 0]); apuntarSolo();
    }, [apuntarSolo, x]);

    // ——— Medida, tema y temporada ———
    const medir = useCallback(() => {
        const s = escenario.current; if (!s || !x.dibujo || creciendo(s)) return;
        const r = s.getBoundingClientRect(); if (!r.width || !r.height) return;
        // Dentro de un sitio con zoom (la portada y /juegos lo usan), se dibuja a la medida real de la pantalla.
        const alto = r.height > r.width * 1.02, z = r.width / (s.offsetWidth || r.width);
        const orilla = alto ? { arriba: 74 * z, abajo: 96 * z, izquierda: 6 * z, derecha: 54 * z } : { arriba: 70 * z, abajo: 10 * z, izquierda: 78 * z, derecha: 66 * z };
        // Mientras se elige, la mesa sube y se ve entera sobre las muestras.
        x.dibujo.medir(r.width, r.height, x.franja ? { arriba: (x.momento === "jugando" ? orilla.arriba : 14 * z), abajo: (x.franja + 8) * z, izquierda: 10 * z, derecha: 10 * z } : orilla);
        setRetrato(alto); x.sucio = true;
    }, [x]);
    useEffect(() => {
        x.quieto = matchMedia("(prefers-reduced-motion: reduce)").matches; setTactil(matchMedia("(pointer: coarse)").matches);
        const a = (almacen.current = almacenSeguro()), g = leerEstado(a, "pool", esAjustes);
        if (g) { setNivel(g.nivel); setSonido(g.sonido); setCamara(g.camara); setGusto(leerGusto(g.gusto)); if (g.partida && desempacarMesa(g.partida.mesa)) { setGuardada(g.partida.modo); setModo(g.partida.modo); } }
        const deEnlace = leerCodigo(new URLSearchParams(location.search).get("sala") ?? "");
        if (deEnlace) { setModo("enlace"); setCodigo(deEnlace); setInvitado(true); setGuardada(null); }
        return () => { x.sala?.cerrar(); x.sala = null; };
    }, [x]);
    // La mesa. Aparte de lo anterior para poder dibujarla de nuevo sin perder la partida si la tarjeta de video falló.
    useEffect(() => {
        const c = lienzo.current!, html = document.documentElement; let soltar = () => {};
        // Después del primer cuadro: compilar los sombreadores no debe atrasar la página.
        const id = requestAnimationFrame(() => {
            try { x.dibujo = new Dibujo(c, x.quieto); setSin(false); } catch {
                // A veces la tarjeta de video todavía está despertando: se prueba de nuevo una vez antes de decirlo.
                if (intento) setSin(true); else { const t = setTimeout(() => setIntento(1), 500); soltar = () => clearTimeout(t); } return;
            }
            const ambiente = () => { x.dibujo!.ambiente(html.dataset.tema !== "claro", html.dataset.temporada ?? null); x.sucio = true; }; ambiente(); x.dibujo.vestir(vestir(x.gusto)); medir();
            const mo = new MutationObserver(ambiente), ro = new ResizeObserver(medir), olvidar = vigilarGrafica(c, () => setIntento((n) => n + 1), () => setSin(true));
            mo.observe(html, { attributes: true, attributeFilter: ["data-tema", "data-temporada"] }); ro.observe(escenario.current!);
            soltar = () => { mo.disconnect(); ro.disconnect(); olvidar(); };
        });
        return () => { cancelAnimationFrame(id); soltar(); };
    }, [medir, x, intento]);
    useEffect(() => { Object.assign(x, { modo, nivel, sonido, camara, sucio: true }); if (almacen.current && momento !== "antes") guardar(); setCuenta(leerMarcador(almacen.current, "pool", nivel)); }, [modo, nivel, sonido, camara, momento, guardar, x]);

    useEffect(() => {
        x.gusto = gusto; x.dibujo?.vestir(vestir(gusto)); x.sucio = true; if (!almacen.current || gusto === DE_FABRICA) return;
        // Se guarda solo el gusto: antes de «Seguir donde quedaste» hay una partida a medias que no se puede pisar.
        guardarEstado<Ajustes>(almacen.current, "pool", { ...(leerEstado(almacen.current, "pool", esAjustes) ?? { v: 1, nivel: x.nivel, sonido: x.sonido, camara: x.camara, partida: null }), gusto });
    }, [gusto, x]);
    useEffect(() => { x.eligiendo = eligiendo; x.jala = null; x.sucio = true; }, [eligiendo, x]);
    const alMedirFranja = useCallback((alto: number) => { if (x.franja !== alto) { x.franja = alto; medir(); } }, [medir, x]);

    // ——— Un tiro ———
    const tirar = useCallback((tiro: Tiro, desde: number) => { x.golpe = { t: performance.now(), tiro, desde }; x.jala = null; x.rival = null; x.sucio = true; }, [x]);
    /** El tiro de quien está en este equipo: por enlace, además se manda. */
    const pegarYo = useCallback((f: number) => {
        if (!puedo() || f < 0.03) return;
        const b = x.j.mesa.bolas[0], tiro: Tiro = { dx: x.dx, dy: x.dy, v: velocidad(f), lado: x.ex, alto: x.ey };
        despertar(); setAviso(null);
        if (x.modo === "enlace" && x.sala) { x.envio = { partida: x.partida, numero: x.j.tiros, tiro, blanca: [b.x, b.y] }; x.tEnvio = 0; }
        tirar(tiro, f);
    }, [puedo, tirar, x]);
    const cerrar = useCallback(() => {
        const quien = x.j.turno, { juego: crudo, parte } = cerrarTiro(x.j, x.mesa, resumir(x.sucesos)), j = redondear(crudo), soy: 0 | 1 = x.modo === "enlace" && (x.sala?.yo ?? 0) > 0 ? 1 : 0, r = relatar(j, parte, quien, x.modo, soy);
        const oficial = x.pendiente; poner(oficial ?? j); setRelato(`${r.largo}`);
        if (r.corto && j.gana === null) setAviso({ texto: r.corto, id: j.tiros });
        if (x.sala && soy === 0) x.tMesa = 0;
        if (j.gana !== null) { if (x.modo === "bot") setCuenta(sumarResultado(almacen.current, "pool", x.nivel, j.gana === 0 ? "ganada" : "perdida")); pasarA("fin"); }
        guardar();
    }, [guardar, pasarA, poner, x]);

    // ——— El reloj: solo dibuja cuando algo cambia ———
    useEffect(() => {
        let id = 0, vivo = true, antes = performance.now(); const ritmo = new Ritmo();
        const cuadro = (ms: number) => {
            if (!vivo) return;
            id = requestAnimationFrame(cuadro);
            const pasaron = ms - antes, dt = Math.min(0.05, Math.max(0, pasaron / 1000)); antes = ms;
            const d = x.dibujo; if (!d) return;
            const s = x.modo === "enlace" ? x.sala : null, anfitrion = s?.yo === 0, enVivo = x.momento !== "antes";
            // La red: el tiro y la mesa se repiten hasta que el otro lado los tiene.
            if (s?.estado === "lista" && enVivo) {
                if (x.envio && ms - x.tEnvio > 400) { x.tEnvio = ms; s.enviar(empacarTiro(x.envio)); if (anfitrion && x.j.tiros > x.envio.numero) x.envio = null; }
                if (anfitrion && !x.corre && !x.golpe && ms - x.tMesa > 900) { x.tMesa = ms; s.enviar(empacarMesa(x.partida, x.j)); }
                if (puedo() && ms - x.tApunte > 90) { const b = x.j.mesa.bolas[0], t = empacarApunte({ partida: x.partida, numero: x.j.tiros, dx: x.dx, dy: x.dy, fuerza: x.jala ?? 0, x: b.x, y: b.y }); if (t !== x.apuntado || ms - x.tApunte > 700) { x.apuntado = t; x.tApunte = ms; s.enviar(t); } }
            }
            // El bot: piensa de a poco, apunta a la vista y pega.
            if (x.modo === "bot" && x.momento === "jugando" && x.j.turno === 1 && x.j.gana === null && !x.corre && !x.golpe) {
                x.bot ??= { idea: pensar(x.j, x.nivel, x.azar), jugada: null, t: ms, dx: x.dx, dy: x.dy };
                const b = x.bot;
                if (!b.jugada) { const tope = performance.now() + 5; while (performance.now() < tope) { const r = b.idea.next(); if (r.done) { b.jugada = r.value; b.t = Math.max(ms, b.t + 650); if (r.value.blanca) ponerBlanca(x.j, ...r.value.blanca); x.mesa.bolas[0].x = x.j.mesa.bolas[0].x; x.mesa.bolas[0].y = x.j.mesa.bolas[0].y; break; } } }
                else {
                    const g = b.jugada.tiro, k = x.quieto ? 1 : Math.min(1, Math.max(0, (ms - b.t) / 620)), q = k * k * (3 - 2 * k), a = Math.atan2(b.dx * g.dy - b.dy * g.dx, b.dx * g.dx + b.dy * g.dy) * q, c = Math.cos(a), n = Math.sin(a), f = Math.min(1, ((g.v - 0.35) / (V_MAX - 0.35)) ** (1 / 1.7));
                    x.dx = b.dx * c - b.dy * n; x.dy = b.dx * n + b.dy * c; x.jala = f * Math.min(1, Math.max(0, (ms - b.t - 640) / 380)); x.sucio = true;
                    if (ms - b.t > 1120) { x.dx = g.dx; x.dy = g.dy; x.bot = null; tirar(g, f); }
                }
            }
            if (x.golpe && ms - x.golpe.t > (x.quieto ? 0 : 85)) { const g = x.golpe; x.golpe = null; x.corre = true; x.debe = 0; x.corrido = 0; x.sucesos = []; setCorre(true); pegar(x.mesa, g.tiro); if (x.sonido) sonarTaco(g.tiro.v); }
            if (x.corre) {
                // Lo último que rueda va un poco más rápido, para no esperar. En un equipo lento se ven menos cuadros, no una mesa en cámara lenta.
                const real = Math.min(0.4, Math.max(0, pasaron / 1000)), prisa = 1 + Math.min(2, Math.max(0, x.corrido - 3.5) * 0.4); x.debe += real * prisa; x.corrido += real; const n = x.sucesos.length; let sigue = true;
                while (x.debe >= PASO && sigue) { x.debe -= PASO; sigue = paso(x.mesa, x.sucesos); }
                if (x.sonido) for (const q of x.sucesos.slice(n)) sonar(q);
                d.rodar(x.mesa.bolas, real * prisa); x.sucio = true; if (ritmo.lento(pasaron)) d.aliviar();
                if (!sigue || x.corrido > 40) cerrar();
            }
            if (!x.sucio && !d.movida) return;
            x.sucio = false;
            const jugando = x.momento === "jugando" && !x.corre && x.j.gana === null, mia = mio(), rival = !mia && x.modo === "enlace" ? x.rival : null, b0 = x.mesa.bolas[0];
            if (rival && x.j.mano) { b0.x = rival.x; b0.y = rival.y; }
            const dx = rival ? rival.dx : x.dx, dy = rival ? rival.dy : x.dy, elige = x.eligiendo, g = jugando && !elige && !x.golpe && (mia || x.bot?.jugada || rival) ? mirar(x.mesa, dx, dy) : null, valen = jugando && mia ? legales(x.j) : [];
            const taco = elige === "taco" ? 0 : elige && !x.golpe ? null : !jugando || (!mia && !x.golpe && !x.bot?.jugada && !rival) ? null : x.golpe ? x.golpe.desde * Math.max(0, 1 - (ms - x.golpe.t) / 80) - 0.05 : 0.06 + (rival ? rival.fuerza : (x.jala ?? 0)) * 0.94;
            if (x.golpe) x.sucio = true;
            d.pintar(x.mesa.bolas, { exhibe: elige === "taco" ? EXHIBE : null, cerca: elige === "bolas", camara: x.camara === "taco" && jugando && !elige && (mia || !!x.bot) ? "taco" : "mesa", ...(elige === "taco" ? { dx: 1, dy: 0 } : { dx, dy }), taco, alto: mia && !elige ? x.ey : 0, lado: mia && !elige ? x.ex : 0, guia: g ? { ...g, vale: !g.bola || !mia || valen.includes(g.bola) } : null, mano: jugando && x.j.mano && mia, linea: jugando && x.j.saque && mia, marca: x.j.grupo && !x.golpe ? valen : [] }, dt, ms);
        };
        id = requestAnimationFrame(cuadro);
        return () => { vivo = false; cancelAnimationFrame(id); };
    }, [cerrar, mio, puedo, tirar, x]);

    // ——— A toda la ventana (comun/inmersion.tsx) ———
    const volver = useRef(() => {});
    const agrandar = useCallback((si: boolean) => {
        const s = escenario.current; if (!s) return;
        llenar(s, si, { alCambiar: () => setLlena(si), medir, alVolver: () => volver.current() });
    }, [medir]);
    useEffect(() => { volver.current = () => agrandar(false); }, [agrandar]);
    // En una cancha chica (el teléfono acostado) las muestras taparían la mesa: se elige a pantalla completa, como se juega.
    const elegir = () => { const s = escenario.current!; if (!enVentana && !llena && (s.offsetWidth < 340 || s.offsetHeight < 380)) { x.porElegir = true; agrandar(true); } setEligiendo("pano"); };
    /** Al cerrar, el foco vuelve a donde estaba: el botón, o la mesa si se estaba jugando. */
    const dejarDeElegir = () => {
        setEligiendo(null); if (x.porElegir) { x.porElegir = false; if (x.momento !== "jugando") agrandar(false); }
        requestAnimationFrame(() => (x.momento === "jugando" ? escenario.current : botonGustos.current)?.focus({ preventScroll: true }));
    };
    useEffect(() => { if (!llena && x.porElegir) { x.porElegir = false; setEligiendo(null); } }, [llena, x]);
    const alFrente = useCallback(() => { if (enVentana) mostrarJuego(escenario.current); else agrandar(true); escenario.current?.focus({ preventScroll: true }); }, [agrandar, enVentana]);
    const empezar = useCallback(() => {
        despertar(); x.azar = azarCon(semilla()); x.partida = x.partida ? x.partida + 1 : 1 + (semilla() % 1e6); x.envio = null; x.tMesa = 0;
        poner(redondear(nuevoJuego(x.azar, x.j.gana !== null || x.momento === "fin" ? ((1 - (x.j.gana ?? 1)) as 0 | 1) : 0)), true); setGuardada(null); setAviso(null); setRelato(""); pasarA("jugando"); alFrente(); guardar();
    }, [alFrente, guardar, pasarA, poner, x]);
    const seguirGuardada = () => { const g = leerEstado(almacen.current, "pool", esAjustes), m = g?.partida && desempacarMesa(g.partida.mesa); if (!m) { setGuardada(null); return; } despertar(); x.azar = azarCon(semilla()); poner(m.juego, true); setGuardada(null); setAviso(null); pasarA("jugando"); alFrente(); };

    // ——— Por enlace ———
    const salir = useCallback(() => {
        x.sala?.cerrar(); x.sala = null; x.envio = null; x.partida = 0; setRed(null); setGuardada(null); poner(nuevoJuego(azarCon(8)), true); setRelato(""); pasarA("antes");
        if (location.search.includes("sala=")) history.replaceState(history.state, "", location.pathname);
    }, [pasarA, poner, x]);
    const entrar = useCallback((cod: string, crear: boolean) => {
        x.sala?.cerrar(); despertar(); x.partida = 0; x.envio = null;
        const mirarSala = () => { const s = x.sala; if (s) { setRed({ estado: s.estado, yo: s.yo, estan: [...s.estan].sort() }); x.tMesa = 0; x.sucio = true; } };
        x.sala = abrirSala({ juego: "pool", codigo: cod, crear, max: 2, oyente: {
            alCambiar: mirarSala,
            alMensaje(de, t) {
                const s = x.sala; if (!s) return;
                const a = desempacarApunte(t);
                if (a) { if (a.partida === x.partida && a.numero === x.j.tiros && !mio()) { x.rival = a; x.sucio = true; } return; }
                const e = desempacarTiro(t), quien: 0 | 1 = s.yo === 0 ? 1 : 0;
                if (e) {
                    if (s.yo === 0 && e.partida === x.partida && e.numero < x.j.tiros && !x.corre) x.tMesa = 0;
                    if (x.momento === "jugando" && !x.corre && !x.golpe && vale(x.j, x.partida, e, quien)) { if (x.j.mano) for (const m of [x.j.mesa, x.mesa]) { m.bolas[0].x = e.blanca[0]; m.bolas[0].y = e.blanca[1]; } x.dx = e.tiro.dx; x.dy = e.tiro.dy; setAviso(null); tirar(e.tiro, 0.5); }
                    return;
                }
                if (t === "R") { if (s.yo === 0 && x.momento === "fin") empezar(); return; }
                const d = s.yo > 0 && de === 0 ? desempacarMesa(t) : null; if (!d) return;
                if (x.envio && d.juego.tiros > x.envio.numero) x.envio = null;
                if (d.partida !== x.partida) { x.partida = d.partida; x.envio = null; poner(d.juego, true); setAviso(null); setRelato(""); pasarA(d.juego.gana === null ? "jugando" : "fin"); if (d.juego.gana === null) alFrente(); return; }
                if (x.corre || x.golpe) { if (d.juego.tiros === x.j.tiros + 1) { x.pendiente = d.juego; return; } if (d.juego.tiros <= x.j.tiros) return; }
                // Quien lleva la mesa manda: si aquí se perdió un tiro, se salta directo a como quedó.
                if (d.juego.tiros > x.j.tiros) { poner(d.juego); pasarA(d.juego.gana === null ? "jugando" : "fin"); }
            },
        } });
        setCodigo(cod); setRed({ estado: "conectando", yo: crear ? 0 : -1, estan: crear ? [0] : [] }); history.replaceState(history.state, "", `${location.pathname}?sala=${cod}`);
    }, [alFrente, empezar, mio, pasarA, poner, tirar, x]);
    const cambiarModo = (m: Modo) => { salir(); x.modo = m; setModo(m); if (llena) agrandar(false); };

    // ——— Mouse, dedos y teclado ———
    const gesto = useRef<{ id: number; que: "blanca" | "gira" | "jala"; x: number; y: number; movio: boolean } | null>(null);
    const enMesa = (e: Puntero<HTMLElement>): [number, number] => { const r = escenario.current!.getBoundingClientRect(); return x.dibujo!.haciaMesa(e.clientX - r.left, e.clientY - r.top); };
    const girar = useCallback((rad: number) => { const c = Math.cos(rad), s = Math.sin(rad), l = Math.hypot(x.dx, x.dy), dx = (x.dx * c - x.dy * s) / l, dy = (x.dx * s + x.dy * c) / l; x.dx = dx; x.dy = dy; x.sucio = true; }, [x]);
    const apuntarA = (p: [number, number]) => { const b = x.j.mesa.bolas[0], dx = p[0] - b.x, dy = p[1] - b.y, l = Math.hypot(dx, dy); if (l > 0.03) { x.dx = dx / l; x.dy = dy / l; x.sucio = true; } };
    const moverBlanca = (px: number, py: number) => { const t = x.j.saque ? Math.min(px, SAQUE_X) : px, [qx, qy] = lugarLibre(x.j.mesa, t, py, 0, x.j.saque ? SAQUE_X : undefined); if (ponerBlanca(x.j, qx, qy)) { x.mesa.bolas[0].x = qx; x.mesa.bolas[0].y = qy; x.sucio = true; } };
    const alTocar = (e: Puntero<HTMLDivElement>) => {
        if (!puedo() || !x.dibujo || gesto.current || e.button > 0 || (e.target as Element).closest("button, [role=slider], .po-gustos")) return;
        const p = enMesa(e), b = x.j.mesa.bolas[0], cerca = Math.hypot(p[0] - b.x, p[1] - b.y) < (e.pointerType === "mouse" ? 0.05 : 0.13);
        gesto.current = { id: e.pointerId, que: x.j.mano && cerca ? "blanca" : e.pointerType === "mouse" && x.camara === "mesa" ? "jala" : "gira", x: e.clientX, y: e.clientY, movio: false };
        e.currentTarget.setPointerCapture(e.pointerId);
    };
    const alMover = (e: Puntero<HTMLDivElement>) => {
        if (!puedo() || !x.dibujo) return;
        const g = gesto.current;
        if (!g) { if (e.pointerType === "mouse" && x.camara === "mesa" && !(e.target as Element).closest("button, [role=slider]")) apuntarA(enMesa(e)); return; }
        if (g.id !== e.pointerId) return;
        const mx = e.clientX - g.x, my = e.clientY - g.y; if (Math.hypot(mx, my) > 5) g.movio = true;
        if (g.que === "blanca") { moverBlanca(...enMesa(e)); return; }
        if (g.que === "jala") { // Echar atrás el taco: lo que se arrastra en contra de la dirección del tiro.
            const b = x.j.mesa.bolas[0], [ax, ay] = x.dibujo.haciaPantalla(b.x, b.y), [bx, by] = x.dibujo.haciaPantalla(b.x + x.dx * 0.2, b.y + x.dy * 0.2), l = Math.hypot(bx - ax, by - ay) || 1;
            x.jala = Math.max(0, Math.min(1, (-(mx * (bx - ax) + my * (by - ay)) / l - 6) / 190)); setFuerza(Math.round(x.jala * 100)); x.sucio = true; return;
        }
        if (!g.movio) return;
        if (x.camara === "taco") { girar(-(e.clientX - g.x) * (e.shiftKey ? 0.0004 : 0.0024)); g.x = e.clientX; g.y = e.clientY; return; }
        // Con el dedo, la línea gira lo mismo que el dedo gira en torno a la blanca: mientras más lejos, más fino.
        const b = x.j.mesa.bolas[0], r = escenario.current!.getBoundingClientRect(), a = x.dibujo.haciaMesa(g.x - r.left, g.y - r.top), c = enMesa(e), ux = a[0] - b.x, uy = a[1] - b.y, vx = c[0] - b.x, vy = c[1] - b.y;
        if (Math.hypot(ux, uy) > 0.08 && Math.hypot(vx, vy) > 0.08) girar(Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)); g.x = e.clientX; g.y = e.clientY;
    };
    const alSoltar = (e: Puntero<HTMLDivElement>) => {
        const g = gesto.current; if (!g || g.id !== e.pointerId) return; gesto.current = null;
        if (g.que === "jala") { const f = x.jala ?? 0; x.jala = null; x.sucio = true; setFuerza(Math.round(x.f * 100)); if (e.type === "pointerup") pegarYo(f); }
        else if (g.que === "gira" && !g.movio && e.type === "pointerup" && x.camara === "mesa" && x.dibujo && puedo()) apuntarA(enMesa(e));
    };
    const fijarFuerza = (f: number) => { x.f = Math.max(0.05, Math.min(1, f)); setFuerza(Math.round(x.f * 100)); };
    const tiraFuerza = useRef<{ id: number; y: number } | null>(null);
    const enTira = {
        onPointerDown: (e: Puntero<HTMLDivElement>) => { if (!puedo() || e.button > 0) return; e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); tiraFuerza.current = { id: e.pointerId, y: e.clientY }; x.jala = 0; setFuerza(0); x.sucio = true; },
        onPointerMove: (e: Puntero<HTMLDivElement>) => { const t = tiraFuerza.current; if (!t || t.id !== e.pointerId) return; e.stopPropagation(); x.jala = Math.max(0, Math.min(1, (e.clientY - t.y) / (e.currentTarget.clientHeight * 0.72))); setFuerza(Math.round(x.jala * 100)); x.sucio = true; },
        onPointerUp: (e: Puntero<HTMLDivElement>) => { const t = tiraFuerza.current; if (!t || t.id !== e.pointerId) return; tiraFuerza.current = null; const f = x.jala ?? 0; x.jala = null; x.sucio = true; setFuerza(Math.round(x.f * 100)); pegarYo(f); },
        onPointerCancel: () => { tiraFuerza.current = null; x.jala = null; x.sucio = true; setFuerza(Math.round(x.f * 100)); },
    };
    const fijarEfecto = (lx: number, ly: number) => { const l = Math.max(1, Math.hypot(lx, ly)); x.ex = lx / l; x.ey = ly / l; if (Math.hypot(x.ex, x.ey) < 0.08) x.ex = x.ey = 0; setEfecto([x.ex, x.ey]); x.sucio = true; };
    const enEfecto = (e: Puntero<HTMLDivElement>) => { if (!puedo() || (e.type === "pointermove" && !e.currentTarget.hasPointerCapture(e.pointerId))) return; e.stopPropagation(); if (e.type === "pointerdown") e.currentTarget.setPointerCapture(e.pointerId); const r = e.currentTarget.getBoundingClientRect(); fijarEfecto(((e.clientX - r.left) / r.width - 0.5) * 3.2, -((e.clientY - r.top) / r.height - 0.5) * 3.2); };
    const alTeclear = (e: KeyboardEvent<HTMLDivElement>) => {
        if (eligiendo && e.key === "Escape") { e.stopPropagation(); dejarDeElegir(); return; }
        if (e.ctrlKey || e.metaKey || e.altKey || (e.target as Element).closest("button, .po-gustos")) return;
        const en = (e.target as Element).getAttribute("role") === "slider" ? (e.target as HTMLElement).dataset.que : "mesa", k = e.key, fl = k.startsWith("Arrow");
        if (k === "Escape" && llena) { agrandar(false); return; }
        if (momento !== "jugando" || !(fl || k === " " || k === "Enter" || (k.length === 1 && "cwasd".includes(k.toLowerCase())))) return;
        e.preventDefault();
        if (k.toLowerCase() === "c") { setCamara((c) => (c === "mesa" ? "taco" : "mesa")); return; }
        if (!puedo()) return;
        if (k === " " || k === "Enter") { if (!e.repeat) pegarYo(x.f); return; }
        const lx = k === "ArrowRight" ? 1 : k === "ArrowLeft" ? -1 : 0, ly = k === "ArrowUp" ? 1 : k === "ArrowDown" ? -1 : 0;
        if (en === "efecto") fijarEfecto(x.ex + lx * 0.2, x.ey + ly * 0.2);
        else if (fl && ly) fijarFuerza(x.f + ly * (e.shiftKey ? 0.01 : 0.05));
        else if (fl && en === "mesa") girar(-lx * (e.shiftKey ? 0.0012 : 0.0175));
        else if (!fl && x.j.mano) { const b = x.j.mesa.bolas[0], c = k.toLowerCase(), h = (c === "d" ? 1 : c === "a" ? -1 : 0) * 0.03, v = (c === "w" ? 1 : c === "s" ? -1 : 0) * 0.03; moverBlanca(b.x + (retrato ? v : h), b.y + (retrato ? -h : v)); }
    };

    const conectada = red?.estado === "lista", cuantos = red?.estan.length ?? 0, solo = conectada && momento !== "antes" && cuantos < 2, miTurno = momento === "jugando" && (modo === "duo" || juego.turno === yo), quien = nombres(modo, yo);
    const turno = corre ? "La mesa está en movimiento" : !miTurno ? (modo === "bot" ? "Tira el bot" : "Tira tu rival") : `${modo === "duo" ? `Tira el jugador ${juego.turno + 1}` : "Te toca"}${juego.saque ? ": el saque" : juego.mano ? ", con la blanca en la mano" : ""}`;
    const titular = juego.gana === null ? "" : modo === "duo" ? `Gana el jugador ${juego.gana + 1}` : juego.gana === yo ? "Ganaste" : "Perdiste";
    const estado = solo ? (visita ? "Quien creó la sala perdió la conexión" : "Tu rival perdió la conexión") : momento === "jugando" ? turno : momento === "fin" ? titular
        : modo === "enlace" ? (!red ? "Invita o entra con un código" : !conectada ? SALA[red.estado] : visita ? "Adentro. Falta que empiece quien creó la sala" : cuantos > 1 ? "Ya pueden empezar" : "Comparte el enlace y espera a que llegue") : modo === "duo" ? "Dos en este equipo, por turnos" : "Bola 8 contra el bot";
    const lado = (q: 0 | 1) => {
        const g = grupoDelJugador(juego, q), n = g === "rayadas" ? [9, 10, 11, 12, 13, 14, 15] : [1, 2, 3, 4, 5, 6, 7];
        const laOcho = !!g && n.every((b) => juego.mesa.bolas[b].fuera > 0);
        return <div data-turno={(momento === "jugando" && juego.turno === q) || undefined}><span>{quien[q]} <small>{laOcho ? `${quien[q] === "Tú" ? "vas" : "va"} por la 8` : g ?? ""}</small></span><ul>{laOcho ? <li data-ocho="" /> : n.map((b) => { const queda = !!g && !juego.mesa.bolas[b].fuera; return <li key={b} style={queda ? ({ "--c": bolas.tonos[b > 8 ? b - 8 : b], "--b": bolas.fondo } as CSSProperties) : undefined} data-raya={(queda && b > 8) || undefined} />; })}</ul></div>;
    };
    const [ex, ey] = efecto, textoEfecto = !ex && !ey ? "Al centro" : [ey ? `${ey > 0 ? "arriba" : "abajo"} ${Math.round(Math.abs(ey) * 100)} %` : "", ex ? `${ex > 0 ? "derecha" : "izquierda"} ${Math.round(Math.abs(ex) * 100)} %` : ""].filter(Boolean).join(", ");

    return (
        <div className="pt" data-ventana={enVentana || undefined}>
            <div className="pt-cuerpo">
                <div className="pt-tablero">
                    <div ref={escenario} className="po-escenario" tabIndex={0} role="group" aria-label={`Mesa de pool. ${estado}`} data-momento={momento} data-modo={modo} data-turno={juego.turno} data-tiros={juego.tiros} data-retrato={retrato || undefined} data-mano={(miTurno && !corre && juego.mano) || undefined} data-esperando={momento !== "jugando" || corre || !miTurno || undefined} data-eligiendo={eligiendo ?? undefined}
                        onKeyDown={alTeclear} onPointerDown={alTocar} onPointerMove={alMover} onPointerUp={alSoltar} onLostPointerCapture={alSoltar} onContextMenu={(e) => { if (tactil) e.preventDefault(); }}>
                        <canvas key={intento} ref={lienzo} aria-hidden="true" />
                        <div className="po-tanteo" aria-hidden="true">{lado(0)}{lado(1)}</div>
                        {aviso && momento === "jugando" ? <p key={aviso.id} className="po-aviso" aria-hidden="true">{aviso.texto}</p> : null}
                        {momento === "jugando" ? <>
                            <div className="po-fuerza" role="slider" tabIndex={0} data-que="fuerza" aria-label="Fuerza" aria-orientation="vertical" aria-valuemin={0} aria-valuemax={100} aria-valuenow={fuerza} aria-valuetext={`${fuerza} %`} style={{ "--f": fuerza / 100 } as CSSProperties} {...enTira}><i /><b>{fuerza}</b></div>
                            <div className="po-efecto" role="slider" tabIndex={0} data-que="efecto" aria-label="Efecto: dónde le pegas a la blanca" aria-valuemin={-100} aria-valuemax={100} aria-valuenow={Math.round(ey * 100)} aria-valuetext={textoEfecto} style={{ "--ex": ex, "--ey": ey } as CSSProperties} onPointerDown={enEfecto} onPointerMove={enEfecto}><i /></div>
                            <div className="po-vistas"><button type="button" aria-label="Cambiar mesa, taco y bolas" title="Cambiar mesa, taco y bolas" onClick={elegir}><Pincel /></button><button type="button" aria-pressed={camara === "taco"} aria-label="Mirar desde el taco" title="Mirar desde el taco" onClick={() => setCamara((c) => (c === "mesa" ? "taco" : "mesa"))}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="2.8" /></svg></button></div>
                        </> : null}
                        {llena ? <button type="button" className="po-salir" aria-label="Salir de pantalla completa" onClick={() => agrandar(false)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button> : null}
                        {eligiendo && !sin ? <Muestras gusto={gusto} parte={eligiendo} alCambiar={setGusto} alPasar={setEligiendo} alMezclar={() => setGusto((g) => alAzar(g, Math.random))} alCerrar={dejarDeElegir} alMedir={alMedirFranja} /> : null}
                        {(momento !== "jugando" && !eligiendo) || sin ? (
                            <div className="po-centro">
                                {momento === "fin" ? <p className="po-final"><strong>{titular}</strong> {relato}</p> : null}
                                {sin ? <SinMesa alReintentar={() => setIntento((n) => n + 1)} />
                                    : modo === "enlace" && !(visita && momento === "fin" && cuantos > 1) ? <Previa estado={red?.estado ?? null} invitado={invitado ? codigo : null} yo={yo} estan={red?.estan ?? []} max={2} alEntrar={entrar} alCompartir={compartir.compartir} copiado={compartir.copiado} alEmpezar={empezar} otra={momento === "fin"} />
                                        : visita ? <button type="button" className="boton lleno" onClick={() => x.sala?.enviar("R")}>Pedir la revancha</button>
                                            : <>{guardada === modo && momento === "antes" ? <button type="button" className="boton lleno" onClick={seguirGuardada}>Seguir donde quedaste</button> : null}
                                                <button type="button" className={`boton ${guardada === modo && momento === "antes" ? "linea" : "lleno"}`} onClick={empezar}><Glifo de="empezar" lado={18} />{momento === "fin" ? "La revancha" : guardada === modo ? "Empezar otra" : "Empezar"}</button><InvitarAlFin si={modo === "bot" && momento === "fin"} alInvitar={() => cambiarModo("enlace")} /></>}
                                {sin ? null : <button ref={botonGustos} type="button" className="po-elegir" onClick={elegir}><Pincel />Mesa, taco y bolas</button>}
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
                    {modo === "bot" ? <dl className="pt-marcador po-cuenta" aria-label="Marcador en este nivel"><div><dt>Ganadas</dt><dd>{cuenta.ganadas}</dd></div><div><dt>Perdidas</dt><dd>{cuenta.perdidas}</dd></div></dl> : null}
                    <ul className="po-reglas">
                        <li>{tactil ? "Arrastra sobre la mesa para apuntar; baja la fuerza y suelta para pegar." : "Apunta con el mouse, arrastra hacia atrás y suelta para pegar."}</li>
                        <li>La bola blanca de la esquina marca dónde le pega el taco: arriba sigue, abajo vuelve, a los lados cambia el rebote.</li>
                        <li>Mete las siete de tu grupo y al final la 8. Si haces falta, el otro pone la blanca donde quiera.</li>
                    </ul>
                    {momento === "jugando" && !red ? <div className="pt-botones"><button type="button" className="boton" onClick={empezar}>Empezar otra</button></div> : null}
                    {enVentana || llena ? null : <div className="pt-botones"><BotonAgrandar llena={llena} alEntrar={() => { agrandar(true); escenario.current?.focus({ preventScroll: true }); }} /></div>}
                    <label className="pt-sonido"><input type="checkbox" checked={sonido} onChange={(e) => setSonido(e.target.checked)} /> Sonido</label>
                </div>
            </div>
        </div>
    );
}

const Pincel = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 3.5c-4.6 1.7-8.6 5-11 9.1l2.9 2.9c4.1-2.4 7.4-6.4 9.1-11Z" /><path d="M8.3 14.2c-2 0-3.4 1.4-3.4 3.3 0 1.3-.8 2-1.9 2.4 1 .7 2.3 1.1 3.6 1.1 2.5 0 4.4-1.7 4.4-3.9" /></svg>;
