"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Glifo } from "../comun/glifos";
import { BotonAgrandar, llenar } from "../comun/inmersion";
import { Invitacion, Previa, useCompartirSala } from "../comun/Invitacion";
import { almacenSeguro, anotarTiempo, formatoTiempo, guardarEstado, leerEstado, mejorTiempo, type Almacen } from "../comun/marcador";
import { Segmentos, type Opcion } from "../comun/Partida";
import { abrirSala, leerCodigo, type EstadoSala, type Sala } from "../comun/sala";
import type { PropsEscena } from "../registro";
import { Pasaje } from "./dibujos";
import { Hojas } from "./Hojas";
import { armarManual, armarTablero, CASAS, hojasDe, jugar, listo, nuevaPartida, pasar, RITMOS, seguir, turnoDe, type Partida, type Ritmo } from "./motor";
import { desempacar, desempacarSenal, desempacarToque, empacar, empacarSenal, empacarToque, SENALES, type Foto, type Toque } from "./red";
import { despertar, sonarBien, sonarChispa, sonarLuz, sonarModulo, sonarSenal, sonarTic, sonarTiempo } from "./sonido";
import { Tablero } from "./Tablero";
import "./luz.css";

/**
 * Se cortó la luz. Quien crea la sala lleva la partida y manda la foto completa varias veces por segundo (red.ts); quien está
 * frente al tablero le manda sus toques. A solas se ven las dos cosas a la vez: sirve para aprender a leer el manual.
 */
type Modo = "solo" | "enlace";
const MODOS: Opcion<Modo>[] = [{ valor: "enlace", nombre: "Por enlace" }, { valor: "solo", nombre: "A solas" }];
const OPCIONES: Opcion<Ritmo>[] = RITMOS.map(({ valor, nombre }) => ({ valor, nombre }));
const JUEGO = "se-corto-la-luz", MAX = 4, AUSENTE_MS = 6000;
interface Ajustes { v: 1; ritmo: Ritmo; sonido: boolean }
const esAjustes = (x: unknown): x is Ajustes => { const a = x as Ajustes | null; return !!a && a.v === 1 && RITMOS.some((r) => r.valor === a.ritmo) && typeof a.sonido === "boolean"; };
const semilla = () => crypto.getRandomValues(new Uint32Array(1))[0]!;
/** Lo que se dibuja: la partida, quiénes están y mi puesto. */
interface Vista { p: Partida; gente: number[]; tablero: number; yo: number }

