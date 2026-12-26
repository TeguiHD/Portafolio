"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { fechaChile } from "../comun/fecha";
import { BarraJuego, BotonAgrandar, useInmersion } from "../comun/inmersion";
import { almacenSeguro, guardarEstado, leerEstado, type Almacen } from "../comun/marcador";
import { Segmentos, type Opcion } from "../comun/Partida";
import { anotar, esCuentas, VACIAS, type Cuentas } from "../comun/racha";
import { anotarReto, pideReto } from "../comun/retos";
import type { PropsEscena } from "../registro";
import { alAzar, compartir, delDia, escrita, esPalabra, FILAS, INTENTOS, LARGO, leer, marcar, pistaDe, plana, RESPUESTAS, significa, teclas, type Modo } from "./motor";
import "./palabra.css";

/**
 * Cinco letras. Se escribe con el teclado del equipo o con el de la pantalla. La del día y la partida suelta se guardan por separado,
 * así cambiar de una a otra no pierde ninguna.
 */
const MODOS: Opcion<Modo>[] = [{ valor: "dia", nombre: "La del día" }, { valor: "libre", nombre: "Otra cualquiera" }, { valor: "chilenas", nombre: "Chilenas" }];
interface Tanda { meta: string; intentos: string[]; /** La letra que mostró la pista, o −1. */ pista: number }
interface Guardado { v: 1; fecha: string; dia: Tanda; cuentas: Cuentas; modo: Modo; suelta: Tanda | null }
const esTanda = (x: unknown): x is Tanda => { const t = x as Tanda | null; return !!t && RESPUESTAS.includes(t.meta) && Array.isArray(t.intentos) && t.intentos.length <= INTENTOS && t.intentos.every((p) => typeof p === "string" && esPalabra(p)) && Number.isInteger(t.pista) && t.pista >= -1 && t.pista < LARGO; };
const esGuardado = (x: unknown): x is Guardado => { const g = x as Guardado | null; return !!g && g.v === 1 && typeof g.fecha === "string" && esTanda(g.dia) && esCuentas(g.cuentas) && MODOS.some((m) => m.valor === g.modo) && (g.suelta === null || esTanda(g.suelta)); };
const azar = () => crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32;
const terminada = (t: Tanda) => t.intentos.at(-1) === t.meta || t.intentos.length >= INTENTOS;
const vacia = (meta: string): Tanda => ({ meta, intentos: [], pista: -1 });
const FLIP_MS = 260;

