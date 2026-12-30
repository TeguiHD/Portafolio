"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { almacenSeguro, guardarEstado, leerEstado, type Almacen } from "../comun/marcador";
import { anotarReto } from "../comun/retos";
import { BarraJuego, BotonAgrandar, useInmersion } from "../comun/inmersion";
import { Segmentos, type Opcion } from "../comun/Partida";
import type { PropsEscena } from "../registro";
import { fechaChile } from "../sudoku/motor";
import crudo from "./comunas.json";
import { anotar, buscar, caja, cercania, compartir, delDia, faciles, hacia, INTENTOS, kilometros, mapaRegion, region, rumbo, trazo, VACIAS, type Comuna as TipoComuna, type Cuentas, type Datos, type Modo } from "./motor";
import "./comuna.css";

/**
 * Comuna. La silueta es una pieza de madera; al terminar, calza en el mapa de su región. Se guarda la del día en curso y la racha.
 */
const DATOS = crudo as unknown as Datos, TODAS = DATOS.comunas, POR_CODIGO = new Map(TODAS.map((c) => [c.c, c]));
const MODOS: Opcion<Modo>[] = [{ valor: "dia", nombre: "La del día" }, { valor: "faciles", nombre: "Las más pobladas" }, { valor: "todas", nombre: "Todas" }];
interface Guardado { v: 1; fecha: string; intentos: string[]; cuentas: Cuentas }
const esGuardado = (x: unknown): x is Guardado => { const g = x as Guardado | null; return !!g && g.v === 1 && typeof g.fecha === "string" && Array.isArray(g.intentos) && g.intentos.length <= INTENTOS && g.intentos.every((c) => POR_CODIGO.has(c)) && !!g.cuentas && Array.isArray(g.cuentas.reparto) && g.cuentas.reparto.length === INTENTOS && Number.isInteger(g.cuentas.jugadas); };
const alAzar = (l: TipoComuna[], menos?: TipoComuna) => { const v = l.filter((c) => c !== menos); return v[crypto.getRandomValues(new Uint32Array(1))[0]! % v.length]!; };
const km = (n: number) => `${Math.round(n).toLocaleString("es-CL")} km`;

/** La silueta con grosor: la misma forma repetida hacia abajo, y encima la cara. */
function Pieza({ c, quieta }: { c: TipoComuna; quieta: boolean }) {
    const id = useId(), [w, h] = useMemo(() => caja(c), [c]), d = useMemo(() => trazo(c), [c]), m = 70;
    return (
        <svg key={c.c} className="cm-pieza" viewBox={`${-m - (1000 - w) / 2} ${-m - (1000 - h) / 2} ${1000 + m * 2} ${1000 + m * 2 + 60}`} role="img" aria-label="La silueta de la comuna, con el norte hacia arriba" data-quieta={quieta || undefined}>
            <defs><path id={id} d={d} fillRule="evenodd" /></defs>
            <use href={`#${id}`} className="cm-sombra" y="78" x="18" />
            <g className="cm-canto">{Array.from({ length: 9 }, (_, i) => <use key={i} href={`#${id}`} y={44 - i * 5} />)}</g>
            <use href={`#${id}`} className="cm-cara" />
        </svg>
    );
}

function Region({ meta, intentos }: { meta: TipoComuna; intentos: TipoComuna[] }) {
    const m = useMemo(() => mapaRegion(DATOS, meta), [meta]), lado = Math.max(m.w, m.h), yo = m.comunas.find((o) => o.c === meta)!, probadas = new Set(intentos.map((c) => c.c));
    // Las comunas de Santiago son un punto en el mapa del país: se acerca hasta que la pieza ocupe al menos un sexto.
    const zona = Math.min(lado, Math.max(meta.k * 5, 28)), vx = Math.min(Math.max(0, yo.x - zona / 2), Math.max(0, m.w - zona)), vy = Math.min(Math.max(0, yo.y - zona / 2), Math.max(0, m.h - zona)), borde = zona * 0.03, trazoFino = zona / 420;
    return (
        <svg className="cm-region" viewBox={`${vx - borde} ${vy - borde} ${zona + borde * 2} ${zona + borde * 2}`} role="img" aria-label={`${meta.n} dentro de la ${region(DATOS.regiones[meta.r - 1]!)}`} style={{ strokeWidth: trazoFino }}>
            {m.comunas.map((o) => <path key={o.c.c} d={o.d} fillRule="evenodd" data-probada={probadas.has(o.c.c) || undefined} data-meta={o.c === meta || undefined}><title>{o.c.n}</title></path>)}
            <path className="cm-calza" d={yo.d} fillRule="evenodd" style={{ strokeWidth: trazoFino * 2 }} />
        </svg>
    );
}

