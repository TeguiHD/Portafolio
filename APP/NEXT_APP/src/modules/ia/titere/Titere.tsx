"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { sinMovimiento } from "@/lib/movimiento";
import { medida, modesto } from "@/modules/esquina/equipo";
import { reloj, useDocumentoPropio } from "../comun";
import type { Cara } from "./cara";
import type { Escena, Video } from "./escena";
import { deVolumen, gestoDelPuntero, gestoDeMuestra, REPOSO, type Gesto } from "./gesto";
import { TITERES, type NombreTitere } from "./personajes";

/**
 * «Títere»: la cara de quien visita mueve un personaje 3D. MediaPipe mide 52 gestos por cuadro en el navegador; el video de la
 * cámara no se dibuja, no se guarda y no sale del equipo. También se maneja con la voz, y sin permisos sigue el puntero.
 */
type Fuente = "sola" | "muestra" | "camara" | "voz";
type Estado = { t: "armando" } | { t: "listo" } | { t: "cargando" } | { t: "error"; mensaje: string };
interface Grabacion { desde: number; parar: () => Promise<Video> }
const TOPE_S = 30, PESO_MB = 15;
// El servidor no tiene MediaRecorder: ahí se supone que sí, para que su HTML calce con el del navegador.
const sinAvisos = () => () => {}, sabeGrabar = () => typeof MediaRecorder !== "undefined";

function porque(e: unknown, que: "la cámara" | "el micrófono"): string {
    const n = e instanceof DOMException ? e.name : "";
    if (n === "NotAllowedError") return `El navegador no dio permiso para usar ${que}. Puedes cambiarlo en el candado de la barra de direcciones.`;
    if (n === "NotFoundError" || n === "OverconstrainedError") return que === "la cámara" ? "No se encontró una cámara en este equipo. Prueba con la voz." : "No se encontró un micrófono en este equipo.";
    if (n === "NotReadableError") return `Otro programa está usando ${que}. Ciérralo y vuelve a intentarlo.`;
    return que === "la cámara" ? "No se pudo cargar el modelo. Revisa la conexión y vuelve a intentarlo." : "No se pudo abrir el micrófono.";
}

