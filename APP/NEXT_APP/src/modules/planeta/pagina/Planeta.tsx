"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type MouseEvent, type PointerEvent } from "react";
import { sinMovimiento } from "@/lib/movimiento";
import { diceUbicacion, LEJOS_M } from "@/lib/ubicacion";
import { SinUbicacion, useUbicacion } from "@/modules/emergencia/Ubicame";
import { escribeEnlace, INICIO, leeEnlace, traeVista } from "../enlace";
import type { Indice } from "../lector/csv";
import type { Archivo, Periodo } from "../lector/lector";
import { busca, deEtiqueta, enChile, escrito, etiqueta, nombreDe, resuelve, type Lista, type Lugar } from "../lugares";
import { acomoda, dice, enEsteAnio, laQueSirve, PRIMERO, RADIO_POZOS, tirasDe, tirasDelPlaneta, type Id } from "../tiras";
import { archivo, delLugar, type DelLugar, type Version } from "../trae";
import { Bajar } from "./Bajar";
import { Epocas } from "./Epocas";
import { Grafico, Limites, xDe } from "./Grafico";
import { MapaPlaneta } from "./MapaPlaneta";

export type IndicePagina = Indice & Version & { series: Record<string, Indice["series"][string] & { avisos: string[]; /** Van solo si el lugar está en Chile. */ avisosChile?: string[] }>; entradas: { texto: string; lugar: [number, number] | null; nombre?: string; serie: string; antes: [number, number]; despues: [number, number] }[] };
const ULTIMA = "planeta-version", TODO = "Todo el planeta", SANTIAGO: Lugar = { nombre: "Santiago", ...INICIO.en! };
const NOMBRES: Record<Id, string> = { temperatura: "Temperatura", lluvia: "Lluvia", sismos: "Terremotos", pozos: "Pozos", agua: "Agua, nieve y hielo", fuego: "Superficie quemada" };
type Cargado = { de: Lugar; datos: DelLugar } | { de: null; planeta: Archivo };
const lugarEn = (lat: number, lon: number, nombre = ""): Lugar => (lat === SANTIAGO.lat && lon === SANTIAGO.lon ? SANTIAGO : { nombre, lat, lon });

let pedida: Promise<Lista> | null = null;
const lugares = () => (pedida ??= fetch("/planeta/lugares.json").then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<Lista>; }).catch((e) => { pedida = null; throw e; }));

