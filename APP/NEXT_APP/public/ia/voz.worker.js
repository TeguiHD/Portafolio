// «Voz»: Whisper en el navegador, en su propio hilo. Todo se sirve desde este sitio (scripts/modelos-ia.mjs) y nada sale
// del equipo: transformers.js tiene apagados los modelos remotos y ONNX Runtime toma su WebAssembly de aquí.
//
// Recibe:  { tipo: "cargar" } y { tipo: "transcribir", id, audio: Float32Array a 16 kHz, mono }
// Responde: { tipo: "progreso", archivo, cargado, total }, { tipo: "listo" },
//           { tipo: "resultado", id, texto, palabras: [{ texto, inicio, fin }] } y { tipo: "error", id?, mensaje }
//
// Corre con la CSP de su propia respuesta (src/proxy.ts): solo scripts y conexiones de este origen, y WebAssembly.
import { env, pipeline } from "./voz/transformers-4.3.2/transformers.min.js";

const MODELO = "whisper-base_timestamped-608c49e";
const ORT = "/ia/voz/ort-1.31.0-dev.20260914/ort-wasm-simd-threaded.asyncify";

env.allowRemoteModels = false;
env.allowLocalModels = true;
env.localModelPath = "/ia/voz/";
env.backends.onnx.wasm.wasmPaths = { mjs: `${ORT}.mjs`, wasm: `${ORT}.wasm` };
// Sin aislamiento entre orígenes no hay SharedArrayBuffer: un solo hilo, y sin el proxy de ONNX Runtime (otro Worker).
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.proxy = false;

let transcriptor = null;

async function cargar() {
    transcriptor ??= pipeline("automatic-speech-recognition", MODELO, {
        device: "wasm",
        dtype: { encoder_model: "q8", decoder_model_merged: "q8" },
        progress_callback: (p) => {
            if (p.status === "progress" && p.file) self.postMessage({ tipo: "progreso", archivo: p.file, cargado: p.loaded, total: p.total });
        },
    }).catch((e) => {
        transcriptor = null;
        throw e;
    });
    return transcriptor;
}

self.addEventListener("message", async (e) => {
    const m = e.data ?? {};
    try {
        if (m.tipo === "cargar") {
            await cargar();
            self.postMessage({ tipo: "listo" });
        } else if (m.tipo === "transcribir" && m.audio instanceof Float32Array) {
            const asr = await cargar();
            const r = await asr(m.audio, {
                language: "spanish",
                task: "transcribe",
                return_timestamps: "word",
                chunk_length_s: 30,
                stride_length_s: 5,
            });
            const palabras = (r.chunks ?? [])
                .filter((c) => Array.isArray(c.timestamp) && typeof c.text === "string" && c.text.trim())
                .map((c) => ({ texto: c.text.trim(), inicio: c.timestamp[0] ?? 0, fin: c.timestamp[1] ?? c.timestamp[0] ?? 0 }));
            self.postMessage({ tipo: "resultado", id: m.id, texto: (r.text ?? "").trim(), palabras });
        }
    } catch (err) {
        self.postMessage({ tipo: "error", id: m.id, mensaje: String(err?.message ?? err) });
    }
});
