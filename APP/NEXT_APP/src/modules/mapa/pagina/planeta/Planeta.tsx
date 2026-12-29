"use client";

import { Fragment, useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type RefObject } from "react";
import { sinCortes } from "@/lib/sin-cortes";
import { km } from "../../geo";
import type { DeTiempo } from "../../planeta/tiempo-capas";
import type { Vigente } from "../../planeta/tipos";
import type { Minuto } from "../../tipos";
import { DE_CERCA, escribeMundo, escribePunto, leeMundo } from "../enlace";
import { BAJANDO, cuando, deAhora } from "../filas";
import type { Escala } from "../Horas";
import type { Lienzo, Pintura } from "../lienzo";
import type { Campo } from "../malla";
import { pintaCampoMundo, pintaFlechas, RAMPA_LLUVIA, RAMPA_TEMPERATURA_MUNDO } from "../pinturas";
import { campoMundo, traeCuadro, useCampoMundo, usePlaneta, useTiempoMundo } from "./datos";
import { diceTiempo, enTiraMundo, esDeTiempo, filasDelMundo, itemCerca, NOMBRES_MUNDO, REGIONES, type FilaMundo, type Item, type VerMundo } from "./filas";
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

/** Un punto exacto: escrito, de un enlace, tocado de cerca o el de quien mira. */
export interface Punto { la: number; lo: number; z: number; /** Su nombre, si se eligió de una lista. */ n?: string; /** Radio en metros, si lo dio el equipo de la persona. */ gps?: number }

export interface Mundo {
    /** Null: se ve Chile. */
    ver: VerMundo | null;
    filas: FilaMundo[]; elegido: Item | null; punto: Punto | null; avisos: readonly Vigente[]; sinTsunami: string;
    /** Hay una parte de lo que se ve cuyos focos no bajaron. */
    faltan: boolean;
    pinturas: Pintura[]; marca: { la: number; lo: number; gps?: number } | null; enlace: string;
    /** Lee la dirección. Devuelve si pide el mundo. */
    lee: (hash: string) => boolean;
    ve: (v: VerMundo) => void; elige: (i: Item) => void; toca: (la: number, lo: number) => void; llega: (p: Punto) => void;
    /** Lo que se pronostica, si es lo que se ve: las horas desde ahora, cuál se mira y qué hay en cada punto. */
    tiempo: { horas: number[]; paso: number; corre: boolean; escala?: Escala; campo: Campo | null; mueve: (paso: number) => void; corra: () => void } | null;
    /** El título del punto elegido y lo que se pronostica ahí. */
    dicePunto: { titulo: string; detalle: string } | null;
    /** Pasar a todo el mundo, o volver a verlo entero. */
    abre: () => void; cierra: () => void;
}