export function Planeta({ indice: deFabrica }: { indice: IndicePagina }) {
    const [indice, setIndice] = useState(deFabrica), [listo, setListo] = useState(false), [leida, setLeida] = useState(false), [lista, setLista] = useState<Lista | null>(null);
    const [en, setEn] = useState<Lugar | null>(SANTIAGO), [[antes, despues], setEpocas] = useState<[Periodo, Periodo]>([INICIO.antes, INICIO.despues]);
    const [cargado, setCargado] = useState<Cargado | null>(null), [falla, setFalla] = useState(false), [intento, setIntento] = useState(0);
    const [aviso, setAviso] = useState(""), [opciones, setOpciones] = useState<string[]>([]), [ancho, setAncho] = useState(0), [anio, setAnio] = useState<number | null>(null);
    const medida = useRef<HTMLDivElement>(null), campo = useRef<HTMLInputElement>(null), arriba = useRef<HTMLElement>(null), titulo = useRef<HTMLHeadingElement>(null), turno = useRef(0), dedo = useRef<[number, number] | null>(null);
    const cierre = indice.cierre, eje = useMemo(() => ({ de: PRIMERO, a: cierre }), [cierre]), enlace = escribeEnlace({ en, antes, despues }), actual = useRef(enlace);
    const va = useCallback((l: Lugar | null) => { turno.current++; setAviso(""); setAnio(null); setFalla(false); setEn(l); setOpciones([]); if (campo.current) campo.current.value = ""; }, []);

    // La dirección manda al entrar y cuando se pega otra. Después, la página la va escribiendo.
    useEffect(() => {
        const lee = () => {
            if (!traeVista(location.hash)) { history.replaceState(history.state, "", actual.current || location.pathname); return; }
            // El año del calendario y no el de los datos que vinieron con la página: un enlace nuevo puede traer un año más.
            const v = leeEnlace(location.hash, new Date().getFullYear());
            setEpocas([v.antes, v.despues]); va(v.en && lugarEn(v.en.lat, v.en.lon)); setLeida(true);
        };
        queueMicrotask(lee); addEventListener("hashchange", lee);
        return () => removeEventListener("hashchange", lee);
    }, [va]);
    useEffect(() => {
        // El índice del servidor puede ser más nuevo que el que vino con la página: cada mes se agregan datos. Si no contesta luego, se sigue sin él.
        fetch("/api/planeta/indice.json", { signal: AbortSignal.timeout(4000) }).then((x) => (x.ok ? x.json() : null)).then((x: IndicePagina | null) => { if (!x) return; setIndice(x); try { localStorage.setItem(ULTIMA, JSON.stringify({ base: x.base, reciente: x.reciente, cierre: x.cierre })); } catch { /* sin espacio o bloqueado */ } })
            // Sin internet, los archivos guardados son los de la última versión que se vio, y no los de fábrica.
            .catch(() => { try { const u = JSON.parse(localStorage.getItem(ULTIMA) ?? "null") as Version & { cierre: number } | null; if (u) setIndice({ ...deFabrica, ...u }); } catch { /* nada guardado */ } }).finally(() => setListo(true));
    }, [deFabrica]);
    // Al arrastrar una época la dirección cambia decenas de veces, y Safari corta la página si se escribe más de 100 en medio minuto.
    useEffect(() => {
        actual.current = enlace;
        if (!leida) return;
        const t = setTimeout(() => { try { if (location.hash !== enlace) history.replaceState(history.state, "", enlace || location.pathname); } catch { /* el enlace queda atrás; la página sigue */ } }, 350);
        return () => clearTimeout(t);
    }, [leida, enlace]);

    useEffect(() => {
        if (!listo || !leida) return;
        let vivo = true;
        const v = { base: indice.base, reciente: indice.reciente };
        (en ? delLugar(en.lat, en.lon, v).then((datos): Cargado => ({ de: en, datos })) : archivo("planeta.gz", v.base).then((planeta): Cargado => ({ de: null, planeta })))
            .then((c) => { if (vivo) { setCargado(c); setFalla(false); } }, () => { if (vivo) setFalla(true); });
        return () => { vivo = false; };
    }, [en, listo, leida, indice.base, indice.reciente, intento]);
    const faltaNombre = !!en && !en.nombre && !lista;
    useEffect(() => { if (faltaNombre) lugares().then(setLista, () => {}); }, [faltaNombre]);
    useEffect(() => { const o = new ResizeObserver(([e]) => setAncho(Math.floor(e.contentRect.width))); o.observe(medida.current!); return () => o.disconnect(); }, []);

    const seLlama = (l: Lugar | null): string => (!l ? TODO : l.nombre || (lista ? nombreDe(lista, ...(l.cerca ?? [l.lat, l.lon] as [number, number])) : escrito(l.lat, l.lon)));
    const de = cargado?.de ?? null, chile = !!de && enChile(de.lat, de.lon);
    const todas = useMemo(() => (!cargado ? [] : cargado.de ? tirasDe(cargado.de.lat, cargado.de.lon, cargado.datos.lugar, cargado.datos.reciente, cargado.datos.vecino, cierre) : tirasDelPlaneta(cargado.planeta, cierre)), [cargado, cierre]);
    const tiras = useMemo(() => todas.map((t) => laQueSirve(t, antes, despues)), [todas, antes, despues]);
    const dichos = useMemo(() => tiras.map((t) => dice(t, antes, despues, indice, de?.lat ?? 0, de?.lon ?? 0, chile)), [tiras, antes, despues, indice, de, chile]);

    const propia = useUbicacion((p) => {
        if (p.m > LEJOS_M * 20) { setAviso("La ubicación salió muy aproximada. Escribe tu ciudad."); return; }
        // A la décima de grado (11 km): alcanza para esta historia y el enlace que se comparta no dice dónde vive nadie.
        const lat = Math.round(p.la * 10) / 10, lon = Math.round(p.lo * 10) / 10;
        if (en?.lat !== lat || en.lon !== lon) va({ nombre: "", lat, lon, cerca: [p.la, p.lo] });
    });
    /** Lo que elige la persona manda: la ubicación que se sigue afinando deja de moverla. */
    const elige = (l: Lugar | null) => { propia.olvida(); va(l); };
    const escribe = (t: string) => { const n = ++turno.current; lugares().then((l) => { if (n !== turno.current) return; const x = deEtiqueta(l, t); if (x) elige(x); else setOpciones(busca(l, t).map(etiqueta)); }, () => {}); };
    const envia = (e: FormEvent) => {
        e.preventDefault();
        const t = campo.current!.value.trim(), coordenadas = resuelve([], t);
        if (!t) return;
        if (coordenadas) { elige(coordenadas); return; }
        const n = ++turno.current; setAviso("Buscando…");
        lugares().then((l) => { if (n !== turno.current) return; const x = resuelve(l, t); if (x) elige(x); else setAviso("No está en la lista. Prueba con una ciudad cercana o con coordenadas: -33.45, -70.67"); }, () => { if (n === turno.current) setAviso("No se pudo bajar la lista de lugares. Inténtalo de nuevo o escribe coordenadas."); });
    };
    const cambia = (cual: "antes" | "despues", desde: number) => setEpocas(([a, d]) => { const x = cual === "antes" ? a : d, y = { de: desde, a: desde + x.a - x.de }; return acomoda(cual === "antes" ? y : a, cual === "antes" ? d : y, cual, eje.de, eje.a); });
    const largo = (n: number) => setEpocas(([a, d]) => acomoda({ de: a.de, a: a.de + n - 1 }, { de: d.a - n + 1, a: d.a }, "despues", eje.de, eje.a));

    const senala = (e: MouseEvent) => { const r = medida.current!.getBoundingClientRect(), k = Math.floor(((e.clientX - r.left) / r.width) * (eje.a - eje.de + 1)); if (k >= 0 && k <= eje.a - eje.de) setAnio(eje.de + k); };
    // Con el dedo, de lado lee los años; hacia abajo, baja la página.
    const mueve = (e: PointerEvent) => { if (e.pointerType === "mouse") { senala(e); return; } const [x, y] = dedo.current ?? [e.clientX, e.clientY], dx = Math.abs(e.clientX - x); if (dx > 8 && dx > Math.abs(e.clientY - y)) senala(e); };
    /** A la tira de la que habla el hallazgo o, si no hay, al principio. El foco va al nombre del lugar. */
    const sube = (serie?: string) => {
        const t = serie ? arriba.current?.querySelector(`[data-id="${serie}"]`) : null;
        (t ?? arriba.current)?.scrollIntoView({ block: t ? "center" : "start", behavior: sinMovimiento() ? "instant" : "smooth" }); titulo.current?.focus({ preventScroll: true });
    };
    const cargando = !falla && (!cargado || cargado.de !== en), nombre = seLlama(cargado ? de : en), quiere = seLlama(en);
    const estacion = (id: Id) => todas.find((t) => t.id === id)?.estacion;

    return (
        <>
            <section className="pl" ref={arriba}>
                <form className="pl-busca" onSubmit={envia}>
                    <label htmlFor="pl-campo">Ciudad, comuna o coordenadas</label>
                    <input id="pl-campo" ref={campo} list="pl-opciones" autoComplete="off" enterKeyHint="search" onFocus={() => { lugares().catch(() => {}); }} onChange={(e) => escribe(e.target.value)} aria-describedby="pl-aviso" />
                    <datalist id="pl-opciones">{opciones.map((o) => <option key={o} value={o} />)}</datalist>
                    <button type="submit" className="boton lleno">Ver</button>
                    <button type="button" className="boton linea" onClick={propia.pide}>Mi ubicación</button>
                    <button type="button" className="boton linea" onClick={() => elige(en ? null : SANTIAGO)}>{en ? TODO : "Volver a Santiago"}</button>
                    <p id="pl-aviso" role="status">{aviso || diceUbicacion(propia.u, "escribe tu ciudad")}</p>
                    <SinUbicacion {...propia} otra="También puedes escribir tu ciudad." />
                </form>
                <div className="pl-mando"><Epocas eje={eje} ancho={ancho} antes={antes} despues={despues} cambia={cambia} largo={largo} /></div>
                <div className="pl-titulo"><h2 id="pl-lugar" ref={titulo} tabIndex={-1}>{nombre}</h2><p>{anio ? `Año ${anio}` : ""}</p></div>
                <p className="ub-voz" role="status">{falla ? "" : cargando ? `Bajando los datos de ${quiere}` : `Datos de ${nombre}`}</p>
                <div role="alert">{falla && <p className="pl-falla">No se pudieron bajar los datos de {en ? quiere : "todo el planeta"}. <button type="button" className="boton linea" onClick={() => { setFalla(false); setIntento((n) => n + 1); titulo.current?.focus({ preventScroll: true }); }}>Volver a intentar</button></p>}</div>
                <div className="pl-tiras" aria-busy={cargando} onPointerDown={(e) => { dedo.current = [e.clientX, e.clientY]; }} onPointerMove={mueve} onClick={(e) => { if (!(e.target as Element).closest("details")) senala(e); }} onPointerLeave={(e) => { if (e.pointerType === "mouse") setAnio(null); }}>
                    <div className="pl-tira pl-regla" aria-hidden="true"><div /><div ref={medida} /></div>
                    {!tiras.length && !falla && [0, 1, 2, 3].map((k) => <div key={k} className="pl-tira pl-vacia" />)}
                    {tiras.map((t, i) => {
                        const d = dichos[i], s = indice.series[t.avisos], x = anio ? xDe(eje, ancho, anio) : 0;
                        return (
                            <article key={t.id} className="pl-tira" data-id={t.id}>
                                <div className="pl-dice">
                                    <h3>{NOMBRES[t.id]}</h3>
                                    <p className="pl-grande">{d.grande}</p>
                                    {d.chico && <p>{d.chico}</p>}
                                </div>
                                <div className="pl-dibujo">
                                    {ancho > 0 && <Grafico tira={t} eje={eje} ancho={ancho} usa={d.usa} desde={d.desde} />}
                                    {anio && ancho > 0 && <><i style={{ left: x }} /><span className="pl-lee" aria-hidden="true" style={x > ancho / 2 ? { right: ancho - x + 6 } : { left: x + 6 }}>{enEsteAnio(t, anio)}</span></>}
                                </div>
                                <Limites tira={t} eje={eje} />
                                <details><summary>{t.origen}. Cuánto creerle</summary><ul>{[...s.avisos, ...(chile ? s.avisosChile ?? [] : [])].map((a) => <li key={a}>{a}</li>)}</ul></details>
                            </article>
                        );
                    })}
                    {de && todas.length > 0 && !todas.some((t) => t.id === "pozos") && <p className="pl-aclara">Pozos: no hay uno con registro publicado a {RADIO_POZOS} km o menos.</p>}
                </div>
                <label className="pl-anio">Año que se lee <input type="range" min={eje.de} max={eje.a} value={anio ?? eje.a} onChange={(e) => setAnio(Number(e.target.value))} aria-valuetext={anio ? `${anio}. ${tiras.map((t) => `${NOMBRES[t.id]}: ${enEsteAnio(t, anio)}`).join(". ")}` : undefined} /></label>
            </section>
            <section>
                <h2 id="pl-hallazgos">Lo que muestran los datos</h2>
                <ul className="pl-hallazgos">{indice.entradas.map((x) => <li key={x.texto}><button type="button" onClick={() => { setEpocas([{ de: x.antes[0], a: x.antes[1] }, { de: x.despues[0], a: x.despues[1] }]); elige(x.lugar && lugarEn(...x.lugar, x.nombre)); sube(x.serie); }}>{x.texto}</button></li>)}</ul>
            </section>
            <MapaPlaneta antes={antes} despues={despues} en={en} nombre={quiere} v={indice} elige={(lat, lon) => { elige(lugarEn(Math.round(lat * 10) / 10, Math.round(lon * 10) / 10)); sube(); }} />
            <Bajar en={de} nombre={nombre} datos={cargado?.de ? cargado.datos : null} estaciones={{ lluvia: estacion("lluvia"), temperatura: estacion("temperatura") }} indice={indice} />
        </>
    );
}
