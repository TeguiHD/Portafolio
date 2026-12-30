"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ToolPageHeader, dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { ToolAccessBlocked } from "@/components/tools/ToolAccessBlocked";
import { ZonaArchivos } from "@/components/tools/documentos/ZonaArchivos";
import { Accion, Estado, LadoCabecera, MesaDos } from "@/components/tools/mesa/MesaDos";
import { useToolTracking } from "@/hooks/useDebounce";
import { useToolAccess } from "@/hooks/useToolAccess";
import { traerEjemplo } from "@/lib/tools/ejemplos";
import { leeSonido, mide, NoSirve, type Falla, type Medido } from "@/lib/tools/grabacion/escucha";
import { leerArchivo } from "@/lib/tools/metadatos-archivo";
import { Dibujo } from "./Dibujo";
import "@/components/tools/chile/chile.css";
import "@/components/tools/documentos/documentos.css";
import "./grabacion.css";

const SLUG = "pistas-grabacion";
const FALLAS: Record<Falla, string> = {
    corta: "Dura menos de 12 segundos. Hay que oír al avión acercarse y alejarse.",
    larga: "Dura más de 3 minutos. Recorta la parte en que pasa el avión.",
    pesada: "Pesa más de 200 MB. Recorta la parte en que pasa el avión.",
    muda: "No tiene sonido.",
    "no se abre": "Este navegador no pudo abrir su sonido. Prueba con MP3, WAV, M4A o MP4.",
};
interface Pieza { nombre: string; url: string; lugar: { lat: number; lon: number } | null; fecha: string; ejemplo: boolean }
type Fase = { t: "abre" } | { t: "mide"; parte: number } | { t: "listo"; m: Medido | null } | { t: "falla"; que: string };

const reloj = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
/** Dos cifras: la medición no da para más. */
const redondo = (n: number) => { const p = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1); return (Math.round(n / p) * p).toLocaleString("es-CL"); };
const dice = ({ paso }: Medido) => `Un avión pasa a los ${reloj(paso.tc)}. Iba a unos ${redondo(paso.V * 3.6)}\u00a0km/h y, en su punto más cercano, a unos ${redondo(paso.R)}\u00a0metros de quien grabó.`;