export function Comuna({ enVentana }: PropsEscena) {
    const [modo, setModo] = useState<Modo>("dia"), [meta, setMeta] = useState<TipoComuna | null>(null), [intentos, setIntentos] = useState<TipoComuna[]>([]), [cuentas, setCuentas] = useState<Cuentas>(VACIAS), [fecha, setFecha] = useState("");
    const [texto, setTexto] = useState(""), [activa, setActiva] = useState(0), [abierta, setAbierta] = useState(false), [aviso, setAviso] = useState(""), [copiado, setCopiado] = useState<"" | "si" | "no">("");
    const almacen = useRef<Almacen | null>(null), campo = useRef<HTMLInputElement>(null), idLista = useId(), idCampo = useId();

    const raiz = useRef<HTMLDivElement>(null), { llena, entrar, salir, crecer } = useInmersion(raiz, enVentana);

    const abrirDia = useCallback(() => {
        const hoy = fechaChile(), g = leerEstado(almacen.current, "comuna", esGuardado); setFecha(hoy); setMeta(delDia(TODAS, hoy));
        setCuentas(g?.cuentas ?? VACIAS); setIntentos(g?.fecha === hoy ? g.intentos.map((c) => POR_CODIGO.get(c)!) : []);
    }, []);
    useEffect(() => { almacen.current = almacenSeguro(); abrirDia(); }, [abrirDia]);

    const gano = !!meta && intentos.at(-1) === meta, fin = gano || intentos.length >= INTENTOS;
    const opciones = useMemo(() => buscar(TODAS.filter((c) => !intentos.includes(c)), texto), [texto, intentos]);
    const nueva = (m: Modo) => { setModo(m); setTexto(""); setAviso(""); setCopiado(""); if (m === "dia") abrirDia(); else { setMeta((v) => alAzar(m === "faciles" ? faciles(TODAS) : TODAS, v ?? undefined)); setIntentos([]); } };

    const probar = (c: TipoComuna | undefined) => {
        if (!meta || fin) return;
        if (!c) { setAviso(texto.trim() ? `No hay una comuna que se llame «${texto.trim()}», o ya la probaste.` : "Escribe el nombre de una comuna."); return; }
        crecer();
        const v = [...intentos, c], acerto = c === meta, termina = acerto || v.length >= INTENTOS; setIntentos(v); setTexto(""); setAbierta(false); setActiva(0);
        setAviso(acerto ? `Es ${meta.n}. La encontraste en ${v.length} ${v.length === 1 ? "intento" : "intentos"}.` : termina ? `Era ${meta.n}.` : `${c.n} está a ${km(kilometros(c, meta))}: hay que ir ${hacia(rumbo(c, meta))}. ${INTENTOS - v.length === 1 ? "Queda un intento" : `Quedan ${INTENTOS - v.length} intentos`}.`);
        if (modo === "dia") { const q = termina ? anotar(cuentas, fecha, v.length, acerto) : cuentas; setCuentas(q); guardarEstado<Guardado>(almacen.current, "comuna", { v: 1, fecha, intentos: v.map((x) => x.c), cuentas: q }); if (acerto) anotarReto(almacen.current, "comuna", fecha, v.length === 1 ? "Al primer intento" : `En ${v.length} intentos`); }
    };
    const enviar = (e: FormEvent) => { e.preventDefault(); probar(opciones[activa] ?? opciones[0]); campo.current?.focus(); };
    const tecla = (e: KeyboardEvent) => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") { if (!opciones.length) return; e.preventDefault(); setAbierta(true); setActiva((i) => (i + (e.key === "ArrowDown" ? 1 : -1) + opciones.length) % opciones.length); }
        else if (e.key === "Escape" && abierta) { e.preventDefault(); setAbierta(false); }
    };
    const mandar = async () => {
        const t = compartir(fecha, meta!, intentos);
        try { if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ text: t }); else { await navigator.clipboard.writeText(t); setCopiado("si"); } } catch (e) { if ((e as Error).name !== "AbortError") setCopiado("no"); }
    };

    const pistas = meta ? [intentos.length >= 3 ? `Está en la ${region(DATOS.regiones[meta.r - 1]!)}` : null, intentos.length >= 5 ? `Parte con ${meta.n[0]}` : null].filter(Boolean) : [];
    const estado = !meta ? "" : gano ? `Es ${meta.n}` : fin ? `Era ${meta.n}` : intentos.length ? `Intento ${intentos.length + 1} de ${INTENTOS}` : "¿Qué comuna es?";
    const muestra = abierta && !!texto.trim() && opciones.length > 0;
    return (
        <div ref={raiz} className="pt cm" data-ventana={enVentana || undefined}>
            <BarraJuego nombre="Comuna" llena={llena} alSalir={salir} />
            <div className="pt-cuerpo">
                <div className="pt-tablero">
                    <div className="cm-mesa" data-fin={fin || undefined}>
                        {!meta ? null : fin ? <Region meta={meta} intentos={intentos} /> : <Pieza c={meta} quieta={intentos.length > 0} />}
                        {meta && !fin ? <p className="cm-escala">{km(meta.k)} de punta a punta</p> : null}
                    </div>
                </div>
                <div className="pt-panel">
                    <p className="pt-estado">{estado}</p>
                    {fin && meta ? (
                        <div className="cm-fin">
                            <p>Provincia de {meta.p}, {region(DATOS.regiones[meta.r - 1]!)}. {meta.a.toLocaleString("es-CL")}&nbsp;km² y {meta.g.toLocaleString("es-CL")} habitantes en el censo de 2017.</p>
                            <div className="pt-botones">
                                {modo === "dia" ? <button type="button" className="boton lleno" onClick={mandar}>{copiado === "si" ? "Copiado" : "Compartir"}</button> : <button type="button" className="boton lleno" onClick={() => nueva(modo)}>Otra comuna</button>}
                                {modo === "dia" ? <button type="button" className="boton" onClick={() => nueva("faciles")}>Seguir jugando</button> : null}
                            </div>
                            {copiado === "no" ? <p className="pt-nota">No se pudo copiar.</p> : null}
                        </div>
                    ) : (
                        <form className="cm-buscar" onSubmit={enviar}>
                            <label htmlFor={idCampo}>Escribe una comuna</label>
                            <div className="cm-campo">
                                <input ref={campo} id={idCampo} type="text" value={texto} autoComplete="off" autoCapitalize="words" spellCheck={false} enterKeyHint="go" placeholder="Por ejemplo, Talca" role="combobox" aria-expanded={muestra} aria-controls={idLista} aria-autocomplete="list" aria-activedescendant={muestra ? `${idLista}-${activa}` : undefined}
                                    onChange={(e) => { setTexto(e.target.value); setActiva(0); setAbierta(true); }} onFocus={() => setAbierta(true)} onBlur={() => setAbierta(false)} onKeyDown={tecla} />
                                <button type="submit" className="boton lleno">Probar</button>
                                <ul id={idLista} role="listbox" aria-label="Comunas" hidden={!muestra}>
                                    {opciones.map((c, i) => <li key={c.c} id={`${idLista}-${i}`} role="option" aria-selected={i === activa} onPointerDown={(e) => e.preventDefault()} onPointerMove={() => setActiva(i)} onClick={() => { probar(c); campo.current?.focus(); }}>{c.n}<span>{DATOS.regiones[c.r - 1]}</span></li>)}
                                </ul>
                            </div>
                        </form>
                    )}
                    <p className={aviso.startsWith("No hay") || aviso.startsWith("Escribe") ? "cm-error" : "pt-anuncio"} role="status">{aviso}</p>
                    {intentos.length ? (
                        <ol className="cm-intentos" aria-label="Tus intentos">
                            {intentos.map((c, i) => { const d = kilometros(c, meta!), g = rumbo(c, meta!), bien = c === meta; return (
                                <li key={c.c} data-bien={bien || undefined} style={{ "--cerca": cercania(d) } as React.CSSProperties} data-nuevo={i === intentos.length - 1 || undefined}>
                                    <b>{c.n}</b>{bien ? <span>Ahí está</span> : <><span>{km(d)}</span><svg viewBox="0 0 24 24" role="img" aria-label={hacia(g)} style={{ rotate: `${g}deg` }}><path d="M12 20V5M5.500 11.500 12 5l6.500 6.500" /></svg></>}
                                </li>); })}
                        </ol>
                    ) : null}
                    {!fin ? <p className="pt-nota">{pistas.length ? `${pistas.join(" y ")}.` : "Cada intento dice a cuántos kilómetros está y hacia dónde. Al tercero te digo la región."}</p> : null}
                    {llena || enVentana ? null : <div className="pt-botones"><BotonAgrandar llena={llena} alEntrar={entrar} /></div>}
                    <Segmentos nombre="Qué comunas" opciones={MODOS} valor={modo} alCambiar={nueva} />
                    {modo === "dia" ? <dl className="pt-marcador"><div><dt>Racha</dt><dd>{cuentas.racha}</dd></div><div><dt>Mejor racha</dt><dd>{cuentas.mejor}</dd></div><div><dt>Encontradas</dt><dd>{cuentas.ganadas}</dd></div></dl> : null}
                    {modo === "dia" && fin && cuentas.ganadas > 0 ? <ol className="cm-reparto" aria-label="En cuántos intentos las has encontrado">{cuentas.reparto.map((n, i) => <li key={i} data-hoy={(gano && i === intentos.length - 1) || undefined}><span>{i + 1}</span><i style={{ width: `${Math.max(6, (n / Math.max(...cuentas.reparto)) * 100)}%` }}>{n}</i></li>)}</ol> : null}
                </div>
            </div>
        </div>
    );
}
