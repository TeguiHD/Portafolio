"use client";

import { useEffect, useRef, useState, type ChangeEvent, type RefObject } from "react";
import { RUTAS_IA } from "@/lib/ia";
import { megas, reloj, useDocumentoPropio } from "../comun";
import { Despues, useLlegada } from "../guardado/Despues";
import { espectrograma, pintar, type Espectro } from "../espectro";
import { aWav, BINS, cuadros, espectroCediendo, HZ, mezclar, reconstruirCediendo, trozos, unir } from "./limpia";

/**
 * «Limpia»: quita el ruido de fondo de una grabación de voz (una nota de voz, una clase, una entrevista). DPDFNet corre cuadro a
 * cuadro en public/ia/limpia.worker.js; el audio se reparte en trozos entre varios hilos. Nada sale del equipo.
 */
const PESO_MB = 25;
const MAX_S = 300;
/** Cada trozo es de 20 segundos y parte uno antes, que se bota, para que el modelo se asiente. */
const TROZO_S = 20;
const CALENTAMIENTO = HZ;

export const EJEMPLO = { archivo: "/ia/limpia-gente.mp3", nombre: "una lectura con gente conversando atrás" } as const;
const NIVELES = [
    { db: Infinity, nombre: "Todo" },
    { db: 24, nombre: "Casi todo" },
    { db: 12, nombre: "Un poco" },
] as const;

type Fase =
    | { t: "inicio" }
    | { t: "grabando"; desde: number }
    | { t: "leyendo" }
    | { t: "modelo"; cargado: number }
    | { t: "limpiando"; hechos: number; total: number }
    | { t: "listo" }
    | { t: "error"; mensaje: string };
type Mensaje =
    | { tipo: "progreso"; cargado: number; total: number }
    | { tipo: "listo" }
    | { tipo: "avance"; id: number; hechos: number; total: number }
    | { tipo: "limpio"; id: number; espectro: Float32Array }
    | { tipo: "error"; id?: number; mensaje: string };
interface Resultado { original: Float32Array; limpia: Float32Array; nombre: string; antes: Espectro; despues: Espectro; urlAntes: string }

/** Cuántos hilos abrir: uno menos que los núcleos, hasta 4, y 2 en equipos con poca memoria. */
function hilos() {
    const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));
    const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
    return mem !== undefined && mem <= 4 ? Math.min(2, n) : n;
}
async function audioDe(blob: Blob): Promise<Float32Array> {
    const ctx = new AudioContext({ sampleRate: HZ });
    try {
        const b = await ctx.decodeAudioData(await blob.arrayBuffer());
        const mono = new Float32Array(b.length);
        for (let c = 0; c < b.numberOfChannels; c++) { const canal = b.getChannelData(c); for (let i = 0; i < b.length; i++) mono[i] += canal[i] / b.numberOfChannels; }
        return mono;
    } finally { void ctx.close(); }
}
const tipoGrabacion = () => ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find((t) => MediaRecorder.isTypeSupported(t)) ?? "";
const wav = (x: Float32Array) => URL.createObjectURL(new Blob([aWav(x, HZ)], { type: "audio/wav" }));
const sinExtension = (n: string) => n.replace(/\.[^.]+$/, "").replace(/[^\p{L}\p{N}_-]+/gu, "-").slice(0, 60) || "audio";

