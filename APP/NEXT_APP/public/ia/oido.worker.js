// «Oído»: YAMNet (Google), en ONNX Runtime Web, en su propio hilo. Todo se sirve desde este sitio (scripts/modelos-ia.mjs)
// y nada sale del equipo.
//
// Recibe:  { tipo: "cargar" } y { tipo: "oir", id, audio: Float32Array } (15 600 muestras a 16 000 Hz)
// Responde: { tipo: "progreso", cargado, total }, { tipo: "listo" }, { tipo: "puntajes", id, p: Float32Array(521) }
//           y { tipo: "error", id?, mensaje }
//
// Corre con la CSP de los Workers de IA (src/proxy.ts): solo scripts y conexiones de este origen, y WebAssembly.
import * as ort from "./tararea/ort-1.31.0-dev.20260914/ort.wasm.min.mjs";

const ORT = "/ia/tararea/ort-1.31.0-dev.20260914/";
const MODELO = "/ia/tararea/yamnet-1/yamnet.onnx";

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

let sesion = null;
function cargar() {
    sesion ??= (async () => {
        const avance = { wasm: [0, 0], modelo: [0, 0] };
        const avisar = () => self.postMessage({ tipo: "progreso", cargado: avance.wasm[0] + avance.modelo[0], total: avance.wasm[1] + avance.modelo[1] });
        const [wasm, modelo] = await Promise.all([
            bajar(`${ORT}ort-wasm-simd-threaded.wasm`, (c, t) => { avance.wasm = [c, t]; avisar(); }),
            bajar(MODELO, (c, t) => { avance.modelo = [c, t]; avisar(); }),
        ]);
        ort.env.wasm.wasmBinary = wasm.buffer;
        return ort.InferenceSession.create(modelo, { executionProviders: ["wasm"] });
    })().catch((e) => { sesion = null; throw e; });
    return sesion;
}

self.addEventListener("message", async (e) => {
    const m = e.data ?? {};
    try {
        if (m.tipo === "cargar") {
            await cargar();
            self.postMessage({ tipo: "listo" });
        } else if (m.tipo === "oir") {
            if (!(m.audio instanceof Float32Array) || m.audio.length !== 15600) throw new Error("audio inválido");
            const s = await cargar(), r = await s.run({ waveform: new ort.Tensor("float32", m.audio, [15600]) });
            const p = new Float32Array(r.output_0.data.subarray(0, 521));
            self.postMessage({ tipo: "puntajes", id: m.id, p }, [p.buffer]);
        }
    } catch (err) {
        self.postMessage({ tipo: "error", id: m.id, mensaje: String(err?.message ?? err) });
    }
});
