"use client";

import { Fragment, useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type RefObject } from "react";
import { sinCortes } from "@/lib/sin-cortes";
import { km } from "../../geo";
import type { Vigente } from "../../planeta/tipos";
import type { Minuto } from "../../tipos";
import { escribeMundo, leeMundo } from "../enlace";
import { BAJANDO, cuando } from "../filas";
import type { Lienzo, Pintura } from "../lienzo";
import { traeCuadro, usePlaneta } from "./datos";
import { enTiraMundo, filasDelMundo, itemCerca, NOMBRES_MUNDO, REGIONES, type FilaMundo, type Item, type VerMundo } from "./filas";
import { FocosMundo } from "./focos";
import { pintaCortes, pintaGraves, pintaSismosMundo } from "./pinturas";
import "./planeta.css";

/** Desde aquí se ven a la vez América, África, Europa y casi toda Asia. */
const MUNDO = { la: 20, lo: 20, z: 1 };
const ahoraMin = () => Math.floor(Date.now() / 60_000);

/** Qué parte del mundo se ve, para las tiras: de oeste a este. Si la vista cruza el borde del mapa, se marca el lado que más se ve. */
export function marcaVista(p: HTMLElement, m: Lienzo): void {
    const a = enTiraMundo(m.aMundo(0, 0)[1]), b = enTiraMundo(m.aMundo(m.w, 0)[1]), todo = m.w >= m.escala, [d, h] = todo ? [0, 1] : a <= b ? [a, b] : 1 - a > b ? [a, 1] : [0, b];
    p.style.setProperty("--w0", d.toFixed(4)); p.style.setProperty("--w1", h.toFixed(4));
}

export interface Mundo {
    /** Null: se ve Chile. */
    ver: VerMundo | null;
    filas: FilaMundo[]; elegido: Item | null; avisos: readonly Vigente[]; sinTsunami: string;
    /** Hay una parte de lo que se ve cuyos focos no bajaron. */
    faltan: boolean;
    pinturas: Pintura[]; marca: { la: number; lo: number } | null; enlace: string;
    /** Lee la dirección. Devuelve si pide el mundo. */
    lee: (hash: string) => boolean;
    ve: (v: VerMundo) => void; elige: (i: Item) => void; toca: (la: number, lo: number) => void;
    /** Pasar a todo el mundo, o volver a verlo entero. */
    abre: () => void; cierra: () => void;
}

/** Lo que hace falta para ver el mundo en el mapa de siempre. Mientras `ver` es null solo mira si hay un aviso de tsunami. */
export function useMundo(mapa: RefObject<Lienzo | null>): Mundo {
    const [ver, setVer] = useState<VerMundo | null>(null), [en, setEn] = useState<{ la: number; lo: number } | null>(null), [tarde, setTarde] = useState(false), datos = usePlaneta(ver !== null || tarde);
    // Quien mira Chile también tiene que ver un aviso de tsunami. Se pide al final, cuando lo suyo ya bajó.
    useEffect(() => { const t = setTimeout(() => setTarde(true), 4000); return () => clearTimeout(t); }, []);
    const filas = useMemo(() => (ver ? filasDelMundo(datos, ahoraMin()) : []), [ver, datos]), items = filas.find((f) => f.id === ver)?.items;
    // El enlace lleva el punto y no el nombre: al abrirlo, vale lo que haya ahí. Un ciclón pudo moverse.
    const elegido = useMemo(() => (en && items ? itemCerca(items, (x) => km(en.la, en.lo, x.la, x.lo), ver === "graves" ? 300 : 60) : null), [en, items, ver]);

    const v = datos?.fuego.v ?? null, hecho = datos?.fuego.hecho ?? 0, [focos, setFocos] = useState<FocosMundo | null>(null), [faltan, setFaltan] = useState(false);
    useEffect(() => {
        if (ver !== "fuego" || !v) return;
        const f = new FocosMundo((k, s) => traeCuadro(v, k, s), hecho, ahoraMin, () => mapa.current?.pinta(), setFaltan);
        setFocos(f);
        return () => { f.cierra(); setFocos(null); setFaltan(false); };
    }, [ver, v, hecho, mapa]);
    const pinturas = useMemo((): Pintura[] => {
        if (!datos) return [];
        if (ver === "graves") return [pintaGraves(datos.graves.lista)];
        if (ver === "sismos") return [pintaSismosMundo(datos.sismos.lista, ahoraMin())];
        if (ver === "cortes") return [pintaCortes(datos.cortes?.lista ?? [])];
        return ver === "fuego" && focos ? [focos.pintura] : [];
    }, [ver, datos, focos]);

    const lee = useCallback((hash: string) => {
        const w = leeMundo(hash);
        setVer(w?.ver ?? null); setEn(w?.en ?? null);
        if (w) mapa.current?.va(w.en?.la ?? MUNDO.la, w.en?.lo ?? MUNDO.lo, w.en ? 5.5 : MUNDO.z, true);
        return w !== null;
    }, [mapa]);
    const abre = useCallback(() => { setVer((x) => x ?? "graves"); setEn(null); mapa.current?.va(MUNDO.la, MUNDO.lo, MUNDO.z); }, [mapa]);
    const toca = useCallback((la: number, lo: number) => {
        const m = mapa.current;
        if (!m || !items) return;
        // En el fuego, la zona entera; en lo demás, lo que quede bajo el dedo.
        const [x, y] = m.aPantalla(la, lo), dedo = ver === "fuego" ? Math.max(24, (100 / 40_075) * m.escala) : 24, i = itemCerca(items, (q) => { const [a, b] = m.aPantalla(q.la, q.lo); return Math.hypot(a - x, b - y); }, dedo);
        setEn(i && { la: i.la, lo: i.lo });
    }, [mapa, items, ver]);
    return {
        ver, filas, elegido, faltan, pinturas, lee, abre, toca,
        avisos: datos?.tsunami.avisos ?? [], sinTsunami: datos?.tsunami.dice ?? "",
        marca: elegido ?? en, enlace: ver ? escribeMundo({ ver, en: elegido ?? en }) : "",
        ve: (x) => { setVer(x); setEn(null); },
        elige: (i) => { setEn({ la: i.la, lo: i.lo }); mapa.current?.va(i.la, i.lo, Math.max(i.zoom, Math.min(mapa.current.z, i.zoom + 2))); },
        cierra: () => { setVer(null); setEn(null); },
    };
}