export function Limpia() {
    useDocumentoPropio("/ia/limpia");
    const [fase, setFase] = useState<Fase>({ t: "inicio" });
    const [r, setR] = useState<Resultado | null>(null);
    const [nivel, setNivel] = useState(0);
    const [urlDespues, setUrlDespues] = useState("");
    const [ahora, setAhora] = useState(0);
    const workers = useRef<Worker[]>([]);
    const listos = useRef(0);
    const pedido = useRef(0);
    const vivo = useRef(true);
    const pidiendo = useRef(false);
    const grabadora = useRef<{ rec: MediaRecorder; stream: MediaStream; tope: number } | null>(null);
    const archivo = useRef<HTMLInputElement>(null);
    const lienzoAntes = useRef<HTMLCanvasElement>(null);
    const lienzoDespues = useRef<HTMLCanvasElement>(null);

    const cerrarHilos = () => { workers.current.forEach((w) => w.terminate()); workers.current = []; listos.current = 0; };
    useEffect(() => {
        vivo.current = true;
        return () => {
            vivo.current = false; cerrarHilos();
            const g = grabadora.current; grabadora.current = null;
            if (g) { clearTimeout(g.tope); g.stream.getTracks().forEach((t) => t.stop()); }
        };
    }, []);
    useEffect(() => () => { if (r) URL.revokeObjectURL(r.urlAntes); }, [r]);
    // La mezcla con el original se rehace al cambiar el nivel, sin volver a pasar el audio por el modelo.
    useEffect(() => {
        if (!r) return;
        const url = wav(mezclar(r.original, r.limpia, NIVELES[nivel].db));
        setUrlDespues(url);
        return () => URL.revokeObjectURL(url);
    }, [r, nivel]);
    const corriendo = fase.t === "grabando";
    useEffect(() => {
        if (!corriendo) return;
        const id = setInterval(() => setAhora(performance.now()), 250);
        return () => clearInterval(id);
    }, [corriendo]);
    // Los espectrogramas se repintan con el tema.
    useEffect(() => {
        if (!r) return;
        const dibujar = () => {
            for (const [c, e] of [[lienzoAntes.current, r.antes], [lienzoDespues.current, r.despues]] as const) {
                if (!c) continue;
                const s = getComputedStyle(c);
                pintar(c, e, s.getPropertyValue("--fondo-espectro").trim() || "#fff", s.getPropertyValue("--tinta-espectro").trim() || "#000");
            }
        };
        dibujar();
        const obs = new MutationObserver(dibujar); obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-tema", "style"] });
        return () => obs.disconnect();
    }, [r]);

    const error = (mensaje: string) => { if (vivo.current) setFase({ t: "error", mensaje }); };
    /** Abre los hilos que falten. El primero baja el modelo; los demás lo toman del caché del navegador. */
    async function abrir(k: number, id: number): Promise<Worker[]> {
        const uno = (w: Worker) => new Promise<void>((ok, mal) => {
            const oir = (e: MessageEvent<Mensaje>) => {
                const m = e.data;
                if (m.tipo === "progreso" && listos.current === 0 && pedido.current === id) setFase({ t: "modelo", cargado: m.cargado });
                if (m.tipo === "listo") { w.removeEventListener("message", oir); listos.current++; ok(); }
                if (m.tipo === "error" && m.id === undefined) { w.removeEventListener("message", oir); mal(new Error(m.mensaje)); }
            };
            w.addEventListener("message", oir); w.postMessage({ tipo: "cargar" });
        });
        const nuevo = () => {
            const w = new Worker(RUTAS_IA.workerLimpia, { type: "module" });
            w.addEventListener("error", () => { cerrarHilos(); error("No se pudo cargar el modelo. Revisa la conexión y vuelve a intentarlo."); });
            return w;
        };
        if (!workers.current.length) { setFase({ t: "modelo", cargado: 0 }); const w = nuevo(); workers.current.push(w); await uno(w); }
        const faltan = Array.from({ length: Math.max(0, k - workers.current.length) }, nuevo);
        workers.current.push(...faltan);
        await Promise.all(faltan.map(uno));
        return workers.current.slice(0, k);
    }

    async function procesar(blob: Blob, nombre: string) {
        setR(null);
        setFase({ t: "leyendo" });
        const id = ++pedido.current, vigente = () => vivo.current && pedido.current === id;
        let x: Float32Array;
        try { x = await audioDe(blob); } catch { if (vigente()) error("No se pudo leer ese audio. Prueba con otro formato (MP3, M4A, WAV, OGG, OPUS o WebM)."); return; }
        if (!vigente()) return;
        if (x.length > MAX_S * HZ) return error(`El audio dura más de ${MAX_S / 60} minutos. Recórtalo y vuelve a intentarlo.`);
        if (x.length < HZ / 2) return error("El audio dura menos de medio segundo.");
        const partes = trozos(x.length, Math.ceil(x.length / (TROZO_S * HZ)), CALENTAMIENTO);
        let ws: Worker[];
        try { ws = await abrir(Math.min(hilos(), partes.length), id); }
        catch { cerrarHilos(); if (vigente()) error("No se pudo cargar el modelo. Revisa la conexión y vuelve a intentarlo."); return; }
        if (!vigente()) return;

        const total = partes.reduce((s, p) => s + cuadros(p.fin - p.desde), 0), hechosPor = new Array<number>(partes.length).fill(0), salidas: Float32Array[] = [];
        const mostrar = () => { if (vigente()) setFase({ t: "limpiando", hechos: hechosPor.reduce((a, b) => a + b, 0), total }); };
        mostrar();
        let siguiente = 0;
        // Cada hilo toma el trozo que sigue apenas termina el suyo.
        const trabajar = async (w: Worker) => {
            while (siguiente < partes.length && vigente()) {
                const i = siguiente++, p = partes[i], trozo = x.subarray(p.desde, p.fin);
                const e = await espectroCediendo(trozo);
                const limpio = await new Promise<Float32Array>((ok, mal) => {
                    const oir = (ev: MessageEvent<Mensaje>) => {
                        const m = ev.data;
                        if (m.tipo === "avance" && m.id === i) { hechosPor[i] = m.hechos; mostrar(); }
                        if (m.tipo === "limpio" && m.id === i) { w.removeEventListener("message", oir); ok(m.espectro); }
                        if (m.tipo === "error" && m.id === i) { w.removeEventListener("message", oir); mal(new Error(m.mensaje)); }
                    };
                    w.addEventListener("message", oir); w.postMessage({ tipo: "limpiar", id: i, espectro: e }, [e.buffer]);
                });
                hechosPor[i] = limpio.length / (BINS * 2); mostrar();
                salidas[i] = await reconstruirCediendo(limpio, trozo.length);
            }
        };
        try { await Promise.all(ws.map(trabajar)); } catch { if (vigente()) error("No se pudo limpiar el audio. Vuelve a intentarlo."); return; }
        if (!vigente()) return;
        const limpia = unir(salidas, partes, x.length);
        setR({ original: x, limpia, nombre, antes: espectrograma(x, HZ, 600, 1024, 12000), despues: espectrograma(limpia, HZ, 600, 1024, 12000), urlAntes: wav(x) });
        setFase({ t: "listo" });
    }

    useLlegada("limpia", (l) => void procesar(l.archivo, l.nombre));

    async function grabar() {
        if (pidiendo.current || grabadora.current) return;
        pidiendo.current = true;
        let stream: MediaStream;
        try {
            // Sin la supresión de ruido del navegador: así se oye la diferencia.
            stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
        } catch (e) {
            pidiendo.current = false;
            return error((e as DOMException)?.name === "NotFoundError" ? "No se encontró un micrófono." : "El navegador no dio permiso para usar el micrófono.");
        }
        pidiendo.current = false;
        const soltar = () => stream.getTracks().forEach((t) => t.stop());
        if (!vivo.current) return soltar();
        const tipo = tipoGrabacion();
        let rec: MediaRecorder;
        try { rec = new MediaRecorder(stream, tipo ? { mimeType: tipo } : undefined); }
        catch { soltar(); return error("Este navegador no puede grabar audio. Prueba eligiendo un archivo."); }
        const partes: Blob[] = [], g = { rec, stream, tope: 0 };
        rec.ondataavailable = (e) => { if (e.data.size) partes.push(e.data); };
        rec.onstop = () => {
            if (grabadora.current === g) grabadora.current = null;
            clearTimeout(g.tope); soltar();
            if (vivo.current) void procesar(new Blob(partes, { type: rec.mimeType || tipo }), "grabacion");
        };
        g.tope = window.setTimeout(() => { if (rec.state === "recording") rec.stop(); }, MAX_S * 1000);
        grabadora.current = g; rec.start(); setR(null);
        setFase({ t: "grabando", desde: performance.now() }); setAhora(performance.now());
    }
    const detener = () => { if (grabadora.current?.rec.state === "recording") grabadora.current.rec.stop(); };
    const alElegir = (e: ChangeEvent<HTMLInputElement>) => {
        const f = e.target.files?.[0]; e.target.value = "";
        if (!f) return;
        if (f.size > 200e6) return error("El archivo pesa más de 200 MB. Prueba con uno más chico.");
        void procesar(f, f.name);
    };
    async function ejemplo() {
        setFase({ t: "leyendo" });
        try { const res = await fetch(EJEMPLO.archivo); if (!res.ok) throw new Error(); await procesar(await res.blob(), "ejemplo.mp3"); }
        catch { error("No se pudo bajar el ejemplo. Revisa la conexión."); }
    }

    const ocupado = fase.t === "grabando" || fase.t === "leyendo" || fase.t === "modelo" || fase.t === "limpiando";
    return (
        <div className="ia-caso li-caso">
            <div className="ia-fuente">
                {fase.t === "grabando" ? (
                    <div className="ia-grabando">
                        <span className="ia-punto" aria-hidden="true" />
                        <span className="ia-reloj" role="timer" aria-live="off">{reloj((ahora - fase.desde) / 1000)}</span>
                        <button type="button" className="boton lleno" onClick={detener}>Detener y limpiar</button>
                    </div>
                ) : (
                    <div className="ia-acciones">
                        <button type="button" className="boton lleno" onClick={() => archivo.current?.click()} disabled={ocupado}>Elegir un audio</button>
                        <button type="button" className="boton linea" onClick={() => void grabar()} disabled={ocupado}>Grabar con el micrófono</button>
                        <button type="button" className="boton linea" onClick={() => void ejemplo()} disabled={ocupado}>Probar con {EJEMPLO.nombre}</button>
                        <input ref={archivo} type="file" accept="audio/*,video/*,.opus,.ogg" hidden onChange={alElegir} />
                    </div>
                )}
                <p className="ia-nota">
                    Sirve para voz: notas de voz, clases grabadas, entrevistas, reuniones. Hasta {MAX_S / 60} minutos. La primera vez baja el modelo (unos {PESO_MB}&nbsp;MB)
                    y queda guardado. El audio no sale de tu equipo.
                </p>
            </div>

            <div className="ia-estado" role="status">
                {fase.t === "leyendo" && <p>Leyendo el audio…</p>}
                {fase.t === "modelo" && (<><p>Bajando el modelo: {megas(fase.cargado)} de unos {PESO_MB}&nbsp;MB</p><progress max={PESO_MB * 1e6} value={Math.min(fase.cargado, PESO_MB * 1e6)} aria-label="Descarga del modelo" /></>)}
                {fase.t === "limpiando" && (<><p>Limpiando: {Math.round((fase.hechos / fase.total) * 100)}&nbsp;%</p><progress max={fase.total} value={fase.hechos} aria-label="Limpieza en curso" /></>)}
                {fase.t === "error" && <p className="ia-error">{fase.mensaje}</p>}
            </div>

            {r && fase.t === "listo" && (
                <Resultado r={r} nivel={nivel} setNivel={setNivel} urlDespues={urlDespues} lienzoAntes={lienzoAntes} lienzoDespues={lienzoDespues} />
            )}
        </div>
    );
}

