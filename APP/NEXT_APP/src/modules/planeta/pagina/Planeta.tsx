"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type PointerEvent } from "react";
import { diceUbicacion, LEJOS_M } from "@/lib/ubicacion";
import { SinUbicacion, useUbicacion } from "@/modules/emergencia/Ubicame";
import { escribeEnlace, INICIO, leeEnlace } from "../enlace";
import type { Indice } from "../lector/csv";
import type { Archivo, Periodo } from "../lector/lector";
import { busca, deEtiqueta, etiqueta, nombreDe, resuelve, type Lista, type Lugar } from "../lugares";
import { acomoda, dice, enEsteAnio, PRIMERO, tirasDe, tirasDelPlaneta, type Id } from "../tiras";
import { archivo, delLugar, type DelLugar, type Version } from "../trae";
import { Bajar } from "./Bajar";
import { Epocas } from "./Epocas";
import { Grafico, Limites, xDe } from "./Grafico";
import { MapaPlaneta } from "./MapaPlaneta";

export type IndicePagina = Indice & Version & { series: Record<string, Indice["series"][string] & { avisos: string[] }>; entradas: { texto: string; lugar: [number, number] | null; antes: [number, number]; despues: [number, number] }[] };
const ULTIMA = "planeta-version", TODO = "Todo el planeta", SANTIAGO: Lugar = { nombre: "Santiago", ...INICIO.en! };
const NOMBRES: Record<Id, string> = { temperatura: "Temperatura", lluvia: "Lluvia", sismos: "Terremotos", pozos: "Pozos", agua: "Agua bajo el suelo", fuego: "Superficie quemada" };
type Cargado = { de: Lugar; datos: DelLugar } | { de: null; planeta: Archivo };

let lista: Promise<Lista> | null = null;
const lugares = () => (lista ??= fetch("/planeta/lugares.json").then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<Lista>; }).catch((e) => { lista = null; throw e; }));

