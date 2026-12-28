"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { BarraJuego, BotonAgrandar, useInmersion } from "../comun/inmersion";
import { Invitacion, Previa, useCompartirSala } from "../comun/Invitacion";
import { almacenSeguro, guardarEstado, leerEstado, type Almacen } from "../comun/marcador";
import { limpiarNombre } from "../comun/mensajes";
import { Segmentos, type Opcion } from "../comun/Partida";
import { abrirSala, leerCodigo, type EstadoSala, type Sala } from "../comun/sala";
import type { PropsEscena } from "../registro";
import { hasta, planear, termino, type Plan } from "./bot";
import { BASTA_MS, casilla, CASILLAS, CATEGORIAS, completa, empezar, empieza, entregar, ganadores, gritar, LETRAS, limpiar, MAX, opinar, pasar, RITMOS, SORTEA_MS, sumarse, valores, type Hoja, type Partida, type Ritmo } from "./motor";
import { conocida } from "./palabras";
import { desempacar, desempacarHoja, desempacarHola, desempacarOpino, desempacarVoy, empacar, empacarHoja, empacarHola, empacarOpino, empacarVoy, type Foto } from "./red";
import { despertar, sonarBasta, sonarFin, sonarLetra, sonarSaca, sonarTic } from "./sonido";
import "./bachillerato.css";

/**
 * Bachillerato. La partida la lleva quien creó la sala (o este equipo, contra el bot) con motor.ts y manda la foto; los demás mandan
 * cuántas llevan, su hoja cuando ya no se puede escribir y lo que creen que no vale. La primera vez contra el bot parte con una
 * ronda de práctica: la letra ya puesta, tres casillas llenas y sin reloj.
 */
type Modo = "bot" | "enlace";
const MODOS: Opcion<Modo>[] = [{ valor: "bot", nombre: "Contra el bot" }, { valor: "enlace", nombre: "Por enlace" }];
const PASOS: Opcion<Ritmo>[] = [{ valor: "tranquilo", nombre: "Tranquilo" }, { valor: "normal", nombre: "Normal" }, { valor: "rapido", nombre: "Rápido" }];
const JUEGO = "bachillerato", AUSENTE_MS = 7000, VACIA = (): Hoja => CATEGORIAS.map(() => ""), azar = () => crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32;
interface Ajustes { v: 1; nombre: string; ritmo: Ritmo; modo: Modo; practico: boolean }
const DE_FABRICA: Ajustes = { v: 1, nombre: "", ritmo: "normal", modo: "bot", practico: false };
const esAjustes = (x: unknown): x is Ajustes => { const a = x as Ajustes | null; return !!a && a.v === 1 && typeof a.nombre === "string" && limpiarNombre(a.nombre) === a.nombre && a.ritmo in RITMOS && (a.modo === "bot" || a.modo === "enlace") && typeof a.practico === "boolean"; };
/** La práctica: Marta la ponen los dos, así se ve que repetirse vale menos. */
const PRACTICA = { letra: "M", mia: ["Marta", "Maipú", "", "", "mesa", ""], bot: ["Marta", "Melipilla", "mapache", "membrillo", "mochila", "matrona"] };