export function Palabra({ enVentana }: PropsEscena) {
    const [modo, setModo] = useState<Modo>("dia"), [tanda, setTanda] = useState<Tanda | null>(null), [cuentas, setCuentas] = useState<Cuentas>(VACIAS), [fecha, setFecha] = useState("");
    const [letras, setLetras] = useState(""), [aviso, setAviso] = useState(""), [mal, setMal] = useState(0), [nueva, setNueva] = useState(-1), [copiado, setCopiado] = useState<"" | "si" | "no">("");
    const almacen = useRef<Almacen | null>(null), guardado = useRef<Guardado | null>(null), raiz = useRef<HTMLDivElement>(null), mesa = useRef<HTMLDivElement>(null), { llena, entrar, salir, crecer } = useInmersion(raiz, enVentana);

    const guardar = useCallback((cambio: Partial<Guardado>) => { if (!guardado.current) return; guardado.current = { ...guardado.current, ...cambio }; guardarEstado<Guardado>(almacen.current, "cinco-letras", guardado.current); }, []);
    const poner = useCallback((m: Modo, t: Tanda) => { setModo(m); setTanda(t); setLetras(""); setAviso(""); setMal(0); setNueva(-1); setCopiado(""); }, []);
    /** La del día, con lo que ya se haya probado hoy. */
    const abrirDia = useCallback((): Guardado => {
        const hoy = fechaChile(), g = leerEstado(almacen.current, "cinco-letras", esGuardado), meta = delDia(hoy);
        guardado.current = { v: 1, fecha: hoy, dia: g?.fecha === hoy && g.dia.meta === meta ? g.dia : vacia(meta), cuentas: g?.cuentas ?? VACIAS, modo: g?.modo ?? "dia", suelta: g?.suelta ?? null };
        setFecha(hoy); setCuentas(guardado.current.cuentas); return guardado.current;
    }, []);
    useEffect(() => {
        almacen.current = almacenSeguro(); const g = abrirDia();
        // Una partida suelta a medias se retoma, salvo que se venga por el reto del día.
        if (g.modo !== "dia" && g.suelta && !terminada(g.suelta) && !pideReto()) poner(g.modo, g.suelta); else poner("dia", g.dia);
    }, [abrirDia, poner]);

    const cambiar = (m: Modo) => {
        if (m === "dia") { const g = abrirDia(); poner(m, g.dia); guardar({ modo: m }); return; }
        const t = vacia(alAzar(m, azar, tanda?.meta)); poner(m, t); guardar({ modo: m, suelta: t });
    };
    const fin = !!tanda && terminada(tanda), gano = !!tanda && tanda.intentos.at(-1) === tanda.meta;

    const escribir = useCallback((l: string) => { setAviso(""); setLetras((v) => (v.length < LARGO ? v + l : v)); }, []);
    const borrar = useCallback(() => { setAviso(""); setLetras((v) => v.slice(0, -1)); }, []);
    const probar = () => {
        if (!tanda || fin) return;
        const no = (t: string) => { setAviso(t); setMal((n) => n + 1); };
        if (letras.length < LARGO) { no(letras.length ? LARGO - letras.length === 1 ? "Falta una letra." : `Faltan ${LARGO - letras.length} letras.` : "Escribe una palabra de cinco letras."); return; }
        if (tanda.intentos.includes(letras)) { no("Esa ya la probaste."); return; }
        if (!esPalabra(letras)) { no(`«${letras}» no está en el diccionario.`); return; }
        crecer();
        const t: Tanda = { ...tanda, intentos: [...tanda.intentos, letras] }, n = t.intentos.length, acerto = letras === t.meta, termina = terminada(t);
        setTanda(t); setNueva(n - 1); setLetras(""); setAviso(`${leer(letras, t.meta)}. ${acerto ? `La encontraste en ${n} ${n === 1 ? "intento" : "intentos"}.` : termina ? `Era ${escrita(t.meta)}.` : `${INTENTOS - n === 1 ? "Queda un intento" : `Quedan ${INTENTOS - n} intentos`}.`}`);
        if (modo !== "dia") { guardar({ suelta: t }); return; }
        const c = termina ? anotar(cuentas, fecha, n, acerto) : cuentas; setCuentas(c); guardar({ dia: t, cuentas: c });
        if (acerto) anotarReto(almacen.current, "cinco-letras", fecha, n === 1 ? "Al primer intento" : `En ${n} intentos`);
    };
    const pedirPista = () => {
        if (!tanda || fin || tanda.pista >= 0) return;
        const i = pistaDe(tanda.intentos, tanda.meta); if (i < 0) return;
        const t = { ...tanda, pista: i }; setTanda(t); setAviso(`La letra ${i + 1} es ${t.meta[i]!.toUpperCase()}.`); guardar(modo === "dia" ? { dia: t } : { suelta: t });
    };

    // El teclado del equipo vale aunque no se haya tocado el juego, si está a la vista y no se está escribiendo en otra parte.
    const vivo = useRef({ probar, escribir, borrar, fin });
    useEffect(() => { vivo.current = { probar, escribir, borrar, fin }; });
    useEffect(() => {
        const alTeclear = (e: KeyboardEvent) => {
            const r = raiz.current, a = e.target as HTMLElement | null, v = vivo.current; if (!r || !a || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || e.isComposing || v.fin || document.querySelector("dialog:modal")) return;
            const dentro = r.contains(a); if (!dentro && (enVentana || a !== document.body)) return;
            if (!dentro) { const c = mesa.current!.getBoundingClientRect(); if (c.top > innerHeight - 160 || c.bottom < 160) return; }
            if (e.key === "Enter") { if (a.closest("button:not(.cq-tecla), a, input, summary")) return; e.preventDefault(); v.probar(); }
            else if (e.key === "Backspace") { e.preventDefault(); v.borrar(); }
            else { const l = plana(e.key); if (/^[a-zñ]$/.test(l) && !a.closest("input[type=text]")) { e.preventDefault(); v.escribir(l); } }
        };
        addEventListener("keydown", alTeclear); return () => removeEventListener("keydown", alTeclear);
    }, [enVentana]);

    const mandar = async () => {
        const t = compartir(fecha, tanda!.meta, tanda!.intentos, tanda!.pista >= 0);
        try { if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ text: t }); else { await navigator.clipboard.writeText(t); setCopiado("si"); } } catch (e) { if ((e as Error).name !== "AbortError") setCopiado("no"); }
    };

    // El teclado se pinta cuando la fila ya se dio vuelta: antes contaría el resultado.
    const [pintadas, setPintadas] = useState(0), van = tanda?.intentos.length ?? 0;
    useEffect(() => { const t = setTimeout(() => setPintadas(van), nueva === van - 1 && nueva >= 0 ? FLIP_MS * LARGO + 160 : 0); return () => clearTimeout(t); }, [van, nueva]);
    const sabe = useMemo(() => (tanda ? teclas(tanda.intentos.slice(0, Math.min(pintadas, tanda.intentos.length)), tanda.meta) : new Map()), [tanda, pintadas]);
    const quieto = pintadas >= van, muestra = fin && quieto, que = tanda ? significa(tanda.meta) : null;
    const estado = !tanda ? "Cinco letras" : muestra ? (gano ? "La encontraste" : `Era ${escrita(tanda.meta)}`) : van ? `Intento ${Math.min(van + (quieto ? 1 : 0), INTENTOS)} de ${INTENTOS}` : modo === "chilenas" ? "Una palabra de aquí" : "Adivina la palabra";
    // Las teclas de la pantalla no se quedan con el foco: si no, Enter volvería a escribir la última letra.
    const quietas = (e: React.MouseEvent) => e.preventDefault();
    return (
        <div ref={raiz} className="pt cq" data-ventana={enVentana || undefined}>
            <BarraJuego nombre="Cinco letras" llena={llena} alSalir={salir} />
            <div className="pt-cuerpo">
                <div className="pt-tablero">
                    <div ref={mesa} className="cq-mesa" data-fin={muestra || undefined}>
                        <ol className="cq-filas" aria-label="Tus intentos">
                            {Array.from({ length: INTENTOS }, (_, f) => {
                                const p = tanda?.intentos[f], m = p ? marcar(p, tanda!.meta) : null, aqui = !!tanda && !fin && f === van;
                                return (
                                    <li key={`${f}${aqui ? mal : ""}`} aria-label={p ? `Intento ${f + 1}: ${leer(p, tanda!.meta)}` : aqui ? `Intento ${f + 1}: ${letras || "vacío"}` : `Intento ${f + 1}, vacío`} data-gira={f === nueva || undefined} data-mal={(aqui && mal > 0) || undefined} data-gano={(muestra && gano && f === van - 1) || undefined}>
                                        {Array.from({ length: LARGO }, (_, i) => {
                                            const l = p ? p[i]! : aqui ? letras[i] ?? "" : "", fantasma = aqui && !l && tanda.pista === i ? tanda.meta[i]! : "";
                                            return <span key={i} aria-hidden="true" className="cq-ficha" data-m={m ? m[i] : undefined} data-puesta={(!p && !!l) || undefined} data-pista={fantasma ? "" : undefined} style={{ "--i": i } as CSSProperties}><b>{l || fantasma}</b></span>;
                                        })}
                                    </li>
                                );
                            })}
                        </ol>
                        <div className="cq-teclado" role="group" aria-label="Teclado">
                            {FILAS.map((fila, n) => (
                                <div key={fila}>
                                    {n === 2 ? <button type="button" className="cq-tecla cq-ancha" onMouseDown={quietas} onClick={probar} disabled={!tanda || fin}>Probar</button> : null}
                                    {[...fila].map((l) => <button key={l} type="button" className="cq-tecla" data-m={sabe.get(l)} onMouseDown={quietas} onClick={() => escribir(l)} disabled={!tanda || fin} aria-label={`${l}${sabe.has(l) ? `, ${["no está", "está", "ubicada"][sabe.get(l)!]}` : ""}`}>{l}</button>)}
                                    {n === 2 ? <button type="button" className="cq-tecla cq-ancha" onMouseDown={quietas} onClick={borrar} disabled={!tanda || fin} aria-label="Borrar una letra"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h11v14H9l-6-7ZM12 9.500l5 5M17 9.500l-5 5" /></svg></button> : null}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
                <div className="pt-panel">
                    <p className="pt-estado">{estado}</p>
                    <p className="cq-aviso" role="status" data-callado={mal === 0 || !aviso || van > 0 && nueva === van - 1 && !letras ? "" : undefined}>{aviso}</p>
                    {muestra && tanda ? (
                        <div className="cq-fin">
                            {que ? <p><b>{escrita(tanda.meta)}</b> {que}</p> : null}
                            <div className="pt-botones">
                                {modo === "dia" ? <button type="button" className="boton lleno" onClick={() => void mandar()}>{copiado === "si" ? "Copiado" : "Compartir"}</button> : <button type="button" className="boton lleno" onClick={() => cambiar(modo)}>Otra palabra</button>}
                                {modo === "dia" ? <button type="button" className="boton" onClick={() => cambiar("libre")}>Seguir jugando</button> : null}
                            </div>
                            {copiado === "no" ? <p className="pt-nota">No se pudo copiar.</p> : null}
                        </div>
                    ) : (
                        <>
                            {modo === "chilenas" && van >= 3 && que ? <p className="cq-que">{que}</p> : null}
                            <ul className="cq-clave" aria-label="Qué dicen los colores">
                                <li><i data-m={2} aria-hidden="true" />Está, y en ese lugar</li>
                                <li><i data-m={1} aria-hidden="true" />Está, pero en otro lugar</li>
                                <li><i data-m={0} aria-hidden="true" />No está</li>
                            </ul>
                            <div className="pt-botones">
                                <button type="button" className="boton" onClick={pedirPista} disabled={!tanda || fin || tanda.pista >= 0}>{tanda && tanda.pista >= 0 ? "Pista usada" : "Ver una letra"}</button>
                                <BotonAgrandar llena={llena} enVentana={enVentana} alEntrar={entrar} />
                            </div>
                        </>
                    )}
                    <Segmentos nombre="Qué palabra" opciones={MODOS} valor={modo} alCambiar={cambiar} />
                    <p className="pt-nota">{modo === "dia" ? "La misma para todo el mundo. Cambia a medianoche." : modo === "chilenas" ? "Al terminar te cuento qué significa. Al tercer intento te lo adelanto." : "Las tildes no cuentan. La ñ es otra letra."}</p>
                    {modo === "dia" ? <dl className="pt-marcador"><div><dt>Racha</dt><dd>{cuentas.racha}</dd></div><div><dt>Mejor racha</dt><dd>{cuentas.mejor}</dd></div><div><dt>Encontradas</dt><dd>{cuentas.ganadas}</dd></div></dl> : null}
                    {modo === "dia" && muestra && cuentas.ganadas > 0 ? <ol className="cq-reparto" aria-label="En cuántos intentos las has encontrado">{cuentas.reparto.map((n, i) => <li key={i} data-hoy={(gano && i === van - 1) || undefined}><span>{i + 1}</span><i style={{ width: `${Math.max(6, (n / Math.max(...cuentas.reparto)) * 100)}%` }}>{n}</i></li>)}</ol> : null}
                </div>
            </div>
        </div>
    );
}
