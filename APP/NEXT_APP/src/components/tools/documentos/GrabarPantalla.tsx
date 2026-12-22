"use client";

import { useEffect, useRef, useState } from "react";
import { Accion, Estado, LadoCabecera, MesaDos } from "@/components/tools/mesa/MesaDos";
import { Interruptor } from "@/components/tools/mesa/Interruptor";
import { dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { useToolTracking } from "@/hooks/useDebounce";
import { descargarBlob } from "@/lib/tools/descargar";
import { reloj } from "@/modules/ia/comun";
import { peso } from "./abrir";

const SLUG = "grabar-pantalla";
/** MP4 primero: se abre en cualquier teléfono y en WhatsApp. Los navegadores que no lo graban, usan WebM. */
const FORMATOS = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"];
type Fase = "lista" | "grabando" | "pausa" | "hecha";

export function GrabarPantalla() {
    const { trackImmediate } = useToolTracking(SLUG, { trackViewOnMount: false });
    const [puede, setPuede] = useState<boolean | null>(null), [fase, setFase] = useState<Fase>("lista"), [micro, setMicro] = useState(true), [camara, setCamara] = useState(false), [segundos, setSegundos] = useState(0), [bytes, setBytes] = useState(0);
    const [video, setVideo] = useState<{ url: string; blob: Blob; ext: string } | null>(null), [dicho, setDicho] = useState<{ texto: string; mal?: boolean }>({ texto: "" });
    const grabador = useRef<MediaRecorder | null>(null), pistas = useRef<MediaStream[]>([]), mezcla = useRef<AudioContext | null>(null), vivo = useRef<HTMLVideoElement>(null), cara = useRef<HTMLVideoElement>(null), url = useRef<string | null>(null), marca = useRef({ desde: 0, antes: 0 });

    // El permiso de capturar vale solo para esta página (src/proxy.ts). Quien llega navegando desde otra trae el de esa: se recarga una vez.
    useEffect(() => {
        const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
        if (nav && new URL(nav.name).pathname !== location.pathname) { location.replace(location.href); return; }
        setPuede(typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getDisplayMedia);
    }, []);
    const soltar = () => {
        for (const s of pistas.current) for (const t of s.getTracks()) t.stop();
        pistas.current = []; void mezcla.current?.close(); mezcla.current = null;
        if (document.pictureInPictureElement) void document.exitPictureInPicture().catch(() => {});
        if (vivo.current) vivo.current.srcObject = null; if (cara.current) cara.current.srcObject = null;
    };
    useEffect(() => () => { if (grabador.current?.state !== "inactive") grabador.current?.stop(); soltar(); if (url.current) URL.revokeObjectURL(url.current); }, []);
    useEffect(() => {
        if (fase !== "grabando") return;
        const t = setInterval(() => setSegundos(marca.current.antes + (performance.now() - marca.current.desde) / 1000), 250);
        return () => clearInterval(t);
    }, [fase]);
    // Cerrar la pestaña a mitad de una grabación la pierde: el navegador pregunta antes.
    useEffect(() => {
        if (fase !== "grabando" && fase !== "pausa") return;
        const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
        addEventListener("beforeunload", avisar);
        return () => removeEventListener("beforeunload", avisar);
    }, [fase]);

    const empezar = async () => {
        setDicho({ texto: "" });
        try {
            const pantalla = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 30 } }, audio: true });
            pistas.current = [pantalla];
            const avisos: string[] = [], fuentes = [pantalla];
            if (micro) try { const m = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); pistas.current.push(m); fuentes.push(m); } catch { avisos.push("Se graba sin tu voz: el micrófono no está disponible o no diste el permiso."); }
            if (camara) try {
                const c = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 640, facingMode: "user" } }), v = cara.current!; pistas.current.push(c); v.srcObject = c; await v.play();
                await v.requestPictureInPicture();
            } catch { avisos.push("No se pudo mostrar tu cámara en la burbuja."); }
            const conSonido = fuentes.filter((s) => s.getAudioTracks().length), salida = new MediaStream(pantalla.getVideoTracks());
            if (conSonido.length) {
                // Un video lleva una sola pista de sonido: la voz y el sonido de la pantalla se mezclan.
                const ctx = mezcla.current = new AudioContext(), destino = ctx.createMediaStreamDestination();
                for (const s of conSonido) ctx.createMediaStreamSource(new MediaStream(s.getAudioTracks())).connect(destino);
                salida.addTrack(destino.stream.getAudioTracks()[0]!);
            }
            const mimeType = FORMATOS.find((f) => MediaRecorder.isTypeSupported(f)), g = grabador.current = new MediaRecorder(salida, { mimeType, videoBitsPerSecond: 5_000_000 }), trozos: Blob[] = [];
            let pesa = 0;
            g.ondataavailable = (e) => { if (e.data.size) { trozos.push(e.data); pesa += e.data.size; setBytes(pesa); } };
            g.onstop = () => {
                soltar();
                const tipo = (g.mimeType || mimeType || "video/webm").split(";")[0]!, blob = new Blob(trozos, { type: tipo });
                if (url.current) URL.revokeObjectURL(url.current);
                url.current = URL.createObjectURL(blob); setVideo({ url: url.current, blob, ext: tipo === "video/mp4" ? "mp4" : "webm" }); setFase("hecha"); trackImmediate("process", { type: tipo });
            };
            // «Dejar de compartir», en la barra del navegador, también termina.
            pantalla.getVideoTracks()[0]!.addEventListener("ended", () => { if (g.state !== "inactive") g.stop(); });
            if (vivo.current) { vivo.current.srcObject = pantalla; void vivo.current.play(); }
            marca.current = { desde: performance.now(), antes: 0 }; setSegundos(0); setBytes(0); setVideo(null);
            g.start(1000); setFase("grabando"); setDicho({ texto: avisos.join(" ") });
        } catch (e) {
            soltar(); setFase("lista");
            const n = (e as DOMException).name;
            setDicho(n === "NotAllowedError" || n === "AbortError" ? { texto: "No se empezó a grabar: no elegiste qué compartir." } : { texto: "Este navegador no pudo grabar la pantalla.", mal: true });
        }
    };
    const pausar = () => { const g = grabador.current!; if (g.state === "recording") { g.pause(); marca.current.antes += (performance.now() - marca.current.desde) / 1000; setFase("pausa"); } else { g.resume(); marca.current.desde = performance.now(); setFase("grabando"); } };
    const enCurso = fase === "grabando" || fase === "pausa";

    const entrada = (
        <>
            <LadoCabecera titulo={fase === "hecha" ? "Tu grabación" : "La pantalla"} />
            {video && fase === "hecha" ? <video className="do-video" src={video.url} controls playsInline /> : <video className="do-video" ref={vivo} muted playsInline aria-label="Lo que se está grabando" />}
            <video ref={cara} muted playsInline className="sr-only" aria-hidden="true" />
            <div className="md-fila-acciones">
                {enCurso ? <><Accion principal onClick={() => grabador.current?.stop()}>Terminar</Accion><Accion onClick={pausar}>{fase === "pausa" ? "Seguir" : "Pausar"}</Accion></>
                    : <Accion principal={fase !== "hecha"} disabled={!puede} onClick={() => void empezar()}>{fase === "hecha" ? "Grabar otra vez" : "Grabar"}</Accion>}
                {video && fase === "hecha" ? <Accion principal onClick={() => { descargarBlob(video.blob, `grabacion-${new Date().toLocaleDateString("en-CA")}.${video.ext}`); trackImmediate("download", { type: video.ext }); }}>Descargar {video.ext.toUpperCase()}</Accion> : null}
            </div>
            <p className={`cl-estado ${dicho.mal ? "cl-mal" : ""}`} role="status">{puede === false ? "Este navegador no deja grabar la pantalla. En un teléfono, usa el grabador que trae el sistema." : dicho.texto}</p>
        </>
    );
    const resultado = (
        <>
            <LadoCabecera titulo="Qué se graba" />
            <div className="md-cifra"><p className={`md-rotulo ${fase === "grabando" ? "do-grabando" : ""}`}>{fase === "grabando" ? "Grabando" : fase === "pausa" ? "En pausa" : fase === "hecha" ? "Duración" : "Sin límite de tiempo"}</p><p className="md-grande do-reloj" role="timer">{reloj(segundos)}</p></div>
            <Interruptor activo={micro} alCambiar={setMicro}>Mi voz, con el micrófono</Interruptor>
            <Interruptor activo={camara} alCambiar={setCamara}>Mi cámara, en una burbuja que flota</Interruptor>
            <p className="cl-nota">Al empezar, el navegador te pregunta si quieres compartir una pestaña, una ventana o la pantalla completa. Para que salga la burbuja de tu cámara, elige la pantalla completa. El sonido del equipo se graba si marcas esa casilla al compartir.</p>
            <Estado partes={[enCurso || video ? peso(bytes) : null, "Sin marca de agua", dondeSeProcesa(SLUG)]} />
        </>
    );
    return <MesaDos etiqueta="Grabar la pantalla" entrada={entrada} resultado={resultado} />;
}