export function Grabacion() {
    const { isLoading, isAuthorized, accessType, toolName } = useToolAccess(SLUG);
    const { trackImmediate } = useToolTracking(SLUG);
    const [pieza, setPieza] = useState<Pieza | null>(null), [falla, setFalla] = useState(""), [fase, setFase] = useState<Fase>({ t: "abre" }), [va, setVa] = useState(0);
    const corta = useRef<AbortController | null>(null), suena = useRef<HTMLAudioElement>(null);
    useEffect(() => () => corta.current?.abort(), []);
    const url = pieza?.url; useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

    const cargar = useCallback(async (archivo: File, ejemplo = false) => {
        corta.current?.abort(); const c = corta.current = new AbortController(), sigue = () => !c.signal.aborted; setFalla("");
        const l = await leerArchivo(archivo); if (!sigue()) return;
        if (l.clase ? l.clase === "foto" || l.clase === "pdf" || l.clase === "oficina" : !/^(audio|video)\//.test(archivo.type)) { setFalla("Sirven un audio o un video."); return; }
        setPieza({ nombre: archivo.name, url: URL.createObjectURL(archivo), lugar: l.lectura?.lugar ?? null, fecha: l.lectura?.datos.find((d) => d.grupo === "cuando")?.valor ?? "", ejemplo });
        setVa(0); setFase({ t: "abre" }); trackImmediate("process", { type: "leer" });
        try {
            const x = await leeSonido(archivo); if (!sigue()) return; setFase({ t: "mide", parte: 0 });
            const m = await mide(x, (parte) => { if (sigue()) setFase({ t: "mide", parte }); }, c.signal); if (sigue()) setFase({ t: "listo", m });
        } catch (e) { if (sigue()) setFase({ t: "falla", que: e instanceof NoSirve ? FALLAS[e.falla] : "No se pudo medir. Prueba de nuevo o cierra otras pestañas." }); }
    }, [trackImmediate]);
    const quitar = () => { corta.current?.abort(); setPieza(null); setFalla(""); };
    const ir = (s: number) => { const a = suena.current; if (!a) return; a.currentTime = Math.max(0, s); setVa(s); void a.play().catch(() => { }); };

    if (isLoading) return null;
    if (!isAuthorized) return <ToolAccessBlocked accessType={accessType} toolName={toolName || "Pistas de una grabación"} />;

    const entrada = (
        <>
            <LadoCabecera titulo="Tu grabación">{pieza ? <Accion onClick={quitar}>Quitar</Accion> : null}</LadoCabecera>
            <ZonaArchivos clases={[]} chica={!!pieza} titulo={pieza ? "Elegir otra" : "Elegir un audio o un video"} alRecibir={() => { }} todo={(a) => void cargar(a[0]!)} />
            <p className="cl-estado cl-mal" role="alert">{falla}</p>
            {pieza ? null : <div className="md-fila-acciones"><Accion onClick={() => void traerEjemplo("avion").then((f) => cargar(f, true)).catch(() => setFalla("No se pudo bajar el ejemplo."))}>Probar con un ejemplo</Accion></div>}
            {pieza ? <><p className="cl-nota">{pieza.nombre}</p><audio ref={suena} className="pg-sonido" controls src={pieza.url} preload="metadata" onTimeUpdate={(e) => setVa(e.currentTarget.currentTime)}><track kind="captions" /></audio></> : null}
            {pieza?.ejemplo ? <p className="cl-nota">El avión informó por radio que iba a 237&nbsp;km/h y pasó a 1.490&nbsp;metros. Grabación de <a href="https://doi.org/10.5281/zenodo.23424278" target="_blank" rel="noopener noreferrer">Pathak, Rakestraw y Singh</a>, CC&nbsp;BY&nbsp;4.0.</p> : null}
        </>
    );
    const resultado = !pieza ? (
        <>
            <LadoCabecera titulo="Qué busca" />
            <ul className="dn-lectura">
                <li>Si pasa un avión: a qué velocidad iba y a qué distancia pasó.</li>
                <li>La fecha y el lugar, si el archivo los guarda.</li>
            </ul>
            <p className="cl-nota pg-nota">Para saber qué suena está <a href="/ia/oido">Oído</a>, y para pasar a texto lo que se dice, <a href="/ia/subtitula">Subtitula</a>.</p>
            <Estado partes={[dondeSeProcesa(SLUG)]} />
        </>
    ) : (
        <>
            <LadoCabecera titulo="Paso de un avión" />
            {fase.t === "abre" ? <p className="pg-dice">Abriendo el sonido…</p> : fase.t === "mide" ? (
                <><p className="pg-dice">Buscando un tono que baje…</p><progress className="do-avance" max={1} value={fase.parte} aria-label="Avance de la medición" /></>
            ) : null}
            <p className={`pg-dice${fase.t === "listo" && fase.m ? " pg-paso" : ""}`} role="status">{fase.t === "falla" ? fase.que : fase.t !== "listo" ? "" : fase.m ? dice(fase.m) : "No encontré un paso que se pueda medir."}</p>
            {fase.t === "listo" ? (fase.m ? (
                <><Dibujo m={fase.m} va={va} dura={suena.current?.duration ?? 0} alIr={ir} />
                    <div className="md-fila-acciones"><Accion onClick={() => ir(fase.m!.paso.tc - 6)}>Oír el paso</Accion></div>
                    <p className="cl-nota">Se probó con 20 pasos de velocidad conocida: midió 14, y en 11 de ellos erró menos de 15&nbsp;%. En uno dijo la cuarta parte de la real.</p></>
            ) : <p className="cl-nota">Mide aviones de hélice que se acercan y se alejan con velocidad pareja. Los reactores casi no dejan un tono que seguir, y el viento en el micrófono lo tapa.</p>) : null}
            <div className="md-seccion">
                <h3>Lo que dice el archivo</h3>
                {pieza.lugar ? (
                    <p className="mt-lugar">
                        <span>{pieza.lugar.lat.toFixed(5)}, {pieza.lugar.lon.toFixed(5)}</span>
                        <a href={`https://www.openstreetmap.org/?mlat=${pieza.lugar.lat.toFixed(5)}&mlon=${pieza.lugar.lon.toFixed(5)}#map=16/${pieza.lugar.lat.toFixed(5)}/${pieza.lugar.lon.toFixed(5)}`} target="_blank" rel="noopener noreferrer">Ver en el mapa</a>
                    </p>
                ) : <p className="pg-dice">No guarda dónde se grabó.</p>}
                {pieza.lugar || pieza.fecha ? <p className="cl-nota">{pieza.fecha ? `Fecha anotada: ${pieza.fecha}. ` : ""}Lo anotó el equipo, y se puede cambiar.</p> : null}
                <p className="cl-nota pg-nota"><a href="/herramientas/metadatos">Ver todo lo que guarda un archivo</a></p>
            </div>
            <Estado partes={[dondeSeProcesa(SLUG)]} />
        </>
    );
    return (
        <div className="tool-page">
            <main className="tool-main pt-24 pb-12 sm:pt-28 sm:pb-16">
                <ToolPageHeader slug={SLUG} conDonde={false} />
                <MesaDos etiqueta="Pistas de una grabación" entrada={entrada} resultado={resultado} />
            </main>
        </div>
    );
}
