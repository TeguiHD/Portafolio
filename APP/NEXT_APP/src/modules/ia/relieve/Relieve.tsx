"use client";

import { useEffect, useRef, useState, type ChangeEvent, type CSSProperties, type DragEvent } from "react";
import { RUTAS_IA } from "@/lib/ia";
import { megas } from "../comun";
import { estirar, medidaVista, movimientoAuto, prepararProfundidad } from "./profundidad";

/**
 * «Relieve»: una foto pasa a 3D. Depth Anything V2 estima la profundidad de cada píxel en un Worker
 * (public/ia/relieve.worker.js) y la vista la mueve con WebGL2: cada píxel se busca por capas, de adelante hacia atrás,
 * según hacia dónde se mira (paralaje con oclusión). La foto no sale del equipo.
 */
const PESO_MB = 55;
const EJEMPLO = "/ia/relieve-ejemplo.jpg";

type Fase =
    | { t: "inicio" }
    | { t: "leyendo" }
    | { t: "modelo"; cargado: number }
    | { t: "estimando" }
    | { t: "listo" }
    | { t: "error"; mensaje: string };

type Mensaje =
    | { tipo: "progreso"; archivo: string; cargado: number; total: number }
    | { tipo: "listo" }
    | { tipo: "resultado"; id: number; profundidad: Uint8Array }
    | { tipo: "error"; id?: number; mensaje: string };

/** mapa: la profundidad estirada a todo el rango (la que se baja); lista: además ensanchada y suavizada, para la vista. */
interface Resultado { foto: HTMLCanvasElement; ancho: number; alto: number; mapa: Uint8Array; lista: Uint8Array; nombre: string }

const VERTICES = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main() {
    v_uv = vec2(a_pos.x * 0.5 + 0.5, 0.5 - a_pos.y * 0.5);
    gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

// Paralaje con oclusión: para cada píxel se baja por capas, de lo más cercano (1) a lo más lejano (0), hasta dar con la
// superficie que lo tapa; entre las dos últimas capas se interpola. Con u_modo = 1 se ve el mapa de profundidad.
const FRAGMENTOS = `#version 300 es
precision highp float;
uniform sampler2D u_foto;
uniform sampler2D u_prof;
uniform vec2 u_mov;
uniform float u_foco;
uniform float u_zoom;
uniform int u_modo;
in vec2 v_uv;
out vec4 color;
float prof(vec2 p) { return texture(u_prof, clamp(p, 0.0, 1.0)).r; }
void main() {
    vec2 uv = (v_uv - 0.5) / u_zoom + 0.5;
    if (u_modo == 1) {
        float d = prof(uv);
        vec3 lejos = vec3(0.03, 0.05, 0.10), medio = vec3(0.10, 0.62, 0.56), cerca = vec3(0.92, 1.0, 0.97);
        color = vec4(d < 0.5 ? mix(lejos, medio, d * 2.0) : mix(medio, cerca, d * 2.0 - 1.0), 1.0);
        return;
    }
    const int N = 44;
    float paso = 1.0 / float(N);
    float h = 1.0;
    vec2 p = uv - (h - u_foco) * u_mov;
    float d = prof(p);
    vec2 pAnt = p;
    float hAnt = h, dAnt = d;
    for (int i = 0; i < N; i++) {
        if (d >= h) break;
        pAnt = p; hAnt = h; dAnt = d;
        h -= paso;
        p = uv - (h - u_foco) * u_mov;
        d = prof(p);
    }
    float a = hAnt - dAnt, b = d - h;
    vec2 q = mix(pAnt, p, clamp(a / max(a + b, 1e-5), 0.0, 1.0));
    color = texture(u_foto, clamp(q, 0.0, 1.0));
}`;

/** Más grande que esto no se abre: una foto de 12 000 × 12 000 ocuparía más de 500 MB al decodificarla. */
const MAX_PIXELES = 50e6;
const MAX_BYTES = 60e6;
/** La intensidad con que abre; también la del video cuando la elegida es cero (un video quieto no sirve). */
const FUERZA_INICIAL = 55;
class FotoGrande extends Error {}

/**
 * Una foto (archivo o la de ejemplo) en un lienzo, al tamaño de la vista. Primero se leen sus medidas (una <img> las
 * sabe sin pintarla) para rechazar las enormes antes de decodificarlas; dibujarla respeta la orientación de la cámara.
 */
async function fotoDe(fuente: Blob): Promise<HTMLCanvasElement> {
    if (fuente.size > MAX_BYTES) throw new FotoGrande();
    const url = URL.createObjectURL(fuente);
    try {
        const img = new Image();
        await new Promise<void>((ok, mal) => { img.onload = () => ok(); img.onerror = () => mal(new Error("imagen")); img.src = url; });
        if (!img.naturalWidth || !img.naturalHeight) throw new Error("imagen");
        if (img.naturalWidth * img.naturalHeight > MAX_PIXELES) throw new FotoGrande();
        const { ancho, alto } = medidaVista(img.naturalWidth, img.naturalHeight);
        const c = Object.assign(document.createElement("canvas"), { width: ancho, height: alto });
        const ctx = c.getContext("2d");
        if (!ctx) throw new Error("lienzo");
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, ancho, alto);
        return c;
    } finally {
        URL.revokeObjectURL(url);
    }
}