export function Planeta({ indice: deFabrica }: { indice: IndicePagina }) {
    const [indice, setIndice] = useState(deFabrica), [listo, setListo] = useState(false);
    const [en, setEn] = useState<Lugar | null>(SANTIAGO), [[antes, despues], setEpocas] = useState<[Periodo, Periodo]>([INICIO.antes, INICIO.despues]);
    const [cargado, setCargado] = useState<Cargado | null>(null), [falla, setFalla] = useState(false), [intento, setIntento] = useState(0);
    const [aviso, setAviso] = useState(""), [opciones, setOpciones] = useState<string[]>([]), [ancho, setAncho] = useState(0), [anio, setAnio] = useState<number | null>(null);
    const medida = useRef<HTMLDivElement>(null), campo = useRef<HTMLInputElement>(null), arriba = useRef<HTMLElement>(null);
    const cierre = indice.cierre, eje = useMemo(() => ({ de: PRIMERO, a: cierre }), [cierre]);

    // La dirección manda al entrar y cuando se pega otra. Después, la página la va escribiendo.
    useEffect(() => {
        const lee = () => {
            const v = leeEnlace(location.hash, deFabrica.cierre);
            setEpocas([v.antes, v.despues]);
            if (!v.en || escribeEnlace({ ...INICIO, en: v.en }) === "") { setEn(v.en && SANTIAGO); return; }
            const p = v.en;
            lugares().then((l) => setEn({ nombre: nombreDe(l, p.lat, p.lon), ...p }), () => setEn({ nombre: nombreDe([], p.lat, p.lon), ...p }));
        };
        const r = requestAnimationFrame(lee);
        // El índice del servidor puede ser más nuevo que el que vino con la página: cada mes se agregan datos.
        fetch("/api/planeta/indice.json").then((x) => (x.ok ? x.json() : null)).then((x: IndicePagina | null) => { if (!x) return; setIndice(x); try { localStorage.setItem(ULTIMA, JSON.stringify({ base: x.base, reciente: x.reciente, cierre: x.cierre })); } catch { /* sin espacio o bloqueado */ } })
            // Sin internet, los archivos guardados son los de la última versión que se vio, y no los de fábrica.
            .catch(() => { try { const u = JSON.parse(localStorage.getItem(ULTIMA) ?? "null") as Version & { cierre: number } | null; if (u) setIndice({ ...deFabrica, ...u }); } catch { /* nada guardado */ } }).finally(() => setListo(true));
        addEventListener("hashchange", lee);
        return () => { cancelAnimationFrame(r); removeEventListener("hashchange", lee); };
    }, [deFabrica]);
    const enlace = escribeEnlace({ en, antes, despues });
    useEffect(() => { if (listo && location.hash !== enlace) history.replaceState(history.state, "", enlace || location.pathname); }, [listo, enlace]);

    useEffect(() => {
        if (!listo) return;
        let vivo = true;
        const v = { base: indice.base, reciente: indice.reciente };
        (en ? delLugar(en.lat, en.lon, v).then((datos): Cargado => ({ de: en, datos })) : archivo("planeta.gz", v.base).then((planeta): Cargado => ({ de: null, planeta })))
            .then((c) => { if (vivo) { setCargado(c); setFalla(false); } }, () => { if (vivo) setFalla(true); });
        return () => { vivo = false; };
    }, [en, listo, indice.base, indice.reciente, intento]);
    useEffect(() => { const o = new ResizeObserver(([e]) => setAncho(Math.floor(e.contentRect.width))); o.observe(medida.current!); return () => o.disconnect(); }, []);

    const tiras = useMemo(() => (!cargado ? [] : cargado.de ? tirasDe(cargado.de.lat, cargado.de.lon, cargado.datos.lugar, cargado.datos.reciente, cargado.datos.vecino, cierre) : tirasDelPlaneta(cargado.planeta, cierre)), [cargado, cierre]);
    const dichos = useMemo(() => tiras.map((t) => dice(t, antes, despues, indice, cargado?.de?.lat ?? 0, cargado?.de?.lon ?? 0)), [tiras, antes, despues, indice, cargado]);
    const va = useCallback((l: Lugar | null) => { setAviso(""); setAnio(null); setEn(l); if (campo.current) campo.current.value = ""; setOpciones([]); }, []);
    const propia = useUbicacion((p) => {
        if (p.m > LEJOS_M * 4) return;
        // A la décima de grado (11 km): alcanza para esta historia y el enlace que se comparta no dice dónde vive nadie.
        const lat = Math.round(p.la * 10) / 10, lon = Math.round(p.lo * 10) / 10;
        lugares().then((l) => va({ nombre: nombreDe(l, p.la, p.lo), lat, lon }), () => va({ nombre: "Tu ubicación", lat, lon }));
    });
    const escribe = (t: string) => { lugares().then((l) => { const x = deEtiqueta(l, t); if (x) va(x); else setOpciones(busca(l, t).map(etiqueta)); }, () => {}); };
    const envia = (e: FormEvent) => {
        e.preventDefault();
        const t = campo.current!.value.trim();
        if (!t) return;
        lugares().then((l) => { const x = resuelve(l, t); if (x) va(x); else setAviso("No está en la lista. Prueba con una ciudad cercana o con coordenadas: -33.45, -70.67"); }, () => setAviso("No se pudo bajar la lista de lugares. Inténtalo de nuevo."));
    };
    const cambia = (cual: "antes" | "despues", de: number) => setEpocas(([a, d]) => { const x = cual === "antes" ? a : d, y = { de, a: de + x.a - x.de }; return acomoda(cual === "antes" ? y : a, cual === "antes" ? d : y, cual, eje.de, eje.a); });
    const largo = (n: number) => setEpocas(([a, d]) => acomoda({ de: a.de, a: a.de + n - 1 }, { de: d.a - n + 1, a: d.a }, "despues", eje.de, eje.a));
    const senala = (e: PointerEvent) => { const r = medida.current!.getBoundingClientRect(), k = Math.floor(((e.clientX - r.left) / r.width) * (eje.a - eje.de + 1)); if (k >= 0 && k <= eje.a - eje.de) setAnio(eje.de + k); };
    const sube = () => arriba.current?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    const nombre = cargado ? (cargado.de?.nombre ?? TODO) : (en?.nombre ?? TODO), cargando = !falla && (cargado?.de ?? null) !== en;

    return (
        <>
            <section className="pl" ref={arriba}>
                <form className="pl-busca" onSubmit={envia}>
                    <label htmlFor="pl-campo">Ciudad, comuna o coordenadas</label>
                    <input id="pl-campo" ref={campo} list="pl-opciones" autoComplete="off" enterKeyHint="search" onFocus={() => { lugares().catch(() => {}); }} onChange={(e) => escribe(e.target.value)} aria-describedby="pl-aviso" />
                    <datalist id="pl-opciones">{opciones.map((o) => <option key={o} value={o} />)}</datalist>
                    <button type="submit" className="boton lleno">Ver</button>
                    <button type="button" className="boton linea" onClick={propia.pide}>Mi ubicación</button>
                    <button type="button" className="boton linea" aria-pressed={!en} onClick={() => va(en ? null : SANTIAGO)}>{en ? TODO : "Volver a Santiago"}</button>
                    <p id="pl-aviso" role="status">{aviso || diceUbicacion(propia.u, "escribe tu ciudad")}</p>
                    <SinUbicacion {...propia} otra="También puedes escribir tu ciudad." />
                </form>
                <div className="pl-mando"><Epocas eje={eje} ancho={ancho} antes={antes} despues={despues} cambia={cambia} largo={largo} /></div>
                <div className="pl-titulo"><h2 id="pl-lugar">{nombre}</h2><p>{anio ? `Año ${anio}` : ""}</p></div>
                {falla && <p className="pl-falla">No se pudieron bajar los datos de {en?.nombre ?? "todo el planeta"}. <button type="button" className="boton linea" onClick={() => { setFalla(false); setIntento((n) => n + 1); }}>Volver a intentar</button></p>}
                <div className="pl-tiras" aria-busy={cargando} onPointerMove={(e) => { if (e.pointerType === "mouse") senala(e); }} onPointerDown={senala} onPointerLeave={(e) => { if (e.pointerType === "mouse") setAnio(null); }}>
                    <div className="pl-tira pl-regla" aria-hidden="true"><div /><div ref={medida} /></div>
                    {!tiras.length && !falla && [0, 1, 2, 3].map((k) => <div key={k} className="pl-tira pl-vacia" />)}
                    {tiras.map((t, i) => {
                        const d = dichos[i], s = indice.series[t.id];
                        return (
                            <article key={t.id} className="pl-tira" data-id={t.id}>
                                <div className="pl-dice">
                                    <h3>{NOMBRES[t.id]}</h3>
                                    <p className="pl-grande">{d.grande}</p>
                                    <p>{d.chico}</p>
                                </div>
                                <div className="pl-dibujo">
                                    {ancho > 0 && <Grafico tira={t} eje={eje} ancho={ancho} usa={d.usa} />}
                                    {anio && ancho > 0 && <i style={{ left: xDe(eje, ancho, anio) }} />}
                                    {anio && ancho > 0 && <output style={xDe(eje, ancho, anio) > ancho / 2 ? { right: ancho - xDe(eje, ancho, anio) + 6 } : { left: xDe(eje, ancho, anio) + 6 }}>{enEsteAnio(t, anio)}</output>}
                                </div>
                                <Limites tira={t} eje={eje} />
                                <details><summary>{t.origen}. Cuánto creerle</summary><ul>{s.avisos.map((a) => <li key={a}>{a}</li>)}</ul></details>
                            </article>
                        );
                    })}
                </div>
                <label className="pl-anio">Año que se lee en las tiras <input type="range" min={eje.de} max={eje.a} value={anio ?? eje.a} onChange={(e) => setAnio(Number(e.target.value))} aria-valuetext={anio ? `${anio}. ${tiras.map((t) => `${NOMBRES[t.id]}: ${enEsteAnio(t, anio)}`).join(". ")}` : undefined} /></label>
            </section>
            <section>
                <h2 id="pl-hallazgos">Cuatro cosas que muestran los datos</h2>
                <ul className="pl-hallazgos">{indice.entradas.map((x) => <li key={x.texto}><button type="button" onClick={() => { setEpocas([{ de: x.antes[0], a: x.antes[1] }, { de: x.despues[0], a: x.despues[1] }]); const p = x.lugar; if (!p) va(null); else lugares().then((l) => va({ nombre: nombreDe(l, p[0], p[1]), lat: p[0], lon: p[1] }), () => va({ nombre: nombreDe([], p[0], p[1]), lat: p[0], lon: p[1] })); sube(); }}>{x.texto}</button></li>)}</ul>
            </section>
            <MapaPlaneta antes={antes} despues={despues} en={en} v={indice} elige={(lat, lon) => { const p = { lat: Math.round(lat * 10) / 10, lon: Math.round(lon * 10) / 10 }; lugares().then((l) => va({ nombre: nombreDe(l, p.lat, p.lon), ...p }), () => va({ nombre: nombreDe([], p.lat, p.lon), ...p })); sube(); }} />
            <Bajar en={cargado?.de ?? null} datos={cargado?.de ? cargado.datos : null} indice={indice} />
        </>
    );
}
