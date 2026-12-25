// «Voz», quién habla: los dos modelos que separan a las personas de una conversación, en su propio hilo. La página corta el audio, calcula las
// bandas de frecuencia y junta las huellas (src/modules/ia/voz/quienes.ts); aquí solo se corren los modelos. Todo se sirve desde este sitio
// (scripts/modelos-ia.mjs) y nada sale del equipo.
//
// Recibe:  { tipo: "cargar" }, { tipo: "segmentar", id, audio: Float32Array de 10 s a 16 kHz } y { tipo: "huella", id, bandas, cuadros }
// Responde: { tipo: "progreso", cargado, total }, { tipo: "listo" }, { tipo: "salida", id, datos: Float32Array } y { tipo: "error", id?, mensaje }
//
// Corre con la CSP de los Workers de IA (src/proxy.ts): solo scripts y conexiones de este origen, y WebAssembly.
import * as ort from "./tararea/ort-1.31.0-dev.20260914/ort.wasm.min.mjs";

const ORT = "/ia/tararea/ort-1.31.0-dev.20260914/";
const SEGMENTAR = "/ia/voz/pyannote-segmentation-3.0-733a93b/model_quantized.onnx";
const HUELLA = "/ia/voz/wespeaker-resnet34-lm-6a61a18/model_quantized.onnx";

ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;
ort.env.wasm.wasmPaths = { mjs: `${ORT}ort-wasm-simd-threaded.mjs`, wasm: `${ORT}ort-wasm-simd-threaded.wasm` };

async function bajar(url, alAvanzar) {
    const r = await fetch(url);
    if (!r.ok || !r.body) throw new Error(`${url}: ${r.status}`);
    const total = Number(r.headers.get("content-length")) || 0, partes = [], lector = r.body.getReader();
    let cargado = 0;
    for (;;) { const { done, value } = await lector.read(); if (done) break; partes.push(value); cargado += value.length; alAvanzar(cargado, total); }
    const datos = new Uint8Array(cargado);
    let i = 0;
    for (const p of partes) { datos.set(p, i); i += p.length; }
    return datos;
}

let listo = null;
function cargar() {
    listo ??= (async () => {
        const avance = [[0, 0], [0, 0], [0, 0]];
        const uno = (k, url) => bajar(url, (c, t) => { avance[k] = [c, t]; self.postMessage({ tipo: "progreso", cargado: avance.reduce((s, a) => s + a[0], 0), total: avance.reduce((s, a) => s + a[1], 0) }); });
        const [wasm, a, b] = await Promise.all([uno(0, `${ORT}ort-wasm-simd-threaded.wasm`), uno(1, SEGMENTAR), uno(2, HUELLA)]);
        ort.env.wasm.wasmBinary = wasm.buffer;
        const op = { executionProviders: ["wasm"], graphOptimizationLevel: "all" };
        return { segmentar: await ort.InferenceSession.create(a, op), huella: await ort.InferenceSession.create(b, op) };
    })().catch((e) => { listo = null; throw e; });
    return listo;
}

self.addEventListener("message", async (e) => {
    const m = e.data ?? {};
    try {
        if (m.tipo === "cargar") {
            await cargar();
            self.postMessage({ tipo: "listo" });
        } else if (m.tipo === "segmentar" || m.tipo === "huella") {
            const sesion = (await cargar())[m.tipo];
            const entra = m.tipo === "segmentar" ? new ort.Tensor("float32", m.audio, [1, 1, m.audio.length]) : new ort.Tensor("float32", m.bandas, [1, m.cuadros, 80]);
            const r = await sesion.run({ [sesion.inputNames[0]]: entra }), datos = Float32Array.from(r[sesion.outputNames[0]].data);
            self.postMessage({ tipo: "salida", id: m.id, datos }, [datos.buffer]);
        }
    } catch (err) {
        self.postMessage({ tipo: "error", id: m.id, mensaje: String(err?.message ?? err) });
    }
});