/** Hoy y dos días más, de tres en tres horas, como en Chile. */
const DOS_DIAS = 17;
const ESCALAS: Partial<Record<DeTiempo, Escala>> = {
    temperatura: { rampa: RAMPA_TEMPERATURA_MUNDO, desde: -50, hasta: 45, marcas: [-40, -20, 0, 20, 40], unidad: "°" },
    lluvia: { rampa: RAMPA_LLUVIA, desde: 0, hasta: 40, marcas: [0, 10, 20, 30, 40], unidad: " mm" },
};
/** Lo que hace falta para ver el mundo en el mapa de siempre. Mientras `ver` es null solo mira si hay un aviso de tsunami. */
export function useMundo(mapa: RefObject<Lienzo | null>, quieto: boolean): Mundo {
    const [ver, setVer] = useState<VerMundo | null>(null), [en, setEn] = useState<{ la: number; lo: number; z?: number; gps?: number; n?: string } | null>(null), [tarde, setTarde] = useState(false), datos = usePlaneta(ver !== null || tarde);
    // Quien mira Chile también tiene que ver un aviso de tsunami. Se pide al final, cuando lo suyo ya bajó.
    useEffect(() => { const t = setTimeout(() => setTarde(true), 4000); return () => clearTimeout(t); }, []);
    const conTiempo = esDeTiempo(ver) ? ver : null, pronostico = useTiempoMundo(ver !== null), [paso, setPaso] = useState(0), [corre, setCorre] = useState(false);
    // La corrida trae horas que ya pasaron: se parte en la de ahora, que en la lluvia no es la misma.
    const t = pronostico?.tiempo ?? null, deCual = (k: VerMundo | null) => deAhora(t?.horas ?? [], ahoraMin(), k ?? ""), base = deCual(ver), horas = useMemo(() => t?.horas.slice(base, base + DOS_DIAS) ?? [], [t, base]), cual = Math.min(paso, Math.max(0, horas.length - 1));
    const campo = useCampoMundo(t?.v ?? null, conTiempo, base + cual) ?? null, ultimo = horas.length - 1, andando = corre && cual < ultimo;
    useEffect(() => {
        if (!andando || !t || !conTiempo) return;
        for (let i = cual; i <= ultimo; i++) campoMundo(t.v, conTiempo, base + i).catch(() => {});
        const r = setInterval(() => setPaso((p) => Math.min(ultimo, p + 1)), 900);
        return () => clearInterval(r);
        // Solo al partir: después, cada paso ya está pedido.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [andando, conTiempo, ultimo]);
    // La fila que se mira y su lista son de la hora elegida; las demás, de ahora.
    const filas = useMemo(() => (ver ? filasDelMundo(datos, ahoraMin(), pronostico).map((f) => (f.id === conTiempo && cual ? filasDelMundo(datos, ahoraMin(), pronostico, base + cual).find((x) => x.id === f.id)! : f)) : []), [ver, datos, pronostico, base, conTiempo, cual]), items = filas.find((f) => f.id === ver)?.items;
    // El enlace lleva el punto y no el nombre: al abrirlo, vale lo que haya ahí. Un ciclón pudo moverse.
    const punto = en?.z ? (en as Punto) : null, elegido = useMemo(() => (en && !en.z && items && !conTiempo ? itemCerca(items, (x) => km(en.la, en.lo, x.la, x.lo), ver === "graves" ? 300 : 60) : null), [en, items, ver, conTiempo]);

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
    const delCampo = useMemo((): Pintura[] => (!campo || !conTiempo ? [] : conTiempo === "viento" ? (quieto ? [pintaFlechas(campo)] : []) : [pintaCampoMundo(campo, ESCALAS[conTiempo]!.rampa)]), [campo, conTiempo, quieto]);

    const lee = useCallback((hash: string) => {
        const w = leeMundo(hash);
        setVer(w?.ver ?? null); setEn(w?.en ?? null); setPaso(w?.paso ?? 0); setCorre(false);
        if (w) mapa.current?.va(w.en?.la ?? MUNDO.la, w.en?.lo ?? MUNDO.lo, w.en ? (w.en.z ?? 5.5) : MUNDO.z, true);
        return w !== null;
    }, [mapa]);
    const abre = useCallback(() => { setVer((x) => x ?? "graves"); setEn(null); mapa.current?.va(MUNDO.la, MUNDO.lo, MUNDO.z); }, [mapa]);
    const llega = useCallback((p: Punto) => { setVer((x) => x ?? "graves"); setEn(p); mapa.current?.va(p.la, p.lo, p.z); }, [mapa]);
    const toca = useCallback((la: number, lo: number) => {
        const m = mapa.current;
        if (!m) return;
        // El pronóstico cubre todo: donde se toque hay algo que decir.
        if (conTiempo) { setEn({ la, lo, z: Math.min(18, Math.max(1, Math.round(m.z))) }); return; }
        // En el fuego, la zona entera; en lo demás, lo que quede bajo el dedo.
        const [x, y] = m.aPantalla(la, lo), dedo = ver === "fuego" ? Math.max(24, (100 / 40_075) * m.escala) : 24, i = items && itemCerca(items, (q) => { const [a, b] = m.aPantalla(q.la, q.lo); return Math.hypot(a - x, b - y); }, dedo);
        // Con calles a la vista, donde no hay nada marcado se elige el punto: dice la esquina y se puede mandar.
        setEn(i ? { la: i.la, lo: i.lo } : m.z >= DE_CERCA ? { la, lo, z: Math.min(18, Math.round(m.z)) } : null);
    }, [mapa, items, ver, conTiempo]);
    const dicePunto = useMemo(() => {
        if (!punto) return null;
        const vecina = conTiempo && items ? itemCerca(items, (x) => km(punto.la, punto.lo, x.la, x.lo), 3) : null;
        return { titulo: punto.gps !== undefined ? "Tu ubicación" : (punto.n ?? vecina?.n ?? escribePunto(punto, ", ")), detalle: conTiempo && campo ? diceTiempo(conTiempo, campo, punto, cual ? horas[cual]! : null, ahoraMin()) : "" };
    }, [punto, conTiempo, items, campo, cual, horas]);
    return {
        ver, filas, elegido, punto, dicePunto, faltan, pinturas: conTiempo ? delCampo : pinturas,
        tiempo: conTiempo && horas.length ? { horas, paso: cual, corre: andando, escala: ESCALAS[conTiempo], campo, mueve: (p) => { setCorre(false); setPaso(p); }, corra: () => { if (!andando && cual >= ultimo) setPaso(0); setCorre(!andando); } } : null, lee, abre, toca, llega,
        avisos: datos?.tsunami.avisos ?? [], sinTsunami: datos?.tsunami.dice ?? "",
        marca: elegido ?? en,
        // De quien usó su ubicación va la zona, no el punto.
        enlace: ver ? escribeMundo({ ver, ...(conTiempo && cual > 0 && { paso: cual }), en: elegido ?? (punto?.gps === undefined ? en : { la: Math.round(punto.la * 10) / 10, lo: Math.round(punto.lo * 10) / 10 }) }) : "",
        // Entre temperatura, viento y lluvia se conservan el lugar y la hora: es lo que se compara.
        ve: (x) => { setVer(x); setCorre(false); if (!(esDeTiempo(x) && conTiempo)) { setEn(null); setPaso(0); } else if (cual) setPaso(Math.max(0, base + cual - deCual(x))); },
        elige: (i) => { setEn({ la: i.la, lo: i.lo, ...(conTiempo && { z: i.zoom, n: i.n }) }); mapa.current?.va(i.la, i.lo, Math.max(i.zoom, Math.min(mapa.current.z, i.zoom + 2))); },
        cierra: () => { setVer(null); setEn(null); setPaso(0); setCorre(false); },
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
export function Planeta({ mundo, esquina }: { mundo: Mundo; /** Las calles que se cruzan en el punto elegido, si se vieron. */ esquina: string }) {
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
            {mundo.punto && (esquina || mundo.dicePunto?.detalle) && <p className="mp-sitio">{esquina && <b>{mundo.punto.gps === undefined ? "" : "Cerca de "}{esquina}. </b>}{sinCortes(mundo.dicePunto!.detalle)}</p>}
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
                                {f.items.length > 0 && <ul>{(todas === f.id ? f.items : f.items.slice(0, 5)).map((x) => <li key={x.id}><button type="button" aria-current={elegido?.id === x.id || (f.calculado && mundo.dicePunto?.titulo === x.n) || undefined} onClick={() => mundo.elige(x)}><span>{sinCortes(x.n)}{x.chico && <small>{sinCortes(x.chico)}</small>}</span><em data-tono={f.id === "graves" ? x.tono : undefined}>{x.dice}</em></button></li>)}</ul>}
                                {f.items.length > 5 && <button type="button" className="mp-mas" aria-expanded={todas === f.id} onClick={() => setTodas(todas === f.id ? null : f.id)}>{todas === f.id ? "Ver menos" : `Ver ${f.id === "fuego" || esDeTiempo(f.id) ? "las" : "los"} ${f.items.length}`}</button>}
                                {f.id === "graves" && <p className="mp-llama">GDACS calcula el nivel en forma automática. No reemplaza a la autoridad de cada país.</p>}
                                {f.id === "fuego" && <p className="mp-llama">Un foco es calor visto por satélite: puede ser una quema agrícola, un volcán o gas que arde. Que el mapa esté vacío no significa que no haya incendios.</p>}
                                {f.fuera && <p>{sinCortes(f.fuera)}</p>}
                                <p className="mp-origen">{f.origen.url ? <a href={f.origen.url} target="_blank" rel="noopener noreferrer">{f.origen.n}</a> : f.origen.n}{f.hasta !== null ? `, ${f.calculado ? `calculado ${cuando(f.hasta, ahora)}` : `dato de ${cuando(f.hasta, ahora).replace(/^a /, "")}`}` : ""}</p>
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