export function Titere() {
    useDocumentoPropio("/ia/titere");
    const [estado, setEstado] = useState<Estado>({ t: "armando" }), [fuente, setFuente] = useState<Fuente>("sola"), [titere, setTitere] = useState<NombreTitere>("zorro"), [veCara, setVeCara] = useState(true);
    const [graba, setGraba] = useState<Grabacion | null>(null), [van, setVan] = useState(0), [conSonido, setConSonido] = useState(false), [video, setVideo] = useState<(Video & { url: string }) | null>(null);
    const caja = useRef<HTMLDivElement>(null), lienzo = useRef<HTMLCanvasElement>(null), fondo = useRef<HTMLCanvasElement>(null), camara = useRef<HTMLVideoElement>(null), malla = useRef<HTMLCanvasElement>(null);
    const escena = useRef<Escena | null>(null), cara = useRef<Cara | null>(null), voz = useRef<{ flujo: MediaStream; volumen: () => number; cerrar: () => void } | null>(null), puntero = useRef([0, 0]), turno = useRef(0), sonidoPropio = useRef<MediaStream | null>(null);

    // El escenario se arma cuando la página ya respondió, y solo se dibuja mientras se ve.
    useEffect(() => {
        const c = caja.current, l = lienzo.current, f = fondo.current; if (!c || !l || !f) return;
        let vivo = true; const limpiezas: (() => void)[] = [];
        const armar = async () => {
            const { crearEscena } = await import("./escena"); if (!vivo) return;
            let e: Escena; try { e = crearEscena(l, f, { modesto: modesto(), anima: () => !sinMovimiento() }); } catch { setEstado({ t: "error", mensaje: "Este navegador no puede mostrar el títere en 3D: le falta WebGL2." }); return; }
            escena.current = e; const medir = () => { const { ancho, alto, dpr } = medida(c); e.medir(ancho, alto, Math.min(2, Math.max(dpr, Math.min(2, devicePixelRatio || 1)))); }; medir();
            e.leeDe((t) => (sinMovimiento() ? REPOSO : gestoDelPuntero(puntero.current[0], puntero.current[1], t))); e.pon("zorro"); c.dataset.vivo = ""; setEstado({ t: "listo" });
            const tam = new ResizeObserver(medir), ojo = new IntersectionObserver((es) => e.ve(es[es.length - 1].isIntersecting && !document.hidden)), oculto = () => e.ve(!document.hidden); tam.observe(c); ojo.observe(c); document.addEventListener("visibilitychange", oculto);
            limpiezas.push(() => { tam.disconnect(); ojo.disconnect(); document.removeEventListener("visibilitychange", oculto); e.cerrar(); escena.current = null; });
        };
        const id = setTimeout(() => void armar(), 60);
        const mover = (ev: PointerEvent) => { const b = c.getBoundingClientRect(); puntero.current = [Math.max(-1, Math.min(1, (ev.clientX - b.left - b.width / 2) / (b.width * 0.6))), Math.max(-1, Math.min(1, -(ev.clientY - b.top - b.height * 0.42) / (b.height * 0.7)))]; };
        addEventListener("pointermove", mover, { passive: true });
        return () => { vivo = false; clearTimeout(id); removeEventListener("pointermove", mover); for (const q of limpiezas) q(); };
    }, []);

    const soltarFuentes = useCallback(() => { turno.current++; cara.current?.cerrar(); cara.current = null; voz.current?.cerrar(); voz.current = null; }, []);
    useEffect(() => () => { soltarFuentes(); sonidoPropio.current?.getTracks().forEach((t) => t.stop()); }, [soltarFuentes]);
    useEffect(() => () => { if (video) URL.revokeObjectURL(video.url); }, [video]);

    const sola = () => { soltarFuentes(); setFuente("sola"); setEstado({ t: "listo" }); escena.current?.leeDe((t) => (sinMovimiento() ? REPOSO : gestoDelPuntero(puntero.current[0], puntero.current[1], t))); };
    const muestra = () => { soltarFuentes(); setFuente("muestra"); setEstado({ t: "listo" }); let desde = -1; escena.current?.leeDe((t) => { if (desde < 0) desde = t; return gestoDeMuestra(t - desde); }); };

    async function usarCamara() {
        soltarFuentes(); const mio = turno.current; setFuente("camara"); setEstado({ t: "cargando" }); setVeCara(true);
        try {
            const { abrirCara } = await import("./cara"), c = await abrirCara(camara.current!, () => turno.current === mio); if (!c) return;
            cara.current = c; setEstado({ t: "listo" });
            let ultimo: Gesto = REPOSO, sin = 0, avisado = true, previo = 0, anotado = 0;
            escena.current?.leeDe((t) => {
                const g = c.gesto(), dt = Math.min(0.1, t - previo); previo = t; pintarMalla(c);
                if (g) { ultimo = g; sin = 0; } else sin += dt;
                if (t - anotado > 0.25) { anotado = t; caja.current!.dataset.cabeza = (g ?? REPOSO).giro.map((v) => v.toFixed(2)).join(" "); }
                const seVe = sin < 1; if (seVe !== avisado) { avisado = seVe; setVeCara(seVe); }
                return seVe ? ultimo : REPOSO;
            });
        } catch (e) { if (turno.current !== mio) return; sola(); setEstado({ t: "error", mensaje: porque(e, "la cámara") }); }
    }
    /** Lo único que el modelo saca de la cara: 478 puntos. */
    function pintarMalla(c: Cara) {
        const l = malla.current, g = l?.getContext("2d"), p = c.puntos(); if (!l || !g) return; g.clearRect(0, 0, l.width, l.height); if (!p) return;
        const xs = p.map((q) => 1 - q.x), ys = p.map((q) => q.y * 0.75), x0 = Math.min(...xs), y0 = Math.min(...ys), k = (l.width * 0.86) / Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0), ox = (l.width - (Math.max(...xs) - x0) * k) / 2, oy = (l.height - (Math.max(...ys) - y0) * k) / 2;
        g.fillStyle = "#5eead4"; for (let i = 0; i < p.length; i++) g.fillRect(ox + (xs[i] - x0) * k, oy + (ys[i] - y0) * k, 1.7, 1.7);
    }

    async function usarVoz() {
        soltarFuentes(); const mio = turno.current; setFuente("voz"); setEstado({ t: "cargando" });
        try {
            const flujo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); if (turno.current !== mio) { flujo.getTracks().forEach((t) => t.stop()); return; }
            const ctx = new AudioContext(), oido = ctx.createAnalyser(), datos = new Float32Array(1024); oido.fftSize = 1024; ctx.createMediaStreamSource(flujo).connect(oido);
            voz.current = { flujo, volumen: () => { oido.getFloatTimeDomainData(datos); let s = 0; for (const v of datos) s += v * v; return Math.sqrt(s / datos.length); }, cerrar: () => { flujo.getTracks().forEach((t) => t.stop()); void ctx.close(); } };
            setEstado({ t: "listo" });
            escena.current?.leeDe((t) => { const boca = deVolumen(voz.current?.volumen() ?? 0), base = sinMovimiento() ? REPOSO : gestoDelPuntero(puntero.current[0], puntero.current[1], t); return { ...base, boca, cejas: boca * 0.7, giro: [base.giro[0] - boca * 0.1, base.giro[1], base.giro[2] + Math.sin(t * 2.3) * boca * 0.08] }; });
        } catch (e) { if (turno.current !== mio) return; sola(); setEstado({ t: "error", mensaje: porque(e, "el micrófono") }); }
    }

    async function grabar() {
        const e = escena.current; if (!e || graba) return;
        let sonido: MediaStream | null = voz.current?.flujo ?? null;
        if (conSonido && !sonido) try { sonido = sonidoPropio.current = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (er) { setEstado({ t: "error", mensaje: porque(er, "el micrófono") }); return; }
        setVideo(null); setVan(0); setGraba({ desde: performance.now(), parar: e.grabar(sonido).parar });
    }
    const terminar = useCallback(async (r: Grabacion) => { setGraba(null); const v = await r.parar(); sonidoPropio.current?.getTracks().forEach((t) => t.stop()); sonidoPropio.current = null; if (v.archivo.size) setVideo({ ...v, url: URL.createObjectURL(v.archivo) }); }, []);
    useEffect(() => {
        if (!graba) return;
        const id = setInterval(() => { const s = (performance.now() - graba.desde) / 1000; setVan(s); if (s >= TOPE_S) void terminar(graba); }, 200); return () => clearInterval(id);
    }, [graba, terminar]);

    const nombreVideo = `titere-${titere}.${video?.extension ?? "mp4"}`, listo = estado.t === "listo" || estado.t === "error", puedeGrabar = useSyncExternalStore(sinAvisos, sabeGrabar, () => true);
    const compartir = async () => { if (!video) return; try { await navigator.share({ files: [new File([video.archivo], nombreVideo, { type: video.tipo })] }); } catch { /* cerró el menú */ } };
    const comparte = !!video && typeof navigator.canShare === "function" && navigator.canShare({ files: [new File([video.archivo], nombreVideo, { type: video.tipo })] });

    return (
        <div className="ia-caso ia-titere">
            <div ref={caja} className="ia-titere-escenario" data-titere={titere} data-fuente={fuente}>
                <canvas ref={fondo} aria-hidden="true" />
                <canvas ref={lienzo} className="ia-titere-lienzo" role="img" aria-label={`${TITERES.find((t) => t.nombre === titere)!.rotulo}, un títere en 3D que imita tus gestos`} onClick={() => escena.current?.cosquillas()} />
                <video ref={camara} muted playsInline hidden />
                {fuente === "camara" && estado.t === "listo" && <canvas ref={malla} className="ia-titere-malla" width={132} height={132} aria-hidden="true" title="Lo que el modelo ve de tu cara" />}
                {graba && <p className="ia-titere-rec"><span className="ia-punto" aria-hidden="true" />{reloj(van)} de {reloj(TOPE_S)}</p>}
            </div>

            <div className="ia-titere-fila">
                <fieldset className="ia-titere-quien">
                    <legend className="ia-oculto">Títere</legend>
                    <div className="ia-opciones">
                        {TITERES.map((t) => <label key={t.nombre}><input type="radio" name="titere" value={t.nombre} checked={titere === t.nombre} onChange={() => { setTitere(t.nombre); escena.current?.pon(t.nombre); }} /><span>{t.rotulo}</span></label>)}
                    </div>
                </fieldset>
                <p className="ia-nota">{TITERES.find((t) => t.nombre === titere)!.dice}.</p>
            </div>

            <div className="ia-acciones ia-titere-modos">
                {fuente === "camara" ? <button type="button" className="boton lleno" onClick={sola}>Apagar la cámara</button> : <button type="button" className="boton lleno" onClick={() => void usarCamara()} disabled={!listo}>Usar mi cara</button>}
                {fuente === "voz" ? <button type="button" className="boton linea" onClick={sola}>Apagar el micrófono</button> : <button type="button" className="boton linea" onClick={() => void usarVoz()} disabled={!listo}>Usar mi voz</button>}
                {fuente === "muestra" ? <button type="button" className="boton linea" onClick={sola}>Detener la muestra</button> : <button type="button" className="boton linea" onClick={muestra} disabled={!listo}>Ver una muestra</button>}
                <button type="button" className="boton linea" onClick={() => escena.current?.cosquillas()} disabled={!listo}>Hacer cosquillas</button>
                {fuente === "camara" && estado.t === "listo" && <button type="button" className="boton linea" onClick={() => cara.current?.centrar()}>Centrar la cabeza</button>}
            </div>

            <div className="ia-estado" role="status">
                {estado.t === "cargando" && (fuente === "camara" ? <><p>Preparando el modelo que lee la cara. La primera vez baja unos {PESO_MB}&nbsp;MB.</p><progress aria-label="Preparando el modelo" /></> : <p>Abriendo el micrófono…</p>)}
                {estado.t === "error" && <p className="ia-error">{estado.mensaje}</p>}
                {estado.t === "listo" && fuente === "camara" && <p>{veCara ? "Abre la boca, guiña un ojo, levanta las cejas o ladea la cabeza." : "No se ve tu cara. Ponte frente a la cámara, con luz por delante."}</p>}
                {estado.t === "listo" && fuente === "voz" && <p>Habla: el títere mueve la boca con tu voz y mira hacia donde apuntas.</p>}
            </div>
            {fuente === "sola" && estado.t !== "error" && <p className="ia-nota">La cámara se usa solo aquí: el video no se guarda ni sale de tu equipo.</p>}

            {puedeGrabar && (
                <div className="ia-titere-fila ia-titere-video">
                    {graba ? <button type="button" className="boton lleno" onClick={() => void terminar(graba)}>Terminar de grabar</button> : <button type="button" className="boton linea" onClick={() => void grabar()} disabled={!listo}>{video ? "Grabar otro video" : "Grabar un video"}</button>}
                    {!graba && fuente !== "voz" && <label className="ia-casilla"><input type="checkbox" checked={conSonido} onChange={(e) => setConSonido(e.target.checked)} />Con mi voz de fondo</label>}
                    {!graba && !video && <p className="ia-nota">Hasta {TOPE_S} segundos, solo con el títere.</p>}
                </div>
            )}
            {video && (
                <div className="ia-titere-toma">
                    <video src={video.url} controls playsInline loop aria-label="El video que grabaste" />
                    <div className="ia-acciones">
                        <a className="boton lleno" href={video.url} download={nombreVideo}>Bajar el video</a>
                        {comparte && <button type="button" className="boton linea" onClick={() => void compartir()}>Compartir</button>}
                        <button type="button" className="boton linea" onClick={() => setVideo(null)}>Borrarlo</button>
                    </div>
                </div>
            )}
        </div>
    );
}
