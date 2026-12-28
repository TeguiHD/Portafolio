"use client";

import { useEffect, useRef, useState } from "react";
import { RUTAS_IA } from "@/lib/ia";
import { copiarTexto } from "@/lib/tools/copiar";
import { bajarTexto, megas, reloj, useDocumentoPropio } from "../comun";
import { Despues } from "../guardado/Despues";
import { Remuestreo } from "../oido/oido";

/**
 * «Subtitula»: lo que se habla, escrito en grande a medida que se dice. El modelo corre en public/ia/subtitula.worker.js; aquí se abre el
 * micrófono (o el sonido de una pestaña, donde el navegador lo permite) y se muestra el texto, que baja solo mientras se lee lo último.
 */
type Fuente = "microfono" | "pestana" | "ejemplo";
type Estado = { t: "quieto" } | { t: "abriendo"; cargado: number; total: number } | { t: "lento" } | { t: "oyendo"; fuente: Fuente } | { t: "terminando" } | { t: "error"; mensaje: string };
type Sale = { tipo: "progreso"; cargado: number; total: number } | { tipo: "listo"; paso: number } | { tipo: "texto"; parrafo: number; texto: string; atraso: number; fin?: true } | { tipo: "error"; mensaje: string };

/** Una fábula de Esopo leída para LibriVox (dominio público). Se oye mientras se escribe. */
const EJEMPLO = "/ia/subtitula-ejemplo.mp3";
const HZ = 16_000;
/** Milisegundos que puede tardar en mirar 640 ms de audio. Más que esto, el texto se va quedando atrás de quien habla. */
const LENTO = 430;
const LETRAS = [20, 26, 34, 44, 58, 76], LETRA = "devnico-subtitula-letra";

/** Solo Chrome y Edge de escritorio entregan el sonido de otra pestaña. */
const conPestana = () => "CaptureController" in window && !!navigator.mediaDevices?.getDisplayMedia && !/Android|Mobile/.test(navigator.userAgent);
const porque = (e: unknown, fuente: Fuente) => {
    const n = (e as DOMException)?.name;
    if (fuente === "ejemplo") return "No se pudo abrir el ejemplo. Revisa la conexión.";
    if (fuente === "pestana") return n === "NotAllowedError" ? null : "No se pudo tomar el sonido de esa pestaña.";
    return n === "NotFoundError" ? "No se encontró un micrófono." : n === "NotReadableError" ? "Otro programa está ocupando el micrófono." : "El navegador no dio permiso para usar el micrófono.";
};