export function Bachillerato({ enVentana }: PropsEscena) {
    const [ajustes, setAjustes] = useState<Ajustes>(DE_FABRICA), [vista, setVista] = useState<{ f: Foto; yo: number } | null>(null), [hoja, setHoja] = useState<Hoja>(VACIA), [salidas, setSalidas] = useState<number[]>([]), [no, setNo] = useState<number[]>([]), [listo, setListo] = useState(false);
    const [red, setRed] = useState<{ estado: EstadoSala; yo: number; estan: number[] } | null>(null), [codigo, setCodigo] = useState(""), [invitado, setInvitado] = useState(false), [tactil, setTactil] = useState(false), [nombres, setNombres] = useState<string[]>([]), [segundos, setSegundos] = useState(0), [gira, setGira] = useState("A"), [anuncio, setAnuncio] = useState(""), [practica, setPractica] = useState(false);
    const raiz = useRef<HTMLDivElement>(null), almacen = useRef<Almacen | null>(null), campos = useRef<(HTMLInputElement | null)[]>([]), papel = useRef<HTMLDivElement>(null), boton = useRef<HTMLButtonElement>(null), { llena, entrar: agrandar, salir: achicar, crecer } = useInmersion(raiz, enVentana);
    const x = useRef({
        sala: null as Sala | null, yo: 0, p: null as Partida | null, f: null as Foto | null, n: 0, vez: 0, antes: 0, tFoto: 0, tHola: 0, tRepite: 0, seg: -1, nombre: "", nombres: Array<string>(MAX).fill(""), llenas: Array<number>(MAX).fill(0),
        ausentes: new Map<number, number>(), hoja: VACIA(), no: [] as number[], listo: false, grite: false, plan: null as Plan | null, va: 0, tRevisa: 0, quieto: false, practica: false,
    }).current;
    const { modo, ritmo } = ajustes, enlace = modo === "enlace";
    const guardar = (a: Partial<Ajustes>) => { const n = { ...ajustes, ...a }; setAjustes(n); guardarEstado<Ajustes>(almacen.current, JUEGO, { ...n, nombre: n.nombre.trim() }); };

    // ——— Mostrar la partida ———
    /** Todo lo que cambia a la vista pasa por aquí, en el equipo que lleva la partida y en los demás. */
    const mostrar = useCallback((f: Foto) => {
        const v = x.f, otra = !v || v.vez !== f.vez || v.ronda !== f.ronda, yo = x.yo; x.f = f;
        const quien = (q: number) => (q === yo ? "Tú" : f.nombres[q] || (x.sala ? `Persona ${q + 1}` : "El bot"));
        if (otra) { x.hoja = VACIA(); x.no = []; x.listo = x.grite = false; setHoja(x.hoja); setSalidas([]); setNo([]); setListo(false); sonarLetra(); }
        if (otra || v.fase !== f.fase) {
            if (f.fase === "escribe") { setAnuncio(`Sale la letra ${f.letra}. Escribe.`); setTimeout(() => campos.current[0]?.focus({ preventScroll: true }), 60); }
            else if (f.fase === "basta") { setAnuncio(`${quien(f.basta)}: ¡Basta! Quedan ${BASTA_MS / 1000} segundos.`); sonarBasta(); }
            else if (f.fase === "revisa") { x.tRevisa = performance.now(); setAnuncio("Se terminó la ronda. Revisa las respuestas."); setTimeout(() => { papel.current?.focus({ preventScroll: true }); raiz.current?.scrollTo({ top: 0 }); }, 60); }
            else if (f.fase === "fin") { setAnuncio("Se terminó la partida."); sonarFin(); }
        }
        setVista({ f, yo });
    }, [x]);

    // ——— Quien lleva la partida ———
    const difundir = useCallback(() => {
        const p = x.p; if (!p) return; const seVen = p.fase === "revisa" || p.fase === "fin"; x.tFoto = performance.now();
        const f: Foto = { n: ++x.n, vez: x.vez, fase: p.fase, queda: p.queda, ritmo: p.ritmo, ronda: p.ronda, rondas: p.rondas, letra: p.letra, gente: p.gente, puntos: p.puntos, gano: p.gano, nombres: [...x.nombres], basta: p.basta, llenas: p.gente.map((g) => x.llenas[g]!), hojas: p.hojas.map((h) => (h && !seVen ? [] : h)), objeta: p.objeta, listos: p.listos };
        x.sala?.enviar(empacar(f)); mostrar(f);
    }, [mostrar, x]);
    const poner = useCallback((p: Partida) => {
        const v = x.p; x.p = p; if (!v || v.ronda !== p.ronda) { x.llenas.fill(0); x.plan = x.sala || x.practica ? null : planear(p.letra, p.ritmo, azar); }
        if (!v || v.fase !== p.fase || v.ronda !== p.ronda || v.hojas !== p.hojas || v.objeta !== p.objeta || v.listos !== p.listos || v.gente !== p.gente) difundir();
    }, [difundir, x]);
    const partir = useCallback((r: Ritmo) => {
        const s = x.sala; if (s && (s.yo !== 0 || s.estan.size < 2)) return; despertar(); x.vez++; x.p = null; x.practica = false; setPractica(false); x.ausentes.clear(); x.antes = performance.now(); if (!s) x.yo = 0;
        poner(empezar(s ? [...s.estan].sort((a, b) => a - b).slice(0, MAX) : [0, 1], r, azar)); crecer();
    }, [crecer, poner, x]);
    const practicar = () => {
        despertar(); x.vez++; x.yo = 0; x.p = null; x.practica = true; setPractica(true); x.antes = performance.now();
        poner({ ...empezar([0, 1], "normal", azar, 1), fase: "escribe", letra: PRACTICA.letra, queda: 1 }); x.hoja = [...PRACTICA.mia]; setHoja(x.hoja); crecer(); setTimeout(() => campos.current[2]?.focus({ preventScroll: true }), 80);
    };

    // ——— Lo que hace quien juega ———
    const escribir = (c: number, t: string) => { if (!t.trim()) setSalidas((s) => s.filter((v) => v !== c)); x.hoja = x.hoja.map((w, i) => (i === c ? limpiar(t) : w)); setHoja(x.hoja); };
    const basta = () => {
        const f = x.f; if (!f || f.fase !== "escribe" || !completa(x.hoja, f.letra)) return; despertar(); x.grite = true; x.tRepite = 0;
        if (x.practica) { poner(entregar(entregar({ ...gritar(x.p!, 0), fase: "recoge" }, 1, PRACTICA.bot), 0, x.hoja)); return; }
        if (x.p) poner(gritar(x.p, x.yo));
    };
    const mandarOpinion = () => { x.tRepite = 0; if (x.p) poner(opinar(x.p, x.sala ? x.yo : 1, x.no, x.sala ? x.listo : true)); };
    /** Decir que una respuesta no vale, o arrepentirse. Contra el bot, cada quien juzga las suyas. */
    const juzgar = (n: number) => { despertar(); x.no = x.no.includes(n) ? x.no.filter((v) => v !== n) : [...x.no, n]; setNo(x.no); sonarSaca(); mandarOpinion(); };
    const terminar = () => {
        // El botón aparece donde estaba ¡Basta!: un toque que venía de antes no se salta la revisión.
        if (performance.now() - x.tRevisa < 700) return;
        if (x.practica) { guardar({ practico: true }); partir(ritmo); return; }
        x.listo = true; setListo(true); if (!x.sala && x.p) { poner(opinar(opinar(x.p, 1, x.no, true), 0, [], true)); return; } mandarOpinion();
    };

    // ——— Por enlace ———
    const hola = useCallback(() => { x.tHola = performance.now(); if (x.yo > 0) x.sala?.enviar(empacarHola(x.nombre)); }, [x]);
    const salir = useCallback(() => {
        x.sala?.cerrar(); Object.assign(x, { sala: null, p: null, f: null, yo: 0, vez: 0, n: 0, practica: false, plan: null, nombres: Array<string>(MAX).fill("") }); x.ausentes.clear(); setRed(null); setVista(null); setPractica(false); setNombres([]);
        if (location.search.includes("sala=")) history.replaceState(history.state, "", location.pathname);
    }, [x]);
    const entrar = useCallback((cod: string, crear: boolean) => {
        salir(); despertar(); x.yo = crear ? 0 : -1;
        x.sala = abrirSala({ juego: JUEGO, codigo: cod, crear, max: MAX, oyente: {
            alCambiar() { const s = x.sala; if (!s) return; if (s.yo >= 0) x.yo = s.yo; if (x.yo === 0) x.nombres[0] = x.nombre; setRed({ estado: s.estado, yo: s.yo, estan: [...s.estan].sort((a, b) => a - b) }); hola(); x.tFoto = 0; },
            alMensaje(de, t) {
                if (x.yo !== 0) { const f = de === 0 ? desempacar(t) : null; if (!f || f.vez < x.vez || (f.vez === x.vez && f.n <= x.n)) return; const nueva = f.vez !== x.vez; x.vez = f.vez; x.n = f.n; x.antes = performance.now(); mostrar(f); if (nueva) crecer(); return; }
                const n = desempacarHola(t); if (n !== null) { if (x.nombres[de] !== n) { x.nombres[de] = n; setNombres([...x.nombres]); if (x.p) difundir(); } return; }
                const p = x.p; if (!p) return; const suya = (m: { vez: number; ronda: number } | null) => !!m && m.vez === x.vez && m.ronda === p.ronda;
                const v = desempacarVoy(t); if (v) { if (suya(v)) { x.llenas[de] = v.llenas; if (v.basta && v.llenas === CASILLAS) poner(gritar(p, de)); } return; }
                const h = desempacarHoja(t); if (h) { if (suya(h)) poner(entregar(p, de, h.hoja, [...(x.sala?.estan ?? [])])); return; }
                const o = desempacarOpino(t); if (o && suya(o)) { const i = p.gente.indexOf(de); if (i >= 0 && (p.objeta[i]!.join() !== [...o.no].sort((a, b) => a - b).join() || p.listos.includes(de) !== o.listo)) poner(opinar(p, de, o.no, o.listo)); }
            },
        } });
        setCodigo(cod); setRed({ estado: "conectando", yo: crear ? 0 : -1, estan: crear ? [0] : [] }); history.replaceState(history.state, "", `${location.pathname}?sala=${cod}`);
    }, [crecer, difundir, hola, mostrar, poner, salir, x]);
    useEffect(() => () => { x.sala?.cerrar(); }, [x]);

    // ——— El reloj, y repetir lo que pudo perderse ———
    const anda = !!red || !!vista;
    useEffect(() => {
        if (!anda) return;
        const id = setInterval(() => {
            const t = performance.now(), s = x.sala, dt = t - x.antes, f = x.f; x.antes = t; if (x.practica) return;
            if (x.p) {
                let p = x.p; const mio = x.hoja.filter((w) => empieza(w, p.letra)).length; x.llenas[x.yo] = mio;
                if (s) {
                    const estan = [0, ...[...new Set([...p.gente, ...s.estan])].filter((g) => { if (g === 0 || g >= MAX) return false; if (s.estan.has(g)) { x.ausentes.delete(g); return true; } const d = x.ausentes.get(g) ?? t; x.ausentes.set(g, d); return t - d < AUSENTE_MS; })];
                    p = sumarse(pasar(p, dt, azar, estan), estan); if (p.fase === "recoge") p = entregar(p, 0, x.hoja, estan);
                } else {
                    // Contra el bot nadie apura la revisión: esa parte no tiene reloj.
                    p = pasar(p, p.fase === "revisa" ? 0 : dt, azar); const plan = x.plan;
                    if (plan && x.p.ronda === p.ronda) {
                        if (p.fase === "escribe") x.va = p.ritmo - p.queda; const lleva = x.va + (p.basta < 0 ? 0 : p.fase === "basta" ? BASTA_MS - p.queda : BASTA_MS);
                        x.llenas[1] = hasta(plan, lleva).filter(Boolean).length; if (p.fase === "escribe" && termino(plan, x.va)) p = gritar(p, 1);
                        if (p.fase === "recoge") p = entregar(entregar(p, 1, hasta(plan, lleva)), 0, x.hoja);
                    }
                }
                poner(p); if (t - x.tFoto > 420) difundir();
            } else if (s && x.yo > 0) {
                if (!f || f.nombres[x.yo] !== x.nombre) { if (t - x.tHola > 1500) hola(); }
                if (!f) return; if (f.fase !== "fin") f.queda = Math.max(1, f.queda - dt);
                if (t - x.tRepite > 350) {
                    x.tRepite = t; const i = f.gente.indexOf(x.yo); if (i < 0) return;
                    if (f.fase === "escribe" || f.fase === "basta") s.enviar(empacarVoy(x.vez, f.ronda, x.hoja.filter((w) => empieza(w, f.letra)).length, x.grite));
                    else if (f.fase === "recoge" && !f.hojas[i]) s.enviar(empacarHoja(x.vez, f.ronda, x.hoja));
                    else if (f.fase === "revisa") s.enviar(empacarOpino(x.vez, f.ronda, x.no, x.listo));
                }
            }
            const g = x.f; if (!g) return; const seg = g.fase === "fin" ? 0 : Math.ceil((x.p?.queda ?? g.queda) / 1000);
            if (g.fase === "sortea") setGira(x.quieto ? "" : LETRAS[Math.floor(azar() * LETRAS.length)]!);
            if (seg !== x.seg) { x.seg = seg; setSegundos(seg); if ((g.fase === "escribe" || g.fase === "basta") && seg <= 8 && seg > 0) sonarTic(); }
        }, 90);
        return () => clearInterval(id);
    }, [anda, difundir, hola, poner, x]);

    useEffect(() => {
        setTactil(matchMedia("(pointer: coarse)").matches); x.quieto = matchMedia("(prefers-reduced-motion: reduce)").matches; const g = leerEstado((almacen.current = almacenSeguro()), JUEGO, esAjustes) ?? DE_FABRICA; x.nombre = g.nombre;
        const c = location.search.includes("sala=") ? leerCodigo(location.search) : null; setAjustes(c ? { ...g, modo: "enlace" } : g); if (c) { setCodigo(c); setInvitado(true); }
    }, [x]);
    const llamarse = (t: string) => { const n = limpiarNombre(t); x.nombre = n.trim(); if (x.yo === 0) x.nombres[0] = x.nombre; guardar({ nombre: n }); };
    const compartir = useCompartirSala(JUEGO, "Bachillerato", "Te invito a jugar Bachillerato: sale una letra y hay que llenar seis casillas.", codigo, tactil);

    // ——— Lo que se ve ———
    const f = vista?.f ?? null, yo = vista?.yo ?? 0, puesto = f ? f.gente.indexOf(yo) : -1, juega = puesto >= 0, escribiendo = !!f && juega && (f.fase === "escribe" || f.fase === "basta"), revisa = !!f && f.fase === "revisa", fin = !!f && f.fase === "fin";
    const quien = (q: number) => (q === yo ? "Tú" : f?.nombres[q] || (enlace ? `Persona ${q + 1}` : "El bot")), sinDueno = enlace && red?.estado === "lista" && yo > 0 && !!f && !fin && !red.estan.includes(0), gana = fin ? ganadores(f) : [];
    const llenas = f ? hoja.filter((w) => empieza(w, f.letra)).length : 0, puede = !!f && f.fase === "escribe" && llenas === CASILLAS, jugando = !!f && !fin, tiempo = f && !practica && (f.fase === "escribe" || f.fase === "basta" || (revisa && enlace)) ? segundos : null, apura = tiempo !== null && tiempo <= 8 && !revisa;
    const vale = f && revisa ? valores({ ...f, salieron: "" }) : null;
    const estado = !f ? (enlace ? (red?.estado === "lista" ? (red.estan.length > 1 ? "Ya pueden empezar" : "Falta gente") : "De dos a ocho personas") : "Una letra, seis casillas")
        : sinDueno ? "Quien creó la sala perdió la conexión" : fin ? (gana.includes(yo) ? (gana.length > 1 ? "Empate" : "Ganaste") : gana.length ? `${gana.length > 1 ? "Ganan" : "Gana"} ${gana.map((g) => (enlace ? quien(g) : "el bot")).join(" y ")}` : "Nadie sumó puntos")
        : practica ? (revisa ? "Así se cuentan los puntos" : "Una de práctica, sin reloj") : !juega ? "Entrando a la partida" : f.fase === "sortea" ? "Va saliendo la letra" : f.fase === "escribe" ? `Todo con ${f.letra}` : f.fase === "basta" ? (f.basta === yo ? "¡Basta! Espera a los demás" : `${quien(f.basta)}: ¡Basta!`) : f.fase === "recoge" ? "Juntando las hojas" : "¿Valen todas?";
    const pasarA = (c: number) => { const sig = [...CATEGORIAS.keys()].map((k) => (c + 1 + k) % CASILLAS).find((k) => !empieza(x.hoja[k]!, f?.letra ?? "")); if (sig === undefined) boton.current?.focus(); else campos.current[sig]?.focus(); };

    let encima: ReactNode = null;
    if (enlace && (!f || red?.estado !== "lista")) encima = <Previa estado={red?.estado ?? null} invitado={invitado ? codigo : null} yo={red?.yo ?? 0} estan={red?.estan ?? []} max={MAX} todosContraTodos nombres={f?.nombres ?? nombres} alEntrar={entrar} alCompartir={compartir.compartir} copiado={compartir.copiado} alEmpezar={() => partir(ritmo)} />;
    else if (!f) encima = <div className="bc-inicio"><p>Sale una letra. Llena las seis casillas antes que el bot y aprieta ¡Basta!</p><div>{ajustes.practico ? <><button type="button" className="boton lleno" onClick={() => partir(ritmo)}>Empezar</button><button type="button" className="boton" onClick={practicar}>Practicar</button></> : <><button type="button" className="boton lleno" onClick={practicar}>Aprender jugando</button><button type="button" className="boton" onClick={() => partir(ritmo)}>Ya sé jugar</button></>}</div></div>;
    else if (fin) encima = <div className="bc-inicio"><p>{estado}</p>{yo === 0 ? <div><button type="button" className="boton lleno" onClick={() => partir(ritmo)}>Jugar otra</button>{enlace ? null : <button type="button" className="boton" onClick={() => { salir(); guardar({ modo: "enlace" }); }}>Invitar a alguien</button>}</div> : <p className="bc-chico">Quien creó la sala puede empezar otra.</p>}</div>;

    return (
        <div ref={raiz} className="pt bc" data-ventana={enVentana || undefined} data-fase={f?.fase}>
            <BarraJuego nombre="Bachillerato" llena={llena} alSalir={achicar} />
            <div className="pt-cuerpo">
                <div className="pt-tablero">
                    <div className="bc-cinta">
                        {f ? <b className="bc-letra" data-gira={f.fase === "sortea" || undefined} aria-label={f.fase !== "sortea" ? `Letra ${f.letra}` : undefined}>{f.fase === "sortea" ? (f.queda > SORTEA_MS * 0.25 && segundos > 0 ? gira : f.letra) : f.letra}</b> : null}
                        <p className="bc-guia">{practica ? (revisa ? "Repetida vale 5. Si nadie más la puso, vale 10." : "Con la M faltan tres. Llénalas y aprieta ¡Basta!") : !f ? "Son cinco letras. Si nadie más puso tu palabra, vale 10; repetida, 5." : fin ? "Se acabaron las rondas" : revisa ? (enlace ? "Toca la que no valga. Cae si lo dice más de la mitad." : "Toca una tuya si crees que no vale.") : f.fase === "basta" ? "Últimos segundos" : f.fase === "escribe" ? "Con seis llenas puedes gritar ¡Basta!" : ""}</p>
                        <output className="bc-reloj" data-apura={apura || undefined} aria-label={tiempo === null ? "Sin tiempo corriendo" : `Quedan ${tiempo} segundos`}>{tiempo ?? ""}</output>
                        <i className="bc-barra" data-apura={apura || undefined} style={{ "--queda": tiempo === null || revisa || !f ? 0 : Math.min(1, (tiempo * 1000) / (f.fase === "basta" ? BASTA_MS : f.ritmo)) } as CSSProperties} />
                    </div>
                    <div ref={papel} className="bc-hoja" tabIndex={-1} data-revisa={!!vale || undefined}>
                        {vale && f ? <div className="bc-revision">{CATEGORIAS.map((k, c) => (
                            <div key={k.id} role="group" aria-label={`${k.nombre} con ${f.letra}`}><h3>{k.nombre}</h3><ul>{f.gente.map((g, i) => {
                                const t = f.hojas[i]?.[c] ?? "", n = casilla(g, c), bien = empieza(t, f.letra), saca = no.includes(n), puedeJuzgar = revisa && bien && (enlace ? g !== yo && juega : g === yo && !practica), votos = f.objeta.filter((o) => o.includes(n)).length, rara = !enlace && g === yo && bien && !conocida(k.id, t);
                                const dentro = <><span className="bc-de">{quien(g)}</span><span className="bc-dijo" data-cae={(bien && vale[i]![c] === 0) || undefined}>{t || "nada"}</span><span className="bc-vale" data-v={vale[i]![c]}>{vale[i]![c]}</span></>;
                                return <li key={g}>{puedeJuzgar ? <button type="button" aria-pressed={saca} aria-label={`${t}, de ${quien(g)}: ${vale[i]![c]} puntos. ${saca ? "Dijiste que no vale" : "Decir que no vale"}`} onClick={() => juzgar(n)}>{dentro}</button> : <div>{dentro}</div>}{revisa && enlace && votos > 0 ? <small>{votos === 1 ? "Una persona dice que no vale" : `${votos} dicen que no vale`}</small> : revisa && rara ? <small>{saca ? "La sacaste" : "No la conozco. Si no vale, tócala"}</small> : revisa && t && !bien ? <small>No parte con {f.letra}</small> : null}</li>;
                            })}</ul></div>
                        ))}</div> : <div className="bc-casillas">{CATEGORIAS.map((k, c) => {
                            const t = hoja[c]!, bien = !!f && empieza(t, f.letra), mal = escribiendo && !!t.trim() && !bien && salidas.includes(c);
                            return <div key={k.id} className="bc-casilla" data-bien={(escribiendo && bien) || undefined} data-mal={mal || undefined}>
                                <label htmlFor={`bc-${k.id}`}>{k.nombre}</label>
                                <input id={`bc-${k.id}`} ref={(e) => { campos.current[c] = e; }} type="text" value={t} readOnly={!escribiendo} onChange={(e) => escribir(c, e.target.value)} onBlur={() => { if (x.hoja[c]!.trim()) setSalidas((s) => (s.includes(c) ? s : [...s, c])); }}
                                    onKeyDown={(e) => { if (e.key !== "Enter" || e.nativeEvent.isComposing || e.keyCode === 229) return; e.preventDefault(); pasarA(c); }} aria-invalid={mal} aria-describedby={`bc-${k.id}-nota`} autoComplete="off" autoCapitalize="none" spellCheck={false} enterKeyHint="next" />
                                <small id={`bc-${k.id}-nota`}>{mal ? (empieza(`${t}xx`, f!.letra) ? "Falta la palabra" : `Debe partir con ${f!.letra}`) : k.pista}</small>
                            </div>;
                        })}</div>}
                        {encima ? <div className="pt-encima bc-encima">{encima}</div> : null}
                    </div>
                    <div className="bc-mando">
                        {revisa ? (!juega ? null : <button key="sigue" type="button" className="boton lleno" disabled={listo} onClick={terminar}>{practica ? "Ahora con reloj" : listo ? "Esperando a los demás" : f!.ronda >= f!.rondas ? "Ver quién ganó" : "Siguiente letra"}</button>)
                            : jugando ? <button key="basta" ref={boton} type="button" className="boton lleno bc-basta" aria-disabled={!puede} onClick={() => (puede ? basta() : pasarA(CASILLAS - 1))}>¡Basta!<span>{llenas} de {CASILLAS}</span></button> : null}
                    </div>
                </div>
                <div className="pt-panel">
                    <p className="pt-estado">{estado}</p>
                    <p className="pt-anuncio" aria-live="polite" aria-atomic="true">{anuncio}</p>
                    {f && !practica ? <ol className="bc-gente" aria-label="Puntos">{f.gente.map((g, i) => ({ g, puntos: f.puntos[i]!, gano: f.gano[i]!, llenas: f.llenas[i]! })).sort((a, b) => b.puntos - a.puntos || a.g - b.g).map(({ g, puntos, gano, llenas: van }) => (
                        <li key={g} data-yo={g === yo || undefined} data-fue={(enlace && red && !red.estan.includes(g)) || undefined}><b>{quien(g)}</b><span>{enlace && red && !red.estan.includes(g) ? "se fue" : revisa ? `+${gano}${enlace && f.listos.includes(g) ? ", listo" : ""}` : f.fase === "escribe" || f.fase === "basta" ? `${g === yo ? llenas : van} de ${CASILLAS}` : ""}</span><output>{puntos}</output></li>
                    ))}</ol> : null}
                    {f && !fin && !practica ? <p className="pt-nota">Letra {f.ronda} de {f.rondas}. Sola vale 10; repetida, 5.</p> : null}
                    <div className="pt-botones">{practica ? revisa ? null : <button type="button" className="boton" onClick={() => { guardar({ practico: true }); partir(ritmo); }}>Saltar la práctica</button> : jugando && !enlace ? <button type="button" className="boton" onClick={() => { salir(); }}>Terminar</button> : null}<BotonAgrandar llena={llena} enVentana={enVentana} alEntrar={agrandar} /></div>
                    {jugando || (enlace && (red?.yo ?? 0) > 0) ? null : <Segmentos nombre="Tiempo para escribir" opciones={PASOS} valor={ritmo} alCambiar={(r) => guardar({ ritmo: r })} />}
                    {enlace && !jugando ? <label className="bc-nombre">Cómo te llamas en la sala<input type="text" value={ajustes.nombre} onChange={(e) => llamarse(e.target.value)} maxLength={12} autoComplete="off" spellCheck={false} placeholder="Opcional" /></label> : null}
                    {jugando ? null : <Segmentos nombre="Cómo jugar" opciones={MODOS} valor={modo} alCambiar={(m) => { salir(); guardar({ modo: m }); }} />}
                    {enlace ? <Invitacion yo={red?.yo ?? 0} estan={red?.estan ?? []} max={MAX} todosContraTodos nombres={f?.nombres ?? nombres} sinPuestos={!!f} compartir={compartir} tactil={tactil} estado={red?.estado ?? null} codigo={codigo} visita={(red?.yo ?? 0) > 0} invitado={invitado} alEntrar={entrar} alSalir={salir} nota="Las respuestas las ven todos al revisar. Al salir no queda nada guardado.">{null}</Invitacion> : null}
                </div>
            </div>
        </div>
    );
}