function Resultado({ r, nivel, setNivel, urlDespues, lienzoAntes, lienzoDespues }: {
    r: Resultado; nivel: number; setNivel: (n: number) => void; urlDespues: string;
    lienzoAntes: RefObject<HTMLCanvasElement | null>; lienzoDespues: RefObject<HTMLCanvasElement | null>;
}) {
    return (
        <div className="ia-resultado li-resultado">
            <div className="li-par">
                <figure className="li-lado">
                    <figcaption><b>Antes</b> {reloj(r.original.length / HZ)}</figcaption>
                    <canvas ref={lienzoAntes} aria-hidden="true" />
                    <audio controls src={r.urlAntes} preload="metadata"><track kind="captions" /></audio>
                </figure>
                <figure className="li-lado">
                    <figcaption><b>Después</b> sin el ruido</figcaption>
                    <canvas ref={lienzoDespues} aria-hidden="true" />
                    {urlDespues && <audio controls src={urlDespues} preload="metadata"><track kind="captions" /></audio>}
                </figure>
            </div>
            <p className="ia-nota">En los dibujos, abajo los graves y arriba los agudos, hasta 12 kHz: el ruido es la niebla pareja; la voz, las franjas.</p>
            <div className="li-ajuste">
                <fieldset className="li-nivel">
                    <legend>Cuánto ruido quitar</legend>
                    {NIVELES.map((n, k) => (
                        <label key={n.nombre}><input type="radio" name="li-nivel" checked={nivel === k} onChange={() => setNivel(k)} /><span>{n.nombre}</span></label>
                    ))}
                </fieldset>
                {urlDespues && <a className="boton lleno" href={urlDespues} download={`${sinExtension(r.nombre)}-limpio.wav`}>Bajar el audio limpio</a>}
            </div>
            <Despues caso="limpia" tipo="audio/wav" resultado={r} version={urlDespues}
                pieza={async () => urlDespues ? { titulo: `${sinExtension(r.nombre)}, sin ruido`, nombre: `${sinExtension(r.nombre)}-limpio.wav`, archivo: await (await fetch(urlDespues)).blob() } : null} />
            <p className="ia-nota">Quitarlo todo a veces deja la voz algo metálica; «casi todo» deja pasar un poco del fondo y suena más natural. Sale en WAV, que se puede mandar por WhatsApp o correo.</p>
        </div>
    );
}
