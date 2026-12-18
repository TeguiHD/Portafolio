// «Relieve»: Depth Anything V2 Small en el navegador, en su propio hilo, con el mismo transformers.js y ONNX Runtime que la
// voz. Todo se sirve desde este sitio (scripts/modelos-ia.mjs) y la foto no sale del equipo.
//
// Recibe:  { tipo: "cargar" } y { tipo: "estimar", id, datos: Uint8ClampedArray (RGBA), ancho, alto }
// Responde: { tipo: "progreso", archivo, cargado, total }, { tipo: "listo" },
//           { tipo: "resultado", id, profundidad: Uint8Array (ancho × alto, 255 = lo más cercano) } y { tipo: "error", id?, mensaje }
//
// Corre con la CSP de los Workers de IA (src/proxy.ts): solo scripts y conexiones de este origen, y WebAssembly.
import { env, pipeline, RawImage } from "./voz/transformers-4.3.2/transformers.min.js";

const MODELO = "depth-anything-v2-small-4472b73";
const ORT = "/ia/voz/ort-1.31.0-dev.20260914/ort-wasm-simd-threaded.asyncify";

env.allowRemoteModels = false;
env.allowLocalModels = true;
env.localModelPath = "/ia/relieve/";
env.backends.onnx.wasm.wasmPaths = { mjs: `${ORT}.mjs`, wasm: `${ORT}.wasm` };
// Sin aislamiento entre orígenes no hay SharedArrayBuffer: un solo hilo, y sin el proxy de ONNX Runtime (otro Worker).
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.proxy = false;

let estimador = null;

function cargar() {
    estimador ??= pipeline("depth-estimation", MODELO, {
        device: "wasm",
        dtype: "q8",
        progress_callback: (p) => {
            if (p.status === "progress" && p.file) self.postMessage({ tipo: "progreso", archivo: p.file, cargado: p.loaded, total: p.total });
        },
    }).catch((e) => {
        estimador = null;
        throw e;
    });
    return estimador;
}

self.addEventListener("message", async (e) => {
    const m = e.data ?? {};
    try {
        if (m.tipo === "cargar") {
            await cargar();
            self.postMessage({ tipo: "listo" });
        } else if (m.tipo === "estimar" && m.datos instanceof Uint8ClampedArray) {
            const ancho = m.ancho | 0, alto = m.alto | 0;
            if (ancho < 1 || alto < 1 || m.datos.length !== ancho * alto * 4) throw new Error("imagen inválida");
            const est = await cargar();
            const salida = await est(new RawImage(m.datos, ancho, alto, 4));
            const { depth } = Array.isArray(salida) ? salida[0] : salida;
            // El mapa viene al tamaño de la foto; si no, se ajusta.
            const mapa = depth.width === ancho && depth.height === alto ? depth : await depth.resize(ancho, alto);
            const gris = mapa.channels === 1 ? mapa : mapa.grayscale();
            const profundidad = new Uint8Array(gris.data);
            self.postMessage({ tipo: "resultado", id: m.id, profundidad }, [profundidad.buffer]);
        }
    } catch (err) {
        self.postMessage({ tipo: "error", id: m.id, mensaje: String(err?.message ?? err) });
    }
});