export function Subtitula() {
    useDocumentoPropio("/ia/subtitula");
    const [estado, setEstado] = useState<Estado>({ t: "quieto" });
    const [parrafos, setParrafos] = useState<string[]>([]);
    const [borrado, setBorrado] = useState<string[] | null>(null);
    const [aviso, setAviso] = useState("");
    const [seg, setSeg] = useState(0);
    const [letra, setLetra] = useState(2);
    const [arriba, setArriba] = useState(false);
    const [puede, setPuede] = useState({ pestana: false, pantalla: false });
    const [copiado, setCopiado] = useState(false);
    const caja = useRef<HTMLDivElement>(null), mandos = useRef<HTMLDivElement>(null), hoja = useRef<HTMLDivElement>(null), nivel = useRef<HTMLSpanElement>(null);
    const worker = useRef<Worker | null>(null), turno = useRef(0), base = useRef(0), cerrar = useRef<() => void>(() => {}), seguir = useRef<() => void>(() => {});
    const candado = useRef<WakeLockSentinel | null>(null);

    useEffect(() => {
        const l = Number(localStorage.getItem(LETRA) ?? Number.NaN);
        if (Number.isInteger(l) && LETRAS[l]) setLetra(l);
        setPuede({ pestana: conPestana(), pantalla: !!document.fullscreenEnabled });
        // eslint-disable-next-line react-hooks/exhaustive-deps
        return () => { turno.current++; cerrar.current(); worker.current?.terminate(); };
    }, []);
    const agrandar = (d: number) => setLetra((l) => { const n = Math.min(LETRAS.length - 1, Math.max(0, l + d)); try { localStorage.setItem(LETRA, String(n)); } catch { /* Sin espacio o en modo privado. */ } return n; });

    // El texto baja solo, salvo que la persona haya subido a releer.
    const abajo = () => { const h = hoja.current; if (h) h.scrollTop = h.scrollHeight; };
    useEffect(() => { if (!arriba) abajo(); }, [parrafos, letra, arriba, estado.t]);
    // Al girar el teléfono o pasar a pantalla completa el texto se reacomoda: lo último sigue a la vista.
    useEffect(() => { const h = hoja.current; if (!h || arriba) return; const r = new ResizeObserver(abajo); r.observe(h); return () => r.disconnect(); }, [arriba]);

    const oyendo = estado.t === "oyendo";
    // El botón que se pulsó desaparece mientras carga: quien va con el teclado sigue en el que ocupa su lugar.
    const anterior = useRef(estado.t);
    useEffect(() => { if (anterior.current === estado.t) return; anterior.current = estado.t; if (document.activeElement === document.body) mandos.current?.querySelector<HTMLElement>(".boton.lleno")?.focus({ preventScroll: true }); }, [estado.t]);
    // La pantalla no se apaga mientras escucha; al volver a la pestaña hay que pedirlo de nuevo.
    useEffect(() => {
        if (!oyendo || !("wakeLock" in navigator)) return;
        let vivo = true;
        const pedir = async () => { if (document.visibilityState !== "visible") return; try { const c = await navigator.wakeLock.request("screen"); if (vivo) candado.current = c; else void c.release(); } catch { /* Sin batería: escucha igual. */ } };
        void pedir(); document.addEventListener("visibilitychange", pedir);
        return () => { vivo = false; document.removeEventListener("visibilitychange", pedir); void candado.current?.release(); candado.current = null; };
    }, [oyendo]);
    useEffect(() => { if (!oyendo) return; const de = Date.now(), r = setInterval(() => setSeg(Math.floor((Date.now() - de) / 1000)), 1000); return () => { clearInterval(r); setSeg(0); }; }, [oyendo]);

    const fallar = (mensaje: string | null) => { turno.current++; cerrar.current(); setAviso(""); setEstado(mensaje ? { t: "error", mensaje } : { t: "quieto" }); };

    async function escuchar(fuente: Fuente) {
        const mio = ++turno.current; cerrar.current(); setAviso(""); setBorrado(null); setArriba(false);
        // Lo primero, como respuesta directa a un toque: abrir el audio y pedir el sonido.
        const ctx = new AudioContext(); void ctx.resume();
        let flujo: MediaStream | null = null, cinta: AudioBuffer | null = null;
        const soltar = () => { flujo?.getTracks().forEach((p) => p.stop()); if (ctx.state !== "closed") void ctx.close().catch(() => {}); };
        cerrar.current = soltar;
        try {
            if (fuente === "ejemplo") { const r = await fetch(EJEMPLO); if (!r.ok) throw new Error(); cinta = await ctx.decodeAudioData(await r.arrayBuffer()); }
            else flujo = fuente === "microfono" ? await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } })
                : await navigator.mediaDevices.getDisplayMedia({ video: true, audio: { suppressLocalAudioPlayback: false } as MediaTrackConstraints });
        } catch (e) { if (turno.current === mio) fallar(porque(e, fuente)); return; }
        if (turno.current !== mio) return soltar();
        if (flujo && !flujo.getAudioTracks().length) return fallar("Esa pestaña vino sin sonido. Al elegirla, activa «Compartir también el audio de la pestaña».");
        setEstado({ t: "abriendo", cargado: 0, total: 0 });
        const w = (worker.current ??= new Worker(RUTAS_IA.workerSubtitula, { type: "module" }));
        w.onerror = () => { worker.current = null; if (turno.current === mio) fallar("No se pudo cargar el modelo. Revisa la conexión y vuelve a intentarlo."); };
        w.onmessage = ({ data }: MessageEvent<Sale>) => {
            if (turno.current !== mio) return;
            if (data.tipo === "progreso") setEstado({ t: "abriendo", cargado: data.cargado, total: data.total });
            else if (data.tipo === "error") { w.terminate(); worker.current = null; fallar("No se pudo cargar el modelo. Revisa la conexión y vuelve a intentarlo."); }
            else if (data.tipo === "listo") { seguir.current = () => void empezar(mio, ctx, flujo ?? cinta!, fuente, w); if (data.paso > LENTO) setEstado({ t: "lento" }); else seguir.current(); }
            else {
                const en = base.current + data.parrafo;
                setParrafos((l) => (l[en] === data.texto ? l : [...l.slice(0, en), data.texto]));
                setAviso(data.atraso > 3 ? `El texto va ${Math.round(data.atraso)} segundos atrás.` : "");
                if (data.fin) { setParrafos((l) => l.filter(Boolean)); setEstado({ t: "quieto" }); }
            }
        };
        w.postMessage({ tipo: "nuevo" });
    }

    async function empezar(mio: number, ctx: AudioContext, de: MediaStream | AudioBuffer, fuente: Fuente, w: Worker) {
        const pasar = new Remuestreo(ctx.sampleRate, HZ); let mudo = 0;
        try {
            await ctx.audioWorklet.addModule("/ia/oido-captura.js?v=a372298a");
            if (turno.current !== mio) return;
            const nodo = new AudioWorkletNode(ctx, "oido-captura", { numberOfOutputs: 1 }), nada = ctx.createGain(); nada.gain.value = 0;
            nodo.port.onmessage = ({ data: x }: MessageEvent<Float32Array>) => {
                if (turno.current !== mio) return;
                let s = 0; for (const v of x) s += v * v; const fuerza = Math.sqrt(s / x.length);
                nivel.current?.style.setProperty("--nivel", Math.min(1, fuerza * 7).toFixed(3));
                // Un micrófono apagado desde el sistema entrega ceros, no silencio de verdad.
                mudo = fuerza > 1e-5 ? 0 : mudo + x.length / ctx.sampleRate; if (mudo > 4 && mudo < 4.3) setAviso(fuente === "microfono" ? "No llega sonido: revisa que el micrófono no esté silenciado." : "Esa pestaña no está sonando.");
                const y = pasar.pasar(x); w.postMessage({ tipo: "audio", muestras: y }, [y.buffer]);
            };
            nodo.connect(nada).connect(ctx.destination);
            if (de instanceof AudioBuffer) {
                const cinta = ctx.createBufferSource(); cinta.buffer = de; cinta.connect(nodo); cinta.connect(ctx.destination);
                cinta.onended = () => { if (turno.current === mio) detener(); }; cinta.start();
            } else {
                const pista = de.getAudioTracks()[0]!; ctx.createMediaStreamSource(new MediaStream([pista])).connect(nodo);
                pista.addEventListener("ended", () => { if (turno.current === mio) detener(); });
            }
        } catch { return fallar("Este navegador no puede escuchar de corrido. Actualízalo o prueba con otro."); }
        base.current = parrafosAhora.current.length; setEstado({ t: "oyendo", fuente });
    }
    const parrafosAhora = useRef(parrafos); useEffect(() => { parrafosAhora.current = parrafos; });

    /** Lo último que se dijo todavía se está escribiendo: se espera a que termine. */
    function detener() { cerrar.current(); cerrar.current = () => {}; setAviso(""); setEstado({ t: "terminando" }); worker.current?.postMessage({ tipo: "terminar" }); }

    const texto = parrafos.filter(Boolean).join("\n\n"), ocupado = estado.t === "abriendo" || estado.t === "terminando" || oyendo, falla = estado.t === "error" || estado.t === "lento";
    const nombre = () => `subtitulos-${new Date().toLocaleDateString("sv-SE")}.txt`;
    const copiar = async () => { if (await copiarTexto(texto)) { setCopiado(true); setTimeout(() => setCopiado(false), 1600); } };

    return (
        <div className="ia-caso st-caso" ref={caja}>
            <div className="st-mandos" ref={mandos}>
                {oyendo ? (
                    <div className="ia-grabando">
                        <button type="button" className="boton lleno" onClick={detener}>Detener</button>
                        <span className="ia-reloj" role="timer" aria-label="Tiempo escuchando">{reloj(seg)}</span>
                        <span className="ia-nivel" ref={nivel} aria-hidden="true"><i /></span>
                    </div>
                ) : ocupado ? (
                    <div className="st-espera" role="status">
                        {estado.t === "abriendo" ? <><p>{estado.total ? `Bajando el modelo: ${megas(estado.cargado)} de ${megas(Math.max(estado.total, estado.cargado))}` : "Preparando el modelo"}</p><progress max={estado.total || undefined} value={estado.total && estado.cargado < estado.total ? estado.cargado : undefined} aria-label="Carga del modelo" /></> : <p>Escribiendo lo último.</p>}
                    </div>
                ) : (
                    <div className="ia-acciones">
                        <button type="button" className="boton lleno" onClick={() => void escuchar("microfono")}>{texto ? "Seguir" : "Escuchar"}</button>
                        {puede.pestana && <button type="button" className="boton linea" onClick={() => void escuchar("pestana")}>El sonido de una pestaña</button>}
                        {!texto && <button type="button" className="boton linea" onClick={() => void escuchar("ejemplo")}>Probar con una fábula</button>}
                    </div>
                )}
                <div className="st-letra" role="group" aria-label="Tamaño de la letra">
                    <button type="button" onClick={() => agrandar(-1)} disabled={letra === 0} aria-label="Letra más chica">A</button>
                    <button type="button" onClick={() => agrandar(1)} disabled={letra === LETRAS.length - 1} aria-label="Letra más grande">A</button>
                    {puede.pantalla && <button type="button" className="st-llena" aria-label="Pantalla completa" title="Pantalla completa" onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : caja.current?.requestFullscreen())?.catch(() => {})}>
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>
                    </button>}
                </div>
            </div>

            <div className="st-marco">
                <div className="st-hoja" ref={hoja} role="log" aria-live="off" aria-label="Lo que se dice" tabIndex={0} style={{ "--letra-px": `${LETRAS[letra]}px` } as React.CSSProperties}
                    onScroll={(e) => { const h = e.currentTarget; setArriba(h.scrollHeight - h.scrollTop - h.clientHeight > 60); }}>
                    {parrafos.map((p, i) => (p ? <p key={i}>{p}</p> : null))}
                    {!texto && !falla && <p className="st-vacia">{oyendo ? "Te escucho." : "Aquí aparece lo que se diga."}</p>}
                    {!texto && !oyendo && !falla && <p className="ia-nota">Avísales a quienes hablan que los estás transcribiendo. Al escuchar aceptas los <a href="/terminos#subtitula">límites del modelo</a>: no se puede usar para oír a escondidas, vigilar, perfilar ni perseguir a nadie.</p>}
                    {estado.t === "error" && <p className="ia-error" role="alert">{estado.mensaje}</p>}
                    {estado.t === "lento" && (
                        <div className="st-lento" role="alert">
                            <p>Este equipo tarda más en escribir de lo que la gente tarda en hablar: el texto se iría quedando atrás. En un teléfono funciona mejor <a href="https://play.google.com/store/apps/details?id=com.google.audio.hearing.visualization.accessibility.scribe&hl=es_419" target="_blank" rel="noopener noreferrer">Transcripción instantánea</a> (Android) o <a href="https://support.apple.com/es-cl/guide/iphone/iphe0990f7bb/ios" target="_blank" rel="noopener noreferrer">Subtítulos en vivo</a> (iPhone).</p>
                            <div className="ia-acciones"><button type="button" className="boton linea chico" onClick={() => seguir.current()}>Probar igual</button><button type="button" className="boton linea chico" onClick={() => fallar(null)}>Dejarlo</button></div>
                        </div>
                    )}
                </div>
                {arriba && texto ? <button type="button" className="boton lleno chico st-abajo" onClick={() => { setArriba(false); abajo(); }}>Ir a lo último</button> : null}
                <p className="st-aviso" role="status">{oyendo ? aviso : ""}</p>
            </div>

            {!ocupado && (texto ? (
                <div className="st-despues">
                    <div className="ia-acciones">
                        <button type="button" className="boton linea chico" onClick={() => void copiar()}>{copiado ? "Copiado" : "Copiar"}</button>
                        <button type="button" className="boton linea chico" onClick={() => bajarTexto(nombre(), texto)}>Bajar</button>
                        <button type="button" className="boton linea chico" onClick={() => { setBorrado(parrafos); setParrafos([]); }}>Borrar</button>
                    </div>
                    <Despues caso="subtitula" resultado="texto" version={texto} pieza={() => ({ titulo: texto.slice(0, 60), texto })} />
                </div>
            ) : borrado ? <div className="ia-acciones"><button type="button" className="boton linea chico" onClick={() => { setParrafos(borrado); setBorrado(null); }}>Deshacer</button></div> : null)}

        </div>
    );
}
