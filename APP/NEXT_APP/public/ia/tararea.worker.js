// «Tararea»: basic-pitch (Spotify) en ONNX Runtime Web, en su propio hilo. Todo se sirve desde este sitio
// (scripts/modelos-ia.mjs) y nada sale del equipo.
//
// Recibe:  { tipo: "cargar" } y { tipo: "analizar", id, ventanas: Float32Array[] } (de 43 844 muestras a 22 050 Hz)
// Responde: { tipo: "progreso", cargado, total }, { tipo: "listo" }, { tipo: "avance", id, hechas, total },
//           { tipo: "resultado", id, notas: Float32Array[], inicios: Float32Array[] } (172 × 88 por ventana)
//           y { tipo: "error", id?, mensaje }
//
// Corre con la CSP de los Workers de IA (src/proxy.ts): solo scripts y conexiones de este origen, y WebAssembly.
import * as ort from "./tararea/ort-1.31.0-dev.20260914/ort.wasm.min.mjs";

const ORT = "/ia/tararea/ort-1.31.0-dev.20260914/";
const MODELO = "/ia/tararea/basic-pitch-0.4.0/nmp.onnx";
const ENTRADA = "serving_default_input_2:0";
const NOTA = "StatefulPartitionedCall:1";
const INICIO = "StatefulPartitionedCall:2";

// Sin aislamiento entre orígenes no hay SharedArrayBuffer: un solo hilo, y sin el proxy de ONNX Runtime (otro Worker).
ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;
ort.env.wasm.wasmPaths = { mjs: `${ORT}ort-wasm-simd-threaded.mjs`, wasm: `${ORT}ort-wasm-simd-threaded.wasm` };

/** Baja un archivo avisando el avance (el WebAssembly pesa ~14 MB; el modelo, 230 KB). */
async function bajar(url, alAvanzar) {
    const r = await fetch(url);
    if (!r.ok || !r.body) throw new Error(`${url}: ${r.status}`);
    const total = Number(r.headers.get("content-length")) || 0;
    const partes = [];
    let cargado = 0;
    const lector = r.body.getReader();
    for (;;) {
        const { done, value } = await lector.read();
        if (done) break;
        partes.push(value);
        cargado += value.length;
        alAvanzar(cargado, total);
    }
    const datos = new Uint8Array(cargado);
    let i = 0;
    for (const p of partes) { datos.set(p, i); i += p.length; }
    return datos;
}

let sesion = null;

function cargar() {
    sesion ??= (async () => {
        const avance = { wasm: [0, 0], modelo: [0, 0] };
        const avisar = () => self.postMessage({
            tipo: "progreso",
            cargado: avance.wasm[0] + avance.modelo[0],
            total: avance.wasm[1] + avance.modelo[1],
        });
        const [wasm, modelo] = await Promise.all([
            bajar(`${ORT}ort-wasm-simd-threaded.wasm`, (c, t) => { avance.wasm = [c, t]; avisar(); }),
            bajar(MODELO, (c, t) => { avance.modelo = [c, t]; avisar(); }),
        ]);
        ort.env.wasm.wasmBinary = wasm.buffer;
        return ort.InferenceSession.create(modelo, { executionProviders: ["wasm"] });
    })().catch((e) => {
        sesion = null;
        throw e;
    });
    return sesion;
}

self.addEventListener("message", async (e) => {
    const m = e.data ?? {};
    try {
        if (m.tipo === "cargar") {
            await cargar();
            self.postMessage({ tipo: "listo" });
        } else if (m.tipo === "analizar" && Array.isArray(m.ventanas)) {
            const s = await cargar();
            const notas = [], inicios = [];
            for (const [k, v] of m.ventanas.entries()) {
                if (!(v instanceof Float32Array) || v.length !== 43844) throw new Error("ventana inválida");
                const r = await s.run({ [ENTRADA]: new ort.Tensor("float32", v, [1, v.length, 1]) });
                notas.push(new Float32Array(r[NOTA].data));
                inicios.push(new Float32Array(r[INICIO].data));
                self.postMessage({ tipo: "avance", id: m.id, hechas: k + 1, total: m.ventanas.length });
            }
            self.postMessage({ tipo: "resultado", id: m.id, notas, inicios }, [...notas, ...inicios].map((x) => x.buffer));
        }
    } catch (err) {
        self.postMessage({ tipo: "error", id: m.id, mensaje: String(err?.message ?? err) });
    }
});
