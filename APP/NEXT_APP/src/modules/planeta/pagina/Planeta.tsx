"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Compartir } from "@/components/Compartir";
import { sinMovimiento } from "@/lib/movimiento";
import { sinCortes } from "@/lib/sin-cortes";
import { diceUbicacion, LEJOS_M } from "@/lib/ubicacion";
import { SinUbicacion, useUbicacion } from "@/modules/emergencia/Ubicame";
import { Buscador } from "@/modules/mapa/pagina/Buscador";
import { BAJANDO } from "@/modules/mapa/pagina/filas";
import { Indicadores, type Linea } from "@/modules/mapa/pagina/Indicadores";
import "@/modules/mapa/pagina/mapa.css";
import { escribeEnlace, INICIO, leeEnlace, NOMBRE_INICIO, traeVista } from "../enlace";
import type { Indice } from "../lector/csv";
import type { Archivo, Periodo } from "../lector/lector";
import { enChile, escrito, nombreDe, type Lista, type Lugar } from "../lugares";
import { NOMBRES, renglon, respuesta } from "../resumen";
import { anios, cuando } from "../paisaje/resumen";
import { dice, laQueSirve, periodo, PRIMERO, RADIO_POZOS, tirasDe, tirasDelPlaneta, type Id } from "../tiras";
import { archivo, delLugar, type DelLugar, type Version } from "../trae";
import { Bajar } from "./Bajar";
import { Detalle } from "./Detalle";
import { Epocas } from "./Epocas";
import { MapaCambio, tieneMapa, useCambio } from "./MapaCambio";
import { Paisaje, puntoDe, usePaisaje } from "./Paisaje";
import { CAMBIOS, degradado } from "./pinturas";

export type IndicePagina = Indice & Version & { series: Record<string, Indice["series"][string] & { avisos: string[]; /** Van solo si el lugar está en Chile. */ avisosChile?: string[] }>; entradas: { texto: string; lugar: [number, number] | null; nombre?: string; serie: string; antes: [number, number]; despues: [number, number] }[] };
const ULTIMA = "planeta-version", SANTIAGO: Lugar = { nombre: NOMBRE_INICIO, ...INICIO.en! }, TODO = "todo el planeta";
type Cargado = { de: Lugar; datos: DelLugar } | { de: null; planeta: Archivo };
const lugarEn = (lat: number, lon: number, nombre = ""): Lugar => (lat === SANTIAGO.lat && lon === SANTIAGO.lon ? SANTIAGO : { nombre, lat, lon });
const igual = (a: Periodo, b: Periodo) => a.de === b.de && a.a === b.a;
const DICE = { si: "Cambió", quizas: "Quizás", no: "Igual" } as const;
/** Lo que se mide en casi todas partes: ocupa su lugar mientras llegan los datos. */
const ESPERAN: readonly Id[] = ["temperatura", "lluvia", "sismos", "agua"];

let pedida: Promise<Lista> | null = null;
const lugares = () => (pedida ??= fetch("/planeta/lugares.json").then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<Lista>; }).catch((e) => { pedida = null; throw e; }));

