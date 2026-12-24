// «Cuenta»: busca personas y vehículos en cada cuadro con EfficientDet-Lite0 (Google) sobre MediaPipe, en su propio hilo.
// Todo se sirve desde este sitio (scripts/modelos-ia.mjs). Los cuadros llegan achicados, se miran y se sueltan: no se guarda ninguno.
//
// Recibe:   { tipo: "cargar" } y { tipo: "ver", vez, t, imagen: ImageBitmap }
// Responde: { tipo: "progreso", cargado }, { tipo: "listo" }, { tipo: "visto", vez, t, cajas } y { tipo: "error", mensaje }
//
// Una caja es { x, y, w, h, tipo, p }, en anchos de imagen. Corre con la CSP de los Workers de IA (src/proxy.ts).
import { ObjectDetector } from "./lapiz/mediapipe-0.10.35/vision_bundle.mjs";

const BASE = "/ia/lapiz/mediapipe-0.10.35/", MOTOR = `${BASE}vision_wasm_module_internal.wasm`, MODELO = "/ia/lapiz/efficientdet_lite0-int8-1.tflite";
const TIPOS = { person: "persona", bicycle: "bici", car: "vehiculo", motorcycle: "vehiculo", bus: "vehiculo", truck: "vehiculo" };

let detector = null;

async function cargar() {
    const van = {};
    // El motor se baja aquí para poder decir cuánto falta; MediaPipe lo vuelve a pedir y ya está guardado.
    const [, modelo] = await Promise.all([MOTOR, MODELO].map(async (url) => {
        const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} al bajar ${url}`); const lector = r.body.getReader(), partes = []; van[url] = 0;
        for (;;) { const { done, value } = await lector.read(); if (done) break; if (url === MODELO) partes.push(value); van[url] += value.length; self.postMessage({ tipo: "progreso", cargado: Object.values(van).reduce((s, v) => s + v, 0) }); }
        return url === MODELO ? new Uint8Array(await new Blob(partes).arrayBuffer()) : null;
    }));
    detector = await ObjectDetector.createFromOptions({ wasmLoaderPath: `${BASE}vision_wasm_module_internal.js`, wasmBinaryPath: MOTOR }, {
        baseOptions: { modelAssetBuffer: modelo, delegate: "CPU" }, runningMode: "IMAGE", scoreThreshold: 0.2, categoryAllowlist: Object.keys(TIPOS),
    });
}

self.onmessage = async ({ data: m }) => {
    try {
        if (m.tipo === "cargar") { await cargar(); self.postMessage({ tipo: "listo" }); return; }
        const ancho = m.imagen.width, vistas = detector.detect(m.imagen).detections; m.imagen.close();
        self.postMessage({ tipo: "visto", vez: m.vez, t: m.t, cajas: vistas.map(({ boundingBox: c, categories: [k] }) => ({ x: c.originX / ancho, y: c.originY / ancho, w: c.width / ancho, h: c.height / ancho, tipo: TIPOS[k.categoryName], p: k.score })) });
    } catch (e) { self.postMessage({ tipo: "error", mensaje: String(e?.message ?? e) }); }
};
