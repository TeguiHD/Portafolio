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

/** Una foto (archivo o la de ejemplo) en un lienzo, al tamaño de la vista. */
async function fotoDe(fuente: Blob): Promise<HTMLCanvasElement> {
    const bitmap = await createImageBitmap(fuente, { imageOrientation: "from-image" });
    const { ancho, alto } = medidaVista(bitmap.width, bitmap.height);
    const c = Object.assign(document.createElement("canvas"), { width: ancho, height: alto });
    c.getContext("2d")!.drawImage(bitmap, 0, 0, ancho, alto);
    bitmap.close();
    return c;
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
    const [fuerza, setFuerza] = useState(55);
    const [sinWebgl, setSinWebgl] = useState(false);
    const [grabando, setGrabando] = useState(false);
    const [encima, setEncima] = useState(false);
    const worker = useRef<Worker | null>(null);
    const listo = useRef(false);
    const pedido = useRef(0);
    const archivo = useRef<HTMLInputElement>(null);
    const lienzo = useRef<HTMLCanvasElement>(null);
    const mando = useRef({ objetivo: [0, 0] as [number, number], manual: false, forzarAuto: false });
    const ajustes = useRef({ modo, fuerza });
    ajustes.current = { modo, fuerza };

    useEffect(() => () => { worker.current?.terminate(); }, []);

    const pedir = (m: object, alMensaje: (m: Mensaje) => void, transferir: Transferable[] = []) => {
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

    async function procesar(fuente: Blob, nombre: string) {
        setR(null);
        setModo("3d");
        setFase({ t: "leyendo" });
        let foto: HTMLCanvasElement;
        try {
            foto = await fotoDe(fuente);
        } catch {
            setFase({ t: "error", mensaje: "No se pudo abrir esa imagen. Prueba con una foto en JPG, PNG o WebP." });
            return;
        }
        const { width: ancho, height: alto } = foto;
        const datos = foto.getContext("2d")!.getImageData(0, 0, ancho, alto).data;
        const id = ++pedido.current;
        const estimar = () => {
            setFase({ t: "estimando" });
            const soltar = pedir({ tipo: "estimar", id, datos, ancho, alto }, (m) => {
                if ((m.tipo === "resultado" || m.tipo === "error") && m.id === id) soltar();
                if (pedido.current !== id) return;
                if (m.tipo === "error" && m.id === id) setFase({ t: "error", mensaje: "No se pudo estimar la profundidad. Prueba con otra foto." });
                if (m.tipo !== "resultado" || m.id !== id) return;
                const mapa = estirar(m.profundidad);
                setR({ foto, ancho, alto, mapa, lista: prepararProfundidad(mapa, ancho, alto, 3), nombre });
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

    const ocupado = fase.t === "leyendo" || fase.t === "modelo" || fase.t === "estimando";

    const alElegir = (e: ChangeEvent<HTMLInputElement>) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (f) void procesar(f, f.name);
    };
    const alSoltar = (e: DragEvent) => {
        e.preventDefault();
        setEncima(false);
        const f = [...e.dataTransfer.files].find((x) => x.type.startsWith("image/"));
        if (f && !ocupado) void procesar(f, f.name);
    };
    const ejemplo = async () => {
        setFase({ t: "leyendo" });
        try {
            const resp = await fetch(EJEMPLO);
            if (!resp.ok) throw new Error(String(resp.status));
            await procesar(await resp.blob(), "atacama.jpg");
        } catch {
            setFase({ t: "error", mensaje: "No se pudo bajar la foto de ejemplo. Revisa la conexión." });
        }
    };

    // La vista 3D: WebGL2, un cuadro por vuelta solo mientras se ve y algo se mueve.
    useEffect(() => {
        const c = lienzo.current;
        if (!r || !c) return;
        const gl = c.getContext("webgl2", { antialias: false });
        if (!gl) { setSinWebgl(true); return; }
        setSinWebgl(false);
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
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { setSinWebgl(true); return; }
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

        const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
        let mov: [number, number] = [0, 0], visible = true, cuadro = 0, ultimo = "";
        const t0 = performance.now();
        const dibujar = () => {
            const { modo: m, fuerza: f } = ajustes.current;
            const k = (f / 100) * 0.075;
            gl.uniform2f(u("u_mov"), mov[0] * k, mov[1] * k * 0.7);
            gl.uniform1i(u("u_modo"), m === "profundidad" ? 1 : 0);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        };
        const vuelta = (ahora: number) => {
            cuadro = 0;
            const s = mando.current;
            const auto = s.forzarAuto || (!s.manual && !quieto);
            const objetivo = auto ? movimientoAuto((ahora - t0) / 1000) : s.objetivo;
            mov = [mov[0] + (objetivo[0] - mov[0]) * 0.09, mov[1] + (objetivo[1] - mov[1]) * 0.09];
            const firma = `${mov[0].toFixed(4)},${mov[1].toFixed(4)},${ajustes.current.modo},${ajustes.current.fuerza}`;
            if (firma !== ultimo) { dibujar(); ultimo = firma; }
            // Quieto (movimiento reducido y sin puntero) no sigue pidiendo cuadros: vuelve a empezar con el próximo gesto.
            if (visible && !document.hidden && (auto || Math.hypot(objetivo[0] - mov[0], objetivo[1] - mov[1]) > 0.002)) cuadro = requestAnimationFrame(vuelta);
        };
        const despertar = () => { if (!cuadro && visible) cuadro = requestAnimationFrame(vuelta); };
        dibujar();
        despertar();
        const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; despertar(); });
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
    useEffect(() => { lienzo.current?.dispatchEvent(new Event("relieve:dibujar")); }, [modo, fuerza]);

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
        if (!c || !tipo || grabando) return;
        const rec = new MediaRecorder(c.captureStream(30), { mimeType: tipo, videoBitsPerSecond: 6_000_000 });
        const partes: Blob[] = [];
        rec.ondataavailable = (e) => { if (e.data.size) partes.push(e.data); };
        rec.onstop = () => {
            mando.current.forzarAuto = false;
            setGrabando(false);
            bajar(new Blob(partes, { type: tipo }), `${base}-relieve.${tipo.includes("mp4") ? "mp4" : "webm"}`);
        };
        mando.current.forzarAuto = true;
        c.dispatchEvent(new Event("relieve:dibujar"));
        setGrabando(true);
        rec.start();
        setTimeout(() => rec.state === "recording" && rec.stop(), 4000);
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
                        {sinWebgl && <p className="ia-capa">Este navegador no tiene WebGL 2, así que no se puede mover en 3D. El mapa de profundidad se puede bajar igual.</p>}
                    </div>
                    <div className="ia-relieve-controles">
                        <div className="ia-acciones" role="group" aria-label="Vista">
                            <button type="button" className="boton linea chico" aria-pressed={modo === "3d"} onClick={() => setModo("3d")} disabled={sinWebgl}>En 3D</button>
                            <button type="button" className="boton linea chico" aria-pressed={modo === "profundidad"} onClick={() => setModo("profundidad")} disabled={sinWebgl}>Profundidad</button>
                        </div>
                        <label className="ia-rango">
                            <span>Intensidad</span>
                            <input type="range" min={0} max={100} value={fuerza} onChange={(e) => setFuerza(Number(e.target.value))} disabled={sinWebgl || modo !== "3d"} />
                        </label>
                        <div className="ia-acciones">
                            <button type="button" className="boton linea chico" onClick={bajarProfundidad}>Bajar la profundidad (PNG)</button>
                            {tipoVideo() && <button type="button" className="boton linea chico" onClick={grabarVideo} disabled={grabando || sinWebgl}>{grabando ? "Grabando 4 s…" : "Bajar un video de 4 s"}</button>}
                        </div>
                        <p className="ia-nota">Mueve el puntero sobre la foto o deslízala con el dedo. Claro es cerca y oscuro es lejos.</p>
                    </div>
                </div>
            )}
        </div>
    );
}