/** /planeta: el mapa, el buscador y la lista de /mapa, con otra pregunta. Allá, qué pasa ahora; aquí, cuánto cambió ese mismo lugar. */
export function Planeta({ indice: deFabrica, primera, migas, children }: { indice: IndicePagina; /** Lo que se dice del lugar con que abre, escrito en el servidor. */ primera: string; migas: ReactNode; /** Lo que sigue a las descargas. */ children: ReactNode }) {
    const [indice, setIndice] = useState(deFabrica), [listo, setListo] = useState(false), [leida, setLeida] = useState(false), [lista, setLista] = useState<Lista | null>(null);
    const [en, setEn] = useState<Lugar | null>(SANTIAGO), [[antes, despues], setEpocas] = useState<[Periodo, Periodo]>([INICIO.antes, INICIO.despues]), [ver, setVer] = useState<Id | null>(INICIO.ver);
    const [cargado, setCargado] = useState<Cargado | null>(null), [falla, setFalla] = useState(false), [intento, setIntento] = useState(0), [aviso, setAviso] = useState("");
    const dicho = useRef<HTMLParagraphElement>(null), cierre = indice.cierre, eje = useMemo(() => ({ de: PRIMERO, a: cierre }), [cierre]), enlace = escribeEnlace({ en, antes, despues, ver }), actual = useRef(enlace), /** La dirección que ya se leyó o se escribió. Con otra puesta, alguien acaba de pegar un enlace: manda ese. */ leido = useRef<string | null>(null);
    const va = useCallback((l: Lugar | null) => { setAviso(""); setFalla(false); setEn(l); }, []);

    // La dirección manda al entrar y cuando se pega otra. Después, la página la va escribiendo.
    useEffect(() => {
        const lee = () => {
            if (!traeVista(location.hash)) { history.replaceState(history.state, "", actual.current || location.pathname); leido.current = location.hash; return; }
            leido.current = location.hash;
            // El año del calendario y no el de los datos que vinieron con la página: un enlace nuevo puede traer un año más.
            const v = leeEnlace(location.hash, new Date().getFullYear());
            setEpocas([v.antes, v.despues]); setVer(v.ver); va(v.en && lugarEn(v.en.lat, v.en.lon)); setLeida(true);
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
    // Safari corta la página si se escribe la dirección más de 100 veces en medio minuto.
    useEffect(() => {
        actual.current = enlace;
        if (!leida) return;
        const t = setTimeout(() => { if (location.hash === enlace || location.hash !== leido.current) return; try { history.replaceState(history.state, "", enlace || location.pathname); leido.current = location.hash; } catch { /* el enlace queda atrás; la página sigue */ } }, 350);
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

    const seLlama = (l: Lugar | null): string => (!l ? TODO : l.nombre || (lista ? nombreDe(lista, ...(l.cerca ?? [l.lat, l.lon] as [number, number])) : escrito(l.lat, l.lon)));
    // Al cambiar de lugar se vacía lo anterior: una cifra de Santiago bajo el nombre de Tokio sería falsa.
    const vale = cargado && cargado.de === en ? cargado : null, chile = !!en && enChile(en.lat, en.lon), nombre = seLlama(en), paisaje = usePaisaje(chile && listo && leida ? en : null);
    const todas = useMemo(() => (!vale ? [] : vale.de ? tirasDe(vale.de.lat, vale.de.lon, vale.datos.lugar, vale.datos.reciente, vale.datos.vecino, cierre) : tirasDelPlaneta(vale.planeta, cierre)), [vale, cierre]);
    const tiras = useMemo(() => todas.map((t) => laQueSirve(t, antes, despues)), [todas, antes, despues]);
    const dichos = useMemo(() => tiras.map((t) => dice(t, antes, despues, indice, en?.lat ?? 0, en?.lon ?? 0, chile)), [tiras, antes, despues, indice, en, chile]);
    const renglones = useMemo(() => tiras.map((t, i) => renglon(t, dichos[i]!)), [tiras, dichos]);

    const propia = useUbicacion((p) => {
        if (p.m > LEJOS_M * 20) { setAviso("La ubicación salió muy aproximada. Escribe tu ciudad."); return; }
        // A la décima de grado (11 km): alcanza para esta historia y el enlace que se comparta no dice dónde vive nadie.
        const lat = Math.round(p.la * 10) / 10, lon = Math.round(p.lo * 10) / 10;
        if (en?.lat !== lat || en.lon !== lon) va({ nombre: "", lat, lon, cerca: [p.la, p.lo] });
    });
    /** Lo que elige la persona manda: la ubicación que se sigue afinando deja de moverla. */
    const elige = (l: Lugar | null) => { propia.olvida(); va(l); };

    const i = tiras.findIndex((t) => t.id === ver), abierta = i < 0 ? null : tiras[i]!, suyo = i < 0 ? null : dichos[i]!, serie = abierta && indice.series[abierta.avisos];
    const cambio = useCambio(tieneMapa(ver) ? ver : null, antes, despues, indice, listo && leida), espera = !vale && !falla;
    const visto = paisaje.dicho, delPaisaje: Linea = { id: "paisaje", n: NOMBRES.paisaje, cifra: visto?.cambio ? DICE[visto.cambio] : null, corta: visto?.cambio === "si" ? anios(visto) : visto?.cambio === "quizas" ? "poco claro" : "desde 2017", sin: visto || paisaje.falla ? "Sin datos" : BAJANDO };
    const otras: Linea[] = renglones.length ? renglones.map((r) => ({ ...r, sin: "Sin datos" })) : falla ? [] : (en ? ESPERAN : (["temperatura", "sismos", "fuego"] as const)).map((id) => ({ id, n: NOMBRES[id], cifra: null, corta: "", sin: BAJANDO }));
    const lineas = chile && !falla ? [delPaisaje, ...otras] : otras;
    const deInicio = en === SANTIAGO && igual(antes, INICIO.antes) && igual(despues, INICIO.despues),
        frase = falla ? "" : espera ? (deInicio ? primera : "") : respuesta(en ? nombre : null, renglones, tiras, dichos, antes), estacion = (id: Id) => todas.find((t) => t.id === id)?.estacion;

    return (<>
        <div className="mp pl">
            <div className="mp-panel">
                <div className="mp-cabeza">{migas}
                    <div className="mp-titulo"><h1>¿Cuánto cambió tu lugar?</h1></div>
                    <p className="pl-respuesta" id="pl-respuesta" ref={dicho} tabIndex={-1} role="status">{frase ? sinCortes(frase) : espera ? <span className="mp-baja">{`Bajando los datos de ${nombre}`}</span> : ""}</p>
                    <div role="alert">{falla && <p className="pl-falla">No se pudieron bajar los datos de {nombre}. <button type="button" className="boton linea" onClick={() => { setFalla(false); setIntento((n) => n + 1); dicho.current?.focus({ preventScroll: true }); }}>Volver a intentar</button></p>}</div>
                    <Buscador centros={[]} pais="Chile" puesto={en ? nombre : null} aviso={aviso || diceUbicacion(propia.u, "escribe tu ciudad")} alAvisar={setAviso} alQuitar={() => elige(null)} ubicando={propia.u?.e === "pidiendo"} alUbicar={propia.pide}
                        alComuna={() => {}} alCiudad={(c) => elige({ nombre: c[1] === "Chile" ? c[0] : `${c[0]}, ${c[1]}`, lat: c[2], lon: c[3] })} alPunto={(p) => elige({ nombre: "", lat: p.la, lon: p.lo })}>
                        <SinUbicacion {...propia} otra="También puedes escribir tu ciudad." />
                    </Buscador>
                    <p className="mp-pasos">
                        <button type="button" onClick={() => elige(en ? null : SANTIAGO)}>{en ? "Todo el planeta" : "Volver a Santiago"}</button>
                        <Compartir ruta={`/planeta${enlace}`} titulo={ver === "paisaje" && visto?.cambio === "si" && !en?.cerca ? `Mira cómo cambió ${nombre} ${cuando(visto)}` : frase || "¿Cuánto cambió tu lugar?"} />
                    </p>
                </div>
                <div className="mp-datos">
                    <Epocas antes={antes} despues={despues} cierre={cierre} alCambiar={setEpocas} />
                    <Indicadores titulo="Qué cambió" lineas={lineas} ver={ver ?? ""} de={`${enlace},${espera}`} alElegir={(v) => setVer(v as Id | null)}>
                        {ver === "paisaje" && en && chile ? <Paisaje en={en} nombre={nombre} {...paisaje} ir={(lat, lon) => escribeEnlace({ en: { lat, lon }, antes, despues, ver })} /> : abierta && suyo && serie ? <Detalle key={abierta.id} tira={abierta} dicho={suyo} eje={eje} epocas={[antes, despues]} avisos={[...serie.avisos, ...(chile ? serie.avisosChile ?? [] : [])]}>
                            {tieneMapa(abierta.id) && <div className="pl-escala">
                                <p className="mp-escala"><i style={{ background: degradado(CAMBIOS[abierta.id].rampa, CAMBIOS[abierta.id].tope) }} />{CAMBIOS[abierta.id].marcas.map((m) => <span key={m}>{m}</span>)}</p>
                                <p className="pl-aclara" role="status">{cambio.falla ? <>No se pudo bajar el mapa. <button type="button" className="mp-mas" onClick={cambio.deNuevo}>Volver a intentar</button></> : cambio.sinPar ? "El mapa va por décadas enteras y esas épocas no calzan." : cambio.par ? `En el mapa, ${periodo(cambio.par[1])} contra ${periodo(cambio.par[0])}: va por décadas enteras.${abierta.id === "lluvia" ? " El porcentaje es de lo que llovía entre 1951 y 1980." : ""} Sin color, faltan datos.` : ""}</p>
                            </div>}
                        </Detalle> : espera && <div className="pl-espera" aria-hidden="true" />}
                    </Indicadores>
                    {vale?.de && !todas.some((t) => t.id === "pozos") && <p className="pl-aclara">Pozos: no hay uno con registro publicado a unos {RADIO_POZOS}&nbsp;km a la redonda.</p>}
                    {en && <p className="mp-pasa"><a href={`/mapa#en=${+en.lat.toFixed(2)},${+en.lon.toFixed(2)}`}>Qué pasa ahora en {nombre}</a></p>}
                </div>
            </div>
            <div className="mp-lado"><MapaCambio ver={ver === "paisaje" && !chile ? null : ver} cambio={cambio} en={en} punto={en && (ver === "paisaje" ? puntoDe(en) : [en.lat, en.lon])} nombre={nombre} sismos={en ? (abierta?.sismos ?? null) : null} desde={suyo?.desde ?? 5.5} usa={[antes, despues]} v={indice} alTocar={(la, lo) => { const k = ver === "paisaje" ? 100 : 10; elige(lugarEn(Math.round(la * k) / k, Math.round(lo * k) / k)); }} /></div>
        </div>
        <div className="ancho pl-abajo">
            <section>
                <h2 id="pl-hallazgos">Lo que muestran los datos</h2>
                <ul className="pl-hallazgos">{indice.entradas.map((x) => <li key={x.texto}><button type="button" onClick={() => { setEpocas([{ de: x.antes[0], a: x.antes[1] }, { de: x.despues[0], a: x.despues[1] }]); setVer(x.serie as Id); elige(x.lugar && lugarEn(...x.lugar, x.nombre)); scrollTo({ top: 0, behavior: sinMovimiento() ? "instant" : "smooth" }); dicho.current?.focus({ preventScroll: true }); }}>{x.texto}</button></li>)}</ul>
            </section>
            <Bajar en={vale?.de ?? null} nombre={nombre} datos={vale?.de ? vale.datos : null} estaciones={{ lluvia: estacion("lluvia"), temperatura: estacion("temperatura") }} indice={indice} />
            {children}
        </div>
    </>);
}
