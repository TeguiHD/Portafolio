// «Ángulo»: busca los puntos del cuerpo en cada cuadro con Pose Landmarker (Google) sobre MediaPipe, en su propio hilo.
// Todo se sirve desde este sitio (scripts/modelos-ia.mjs). Los cuadros llegan achicados, se miran y se sueltan: no se guarda ninguno.
//
// Recibe:   { tipo: "cargar" } y { tipo: "ver", vez, t, foto, imagen: ImageBitmap }
// Responde: { tipo: "progreso", cargado }, { tipo: "listo" }, { tipo: "visto", vez, t, puntos } y { tipo: "error", mensaje }
//
// `puntos` es null si no se ve a nadie; si no, los 33 puntos en fila como [x, y, visto, hondo], en anchos de imagen («hondo» es cuánto se acerca a la
// cámara, en metros, para saber si un hueso apunta hacia ella). Corre con la CSP de los Workers de IA (src/proxy.ts).
import { PoseLandmarker } from "./lapiz/mediapipe-0.10.35/vision_bundle.mjs";

const BASE = "/ia/lapiz/mediapipe-0.10.35/", MOTOR = `${BASE}vision_wasm_module_internal.wasm`, MODELO = "/ia/lapiz/pose_landmarker_lite-float16-1.task";
let lector = null, modo = "VIDEO", reloj = 0;

async function cargar() {
    const van = {};
    // El motor se baja aquí para poder decir cuánto falta; MediaPipe lo vuelve a pedir y ya está guardado.
    const [, modelo] = await Promise.all([MOTOR, MODELO].map(async (url) => {
        const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} al bajar ${url}`); const lee = r.body.getReader(), partes = []; van[url] = 0;
        for (;;) { const { done, value } = await lee.read(); if (done) break; if (url === MODELO) partes.push(value); van[url] += value.length; self.postMessage({ tipo: "progreso", cargado: Object.values(van).reduce((s, v) => s + v, 0) }); }
        return url === MODELO ? new Uint8Array(await new Blob(partes).arrayBuffer()) : null;
    }));
    lector = await PoseLandmarker.createFromOptions({ wasmLoaderPath: `${BASE}vision_wasm_module_internal.js`, wasmBinaryPath: MOTOR }, { baseOptions: { modelAssetBuffer: modelo, delegate: "CPU" }, runningMode: modo, numPoses: 1 });
}

self.onmessage = async ({ data: m }) => {
    try {
        if (m.tipo === "cargar") { await cargar(); self.postMessage({ tipo: "listo" }); return; }
        const quiere = m.foto ? "IMAGE" : "VIDEO"; if (quiere !== modo) { modo = quiere; await lector.setOptions({ runningMode: modo }); }
        // En video, el lector sigue a la persona de un cuadro al otro y exige que el tiempo solo avance, aunque el video vuelva atrás.
        const { width: ancho, height: alto } = m.imagen, r = m.foto ? lector.detect(m.imagen) : lector.detectForVideo(m.imagen, (reloj = Math.max(reloj + 1, performance.now()))); m.imagen.close();
        const p = r.landmarks[0], w = r.worldLandmarks[0];
        self.postMessage({ tipo: "visto", vez: m.vez, t: m.t, puntos: p ? p.map((q, i) => [q.x, (q.y * alto) / ancho, q.visibility ?? 0, w[i].z, w[i].x, w[i].y]) : null });
    } catch (e) { self.postMessage({ tipo: "error", mensaje: String(e?.message ?? e) }); }
};