/** El título del panel cuando no hay un lugar elegido: se ve Chile o todo el mundo. */
export function Alcance({ mundo, alElegir, foco }: { mundo: boolean; alElegir: (mundo: boolean) => void; /** Encendido si aparece porque se apretó el botón que había en su lugar: el teclado sigue aquí. */ foco: RefObject<boolean> }) {
    const id = useId(), grupo = useRef<HTMLFieldSetElement>(null);
    useEffect(() => { if (foco.current) { foco.current = false; grupo.current?.querySelector<HTMLInputElement>(":checked")?.focus({ preventScroll: true }); } }, [foco]);
    return (
        <>
            <div className="mp-oculto"><h2>{mundo ? "Todo el mundo" : "Todo Chile"}</h2></div>
            <fieldset ref={grupo} className="mp-alcance">
                <legend className="mp-oculto">Qué parte del mapa ver</legend>
                {([["Chile", false], ["Todo el mundo", true]] as const).map(([n, v]) => <label key={n}><input type="radio" name={id} checked={mundo === v} onChange={() => alElegir(v)} /><span>{n}</span></label>)}
            </fieldset>
        </>
    );
}

const deTsunami = (a: Vigente, ahora: Minuto) => `${a.titulo} de ${a.de}, emitido ${cuando(a.emitido, ahora)}. Vale hasta ${cuando(a.hasta, ahora).replace(/^a /, "")}.`;

export const Tsunamis = ({ avisos }: { avisos: readonly Vigente[] }) => avisos.map((a) => <p key={a.id} className="mp-tsunami">{sinCortes(deTsunami(a, ahoraMin()))} <a href={a.enlace} target="_blank" rel="noopener noreferrer">Leer el boletín</a>. <b>En Chile, sigue al <a href="https://www.snamchile.cl/" target="_blank" rel="noopener noreferrer">SHOA</a> y a <a href="https://senapred.cl/" target="_blank" rel="noopener noreferrer">SENAPRED</a>. <a href="/emergencia">Qué hacer</a></b></p>);

