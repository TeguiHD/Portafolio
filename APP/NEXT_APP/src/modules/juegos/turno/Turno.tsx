"use client";

import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import Link from "next/link";
import { sinMovimiento } from "@/lib/movimiento";
import { medida, modesto } from "@/modules/esquina/equipo";
import { almacenSeguro, guardarEstado, leerEstado, type Almacen } from "../comun/marcador";
import { BarraJuego, BotonAgrandar, useInmersion } from "../comun/inmersion";
import type { PropsEscena } from "../registro";
import { CASOS, GRUPOS, juzgar, type Caso, type Grupo } from "./casos";
import { completar, correr, indicador, tab, type Linea } from "./consola";
import { GUIAS } from "./guia";
import { Guia } from "./Guia";
import { crearMundo, DISCO_MB, DOMINIO, usado, vista, type IdCaso, type Mundo, type Vista } from "./mundo";
import type { EstadoSala, Sala } from "./sala";
import "../comun/partida.css";
import "./turno.css";

/**
 * Turno de noche: ocho llamados, un servidor inventado y una consola. Con guía se elige qué hacer y se explica cada comando;
 * por cuenta propia se escriben, con pistas. Lo que se escribe no sale de la página.
 */
interface Marca { s: number; c: number; p: number; /** Se resolvió con la guía. */ g?: 1 }
interface Guardado { v: 1; casos: Partial<Record<IdCaso, Marca>>; /** Prefiere escribir los comandos. */ libre?: boolean }
const esGuardado = (x: unknown): x is Guardado => { const g = x as Guardado | null; return !!g && g.v === 1 && !!g.casos && Object.values(g.casos).every((m) => !!m && [m.s, m.c, m.p].every(Number.isFinite)); };
interface Renglon extends Linea { id: number; orden?: string }
type Fase = "inicio" | "caso" | "bien" | "mal";
const minutos = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`, plural = (n: number, u: string, v: string) => `${n} ${n === 1 ? u : v}`;

/** El navegador de quien llama. */
const PANTALLA: Record<Vista, { t: string; d: string }> = {
    ok: { t: "Aula virtual", d: "" }, "500": { t: "Error al conectar con la base de datos", d: "Código 500" }, "403": { t: "403 Prohibido", d: "No tienes permiso para ver esta página." },
    seguro: { t: "La conexión no es privada", d: "Es posible que alguien intente robar tu información. NET::ERR_CERT_DATE_INVALID" }, lento: { t: "Cargando…", d: "Van 58 segundos." }, caido: { t: "No se puede acceder a este sitio", d: "La conexión fue rechazada." },
    "404": { t: "Guía de Historia", d: "El archivo no se encuentra." }, cerrada: { t: "La entrega ya cerró", d: "Cerraba a las 23:00." }, hoja: { t: "«Sigo aquí»", d: "Hoja 41. Enviada a las 03:00." },
};
/** Lo que se ve cuando ya está bien, en los casos que no son del sitio entero. */
const BIEN: Partial<Record<IdCaso, { t: string; d: string }>> = { borrado: { t: "Guía de Historia", d: "historia-prueba.pdf, 2 MB. Disponible para mañana a las 08:00." }, reloj: { t: "La entrega está abierta", d: "Cierra a las 23:00." }, fantasma: { t: "Sin trabajos pendientes", d: "La última hoja salió esta noche a las 03:00." } };
function LoQueVe({ m, listo }: { m: Mundo; listo: boolean }) {
    const v = vista(m), p = (v === "ok" && BIEN[m.caso]) || PANTALLA[v], impresora = m.caso === "fantasma" && v !== "caido";
    return (
        <div className="tn-web" data-vista={v}>
            <p className="tn-url"><svg viewBox="0 0 16 16" aria-hidden="true"><path d={v === "seguro" ? "M8 1.5 15 14H1ZM8 6v4M8 12v.2" : impresora ? "M4 6V2h8v4M4 12H2V6h12v6h-2M4 9.5h8V14H4z" : "M4 7V5a4 4 0 0 1 8 0v2M3 7h10v7H3z"} /></svg><span>{impresora ? "Impresora de la biblioteca" : DOMINIO}</span></p>
            <div key={v} className="tn-pagina" role="status"><b>{p.t}</b>{p.d && <span>{p.d}</span>}
                {v === "ok" && !BIEN[m.caso] && <ul>{["Física, 3.º medio", "Historia, 1.º medio", "Taller de música"].map((c) => <li key={c}>{c}</li>)}</ul>}
                {v === "ok" && m.caso === "cron" && <span className="tn-cola" data-bien={!m.cola || undefined}>{m.cola ? `${m.cola.toLocaleString("es-CL")} avisos sin enviar` : listo ? "Los avisos salieron" : "Los avisos están saliendo"}</span>}
            </div>
        </div>
    );
}

const GRUPO = Object.keys(GRUPOS) as Grupo[];
/** Cómo va la guía: en qué paso, qué opciones ya se probaron y si el comando de este paso ya corrió. */
interface Guiado { paso: number; malas: number[]; hecho: boolean }
/** Sin guía vale más que con guía, después con menos pistas y después en menos tiempo. */
const mejor = (a: Marca, b?: Marca) => !b || (a.g ?? 0) - (b.g ?? 0) || a.p - b.p || a.s - b.s;
const resuelto = (q: Marca) => (q.g ? "Resuelto con guía" : `Resuelto en ${minutos(q.s)}`);

export function Turno({ enVentana }: PropsEscena) {
    const [fase, setFase] = useState<Fase>("inicio"), [cual, setCual] = useState(0), [renglones, setRenglones] = useState<Renglon[]>([]), [texto, setTexto] = useState(""), [pistas, setPistas] = useState(0), [falta, setFalta] = useState(""), [marca, setMarca] = useState<Marca | null>(null), [hechos, setHechos] = useState<Guardado["casos"]>({}), [libre, setLibre] = useState(false), [guiado, setGuiado] = useState<Guiado | null>(null);
    const [mundo, setMundo] = useState<Mundo>(() => crearMundo("cron")), [, redibuja] = useState(0), [ayudas, setAyudas] = useState<string[]>([]);
    const raiz = useRef<HTMLDivElement>(null), rollo = useRef<HTMLDivElement>(null), campo = useRef<HTMLInputElement>(null), lienzo = useRef<HTMLCanvasElement>(null), almacen = useRef<Almacen | null>(null), sala = useRef<Sala | null>(null), num = useRef(0), desde = useRef(0), cuenta = useRef(0), vuelta = useRef(-1), titulo = useRef<HTMLHeadingElement>(null);
    const luces = useRef<EstadoSala>({ vista: "ok", bien: true, disco: 0.5, hora: 22 * 60, teclea: 0 }), idCampo = useId(), { llena, entrar, salir, crecer } = useInmersion(raiz, enVentana), caso: Caso = CASOS[cual];

    useEffect(() => { almacen.current = almacenSeguro(); const g = leerEstado(almacen.current, "turno-de-noche", esGuardado), id = requestAnimationFrame(() => { if (g) { setHechos(g.casos); setLibre(!!g.libre); } }); return () => cancelAnimationFrame(id); }, []);
    // La sala 3D llega después: el juego funciona igual sin ella.
    useEffect(() => {
        const l = lienzo.current; if (!l) return; let vivo = true; const limpiar: (() => void)[] = [];
        const id = setTimeout(async () => {
            const { crearSala } = await import("./sala"); if (!vivo) return; let s: Sala; try { s = crearSala(l, luces.current, { modesto: modesto(), anima: () => !sinMovimiento() }); } catch { l.parentElement?.setAttribute("data-sin3d", ""); return; }
            sala.current = s; const medir = () => { const { ancho, alto, dpr } = medida(l); s.medir(ancho, alto, dpr); }; medir(); l.dataset.vivo = ""; let cerca = true;
            const tam = new ResizeObserver(medir), ojo = new IntersectionObserver((es) => { cerca = es[es.length - 1].isIntersecting; s.ve(cerca && !document.hidden); }), oculto = () => s.ve(cerca && !document.hidden); tam.observe(l); ojo.observe(l); document.addEventListener("visibilitychange", oculto); limpiar.push(() => { tam.disconnect(); ojo.disconnect(); document.removeEventListener("visibilitychange", oculto); s.cerrar(); sala.current = null; });
        }, 80);
        return () => { vivo = false; clearTimeout(id); for (const f of limpiar) f(); };
    }, []);
    const alumbra = useCallback((m: Mundo) => { Object.assign(luces.current, { vista: vista(m), bien: juzgar(m).listo, disco: Math.min(1, usado(m) / DISCO_MB), hora: m.hora }); sala.current?.cambia(); }, []);
    useEffect(() => { const r = rollo.current; if (r) r.scrollTop = r.scrollHeight; }, [renglones, fase]);

    const agrega = (ls: (Linea & { orden?: string })[], limpia = false) => setRenglones((v) => [...(limpia ? [] : v), ...ls.map((l) => ({ ...l, id: num.current++ }))].slice(-300));
    const guarda = (casos: Guardado["casos"], l: boolean) => guardarEstado<Guardado>(almacen.current, "turno-de-noche", { v: 1, casos, ...(l ? { libre: true } : {}) });
    const elegirModo = (l: boolean) => { setLibre(l); guarda(hechos, l); };
    function abrir(i: number, sinGuia = libre) {
        const c = CASOS[i], m = crearMundo(c.id); setCual(i); setMundo(m); setFase("caso"); setTexto(""); setPistas(0); setFalta(""); setMarca(null); setGuiado(sinGuia ? null : { paso: 0, malas: [], hecho: false }); desde.current = performance.now(); cuenta.current = 0; vuelta.current = -1; setAyudas(completar(m, "")); alumbra(m);
        agrega([{ t: "Conectando a aula-01 por SSH…", tono: "suave" }, { t: "Clave pública aceptada. Último ingreso: ayer a las 23:58.", tono: "suave" }, ...(sinGuia ? [{ t: "Escribe «ayuda» si necesitas recordar un comando.", tono: "suave" as const }] : [])], true); crecer(); if (sinGuia && matchMedia("(pointer: fine)").matches) requestAnimationFrame(() => campo.current?.focus({ preventScroll: true }));
    }
    /** Corre un comando y muestra lo que contesta. Devuelve si con eso quedó resuelto. */
    function ejecuta(orden: string): boolean {
        const antes = indicador(mundo), s = correr(mundo, orden); vuelta.current = -1; setTexto(""); if (orden.trim()) cuenta.current++;
        if (s.sale) { setFase("inicio"); return false; } agrega([...(s.limpia ? [] : [{ t: antes, orden }]), ...s.lineas], s.limpia); const j = juzgar(mundo); setFalta(j.falta); alumbra(mundo); setAyudas(completar(mundo, "")); redibuja((n) => n + 1);
        if (mundo.dano) { setFase("mal"); enfocaTitulo(); } return j.listo;
    }
    const enfocaTitulo = () => requestAnimationFrame(() => titulo.current?.focus({ preventScroll: true }));
    function termina(conGuia: boolean) {
        const q: Marca = { s: Math.round((performance.now() - desde.current) / 1000), c: cuenta.current, p: pistas, ...(conGuia ? { g: 1 } : {}) }, previa = hechos[caso.id], m = mejor(q, previa), casos = { ...hechos, [caso.id]: m === true || (m as number) < 0 ? q : previa };
        setMarca(q); setHechos(casos); guarda(casos, libre); setFase("bien"); enfocaTitulo();
    }
    function manda(orden: string) { if (fase === "caso" && ejecuta(orden)) termina(false); }
    function elige(k: number) {
        if (!guiado || guiado.hecho || fase !== "caso") return; const o = GUIAS[caso.id][guiado.paso].opciones[k];
        if (!o.orden) { setGuiado({ ...guiado, malas: [...new Set([...guiado.malas, k])] }); return; }
        luces.current.teclea = 1; ejecuta(o.orden); setGuiado({ ...guiado, hecho: true });
    }
    const sigue = () => { if (!guiado) return; if (guiado.paso + 1 < GUIAS[caso.id].length) setGuiado({ paso: guiado.paso + 1, malas: [], hecho: false }); else termina(true); };
    const escribe = (t: string) => { setTexto(t); setAyudas(completar(mundo, t)); luces.current.teclea = 1; };
    const enviar = (e: FormEvent) => { e.preventDefault(); manda(texto); };
    const tecla = (e: KeyboardEvent<HTMLInputElement>) => {
        // Tab completa solo si hay algo escrito que completar: si no, sigue sirviendo para salir del campo.
        if (e.key === "Tab" && !e.shiftKey && texto) { const t = tab(mundo, texto); if (t !== texto || completar(mundo, texto).length > 1) { e.preventDefault(); escribe(t); } }
        else if (e.key === "ArrowUp" || e.key === "ArrowDown") { const h = mundo.historial; if (!h.length) return; e.preventDefault(); vuelta.current = Math.max(-1, Math.min(h.length - 1, vuelta.current + (e.key === "ArrowUp" ? 1 : -1))); escribe(vuelta.current < 0 ? "" : h[h.length - 1 - vuelta.current]); }
        else if (e.key === "l" && e.ctrlKey) { e.preventDefault(); agrega([], true); } else if (e.key === "c" && e.ctrlKey && !getSelection()?.toString() && e.currentTarget.selectionStart === e.currentTarget.selectionEnd) { e.preventDefault(); agrega([{ t: indicador(mundo), orden: `${texto}^C` }]); escribe(""); }
    };
    const total = Object.keys(hechos).length, faltan = CASOS.length - total, siguiente = CASOS.findIndex((c, i) => i !== cual && !hechos[c.id]), sugeridas = ayudas.slice(0, 12), corta = (s: string) => { const i = texto.replace(/\S*$/, "").length, r = s.slice(i).trim() || s.trim(); return /\/./.test(r) ? r.replace(/^.*\/(?=[^/]+\/?$)/, "") : r; };
    return (
        <div ref={raiz} className="pt tn" data-ventana={enVentana || undefined} data-fase={fase} data-caso={fase === "inicio" ? undefined : caso.id} data-guia={(guiado && fase === "caso") || undefined}>
            <BarraJuego nombre="Turno de noche" llena={llena} alSalir={salir} />
            <div className="pt-cuerpo">
                <div className="pt-tablero">
                    <div className="tn-consola" onClick={() => { if (!getSelection()?.toString() && matchMedia("(pointer: fine)").matches) campo.current?.focus({ preventScroll: true }); }}>
                        {fase === "inicio" ? (
                            <div className="tn-inicio pt-encima">
                                <p>Un aula virtual vive en un servidor: un computador que está siempre encendido. Esta noche te toca cuidarlo, y cuando algo falla suena tu teléfono.</p>
                                <fieldset className="tn-modo"><legend className="pt-anuncio">Cómo quieres jugar</legend>
                                    {([[false, "Con guía", "Eliges qué hacer y se explica cada comando. No hace falta saber nada."], [true, "Por mi cuenta", "Escribes tú los comandos, con pistas si te atascas."]] as const).map(([v, n, d]) => <label key={n}><input type="radio" name={`${idCampo}-modo`} checked={libre === v} onChange={() => elegirModo(v)} /><span><b>{n}</b>{d}</span></label>)}
                                </fieldset>
                                {GRUPO.map((g) => <div key={g}><h3 aria-level={2}>{GRUPOS[g]}</h3><ol>{CASOS.map((c, i) => c.grupo === g && <li key={c.id}><button type="button" onClick={() => abrir(i)}><b>{c.nombre}</b><span>{hechos[c.id] ? resuelto(hechos[c.id]!) : c.llama}</span></button></li>)}</ol></div>)}
                                <button type="button" className="boton lleno" onClick={() => abrir(Math.max(0, CASOS.findIndex((c) => !hechos[c.id])))}>{total === 0 ? "Contestar el primero" : faltan ? "Contestar el siguiente" : "Empezar de nuevo"}</button>
                            </div>
                        ) : <>
                            <div ref={rollo} className="tn-rollo" role="log" aria-label="Consola" tabIndex={0}>
                                {renglones.map((r) => <p key={r.id} data-tono={r.tono}>{r.orden === undefined ? r.t || "\u00a0" : <><span>{r.t}</span> {r.orden}</>}</p>)}
                            </div>
                            {fase === "caso" && guiado && <Guia pasos={GUIAS[caso.id]} paso={guiado.paso} malas={guiado.malas} hecho={guiado.hecho} alElegir={elige} alSeguir={sigue} />}
                            {fase === "caso" && !guiado && <form className="tn-entrada" onSubmit={enviar}>
                                <label htmlFor={idCampo}><span className="tn-quien">soporte@aula-01:</span>{indicador(mundo).split(":")[1]}<span className="pt-anuncio"> Comando</span></label>
                                <input ref={campo} id={idCampo} value={texto} onChange={(e) => escribe(e.target.value)} onKeyDown={tecla} autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} enterKeyHint="send" maxLength={300} placeholder="Escribe un comando" />
                                <button type="submit" className="boton lleno" disabled={!texto.trim()}>Enviar</button>
                            </form>}
                            {fase === "caso" && !guiado && <div className="tn-ayudas" role="group" aria-label="Con qué puede seguir">
                                {sugeridas.map((s) => <button key={s} type="button" onClick={() => { escribe(s); }}>{corta(s)}</button>)}
                                {texto && <button type="button" className="tn-borra" onClick={() => escribe("")}>Borrar</button>}
                            </div>}
                        </>}
                    </div>
                </div>
                <div className="pt-panel">
                    <div className="tn-sala"><canvas ref={lienzo} aria-hidden="true" /></div>
                    {fase === "inicio" ? <p className="tn-nota">El servidor es inventado: no hay nada real que se pueda romper. Los comandos son los de verdad.</p> : <>
                        {fase === "caso" && <blockquote className="tn-llama"><b>{caso.llama}</b>{caso.dice}</blockquote>}
                        {fase !== "mal" && <LoQueVe m={mundo} listo={fase === "bien"} />}
                        {falta && fase === "caso" && !guiado && <p className="tn-falta" role="status">{falta}</p>}
                        {fase === "caso" && <div className="tn-pistas">
                            {!guiado && caso.pistas.slice(0, pistas).map((p) => <p key={p}>{p}</p>)}
                            <div className="pt-botones">{!guiado && pistas < 3 && <button type="button" className="boton" onClick={() => setPistas(pistas + 1)}>{pistas ? "Otra pista" : "Una pista"}</button>}{!guiado && <button type="button" className="boton" onClick={() => abrir(cual, false)}>Empezar con guía</button>}<button type="button" className="boton" onClick={() => setFase("inicio")}>Dejar el caso</button></div>
                        </div>}
                        {fase === "bien" && marca && <div className="tn-fin">
                            <h3 ref={titulo} tabIndex={-1}>{resuelto(marca)}</h3><p className="tn-cifras">{marca.g ? `En ${minutos(marca.s)}, con ${plural(marca.c, "comando", "comandos")}` : `${plural(marca.c, "comando", "comandos")} y ${marca.p ? plural(marca.p, "pista", "pistas") : "ninguna pista"}`}.</p>
                            <p>{caso.paso}</p><p><b>En un servidor de verdad.</b> {caso.deVerdad}</p>
                            {faltan === 0 && <p>Terminaste los ocho llamados. Si tienes un servidor o un aula que cuidar, <Link href="/servicios">esto es parte de lo que hago</Link>.</p>}
                            <div className="pt-botones">{siguiente >= 0 ? <button type="button" className="boton lleno" onClick={() => abrir(siguiente)}>Contestar el siguiente</button> : <button type="button" className="boton lleno" onClick={() => setFase("inicio")}>Ver el turno</button>}<button type="button" className="boton" onClick={() => abrir(cual, marca.g ? true : undefined)}>{marca.g ? "Repetirlo sin guía" : "Repetir este"}</button></div>
                        </div>}
                        {fase === "mal" && <div className="tn-fin">
                            <h3 ref={titulo} tabIndex={-1}>Esto no tenía vuelta</h3><p>{mundo.dano}</p><p>Aquí se arregla empezando de nuevo. En uno real, para esto existen los respaldos y la costumbre de mirar dos veces antes de un rm.</p>
                            <div className="pt-botones"><button type="button" className="boton lleno" onClick={() => abrir(cual)}>Empezar de nuevo</button><button type="button" className="boton" onClick={() => setFase("inicio")}>Volver al turno</button></div>
                        </div>}
                    </>}
                    <BotonAgrandar llena={llena} alEntrar={entrar} />
                </div>
            </div>
        </div>
    );
}
