"use client";

import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import Link from "next/link";
import { sinMovimiento } from "@/lib/movimiento";
import { medida, modesto } from "@/modules/esquina/equipo";
import { almacenSeguro, guardarEstado, leerEstado, type Almacen } from "../comun/marcador";
import { BarraJuego, BotonAgrandar, useInmersion } from "../comun/inmersion";
import type { PropsEscena } from "../registro";
import { CASOS, juzgar, type Caso } from "./casos";
import { completar, correr, indicador, tab, type Linea } from "./consola";
import { crearMundo, DISCO_MB, DOMINIO, usado, vista, type IdCaso, type Mundo, type Vista } from "./mundo";
import type { EstadoSala, Sala } from "./sala";
import "../comun/partida.css";
import "./turno.css";

/** Turno de noche: cinco llamados, un servidor inventado y una consola. Lo que se escribe no sale de la página. */
interface Marca { s: number; c: number; p: number }
interface Guardado { v: 1; casos: Partial<Record<IdCaso, Marca>> }
const esGuardado = (x: unknown): x is Guardado => { const g = x as Guardado | null; return !!g && g.v === 1 && !!g.casos && Object.values(g.casos).every((m) => !!m && [m.s, m.c, m.p].every(Number.isFinite)); };
interface Renglon extends Linea { id: number; orden?: string }
type Fase = "inicio" | "caso" | "bien" | "mal";
const minutos = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`, plural = (n: number, u: string, v: string) => `${n} ${n === 1 ? u : v}`;

/** El navegador de quien llama. */
const PANTALLA: Record<Vista, { t: string; d: string }> = {
    ok: { t: "Aula virtual", d: "" }, "500": { t: "Error al conectar con la base de datos", d: "Código 500" }, "403": { t: "403 Prohibido", d: "No tienes permiso para ver esta página." },
    seguro: { t: "La conexión no es privada", d: "Es posible que alguien intente robar tu información. NET::ERR_CERT_DATE_INVALID" }, lento: { t: "Cargando…", d: "Van 58 segundos." }, caido: { t: "No se puede acceder a este sitio", d: "La conexión fue rechazada." },
};
function LoQueVe({ m, listo }: { m: Mundo; listo: boolean }) {
    const v = vista(m), p = PANTALLA[v];
    return (
        <div className="tn-web" data-vista={v}>
            <p className="tn-url"><svg viewBox="0 0 16 16" aria-hidden="true"><path d={v === "seguro" ? "M8 1.5 15 14H1ZM8 6v4M8 12v.2" : "M4 7V5a4 4 0 0 1 8 0v2M3 7h10v7H3z"} /></svg><span>{DOMINIO}</span></p>
            <div key={v} className="tn-pagina" role="status"><b>{p.t}</b>{p.d && <span>{p.d}</span>}
                {v === "ok" && <ul>{["Física, 3.º medio", "Historia, 1.º medio", "Taller de música"].map((c) => <li key={c}>{c}</li>)}</ul>}
                {v === "ok" && m.caso === "cron" && <span className="tn-cola" data-bien={!m.cola || undefined}>{m.cola ? `${m.cola.toLocaleString("es-CL")} avisos sin enviar` : listo ? "Los avisos salieron" : "Los avisos están saliendo"}</span>}
            </div>
        </div>
    );
}

export function Turno({ enVentana }: PropsEscena) {
    const [fase, setFase] = useState<Fase>("inicio"), [cual, setCual] = useState(0), [renglones, setRenglones] = useState<Renglon[]>([]), [texto, setTexto] = useState(""), [pistas, setPistas] = useState(0), [falta, setFalta] = useState(""), [marca, setMarca] = useState<Marca | null>(null), [hechos, setHechos] = useState<Guardado["casos"]>({});
    const [mundo, setMundo] = useState<Mundo>(() => crearMundo("cron")), [, redibuja] = useState(0), [ayudas, setAyudas] = useState<string[]>([]);
    const raiz = useRef<HTMLDivElement>(null), rollo = useRef<HTMLDivElement>(null), campo = useRef<HTMLInputElement>(null), lienzo = useRef<HTMLCanvasElement>(null), almacen = useRef<Almacen | null>(null), sala = useRef<Sala | null>(null), num = useRef(0), desde = useRef(0), cuenta = useRef(0), vuelta = useRef(-1), titulo = useRef<HTMLHeadingElement>(null);
    const luces = useRef<EstadoSala>({ vista: "ok", bien: true, disco: 0.5, hora: 22 * 60, teclea: 0 }), idCampo = useId(), { llena, entrar, salir, crecer } = useInmersion(raiz, enVentana), caso: Caso = CASOS[cual];

    useEffect(() => { almacen.current = almacenSeguro(); const g = leerEstado(almacen.current, "turno-de-noche", esGuardado), id = requestAnimationFrame(() => { if (g) setHechos(g.casos); }); return () => cancelAnimationFrame(id); }, []);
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
    function abrir(i: number) {
        const c = CASOS[i], m = crearMundo(c.id); setCual(i); setMundo(m); setFase("caso"); setTexto(""); setPistas(0); setFalta(""); setMarca(null); desde.current = performance.now(); cuenta.current = 0; vuelta.current = -1; setAyudas(completar(m, "")); alumbra(m);
        agrega([{ t: "Conectando a aula-01 por SSH…", tono: "suave" }, { t: "Clave pública aceptada. Último ingreso: ayer a las 23:58.", tono: "suave" }, { t: "Escribe «ayuda» si necesitas recordar un comando.", tono: "suave" }], true); crecer(); if (matchMedia("(pointer: fine)").matches) requestAnimationFrame(() => campo.current?.focus({ preventScroll: true }));
    }
    function manda(orden: string) {
        if (fase !== "caso") return; const antes = indicador(mundo), s = correr(mundo, orden); vuelta.current = -1; setTexto(""); if (orden.trim()) cuenta.current++;
        if (s.sale) { setFase("inicio"); return; } agrega([...(s.limpia ? [] : [{ t: antes, orden }]), ...s.lineas], s.limpia); const j = juzgar(mundo); setFalta(j.falta); alumbra(mundo); setAyudas(completar(mundo, "")); redibuja((n) => n + 1);
        if (mundo.dano) { setFase("mal"); requestAnimationFrame(() => titulo.current?.focus({ preventScroll: true })); return; }
        if (j.listo) {
            const q: Marca = { s: Math.round((performance.now() - desde.current) / 1000), c: cuenta.current, p: pistas }, previa = hechos[caso.id], casos = { ...hechos, [caso.id]: !previa || q.p < previa.p || (q.p === previa.p && q.s < previa.s) ? q : previa }; setMarca(q); setHechos(casos); guardarEstado<Guardado>(almacen.current, "turno-de-noche", { v: 1, casos }); setFase("bien"); requestAnimationFrame(() => titulo.current?.focus({ preventScroll: true }));
        }
    }
    const escribe = (t: string) => { setTexto(t); setAyudas(completar(mundo, t)); luces.current.teclea = 1; };
    const enviar = (e: FormEvent) => { e.preventDefault(); manda(texto); };
    const tecla = (e: KeyboardEvent<HTMLInputElement>) => {
        // Tab completa solo si hay algo escrito que completar: si no, sigue sirviendo para salir del campo.
        if (e.key === "Tab" && !e.shiftKey && texto) { const t = tab(mundo, texto); if (t !== texto || completar(mundo, texto).length > 1) { e.preventDefault(); escribe(t); } }
        else if (e.key === "ArrowUp" || e.key === "ArrowDown") { const h = mundo.historial; if (!h.length) return; e.preventDefault(); vuelta.current = Math.max(-1, Math.min(h.length - 1, vuelta.current + (e.key === "ArrowUp" ? 1 : -1))); escribe(vuelta.current < 0 ? "" : h[h.length - 1 - vuelta.current]); }
        else if (e.key === "l" && e.ctrlKey) { e.preventDefault(); agrega([], true); } else if (e.key === "c" && e.ctrlKey && !getSelection()?.toString() && e.currentTarget.selectionStart === e.currentTarget.selectionEnd) { e.preventDefault(); agrega([{ t: indicador(mundo), orden: `${texto}^C` }]); escribe(""); }
    };
    const total = Object.keys(hechos).length, siguiente = CASOS.findIndex((c, i) => i !== cual && !hechos[c.id]), sugeridas = ayudas.slice(0, 12), corta = (s: string) => { const i = texto.replace(/\S*$/, "").length, r = s.slice(i).trim() || s.trim(); return /\/./.test(r) ? r.replace(/^.*\/(?=[^/]+\/?$)/, "") : r; };
    return (
        <div ref={raiz} className="pt tn" data-ventana={enVentana || undefined} data-fase={fase} data-caso={fase === "inicio" ? undefined : caso.id}>
            <BarraJuego nombre="Turno de noche" llena={llena} alSalir={salir} />
            <div className="pt-cuerpo">
                <div className="pt-tablero">
                    <div className="tn-consola" onClick={() => { if (!getSelection()?.toString() && matchMedia("(pointer: fine)").matches) campo.current?.focus({ preventScroll: true }); }}>
                        {fase === "inicio" ? (
                            <div className="tn-inicio pt-encima">
                                <p>Son las diez de la noche y quedaste a cargo del servidor de un aula virtual. El teléfono va a sonar cinco veces.</p>
                                <ol>{CASOS.map((c, i) => <li key={c.id}><button type="button" onClick={() => abrir(i)}><b>{c.nombre}</b><span>{hechos[c.id] ? `Resuelto en ${minutos(hechos[c.id]!.s)}` : c.llama}</span></button></li>)}</ol>
                                <button type="button" className="boton lleno" onClick={() => abrir(Math.max(0, CASOS.findIndex((c) => !hechos[c.id])))}>{total === 0 ? "Empezar el turno" : total === 5 ? "Hacer el turno de nuevo" : "Seguir el turno"}</button>
                            </div>
                        ) : <>
                            <div ref={rollo} className="tn-rollo" role="log" aria-label="Consola" tabIndex={0}>
                                {renglones.map((r) => <p key={r.id} data-tono={r.tono}>{r.orden === undefined ? r.t || "\u00a0" : <><span>{r.t}</span> {r.orden}</>}</p>)}
                            </div>
                            {fase === "caso" && <form className="tn-entrada" onSubmit={enviar}>
                                <label htmlFor={idCampo}><span className="tn-quien">soporte@aula-01:</span>{indicador(mundo).split(":")[1]}<span className="pt-anuncio"> Comando</span></label>
                                <input ref={campo} id={idCampo} value={texto} onChange={(e) => escribe(e.target.value)} onKeyDown={tecla} autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} enterKeyHint="send" maxLength={300} placeholder="Escribe un comando" />
                                <button type="submit" className="boton lleno" disabled={!texto.trim()}>Enviar</button>
                            </form>}
                            {fase === "caso" && <div className="tn-ayudas" role="group" aria-label="Con qué puede seguir">
                                {sugeridas.map((s) => <button key={s} type="button" onClick={() => { escribe(s); }}>{corta(s)}</button>)}
                                {texto && <button type="button" className="tn-borra" onClick={() => escribe("")}>Borrar</button>}
                            </div>}
                        </>}
                    </div>
                </div>
                <div className="pt-panel">
                    <div className="tn-sala"><canvas ref={lienzo} aria-hidden="true" /></div>
                    {fase === "inicio" ? <p className="tn-nota">Es un servidor inventado: no hay nada real que se pueda romper. Los comandos son los de verdad, y también se puede jugar tocando los que propone la consola.</p> : <>
                        {fase === "caso" && <blockquote className="tn-llama"><b>{caso.llama}</b>{caso.dice}</blockquote>}
                        {fase !== "mal" && <LoQueVe m={mundo} listo={fase === "bien"} />}
                        {falta && fase === "caso" && <p className="tn-falta" role="status">{falta}</p>}
                        {fase === "caso" && <div className="tn-pistas">
                            {caso.pistas.slice(0, pistas).map((p) => <p key={p}>{p}</p>)}
                            <div className="pt-botones">{pistas < 3 && <button type="button" className="boton" onClick={() => setPistas(pistas + 1)}>{pistas ? "Otra pista" : "Una pista"}</button>}<button type="button" className="boton" onClick={() => setFase("inicio")}>Dejar el caso</button></div>
                        </div>}
                        {fase === "bien" && marca && <div className="tn-fin">
                            <h3 ref={titulo} tabIndex={-1}>Resuelto en {minutos(marca.s)}</h3><p className="tn-cifras">{plural(marca.c, "comando", "comandos")} y {marca.p ? plural(marca.p, "pista", "pistas") : "ninguna pista"}.</p>
                            <p>{caso.paso}</p><p><b>En un servidor de verdad.</b> {caso.deVerdad}</p>
                            {total === 5 && <p>Terminaste los cinco llamados. Si tienes un servidor o un aula que cuidar, <Link href="/servicios">esto es parte de lo que hago</Link>.</p>}
                            <div className="pt-botones">{siguiente >= 0 ? <button type="button" className="boton lleno" onClick={() => abrir(siguiente)}>Contestar el siguiente</button> : <button type="button" className="boton lleno" onClick={() => setFase("inicio")}>Ver el turno</button>}<button type="button" className="boton" onClick={() => abrir(cual)}>Repetir este</button></div>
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