/** Lo que va bajo el título: el aviso de tsunami si hay uno, las cuatro filas y la lista de la elegida. */
export function Planeta({ mundo }: { mundo: Mundo }) {
    const id = useId(), [todas, setTodas] = useState<VerMundo | null>(null), { ver, elegido } = mundo, ahora = ahoraMin();
    /** Tocar una raya de la tira lleva a lo que marca. */
    const tocaTira = (f: FilaMundo, e: MouseEvent) => {
        const c = (e.target as HTMLElement).closest(".mp-tira")?.getBoundingClientRect();
        if (!c || !e.clientX) return;
        const p = (e.clientX - c.left) / c.width, i = itemCerca(f.items, (x) => Math.abs(enTiraMundo(x.lo) - p) * c.width, 14);
        if (i) mundo.elige(i);
    };
    return (
        <div className="mp-mundo">
            {elegido && <p className="mp-sitio">{sinCortes(elegido.detalle)}{elegido.enlace && <> <a href={elegido.enlace.url} target="_blank" rel="noopener noreferrer">{elegido.enlace.n}</a></>}</p>}
            <Tsunamis avisos={mundo.avisos} />
            <fieldset className="mp-filas">
                <legend className="mp-oculto">Qué ver en el mapa del mundo</legend>
                {mundo.filas.map((f) => (
                    <Fragment key={f.id}>
                        <label className="mp-fila" onClick={(e) => tocaTira(f, e)}>
                            <input type="radio" name={`${id}v`} checked={ver === f.id} onChange={() => { mundo.ve(f.id); setTodas(null); }} />
                            <span className="mp-nombre">{NOMBRES_MUNDO[f.id]}</span>
                            <span className={f.unidad === BAJANDO ? "mp-cifra mp-baja" : "mp-cifra"}>{f.cifra !== null && <b>{f.cifra}</b>} {sinCortes(f.unidad)}</span>
                            <span className="mp-nota">{sinCortes(f.nota)}</span>
                            <span className="mp-tira" aria-hidden="true">{f.rayas.map((r, i) => <i key={i} data-tono={r.tono} style={{ "--p": r.p, "--a": r.alto } as CSSProperties} />)}</span>
                        </label>
                        {ver === f.id && (
                            <div className="mp-zonas">
                                {f.aviso && <p>{sinCortes(f.aviso)}</p>}
                                {f.id === "fuego" && mundo.faltan && <p><b>Falta una parte de los focos en el mapa. Se vuelve a pedir sola.</b></p>}
                                {f.id === "sismos" && mundo.sinTsunami && <p>{sinCortes(mundo.sinTsunami)}</p>}
                                {f.deChile?.map((x) => <p key={x} className="mp-chile">{sinCortes(x)}</p>)}
                                {f.regla && <p>{f.regla}: <b>{f.cuantos}</b></p>}
                                {f.items.length > 0 && <ul>{(todas === f.id ? f.items : f.items.slice(0, 5)).map((x) => <li key={x.id}><button type="button" aria-current={elegido?.id === x.id || undefined} onClick={() => mundo.elige(x)}><span>{sinCortes(x.n)}<small>{sinCortes(x.chico)}</small></span><em data-tono={f.id === "graves" ? x.tono : undefined}>{x.dice}</em></button></li>)}</ul>}
                                {f.items.length > 5 && <button type="button" className="mp-mas" aria-expanded={todas === f.id} onClick={() => setTodas(todas === f.id ? null : f.id)}>{todas === f.id ? "Ver menos" : `Ver ${f.id === "fuego" ? "las" : "los"} ${f.items.length}`}</button>}
                                {f.id === "graves" && <p className="mp-llama">GDACS calcula el nivel en forma automática. No reemplaza a la autoridad de cada país.</p>}
                                {f.id === "fuego" && <p className="mp-llama">Un foco es calor visto por satélite: puede ser una quema agrícola, un volcán o gas que arde. Que el mapa esté vacío no significa que no haya incendios.</p>}
                                {f.fuera && <p>{sinCortes(f.fuera)}</p>}
                                <p className="mp-origen">{f.origen.url ? <a href={f.origen.url} target="_blank" rel="noopener noreferrer">{f.origen.n}</a> : f.origen.n}{f.hasta !== null ? `, dato de ${cuando(f.hasta, ahora).replace(/^a /, "")}` : ""}</p>
                            </div>
                        )}
                    </Fragment>
                ))}
                <div className="mp-eje" aria-hidden="true">{REGIONES.map(([n, p]) => <span key={n} style={{ "--p": p } as CSSProperties}>{n}</span>)}</div>
            </fieldset>
            <p className="mp-avisa">Esto no es una alerta oficial: ante una emergencia, sigue a la autoridad de ese país. Las horas son de Chile.</p>
        </div>
    );
}
