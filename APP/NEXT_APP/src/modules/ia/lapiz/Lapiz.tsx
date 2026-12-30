"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as EventoPuntero } from "react";
import type { HandLandmarker } from "@mediapipe/tasks-vision";
import { RUTAS_IA } from "@/lib/ia";
import { useDocumentoPropio } from "../comun";
import { Despues } from "../guardado/Despues";
import { encuadre, lapizAbajo, UnEuro, type Punto, type Trazo } from "./trazos";

/**
 * «Lápiz»: se escribe en el aire frente a la cámara (MediaPipe sigue la mano en el navegador) o en la pantalla con el
 * dedo, un lápiz o el mouse. Al leer, solo el dibujo de los trazos va al Worker de Cloudflare (infra/ia-lapiz/).
 */
type Modo = "inicio" | "camara" | "pantalla";
type EstadoCamara = { t: "apagada" } | { t: "cargando" } | { t: "lista" } | { t: "error"; mensaje: string };
type Lectura = { t: "nada" } | { t: "leyendo" } | { t: "listo"; texto: string } | { t: "error"; mensaje: string };

/** Cuadros seguidos con el mismo gesto antes de cambiar de lápiz arriba a abajo (evita cortes por un cuadro dudoso). */
const CUADROS_GESTO = 2;

async function crearManos(): Promise<HandLandmarker> {
    const { FilesetResolver, HandLandmarker } = await import("@mediapipe/tasks-vision");
    const archivos = await FilesetResolver.forVisionTasks(RUTAS_IA.mediapipe);
    const opciones = (delegate: "GPU" | "CPU") => ({ baseOptions: { modelAssetPath: RUTAS_IA.manos, delegate }, runningMode: "VIDEO" as const, numHands: 1 });
    try {
        return await HandLandmarker.createFromOptions(archivos, opciones("GPU"));
    } catch {
        return HandLandmarker.createFromOptions(archivos, opciones("CPU"));
    }
}

/** Los trazos en un PNG chico, negro sobre blanco, recortados a lo escrito: es lo único que sale del equipo. */
function imagenDe(trazos: Trazo[], proporcion: number): Promise<Blob | null> {
    const ancho = 512, alto = 256;
    const e = encuadre(trazos, ancho, alto, 28, proporcion);
    if (!e) return Promise.resolve(null);
    const c = document.createElement("canvas");
    c.width = ancho;
    c.height = alto;
    const g = c.getContext("2d")!;
    g.fillStyle = "#fff";
    g.fillRect(0, 0, ancho, alto);
    g.strokeStyle = "#000";
    g.fillStyle = "#000";
    g.lineWidth = 9;
    g.lineCap = "round";
    g.lineJoin = "round";
    for (const t of trazos) {
        const ps = t.map(e.punto);
        if (ps.length === 1) {
            g.beginPath();
            g.arc(ps[0].x, ps[0].y, 5, 0, Math.PI * 2);
            g.fill();
            continue;
        }
        g.beginPath();
        g.moveTo(ps[0].x, ps[0].y);
        for (const p of ps.slice(1)) g.lineTo(p.x, p.y);
        g.stroke();
    }
    return new Promise((ok) => c.toBlob(ok, "image/png"));
}