/** El mapa con los colores de la vista «Profundidad» (lejos azul noche, medio verde azulado, cerca casi blanco). */
function pintarMapa(lienzo: HTMLCanvasElement, mapa: Uint8Array, ancho: number, alto: number) {
    const ctx = lienzo.getContext("2d");
    if (!ctx) return;
    const img = new ImageData(ancho, alto);
    const lejos = [8, 13, 26], medio = [26, 158, 143], cerca = [235, 255, 247];
    for (let i = 0; i < mapa.length; i++) {
        const d = mapa[i] / 255, [a, b, t] = d < 0.5 ? [lejos, medio, d * 2] : [medio, cerca, d * 2 - 1];
        img.data[i * 4] = a[0] + (b[0] - a[0]) * t;
        img.data[i * 4 + 1] = a[1] + (b[1] - a[1]) * t;
        img.data[i * 4 + 2] = a[2] + (b[2] - a[2]) * t;
        img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
}

function bajar(blob: Blob, nombre: string) {
    const url = URL.createObjectURL(blob);
    Object.assign(document.createElement("a"), { href: url, download: nombre }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const tipoVideo = () => ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm", "video/mp4"].find((t) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(t)) ?? "";

export function Relieve() {
    const [fase, setFase] = useState<Fase>({ t: "inicio" });
    const [r, setR] = useState<Resultado | null>(null);
    const [modo, setModo] = useState<"3d" | "profundidad">("3d");
    const [fuerza, setFuerza] = useState(FUERZA_INICIAL);
    const [sinWebgl, setSinWebgl] = useState(false);
    const [grabando, setGrabando] = useState(false);
    const [encima, setEncima] = useState(false);
    // Con movimiento reducido no hay vaivén automático (solo sigue al puntero), y no hace falta el botón para detenerlo.
    const [reducido, setReducido] = useState(false);
    const worker = useRef<Worker | null>(null);
    const listo = useRef(false);
    const pedido = useRef(0);
    const archivo = useRef<HTMLInputElement>(null);
    const lienzo = useRef<HTMLCanvasElement>(null);
    const [pausa, setPausa] = useState(false);
    const [mapaEncima, setMapaEncima] = useState<string | null>(null);
    useEffect(() => () => { if (mapaEncima) URL.revokeObjectURL(mapaEncima); }, [mapaEncima]);
    const mando = useRef({ objetivo: [0, 0] as [number, number], manual: false, forzarAuto: false, pausa: false });
    mando.current.pausa = pausa;
    const ajustes = useRef({ modo, fuerza });
    ajustes.current = { modo, fuerza };

    // Mientras el componente está montado; lo que termina después (una lectura, una descarga, el modelo) no sigue.
    const vivo = useRef(true);
    const abortar = useRef<AbortController | null>(null);
    const grabacion = useRef<{ rec: MediaRecorder; tope: number } | null>(null);
    useEffect(() => {
        vivo.current = true;
        return () => {
            vivo.current = false;
            abortar.current?.abort();
            worker.current?.terminate();
            worker.current = null;
            const g = grabacion.current;
            grabacion.current = null;
            if (g) { clearTimeout(g.tope); if (g.rec.state === "recording") g.rec.stop(); }
        };
    }, []);
    useEffect(() => {
        const mq = matchMedia("(prefers-reduced-motion: reduce)");
        const ver = () => setReducido(mq.matches);
        ver();
        mq.addEventListener("change", ver);
        return () => mq.removeEventListener("change", ver);
    }, []);

    const pedir = (m: object, alMensaje: (m: Mensaje) => void, transferir: Transferable[] = []) => {
        if (!vivo.current) return () => {};
        if (!worker.current) {
            worker.current = new Worker(RUTAS_IA.workerRelieve, { type: "module" });
            worker.current.addEventListener("error", () => {
                worker.current = null;
                listo.current = false;
                setFase({ t: "error", mensaje: "No se pudo cargar el modelo. Revisa la conexión y vuelve a intentarlo." });
            });
        }
        const w = worker.current;
        const oir = (e: MessageEvent<Mensaje>) => alMensaje(e.data);
        w.addEventListener("message", oir);
        w.postMessage(m, transferir);
        return () => w.removeEventListener("message", oir);
    };

    async function procesar(fuente: Blob, nombre: string, id = ++pedido.current) {
        // El número del pedido se toma al recibir la foto: si llega otra (o se sale de la página) mientras se lee, esta se descarta.
        const vigente = () => vivo.current && pedido.current === id;
        setR(null);
        setModo("3d");
        setFase({ t: "leyendo" });
        let foto: HTMLCanvasElement, datos: Uint8ClampedArray;
        try {
            foto = await fotoDe(fuente);
            datos = foto.getContext("2d")!.getImageData(0, 0, foto.width, foto.height).data;
        } catch (e) {
            if (vigente()) setFase({ t: "error", mensaje: e instanceof FotoGrande
                ? "La foto es demasiado grande (más de 50 megapíxeles o 60 MB). Prueba con una versión más chica."
                : "No se pudo abrir esa imagen. Prueba con una foto en JPG, PNG o WebP." });
            return;
        }
        if (!vigente()) return;
        const { width: ancho, height: alto } = foto;
        const estimar = () => {
            setFase({ t: "estimando" });
            const soltar = pedir({ tipo: "estimar", id, datos, ancho, alto }, (m) => {
                if ((m.tipo === "resultado" || m.tipo === "error") && m.id === id) soltar();
                if (pedido.current !== id) return;
                if (m.tipo === "error" && m.id === id) setFase({ t: "error", mensaje: "No se pudo estimar la profundidad. Prueba con otra foto." });
                if (m.tipo !== "resultado" || m.id !== id) return;
                const mapa = estirar(m.profundidad);
                setR({ foto, ancho, alto, mapa, lista: prepararProfundidad(mapa, ancho, alto, 3), nombre });
                setSinWebgl(false);
                setMapaEncima(null);
                setFase({ t: "listo" });
            }, [datos.buffer]);
        };
        if (listo.current) return estimar();
        const cargados = new Map<string, number>();
        setFase({ t: "modelo", cargado: 0 });
        const soltar = pedir({ tipo: "cargar" }, (m) => {
            if (pedido.current !== id) return soltar();
            if (m.tipo === "progreso") {
                cargados.set(m.archivo, m.cargado);
                setFase({ t: "modelo", cargado: [...cargados.values()].reduce((s, x) => s + x, 0) });
            } else if (m.tipo === "listo") {
                soltar();
                listo.current = true;
                estimar();
            } else if (m.tipo === "error" && m.id === undefined) {
                soltar();
                setFase({ t: "error", mensaje: "No se pudo cargar el modelo. Revisa la conexión y vuelve a intentarlo." });
            }
        });
    }

    const ocupado = fase.t === "leyendo" || fase.t === "modelo" || fase.t === "estimando" || grabando;

    const alElegir = (e: ChangeEvent<HTMLInputElement>) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (f) void procesar(f, f.name);
    };
    const alSoltar = (e: DragEvent) => {
        e.preventDefault();
        setEncima(false);
        // Una foto nueva reemplaza a la que se estaba leyendo; durante la grabación del video, no.
        const f = [...e.dataTransfer.files].find((x) => x.type.startsWith("image/"));
        if (f && !grabando) void procesar(f, f.name);
    };
    const ejemplo = async () => {
        const id = ++pedido.current;
        setFase({ t: "leyendo" });
        abortar.current?.abort();
        const control = (abortar.current = new AbortController());
        let blob: Blob;
        try {
            const resp = await fetch(EJEMPLO, { signal: control.signal });
            if (!resp.ok) throw new Error(String(resp.status));
            blob = await resp.blob();
        } catch {
            if (vivo.current && pedido.current === id) setFase({ t: "error", mensaje: "No se pudo bajar la foto de ejemplo. Revisa la conexión." });
            return;
        }
        if (vivo.current && pedido.current === id) await procesar(blob, "atacama.jpg", id);
    };

    // La vista 3D: WebGL2, un cuadro por vuelta solo mientras se ve y algo se mueve.
    useEffect(() => {
        const c = lienzo.current;
        if (!r || !c) return;
        const gl = c.getContext("webgl2", { antialias: false });
        // Sin WebGL 2 (o si el sombreador no compila) se ve el mapa de profundidad, pintado en 2D.
        const sinTresD = () => { setSinWebgl(true); setModo("profundidad"); };
        if (!gl) {
            pintarMapa(c, r.mapa, r.ancho, r.alto);
            sinTresD();
            return;
        }
        const sombreador = (tipo: number, src: string) => {
            const s = gl.createShader(tipo)!;
            gl.shaderSource(s, src);
            gl.compileShader(s);
            return s;
        };
        const prog = gl.createProgram()!;
        gl.attachShader(prog, sombreador(gl.VERTEX_SHADER, VERTICES));
        gl.attachShader(prog, sombreador(gl.FRAGMENT_SHADER, FRAGMENTOS));
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
            // Este lienzo ya tiene contexto WebGL y no admite uno 2D: el mapa va en una imagen encima.
            const otro = Object.assign(document.createElement("canvas"), { width: r.ancho, height: r.alto });
            pintarMapa(otro, r.mapa, r.ancho, r.alto);
            otro.toBlob((b) => { if (b && vivo.current) setMapaEncima(URL.createObjectURL(b)); });
            sinTresD();
            return;
        }
        gl.useProgram(prog);
        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        const pos = gl.getAttribLocation(prog, "a_pos");
        gl.enableVertexAttribArray(pos);
        gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
        const textura = (unidad: number, subir: () => void) => {
            const t = gl.createTexture();
            gl.activeTexture(gl.TEXTURE0 + unidad);
            gl.bindTexture(gl.TEXTURE_2D, t);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            subir();
            return t;
        };
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        const tFoto = textura(0, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, r.foto));
        const tProf = textura(1, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, r.ancho, r.alto, 0, gl.RED, gl.UNSIGNED_BYTE, r.lista));
        const u = (n: string) => gl.getUniformLocation(prog, n);
        gl.uniform1i(u("u_foto"), 0);
        gl.uniform1i(u("u_prof"), 1);
        gl.uniform1f(u("u_foco"), 0.55);
        gl.uniform1f(u("u_zoom"), 1.07);
        gl.viewport(0, 0, c.width, c.height);

        const movimiento = matchMedia("(prefers-reduced-motion: reduce)");
        let mov: [number, number] = [0, 0], visible = true, cuadro = 0, ultimo = "";
        const t0 = performance.now();
        const dibujar = () => {
            const { modo: m, fuerza: elegida } = ajustes.current;
            // El video es el vaivén: con la intensidad en cero, mientras graba se usa la de partida (la elegida no cambia).
            const f = mando.current.forzarAuto && elegida === 0 ? FUERZA_INICIAL : elegida;
            const k = (f / 100) * 0.075;
            gl.uniform2f(u("u_mov"), mov[0] * k, mov[1] * k * 0.7);
            gl.uniform1i(u("u_modo"), m === "profundidad" ? 1 : 0);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        };
        const vuelta = (ahora: number) => {
            cuadro = 0;
            const s = mando.current;
            const auto = s.forzarAuto || (!s.manual && !movimiento.matches && !s.pausa);
            const objetivo = auto ? movimientoAuto((ahora - t0) / 1000) : s.objetivo;
            mov = [mov[0] + (objetivo[0] - mov[0]) * 0.09, mov[1] + (objetivo[1] - mov[1]) * 0.09];
            // En la vista de profundidad, o con intensidad 0, el movimiento no cambia ni un píxel: no cuenta en la firma
            // y no se piden más cuadros. Un cambio de vista, de intensidad o un gesto lo despiertan (relieve:dibujar).
            const { modo: m, fuerza: f } = ajustes.current;
            const importa = s.forzarAuto || (m !== "profundidad" && f > 0);
            const firma = importa ? `${mov[0].toFixed(4)},${mov[1].toFixed(4)},${m},${f}` : `${m},${f}`;
            if (firma !== ultimo) { dibujar(); ultimo = firma; }
            // Sin vaivén (movimiento reducido o en pausa) y ya quieto, no pide más cuadros: vuelve con el próximo gesto o cambio.
            // Grabando, sigue aunque el lienzo salga de la vista: el video necesita cada cuadro.
            if (importa && (visible || s.forzarAuto) && !document.hidden && (auto || Math.hypot(objetivo[0] - mov[0], objetivo[1] - mov[1]) > 0.002)) cuadro = requestAnimationFrame(vuelta);
        };
        const despertar = () => { if (!cuadro && (visible || mando.current.forzarAuto)) cuadro = requestAnimationFrame(vuelta); };
        dibujar();
        despertar();
        const io = new IntersectionObserver((es) => { visible = es[es.length - 1].isIntersecting; despertar(); });
        io.observe(c);
        const mover = (e: PointerEvent) => {
            const b = c.getBoundingClientRect();
            mando.current.manual = true;
            mando.current.objetivo = [Math.max(-1, Math.min(1, ((e.clientX - b.left) / b.width) * 2 - 1)), Math.max(-1, Math.min(1, ((e.clientY - b.top) / b.height) * 2 - 1))];
            despertar();
        };
        const soltar = () => { mando.current.manual = false; mando.current.objetivo = [0, 0]; despertar(); };
        const alVolver = () => despertar();
        c.addEventListener("pointermove", mover);
        c.addEventListener("pointerleave", soltar);
        c.addEventListener("pointercancel", soltar);
        document.addEventListener("visibilitychange", alVolver);
        const otraVez = () => { ultimo = ""; despertar(); };
        c.addEventListener("relieve:dibujar", otraVez);
        return () => {
            cancelAnimationFrame(cuadro);
            io.disconnect();
            c.removeEventListener("pointermove", mover);
            c.removeEventListener("pointerleave", soltar);
            c.removeEventListener("pointercancel", soltar);
            c.removeEventListener("relieve:dibujar", otraVez);
            document.removeEventListener("visibilitychange", alVolver);
            gl.deleteTexture(tFoto);
            gl.deleteTexture(tProf);
            gl.deleteBuffer(buf);
            gl.deleteProgram(prog);
        };
    }, [r]);

    // Un cambio de vista o de intensidad se dibuja aunque nada se mueva.
    useEffect(() => { lienzo.current?.dispatchEvent(new Event("relieve:dibujar")); }, [modo, fuerza, pausa]);

    const base = (r?.nombre ?? "foto").replace(/\.[^.]+$/, "");
    const bajarProfundidad = () => {
        if (!r) return;
        const c = Object.assign(document.createElement("canvas"), { width: r.ancho, height: r.alto });
        const img = new ImageData(r.ancho, r.alto);
        for (let i = 0; i < r.mapa.length; i++) { const v = r.mapa[i]; img.data.set([v, v, v, 255], i * 4); }
        c.getContext("2d")!.putImageData(img, 0, 0);
        c.toBlob((b) => b && bajar(b, `${base}-profundidad.png`), "image/png");
    };

    /** Cuatro segundos de la vista en movimiento, con el vaivén automático, en WebM (o MP4 donde no hay WebM). */
    const grabarVideo = () => {
        const c = lienzo.current, tipo = tipoVideo();
        if (!c || !tipo || grabando || sinWebgl) return;
        let rec: MediaRecorder, pista: MediaStream;
        try {
            pista = c.captureStream(30);
            rec = new MediaRecorder(pista, { mimeType: tipo, videoBitsPerSecond: 6_000_000 });
        } catch {
            return;
        }
        const partes: Blob[] = [];
        rec.ondataavailable = (e) => { if (e.data.size) partes.push(e.data); };
        rec.onstop = () => {
            pista.getTracks().forEach((t) => t.stop());
            mando.current.forzarAuto = false;
            if (grabacion.current?.rec === rec) grabacion.current = null;
            if (!vivo.current) return;
            setGrabando(false);
            lienzo.current?.dispatchEvent(new Event("relieve:dibujar"));
            if (partes.length) bajar(new Blob(partes, { type: tipo }), `${base}-relieve.${tipo.includes("mp4") ? "mp4" : "webm"}`);
        };
        // El video es siempre la vista en 3D con el vaivén; mientras dura no se cambia de vista ni de foto.
        ajustes.current = { ...ajustes.current, modo: "3d" };
        setModo("3d");
        mando.current.forzarAuto = true;
        c.dispatchEvent(new Event("relieve:dibujar"));
        setGrabando(true);
        try {
            rec.start();
        } catch {
            rec.onstop = null;
            pista.getTracks().forEach((t) => t.stop());
            mando.current.forzarAuto = false;
            setGrabando(false);
            return;
        }
        grabacion.current = { rec, tope: window.setTimeout(() => rec.state === "recording" && rec.stop(), 4000) };
    };

    return (
        <div
            className="ia-caso ia-relieve"
            data-encima={encima || undefined}
            onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setEncima(true); } }}
            onDragLeave={() => setEncima(false)}
            onDrop={alSoltar}
        >
            <div className="ia-fuente">
                <div className="ia-acciones">
                    <button type="button" className="boton lleno" onClick={() => archivo.current?.click()} disabled={ocupado}>{r ? "Elegir otra foto" : "Elegir una foto"}</button>
                    <button type="button" className="boton" onClick={() => void ejemplo()} disabled={ocupado}>Probar con una foto de ejemplo</button>
                    <input ref={archivo} type="file" accept="image/*" hidden onChange={alElegir} />
                </div>
                <p className="ia-nota">
                    Funciona mejor con algo cerca y algo lejos: una persona, un objeto o una calle. También puedes arrastrar la foto aquí.
                    La primera vez baja el modelo (unos {PESO_MB} MB) y queda guardado. La foto no sale de tu equipo.
                </p>
            </div>

            <div className="ia-estado" role="status">
                {fase.t === "leyendo" && <p>Abriendo la foto…</p>}
                {fase.t === "modelo" && (
                    <>
                        <p>Bajando el modelo: {megas(fase.cargado)} de unos {PESO_MB} MB</p>
                        <progress max={PESO_MB * 1e6} value={Math.min(fase.cargado, PESO_MB * 1e6)} aria-label="Descarga del modelo" />
                    </>
                )}
                {fase.t === "estimando" && (
                    <>
                        <p>Midiendo la profundidad…</p>
                        <progress aria-label="Estimación en curso" />
                    </>
                )}
                {fase.t === "error" && <p className="ia-error">{fase.mensaje}</p>}
            </div>

            {r && fase.t === "listo" && (
                <div className="ia-relieve-resultado">
                    <div className="ia-relieve-caja" style={{ "--proporcion": r.ancho / r.alto } as CSSProperties}>
                        <canvas
                            ref={lienzo}
                            className="ia-relieve-lienzo"
                            width={r.ancho}
                            height={r.alto}
                            role="img"
                            aria-label={modo === "3d" ? "La foto en 3D: se mueve con el puntero" : "El mapa de profundidad: claro es cerca, oscuro es lejos"}
                        />
                        {mapaEncima && <img className="ia-relieve-encima" src={mapaEncima} alt="" />}
                    </div>
                    <div className="ia-relieve-controles">
                        <div className="ia-acciones" role="group" aria-label="Vista">
                            <button type="button" className="boton linea chico" aria-pressed={modo === "3d"} onClick={() => setModo("3d")} disabled={sinWebgl || grabando}>En 3D</button>
                            <button type="button" className="boton linea chico" aria-pressed={modo === "profundidad"} onClick={() => setModo("profundidad")} disabled={sinWebgl || grabando}>Profundidad</button>
                        </div>
                        {/* El vaivén automático dura lo que la página esté abierta: se puede detener (WCAG 2.2.2). */}
                        {!reducido && (
                            <button type="button" className="boton linea chico" onClick={() => setPausa((p) => !p)} disabled={sinWebgl || modo !== "3d" || grabando}>
                                {pausa ? "Mover solo" : "Detener el movimiento"}
                            </button>
                        )}
                        <label className="ia-rango">
                            <span>Intensidad</span>
                            <input type="range" min={0} max={100} value={fuerza} onChange={(e) => setFuerza(Number(e.target.value))} disabled={sinWebgl || modo !== "3d" || grabando} />
                        </label>
                        <div className="ia-acciones">
                            <button type="button" className="boton linea chico" onClick={bajarProfundidad}>Bajar la profundidad (PNG)</button>
                            {tipoVideo() && <button type="button" className="boton linea chico" onClick={grabarVideo} disabled={grabando || sinWebgl}>{grabando ? "Grabando 4 s…" : "Bajar un video de 4 s"}</button>}
                        </div>
                        <p className="ia-nota">
                            {sinWebgl
                                ? "Este navegador no puede mover la foto en 3D (le falta WebGL 2), así que se ve el mapa de profundidad: claro es cerca y oscuro es lejos."
                                : "Mueve el puntero sobre la foto o deslízala con el dedo. Claro es cerca y oscuro es lejos."}
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
}