export function Luz({ enVentana }: PropsEscena) {
    const [modo, setModo] = useState<Modo>("enlace"), [ritmo, setRitmo] = useState<Ritmo>("normal"), [sonido, setSonido] = useState(true), [vista, setVista] = useState<Vista | null>(null), [segundos, setSegundos] = useState(0), [mejor, setMejor] = useState<number | null>(null);
    const [red, setRed] = useState<{ estado: EstadoSala; yo: number; estan: number[] } | null>(null), [codigo, setCodigo] = useState(""), [invitado, setInvitado] = useState(false), [tactil, setTactil] = useState(false), [llena, setLlena] = useState(false);
    const [golpe, setGolpe] = useState<{ id: number; mal: boolean } | null>(null), [relato, setRelato] = useState(""), [dicho, setDicho] = useState<{ id: number; de: number; cual: number } | null>(null), [lado, setLado] = useState<"tablero" | "manual">("tablero"), [nuevo, setNuevo] = useState(false);
    const escenario = useRef<HTMLDivElement>(null), almacen = useRef<Almacen | null>(null);
    const x = useRef({
        modo: "enlace" as Modo, ritmo: "normal" as Ritmo, sonido: true, p: null as Partida | null, gente: [0], tablero: 0, yo: 0, vez: 0, n: 0, antes: 0, tEnvio: 0, seg: 0,
        sala: null as Sala | null, ausentes: new Map<number, number>(), toque: null as Toque | null, tToque: 0, id: 0, visto: 0, de: 0, suceso: 0, chispa: false, dichos: new Map<number, number>(), miDicho: { t: "", quedan: 0 }, tDicho: 0,
    }).current;

    // ——— La partida cambia: se dibuja, se cuenta y suena ———
    const poner = useCallback((p: Partida, gente: number[], tablero: number, efecto: "nada" | "bien" | "chispa") => {
        const v = x.p; x.p = p; x.gente = gente; x.tablero = tablero;
        const manual = armarManual(p.semilla), t = armarTablero(p.semilla, p.casa, p.intento, manual), mismo = !!v && v.semilla === p.semilla && v.casa === p.casa && v.intento === p.intento, cuantos = (a: readonly number[]) => t.modulos.filter((m, i) => listo(m, a[i] ?? 0, t, manual)).length, suena = x.sonido;
        if (efecto === "chispa") { setGolpe({ id: ++x.id, mal: true }); setRelato("Chispazo: pierden 15 segundos."); if (suena) sonarChispa(); }
        else if (efecto === "bien") { const mas = mismo && cuantos(p.avance) > cuantos(v.avance); setGolpe({ id: ++x.id, mal: false }); if (mas) setRelato(`Va bien: ${cuantos(p.avance)} de ${t.modulos.length} partes listas.`); if (suena && p.fase === "jugando") (mas ? sonarModulo : sonarBien)(); }
        if (!mismo) { setLado("tablero"); setGolpe(null); setRelato(`Casa ${p.casa + 1} de ${CASAS.length}. ${gente.length < 2 ? "" : tablero === x.yo ? "Estás frente al tablero." : "Tienes el manual."}`); }
        if (v?.fase !== p.fase && p.fase !== "jugando") {
            if (p.fase === "tiempo") { setRelato("Se acabó el tiempo."); if (suena) sonarTiempo(); }
            else { setRelato(p.fase === "fin" ? "Volvió la luz en todo el pasaje." : `Volvió la luz en la casa ${p.casa + 1}.`); if (suena) sonarLuz(); }
            if (p.fase === "fin") { const r = anotarTiempo(almacen.current, JUEGO, `${x.modo}-${p.ritmo}`, p.usado / 1000); setMejor(r.mejor); setNuevo(r.nuevo); }
        }
        setVista({ p, gente, tablero, yo: x.yo }); x.seg = Math.ceil(p.queda / 1000); setSegundos(x.seg);
    }, [x]);
    const difundir = useCallback(() => {
        const s = x.sala, p = x.p; if (!s || s.yo !== 0 || !p || !x.vez) return;
        x.tEnvio = performance.now(); s.enviar(empacar({ ...p, n: ++x.n, vez: x.vez, gente: x.gente, tablero: x.tablero, visto: x.visto, de: x.de, suceso: x.suceso, chispa: x.chispa }));
    }, [x]);
    /** Un toque en el tablero, mío o de quien está al frente: aquí se decide si estaba bien. */
    const aplicar = useCallback((modulo: number, cual: number) => {
        const p = x.p; if (!p) return; const manual = armarManual(p.semilla), r = jugar(p, armarTablero(p.semilla, p.casa, p.intento, manual), manual, modulo, cual);
        if (r.efecto !== "nada") { x.suceso++; x.chispa = r.efecto === "chispa"; poner(r.p, x.gente, x.tablero, r.efecto); } difundir();
    }, [difundir, poner, x]);
    const tocar = useCallback((modulo: number, cual: number) => {
        const p = x.p; if (!p || p.fase !== "jugando") return;
        if (x.yo === 0) { aplicar(modulo, cual); return; }
        if (x.toque) return;
        x.toque = { vez: x.vez, casa: p.casa, intento: p.intento, id: ++x.visto, modulo, cual }; x.tToque = performance.now(); x.sala?.enviar(empacarToque(x.toque));
    }, [aplicar, x]);
    const presentes = useCallback(() => (x.modo === "enlace" && x.sala ? [...x.sala.estan].sort((a, b) => a - b).slice(0, MAX) : [0]), [x]);
    const empezar = useCallback(() => {
        if (x.modo === "enlace" && x.yo !== 0) return;
        despertar(); const gente = presentes(); x.vez++; x.visto = 0; x.de = 0; x.antes = performance.now(); x.p = null; setNuevo(false);
        const p = nuevaPartida(semilla(), x.ritmo); poner(p, gente, turnoDe(gente, p.casa, p.intento), "nada"); difundir(); escenario.current?.focus({ preventScroll: true });
    }, [difundir, poner, presentes, x]);
    const continuar = useCallback(() => {
        const p = x.p; if (!p || x.yo !== 0 || (p.fase !== "casa" && p.fase !== "tiempo")) return;
        const s = seguir(p), gente = presentes(); x.visto = 0; x.antes = performance.now(); poner(s, gente, turnoDe(gente, s.casa, s.intento), "nada"); difundir(); escenario.current?.focus({ preventScroll: true });
    }, [difundir, poner, presentes, x]);

    // ——— La sala ———
    const recibirSenal = useCallback((t: string, real: number) => {
        const s = desempacarSenal(t); if (!s || (real !== 0 && s.de !== real) || s.de === x.yo || (x.dichos.get(s.de) ?? 0) >= s.id) return;
        x.dichos.set(s.de, s.id); setDicho(s); if (x.sonido) sonarSenal();
        // Los invitados solo hablan con quien creó la sala: él las reparte.
        if (x.yo === 0) x.sala?.enviar(t);
    }, [x]);
    const decir = (cual: number) => {
        const ahora = performance.now(); if (!x.sala || ahora - x.tDicho < 700) return; x.tDicho = ahora;
        const s = { id: Math.floor(ahora) + 1, de: x.yo, cual }; x.miDicho = { t: empacarSenal(s), quedan: 3 }; x.sala.enviar(x.miDicho.t); setDicho(s);
    };
    useEffect(() => { if (!dicho) return; const id = setTimeout(() => setDicho(null), 4000); return () => clearTimeout(id); }, [dicho]);
    const seguirFoto = useCallback((f: Foto) => {
        if (f.n <= x.n && f.vez <= x.vez) return;
        const otra = f.vez !== x.vez, v = x.p, cambio = otra || !v || f.casa !== v.casa || f.intento !== v.intento || f.fase !== v.fase || f.suceso !== x.suceso || f.tablero !== x.tablero || f.gente.join() !== x.gente.join();
        const efecto = !otra && v && f.suceso !== x.suceso ? (f.chispa ? "chispa" : "bien") : "nada", nueva = otra || !v || f.casa !== v.casa || f.intento !== v.intento;
        x.n = f.n; x.vez = f.vez; x.suceso = f.suceso; x.antes = performance.now();
        if (nueva) { x.toque = null; x.visto = 0; } if (x.toque && f.de === x.yo && f.visto >= x.toque.id) x.toque = null;
        const p: Partida = { semilla: f.semilla, ritmo: f.ritmo, casa: f.casa, intento: f.intento, fase: f.fase, avance: f.avance, queda: f.queda, usado: f.usado, chispas: f.chispas };
        if (cambio) poner(p, f.gente, f.tablero, efecto); else x.p = p;
        if (nueva) escenario.current?.focus({ preventScroll: true });
    }, [poner, x]);
    const salir = useCallback(() => {
        x.sala?.cerrar(); Object.assign(x, { sala: null, p: null, gente: [0], tablero: 0, yo: 0, vez: 0, n: 0, toque: null, visto: 0, suceso: 0 }); x.ausentes.clear(); x.dichos.clear(); setRed(null); setVista(null); setRelato(""); setDicho(null); setGolpe(null);
        if (location.search.includes("sala=")) history.replaceState(history.state, "", location.pathname);
    }, [x]);
    const entrar = useCallback((cod: string, crear: boolean) => {
        x.sala?.cerrar(); despertar(); Object.assign(x, { p: null, vez: 0, n: 0, toque: null, visto: 0, suceso: 0, yo: crear ? 0 : -1 }); x.ausentes.clear(); x.dichos.clear(); setVista(null);
        const mirar = () => { const s = x.sala; if (!s) return; if (s.yo >= 0) x.yo = s.yo; setRed({ estado: s.estado, yo: s.yo, estan: [...s.estan].sort((a, b) => a - b) }); x.tEnvio = 0; };
        x.sala = abrirSala({ juego: JUEGO, codigo: cod, crear, max: MAX, oyente: { alCambiar: mirar, alMensaje(de, t) {
            const s = x.sala; if (!s) return;
            if (t[0] === "S") { recibirSenal(t, de); return; }
            if (s.yo !== 0) { const f = de === 0 ? desempacar(t) : null; if (f) seguirFoto(f); return; }
            // Un toque vale una vez, y solo si viene de quien está frente a ese mismo tablero.
            const q = desempacarToque(t), p = x.p; if (!q || !p || de !== x.tablero || q.vez !== x.vez || q.casa !== p.casa || q.intento !== p.intento) return;
            if (x.de === de && q.id <= x.visto) { difundir(); return; } x.de = de; x.visto = q.id; aplicar(q.modulo, q.cual);
        } } });
        setCodigo(cod); setRed({ estado: "conectando", yo: crear ? 0 : -1, estan: crear ? [0] : [] }); history.replaceState(history.state, "", `${location.pathname}?sala=${cod}`);
    }, [aplicar, difundir, recibirSenal, seguirFoto, x]);
    useEffect(() => () => { x.sala?.cerrar(); }, [x]);

    // ——— El reloj, y repetir lo que pudo perderse ———
    const corre = vista !== null;
    useEffect(() => {
        if (!corre && modo !== "enlace") return;
        const id = setInterval(() => {
            const t = performance.now(), s = x.sala, p = x.p; if (x.miDicho.quedan > 0 && s) { x.miDicho.quedan--; s.enviar(x.miDicho.t); }
            if (!p) return; const dt = t - x.antes; x.antes = t;
            if (x.yo === 0) {
                const q = pasar(p, dt); if (q.fase !== p.fase) { poner(q, x.gente, x.tablero, "nada"); difundir(); } else x.p = q;
                if (s && p.fase === "jugando") {
                    // Si alguien se va, sus hojas pasan a los demás; si era quien estaba al frente, el tablero cambia de manos.
                    const quedan = x.gente.filter((g) => { if (g === 0 || s.estan.has(g)) { x.ausentes.delete(g); return true; } const d = x.ausentes.get(g) ?? t; x.ausentes.set(g, d); return t - d < AUSENTE_MS; });
                    if (quedan.length < x.gente.length) { poner(x.p!, quedan, quedan.includes(x.tablero) ? x.tablero : turnoDe(quedan, p.casa, p.intento), "nada"); setRelato("Alguien se fue: sus hojas pasaron a los demás."); difundir(); }
                }
                if (s && t - x.tEnvio > 400) difundir();
            } else {
                // Aquí el reloj solo se dibuja: que se acabó el tiempo lo dice quien lleva la partida.
                if (p.fase === "jugando") x.p = { ...p, queda: Math.max(1, p.queda - dt) };
                if (x.toque && t - x.tToque > 350) { x.tToque = t; s?.enviar(empacarToque(x.toque)); }
            }
            const seg = Math.ceil(x.p!.queda / 1000); if (seg !== x.seg) { x.seg = seg; setSegundos(seg); if (x.sonido && x.p!.fase === "jugando" && seg <= 10 && seg > 0) sonarTic(); }
        }, 200);
        return () => clearInterval(id);
    }, [corre, modo, difundir, poner, x]);

    // ——— Preferencias y pantalla completa ———
    useEffect(() => {
        const id = requestAnimationFrame(() => {
            setTactil(matchMedia("(pointer: coarse)").matches); const g = leerEstado((almacen.current = almacenSeguro()), JUEGO, esAjustes); if (g) { setRitmo(g.ritmo); setSonido(g.sonido); }
            const c = location.search.includes("sala=") ? leerCodigo(location.search) : null; if (c) { setCodigo(c); setInvitado(true); }
        });
        return () => cancelAnimationFrame(id);
    }, []);
    const primera = useRef(true);
    useEffect(() => {
        Object.assign(x, { modo, ritmo, sonido }); if (primera.current) primera.current = false; else guardarEstado<Ajustes>(almacen.current, JUEGO, { v: 1, ritmo, sonido });
        const id = requestAnimationFrame(() => setMejor(mejorTiempo(almacen.current, JUEGO, `${modo}-${ritmo}`))); return () => cancelAnimationFrame(id);
    }, [modo, ritmo, sonido, x]);
    const volver = useRef(() => undefined as void), agrandar = useCallback((si: boolean) => { const s = escenario.current; if (s) llenar(s, si, { alCambiar: () => setLlena(si), alVolver: () => volver.current() }); }, []);
    useEffect(() => { volver.current = () => agrandar(false); }, [agrandar]);
    const partir = () => { empezar(); if (!enVentana && !llena) agrandar(true); };
    const cambiarModo = (m: Modo) => { salir(); x.modo = m; setModo(m); if (llena) agrandar(false); };
    const compartir = useCompartirSala(JUEGO, "Se cortó la luz", "Se cortó la luz en el pasaje. Uno mira el tablero y el otro tiene el manual: entra y hablamos.", codigo, tactil);

    // ——— Lo que se ve ———
    const p = vista?.p ?? null, sem = p?.semilla, manual = useMemo(() => (sem === undefined ? null : armarManual(sem)), [sem]), casa = p?.casa ?? 0, intento = p?.intento ?? 0, t = useMemo(() => (manual && sem !== undefined ? armarTablero(sem, casa, intento, manual) : null), [manual, sem, casa, intento]);
    const yo = vista?.yo ?? 0, solo = !!vista && vista.gente.length < 2, alFrente = !!vista && vista.tablero === yo, jugando = p?.fase === "jugando", visita = modo === "enlace" && (red?.yo ?? 0) > 0, manda = !visita, afuera = !!vista && !vista.gente.includes(yo);
    const hojas = vista ? hojasDe(vista.gente, vista.tablero, casa).get(yo) ?? [] : [], quien = (n: number) => (n === yo ? "Tú" : `Persona ${n + 1}`), apura = jugando && segundos <= 20;
    const sigue = vista && p?.fase === "casa" ? turnoDe(vista.gente, p.casa + 1, 0) : vista && p?.fase === "tiempo" ? turnoDe(vista.gente, p.casa, p.intento + 1) : null;
    const estado = !p ? (modo === "solo" ? "A solas, para aprender" : red?.estado === "lista" && red.estan.length > 1 ? "Ya pueden empezar" : "Devuélvanle la luz al pasaje")
        : p.fase === "fin" ? "Volvió la luz en todo el pasaje" : p.fase === "casa" ? `Volvió la luz en la casa ${p.casa + 1}` : p.fase === "tiempo" ? "Se acabó el tiempo" : afuera ? "Entras en la próxima casa" : solo ? `Casa ${p.casa + 1} de ${CASAS.length}` : alFrente ? "Estás frente al tablero" : "Tienes el manual";
    return (
        <div className="pt" data-ventana={enVentana || undefined}>
            <div className="pt-cuerpo">
                <div className="pt-tablero">
                    <div ref={escenario} className="lz-escenario" tabIndex={-1} role="group" aria-label="Se cortó la luz" data-jugando={(jugando && !afuera) || undefined} data-llena={llena || undefined} data-apura={apura || undefined}>
                        <div className="lz-arriba">
                            <Pasaje encendidas={p ? p.casa + (p.fase === "casa" || p.fase === "fin" ? 1 : 0) : 0} actual={jugando ? p.casa : undefined} />
                            {p && t ? <div className="lz-marca">
                                <p><b>{estado}</b>{solo ? null : <span>Casa {p.casa + 1} de {CASAS.length}</span>}</p>
                                <p className="lz-reloj"><time aria-label={`Quedan ${segundos} segundos`}>{formatoTiempo(segundos)}</time><span>{p.chispas === 0 ? "Sin chispazos" : p.chispas === 1 ? "1 chispazo" : `${p.chispas} chispazos`}</span></p>
                            </div> : null}
                            {llena ? <button type="button" className="lz-salir" aria-label="Salir de pantalla completa" onClick={() => agrandar(false)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button> : null}
                        </div>
                        {golpe ? <span key={golpe.id} className="lz-golpe" data-mal={golpe.mal || undefined} aria-hidden="true" /> : null}
                        {jugando && manual && t && !afuera ? <>
                            {solo ? <div className="lz-lados" role="group" aria-label="Qué mirar">{(["tablero", "manual"] as const).map((l) => <button key={l} type="button" aria-pressed={lado === l} onClick={() => setLado(l)}>{l === "tablero" ? "Tablero" : "Manual"}</button>)}</div> : null}
                            <div className="lz-mesa" data-solo={solo || undefined} data-lado={lado}>
                                {alFrente || solo ? <Tablero t={t} manual={manual} avance={p.avance} activo alTocar={tocar} /> : null}
                                {!alFrente || solo ? <Hojas manual={manual} tipos={solo ? CASAS[casa]! : hojas} /> : null}
                            </div>
                            {solo ? null : <div className="lz-senales" role="group" aria-label="Señales para el resto">{SENALES.map((s, i) => <button key={s} type="button" onClick={() => decir(i)}>{s}</button>)}</div>}
                        </> : (
                            <div className="lz-centro">
                                {!p ? modo === "enlace" ? <Previa estado={red?.estado ?? null} invitado={invitado ? codigo : null} yo={red?.yo ?? 0} estan={red?.estan ?? []} max={MAX} todosContraTodos alEntrar={entrar} alCompartir={compartir.compartir} copiado={compartir.copiado} alEmpezar={partir} />
                                    : <div className="pt-previa"><p>Tendrás el tablero y el manual a la vista. Así aprendes a leerlo antes de jugar con más gente.</p><button type="button" className="boton lleno" onClick={partir}><Glifo de="empezar" lado={18} />Empezar</button></div>
                                    : <div className="pt-previa lz-cierre">
                                        <h3>{estado}</h3>
                                        <p>{p.fase === "fin" ? `Se demoraron ${formatoTiempo(p.usado / 1000)}, con ${p.chispas === 0 ? "ningún chispazo" : p.chispas === 1 ? "un chispazo" : `${p.chispas} chispazos`}.${nuevo ? " Es tu mejor tiempo." : ""}`
                                            : p.fase === "casa" ? `Les sobraron ${formatoTiempo(segundos)}.` : afuera ? "Empezaron sin ti: te sumas cuando pasen a la casa que sigue." : "Prueben de nuevo: el manual es el mismo, pero el tablero cambia."}</p>
                                        {sigue !== null && vista!.gente.length > 1 ? <p className="lz-sigue">{sigue === yo ? "Ahora te toca a ti el tablero." : `Ahora el tablero es de ${quien(sigue)}.`}</p> : null}
                                        {p.fase === "jugando" ? null : manda ? <button type="button" className="boton lleno" onClick={p.fase === "fin" ? empezar : continuar}><Glifo de="empezar" lado={18} />{p.fase === "fin" ? "Jugar otra" : p.fase === "casa" ? "La casa que sigue" : "Probar otra vez"}</button> : <p>Sigue cuando lo diga quien creó la sala.</p>}
                                    </div>}
                            </div>
                        )}
                        {dicho ? <p key={`${dicho.de}-${dicho.id}`} className="lz-dicho" role="status"><b>{quien(dicho.de)}</b> {SENALES[dicho.cual]}</p> : null}
                    </div>
                </div>
                <div className="pt-panel">
                    <p className="pt-estado">{estado}</p>
                    <p className="pt-nota" aria-live="polite" aria-atomic="true">{relato}</p>
                    <Segmentos nombre="Cómo jugar" opciones={MODOS} valor={modo} alCambiar={cambiarModo} />
                    {modo === "enlace" ? <Invitacion yo={red?.yo ?? 0} estan={red?.estan ?? []} max={MAX} todosContraTodos compartir={compartir} tactil={tactil} estado={red?.estado ?? null} codigo={codigo} visita={visita} invitado={invitado} alEntrar={entrar} alSalir={() => { salir(); if (llena) agrandar(false); }}>
                        <p className="pt-nota">De dos a cuatro personas. Aquí no hay chat: júntense o llámense por teléfono, porque el juego es explicarse.</p>
                    </Invitacion> : null}
                    {visita ? null : <Segmentos nombre="Cuánto tiempo" opciones={OPCIONES} valor={ritmo} alCambiar={(v) => setRitmo(v)} />}
                    {jugando && !visita && ritmo !== p.ritmo ? <p className="pt-nota">Vale desde la partida que viene.</p> : null}
                    {mejor !== null ? <p className="pt-nota">Tu mejor tiempo así: {formatoTiempo(mejor)}</p> : null}
                    <ul className="lz-reglas">
                        <li>Una persona ve el tablero eléctrico de la casa. Las demás tienen el manual. Nadie ve lo de los otros.</li>
                        <li>Quien está al frente describe lo que ve; quien lee el manual le dice qué hacer.</li>
                        <li>Equivocarse da un chispazo y cuesta 15 segundos. Al tener todas las partes listas, vuelve la luz.</li>
                        <li>Son cinco casas y en cada una le toca el tablero a otra persona.</li>
                    </ul>
                    {jugando && manda && solo ? <div className="pt-botones"><button type="button" className="boton" onClick={empezar}>Empezar otra</button></div> : null}
                    {enVentana || llena ? null : <div className="pt-botones"><BotonAgrandar llena={llena} alEntrar={() => { agrandar(true); escenario.current?.focus({ preventScroll: true }); }} /></div>}
                    <label className="pt-sonido"><input type="checkbox" checked={sonido} onChange={(e) => setSonido(e.target.checked)} /> Sonido</label>
                </div>
            </div>
        </div>
    );
}