export function Lapiz() {
    useDocumentoPropio("/ia/lapiz");
    const [modo, setModo] = useState<Modo>("inicio");
    const [camara, setCamara] = useState<EstadoCamara>({ t: "apagada" });
    const [lectura, setLectura] = useState<Lectura>({ t: "nada" });
    const [historial, setHistorial] = useState<string[]>([]);
    const [hayTrazos, setHayTrazos] = useState(false);
    const [proporcion, setProporcion] = useState(16 / 9);

    const lienzo = useRef<HTMLCanvasElement>(null);
    const video = useRef<HTMLVideoElement>(null);
    const trazos = useRef<Trazo[]>([]);
    const actual = useRef<Trazo | null>(null);
    const cursor = useRef<(Punto & { abajo: boolean }) | null>(null);
    const camaraViva = useRef<{ stream: MediaStream; manos: HandLandmarker; cuadro: number } | null>(null);

    /** Pinta los trazos (y en la cámara, la punta del dedo) a la resolución real de la pantalla. */
    const pintar = useCallback(() => {
        const c = lienzo.current;
        if (!c) return;
        const r = c.getBoundingClientRect();
        const dpr = Math.min(2, devicePixelRatio || 1);
        const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
        if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
        const g = c.getContext("2d")!;
        g.clearRect(0, 0, w, h);
        const acento = getComputedStyle(c).getPropertyValue("--tinta").trim() || "#5eead4";
        g.strokeStyle = acento;
        g.fillStyle = acento;
        g.lineWidth = Math.max(3, h * 0.012);
        g.lineCap = "round";
        g.lineJoin = "round";
        for (const t of trazos.current) {
            if (t.length === 1) {
                g.beginPath();
                g.arc(t[0].x * w, t[0].y * h, g.lineWidth / 2, 0, Math.PI * 2);
                g.fill();
                continue;
            }
            g.beginPath();
            g.moveTo(t[0].x * w, t[0].y * h);
            for (let i = 1; i < t.length - 1; i++) {
                // Curvas por los puntos medios: el trazo sale redondo aunque lleguen pocos puntos.
                const mx = ((t[i].x + t[i + 1].x) / 2) * w, my = ((t[i].y + t[i + 1].y) / 2) * h;
                g.quadraticCurveTo(t[i].x * w, t[i].y * h, mx, my);
            }
            const u = t[t.length - 1];
            g.lineTo(u.x * w, u.y * h);
            g.stroke();
        }
        const k = cursor.current;
        if (k) {
            g.beginPath();
            g.arc(k.x * w, k.y * h, Math.max(6, h * 0.016), 0, Math.PI * 2);
            if (k.abajo) g.fill();
            else { g.lineWidth = 2 * dpr; g.stroke(); }
        }
    }, []);

    const apagarCamara = useCallback(() => {
        const v = camaraViva.current;
        camaraViva.current = null;
        if (!v) return;
        cancelAnimationFrame(v.cuadro);
        v.stream.getTracks().forEach((t) => t.stop());
        v.manos.close();
        cursor.current = null;
    }, []);

    useEffect(() => apagarCamara, [apagarCamara]);
    useEffect(() => {
        const c = lienzo.current;
        if (!c) return;
        const ro = new ResizeObserver(pintar);
        ro.observe(c);
        return () => ro.disconnect();
    }, [modo, pintar]);

    const cambiarTrazos = () => {
        setHayTrazos(trazos.current.length > 0);
        pintar();
    };

    async function encenderCamara() {
        setModo("camara");
        setCamara({ t: "cargando" });
        let stream: MediaStream | null = null;
        try {
            stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
            const manos = await crearManos();
            const v = video.current!;
            v.srcObject = stream;
            await v.play();
            setProporcion(v.videoWidth && v.videoHeight ? v.videoWidth / v.videoHeight : 16 / 9);
            const fx = new UnEuro(), fy = new UnEuro();
            let ultimo = -1, seguidos = 0, abajo = false;
            const viva = { stream, manos, cuadro: 0 };
            camaraViva.current = viva;
            const bucle = () => {
                if (camaraViva.current !== viva) return;
                if (v.readyState >= 2 && v.currentTime !== ultimo) {
                    ultimo = v.currentTime;
                    const ahora = performance.now();
                    const m = manos.detectForVideo(v, ahora).landmarks?.[0];
                    if (m) {
                        // El gesto cambia solo si se repite unos cuadros.
                        const gesto = lapizAbajo(m);
                        seguidos = gesto === abajo ? 0 : seguidos + 1;
                        if (seguidos >= CUADROS_GESTO) { abajo = gesto; seguidos = 0; }
                        // El video se ve como espejo: la x se invierte para que el trazo siga al dedo.
                        const p = { x: fx.filtrar(1 - m[8].x, ahora / 1000), y: fy.filtrar(m[8].y, ahora / 1000) };
                        cursor.current = { ...p, abajo };
                        if (abajo) {
                            if (!actual.current) { actual.current = []; trazos.current.push(actual.current); }
                            actual.current.push(p);
                            if (trazos.current.length === 1 && actual.current.length === 1) setHayTrazos(true);
                        } else actual.current = null;
                    } else {
                        cursor.current = null;
                        actual.current = null;
                        fx.reiniciar();
                        fy.reiniciar();
                    }
                    pintar();
                    if (!abajo && trazos.current.length) setHayTrazos(true);
                }
                viva.cuadro = requestAnimationFrame(bucle);
            };
            viva.cuadro = requestAnimationFrame(bucle);
            setCamara({ t: "lista" });
        } catch (e) {
            stream?.getTracks().forEach((t) => t.stop());
            const nombre = (e as DOMException)?.name;
            setCamara({
                t: "error",
                mensaje: nombre === "NotAllowedError" ? "El navegador no dio permiso para usar la cámara."
                    : nombre === "NotFoundError" ? "No se encontró una cámara."
                        : "No se pudo encender el seguimiento de la mano en este navegador.",
            });
        }
    }

    const usarPantalla = () => {
        apagarCamara();
        setCamara({ t: "apagada" });
        setModo("pantalla");
        setProporcion(16 / 9);
        requestAnimationFrame(pintar);
    };

    // En la pantalla: cada puntero dibuja su trazo (con los puntos intermedios que el navegador agrupa).
    const punto = (e: { clientX: number; clientY: number }): Punto => {
        const r = lienzo.current!.getBoundingClientRect();
        return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
    };
    const alApretar = (e: EventoPuntero<HTMLCanvasElement>) => {
        if (modo !== "pantalla" || (e.pointerType === "mouse" && e.button !== 0)) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        actual.current = [punto(e)];
        trazos.current.push(actual.current);
        cambiarTrazos();
    };
    const alMover = (e: EventoPuntero<HTMLCanvasElement>) => {
        if (modo !== "pantalla" || !actual.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
        for (const x of e.nativeEvent.getCoalescedEvents?.() ?? [e.nativeEvent]) actual.current.push(punto(x));
        pintar();
    };
    const alSoltar = () => { actual.current = null; };

    const deshacer = () => { trazos.current.pop(); actual.current = null; cambiarTrazos(); };
    const borrar = () => { trazos.current = []; actual.current = null; setLectura({ t: "nada" }); cambiarTrazos(); };

    /** El dibujo en la proporción real del lienzo (en un celular el CSS lo deja en 4:3): sin ella, llegaría deformado. */
    const dibujo = () => { const c = lienzo.current?.getBoundingClientRect(); return imagenDe(trazos.current, c && c.height ? c.width / c.height : 16 / 9); };
    async function leer() {
        if (!trazos.current.length || lectura.t === "leyendo") return;
        setLectura({ t: "leyendo" });
        try {
            const png = await dibujo();
            if (!png) return setLectura({ t: "nada" });
            const r = await fetch(RUTAS_IA.leer, { method: "POST", headers: { "Content-Type": "image/png" }, body: png });
            const datos = (await r.json().catch(() => ({}))) as { texto?: string; error?: string };
            if (!r.ok) return setLectura({ t: "error", mensaje: datos.error ?? "No se pudo leer ahora. Vuelve a intentarlo." });
            const texto = (datos.texto ?? "").trim();
            if (!texto) return setLectura({ t: "error", mensaje: "No se entendió. Prueba con letras más grandes y separadas." });
            setLectura({ t: "listo", texto });
            setHistorial((h) => [texto, ...h].slice(0, 6));
        } catch {
            setLectura({ t: "error", mensaje: "No hubo conexión para leer el dibujo." });
        }
    }

    if (modo === "inicio") {
        return (
            <div className="ia-caso ia-lapiz">
                <div className="ia-portada">
                    <p className="ia-portada-titulo">Escribe en el aire</p>
                    <p className="ia-portada-texto">Con el índice estirado frente a la cámara. Tu mano se sigue en el navegador: el video no sale de tu equipo.</p>
                    <div className="ia-acciones">
                        <button type="button" className="boton lleno" onClick={() => void encenderCamara()}>Encender la cámara (descarga 19&nbsp;MB)</button>
                        <button type="button" className="boton linea" onClick={usarPantalla}>Escribir en la pantalla</button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="ia-caso ia-lapiz">
            {/* La cámara fija la proporción de su video; la pantalla la deja al CSS (16:9, o 4:3 en un celular). */}
            <div className="ia-lienzo-caja" style={modo === "camara" ? ({ "--proporcion": proporcion } as CSSProperties) : undefined} data-modo={modo}>
                {modo === "camara" && <video ref={video} className="ia-video" muted playsInline aria-hidden="true" />}
                <canvas
                    ref={lienzo}
                    className="ia-lienzo"
                    role="img"
                    aria-label={modo === "camara" ? "Lo que escribes en el aire, sobre el video de la cámara" : "Lienzo: escribe con el dedo, un lápiz o el mouse"}
                    onPointerDown={alApretar}
                    onPointerMove={alMover}
                    onPointerUp={alSoltar}
                    onPointerCancel={alSoltar}
                />
                {modo === "camara" && camara.t === "cargando" && <p className="ia-capa" role="status">Encendiendo la cámara y el modelo de la mano…</p>}
                {modo === "camara" && camara.t === "error" && (
                    <div className="ia-capa">
                        <p role="alert">{camara.mensaje}</p>
                        <button type="button" className="boton lleno" onClick={usarPantalla}>Escribir en la pantalla</button>
                    </div>
                )}
                {modo === "pantalla" && !hayTrazos && <p className="ia-capa ia-capa-suave" aria-hidden="true">Escribe aquí una palabra</p>}
            </div>

            <p className="ia-nota">
                {modo === "camara"
                    ? "Escribe con el índice estirado y el dedo medio doblado. Para mover la mano sin escribir, estira también el medio o ciérrala. Letras grandes y de a una palabra."
                    : "Escribe una palabra con letras grandes. Puedes usar el dedo, un lápiz o el mouse."}
            </p>

            <div className="ia-acciones">
                <button type="button" className="boton lleno" onClick={() => void leer()} disabled={!hayTrazos || lectura.t === "leyendo"}>
                    {lectura.t === "leyendo" ? "Leyendo…" : "Leer lo escrito"}
                </button>
                <button type="button" className="boton linea" onClick={deshacer} disabled={!hayTrazos}>Deshacer trazo</button>
                <button type="button" className="boton linea" onClick={borrar} disabled={!hayTrazos}>Borrar</button>
                {modo === "camara"
                    ? <button type="button" className="boton linea" onClick={usarPantalla}>Escribir en la pantalla</button>
                    : <button type="button" className="boton linea" onClick={() => { borrar(); void encenderCamara(); }}>Usar la cámara</button>}
            </div>

            <div className="ia-lectura" role="status">
                {lectura.t === "listo" && <p>Leí: <b lang="es">«{lectura.texto}»</b></p>}
                {lectura.t === "error" && <p className="ia-error">{lectura.mensaje}</p>}
            </div>
            {lectura.t === "listo" && <Despues caso="lapiz" resultado={lectura} pieza={async () => { const archivo = await dibujo(); return { titulo: lectura.texto, texto: lectura.texto, nombre: `${lectura.texto}.png`, archivo: archivo ?? undefined }; }} />}
            {historial.length > 1 && (
                <p className="ia-historial">Antes: {historial.slice(1).map((h) => `«${h}»`).join(", ")}</p>
            )}
        </div>
    );
}
