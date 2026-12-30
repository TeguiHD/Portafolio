"use client";

import dynamic from "next/dynamic";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { ToolPageHeader, dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { ToolAccessBlocked } from "@/components/tools/ToolAccessBlocked";
import { ZonaArchivos } from "@/components/tools/documentos/ZonaArchivos";
import { Accion, Estado, LadoCabecera, MesaDos } from "@/components/tools/mesa/MesaDos";
import { useToolTracking } from "@/hooks/useDebounce";
import { useToolAccess } from "@/hooks/useToolAccess";
import { traerEjemplo } from "@/lib/tools/ejemplos";
import { heicAJpg } from "@/lib/tools/heic";
import { leerArchivo } from "@/lib/tools/metadatos-archivo";
import { estimador, PESO_MB, type Zona } from "@/lib/tools/ubicar/estima";
import { BUSCADORES, enCommons, huella, type Hallazgo } from "@/lib/tools/ubicar/origen";
import { ACIERTO } from "@/lib/tools/ubicar/regla";
import { TOPE_KM } from "@/lib/tools/ubicar/region";
import "@/components/tools/chile/chile.css";
import "@/components/tools/documentos/documentos.css";
import "./ubicar.css";

const SLUG = "ubicar-foto";
const MapaZona = dynamic(() => import("./MapaZona").then((m) => m.MapaZona), { ssr: false, loading: () => <div className="uf-mapa" /> });

interface Foto { nombre: string; ver: Blob; url: string; lugar: { lat: number; lon: number } | null; fecha: string }
type Origen = { t: "busca" } | { t: "listo"; l: Hallazgo[] } | { t: "falla" };
type Fase = { t: "nada" } | { t: "baja"; mb: number } | { t: "mira" } | { t: "zona"; z: Zona } | { t: "falla" };

const PAIS = new Intl.DisplayNames("es-CL", { type: "region" }), Y = new Intl.ListFormat("es-CL", { type: "disjunction" });
const nombre = (p: string) => PAIS.of(p) ?? p;
/** Dos cifras bastan: el círculo no es más fino que eso. */
const redondo = (km: number) => { const p = 10 ** Math.max(0, Math.floor(Math.log10(km)) - 1); return (Math.round(km / p) * p).toLocaleString("es-CL"); };
function dice(z: Zona): string {
    if (z.radio > TOPE_KM || !z.paises.length) return "No lo sé: no veo nada que distinga este lugar de otros.";
    const [a, ...otros] = z.paises.slice(0, 4).map(nombre);
    return `Lo más probable es ${a}.${otros.length ? ` También podría ser ${Y.format(otros)}.` : ""}`;
}

export function Ubicar() {
    const { isLoading, isAuthorized, accessType, toolName } = useToolAccess(SLUG);
    const { trackImmediate } = useToolTracking(SLUG);
    const [foto, setFoto] = useState<Foto | null>(null), [falla, setFalla] = useState(""), [origen, setOrigen] = useState<Origen>({ t: "busca" }), [fase, setFase] = useState<Fase>({ t: "nada" });
    const corta = useRef<AbortController | null>(null), motor = useRef<ReturnType<typeof estimador> | null>(null), puesto = useRef(false);
    useEffect(() => () => { corta.current?.abort(); motor.current?.cierra(); }, []);
    const url = foto?.url; useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

    const estima = useCallback(async (ver: Blob, senal: AbortSignal) => {
        setFase({ t: "mira" });
        try {
            const z = await (motor.current ??= estimador()).mira(ver, (mb, listo) => { if (!senal.aborted && !puesto.current) setFase(listo ? { t: "mira" } : { t: "baja", mb }); }, senal);
            puesto.current = true; setFase({ t: "zona", z }); trackImmediate("process", { type: "zona" });
        } catch { if (!senal.aborted) setFase({ t: "falla" }); }
    }, [trackImmediate]);
    const pregunta = useCallback(async (archivo: Blob, senal: AbortSignal) => {
        setOrigen({ t: "busca" });
        try { const l = await enCommons(await huella(archivo)); if (!senal.aborted) setOrigen({ t: "listo", l }); } catch { if (!senal.aborted) setOrigen({ t: "falla" }); }
    }, []);
    const cruda = useRef<File | null>(null);
    const cargar = useCallback(async (archivo: File) => {
        corta.current?.abort(); const c = corta.current = new AbortController(); setFalla("");
        const l = await leerArchivo(archivo); if (c.signal.aborted) return;
        if (l.clase !== "foto" || !l.lectura) { setFalla(l.clase === "foto" ? l.falla : "Sirven fotos JPG, PNG, WebP o HEIC."); return; }
        let ver: Blob = l.archivo; if (l.archivo.type === "image/heic") try { ver = await heicAJpg(l.archivo, .9); } catch { setFalla("Este navegador no pudo abrir la foto HEIC. Pásala a JPG y vuelve a soltarla."); return; }
        if (c.signal.aborted) return;
        cruda.current = archivo; setFase({ t: "nada" });
        setFoto({ nombre: archivo.name, ver, url: URL.createObjectURL(ver), lugar: l.lectura.lugar, fecha: l.lectura.datos.find((d) => d.grupo === "cuando")?.valor ?? "" });
        trackImmediate("process", { type: "leer" }); void pregunta(archivo, c.signal);
        // Con el modelo ya bajado, la siguiente foto no necesita que se lo pidan.
        if (puesto.current) void estima(ver, c.signal);
    }, [estima, pregunta, trackImmediate]);
    const quitar = () => { corta.current?.abort(); setFoto(null); setFase({ t: "nada" }); setFalla(""); };

    if (isLoading) return null;
    if (!isAuthorized) return <ToolAccessBlocked accessType={accessType} toolName={toolName || "¿Dónde es esta foto?"} />;

    const senal = () => (corta.current?.signal.aborted === false ? corta.current : (corta.current = new AbortController())).signal;
    const entrada = (
        <>
            <LadoCabecera titulo="Tu foto">{foto ? <Accion onClick={quitar}>Quitar</Accion> : null}</LadoCabecera>
            <ZonaArchivos clases={[]} chica={!!foto} titulo={foto ? "Elegir otra" : "Elegir una foto"} alRecibir={() => { }} todo={(a) => void cargar(a[0]!)} />
            {foto ? null : <div className="md-fila-acciones"><Accion onClick={() => void traerEjemplo("santiago").then(cargar).catch(() => setFalla("No se pudo bajar el ejemplo."))}>Probar con un ejemplo</Accion></div>}
            <p className="cl-estado cl-mal" role="alert">{falla}</p>
            {foto ? <img className="mt-vista uf-vista" src={foto.url} alt={`Vista previa de ${foto.nombre}`} /> : null}
        </>
    );
    const resultado = !foto ? (
        <>
            <LadoCabecera titulo="Qué busca" />
            <ul className="dn-lectura">
                <li>Si el archivo guarda dónde se tomó.</li>
                <li>De qué página salió, si es una imagen de Wikimedia Commons.</li>
                <li>En qué zona del mundo pudo ser, por cómo se ve.</li>
            </ul>
            <p className="cl-nota">Sirve con calles, edificios y paisajes. Con fotos de Chile falla más. No reconoce personas.</p>
            <Estado partes={[dondeSeProcesa(SLUG)]} />
        </>
    ) : (
        <>
            <LadoCabecera titulo="Lo que dice el archivo" />
            {foto.lugar ? (
                <p className="mt-lugar">
                    <span>{foto.lugar.lat.toFixed(5)}, {foto.lugar.lon.toFixed(5)}</span>
                    <a href={`https://www.openstreetmap.org/?mlat=${foto.lugar.lat.toFixed(5)}&mlon=${foto.lugar.lon.toFixed(5)}#map=16/${foto.lugar.lat.toFixed(5)}/${foto.lugar.lon.toFixed(5)}`} target="_blank" rel="noopener noreferrer">Ver en el mapa</a>
                </p>
            ) : <p className="uf-dice">No guarda dónde se tomó.</p>}
            {foto.lugar || foto.fecha ? <p className="cl-nota">{foto.fecha ? `Fecha anotada: ${foto.fecha}. ` : ""}Lo anotó la cámara, y se puede cambiar.</p> : null}
            <div className="md-seccion" aria-live="polite">
                <h3>De dónde salió</h3>
                {origen.t === "busca" ? <p className="uf-dice">Preguntando a Wikimedia Commons…</p> : origen.t === "falla" ? (
                    <><p className="uf-dice">Wikimedia Commons no contestó.</p><div className="md-fila-acciones"><Accion onClick={() => { if (cruda.current) void pregunta(cruda.current, senal()); }}>Preguntar de nuevo</Accion></div></>
                ) : origen.l.length ? origen.l.map((h) => <Encontrada key={h.url} h={h} />) : <p className="uf-dice">Este archivo no está en Wikimedia Commons.</p>}
                {origen.t !== "busca" ? <p className="cl-nota">Para buscarla en el resto de la web: {BUSCADORES.map((b, i) => <Fragment key={b.n}>{i ? (i === BUSCADORES.length - 1 ? " o " : ", ") : ""}<a href={b.url} target="_blank" rel="noopener noreferrer">{b.n}</a></Fragment>)}. Ahí la subes tú, y la foto sí les llega.{foto.lugar ? "" : " Si hallas otra copia, suéltala aquí: puede traer el lugar que a esta le borraron."}</p> : null}
            </div>
            <div className="md-seccion">
                <h3>Por cómo se ve</h3>
                {fase.t === "nada" ? (
                    <><div className="md-fila-acciones"><Accion principal onClick={() => void estima(foto.ver, senal())}>Estimar la zona</Accion></div>
                        <p className="cl-nota">La primera vez baja {PESO_MB}&nbsp;MB, que quedan guardados. Mejor con Wi‑Fi.</p></>
                ) : fase.t === "baja" ? (
                    <><p className="uf-dice">Bajando el modelo: {Math.round(fase.mb)} de {PESO_MB}&nbsp;MB</p><progress className="do-avance" max={PESO_MB} value={Math.min(fase.mb, PESO_MB)} aria-label="Descarga del modelo" /></>
                ) : fase.t === "mira" ? <p className="uf-dice">Comparando con 100.000 lugares…</p> : fase.t === "falla" ? (
                    <><p className="uf-dice">No se pudo estimar. Revisa la conexión o cierra otras pestañas.</p><div className="md-fila-acciones"><Accion onClick={() => void estima(foto.ver, senal())}>Probar de nuevo</Accion></div></>
                ) : null}
                <p className="uf-dice uf-zona" role="status">{fase.t === "zona" ? dice(fase.z) : ""}</p>
                {fase.t === "zona" && fase.z.radio <= TOPE_KM ? (
                    <><MapaZona zona={fase.z} dice={dice(fase.z)} />
                        <p className="cl-nota">El círculo mide {redondo(fase.z.radio)}&nbsp;km de radio. En {ACIERTO.fotos} fotos de prueba, el lugar estaba dentro en {ACIERTO.dentro} de cada 100; en las de Chile, en {ACIERTO.chile[0]} de {ACIERTO.chile[1]}.</p></>
                ) : null}
            </div>
            <Estado partes={[dondeSeProcesa(SLUG), "A Wikimedia solo le llega la huella del archivo."]} />
        </>
    );
    return (
        <div className="tool-page">
            <main className="tool-main pt-24 pb-12 sm:pt-28 sm:pb-16">
                <ToolPageHeader slug={SLUG} conDonde={false} />
                <MesaDos etiqueta="¿Dónde es esta foto?" entrada={entrada} resultado={resultado} />
            </main>
        </div>
    );
}

function Encontrada({ h }: { h: Hallazgo }) {
    return (
        <div className="uf-hallazgo">
            <p className="uf-dice"><a href={h.url} target="_blank" rel="noopener noreferrer">{h.titulo}</a>, en Wikimedia Commons.</p>
            <p className="cl-nota">{h.autor ? `De ${h.autor}. ` : ""}{h.licencia ? <>Licencia {h.licenciaUrl ? <a href={h.licenciaUrl} target="_blank" rel="noopener noreferrer">{h.licencia}</a> : h.licencia}. </> : null}
                {h.lugar ? <>Commons la ubica en <a href={`https://www.openstreetmap.org/?mlat=${h.lugar.lat}&mlon=${h.lugar.lon}#map=15/${h.lugar.lat}/${h.lugar.lon}`} target="_blank" rel="noopener noreferrer">{h.lugar.lat.toFixed(4)}, {h.lugar.lon.toFixed(4)}</a>.</> : null}</p>
            {h.usos.length ? <><p className="uf-dice">Aparece en:</p><ul className="uf-usos">{h.usos.slice(0, 8).map((u) => <li key={u.url}><a href={u.url} target="_blank" rel="noopener noreferrer">{u.titulo}</a> <span>{u.de}</span></li>)}</ul></> : null}
            {h.usos.length > 8 || h.hayMas ? <p className="cl-nota"><a href={`${h.url}#globalusage`} target="_blank" rel="noopener noreferrer">Ver todas las páginas donde aparece</a></p> : null}
        </div>
    );
}
