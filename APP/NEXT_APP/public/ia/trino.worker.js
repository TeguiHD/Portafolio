// «Trino»: BirdNET+ V3 (Universidad de Cornell y Universidad Técnica de Chemnitz), podado a las aves y anfibios de Chile, en ONNX
// Runtime Web, en su propio hilo. Todo se sirve desde este sitio (scripts/modelos-ia.mjs) y nada sale del equipo.
//
// Recibe:  { tipo: "cargar" } y { tipo: "escuchar", id, audio: Float32Array (a 32 000 Hz), desdes: number[] (en segundos) }
// Responde: { tipo: "progreso", cargado, total }, { tipo: "listo" }, { tipo: "avance", id, hechas, total },
//           { tipo: "resultado", id, puntajes: Float32Array[] } (uno por ventana, sin sigmoide) y { tipo: "error", id?, mensaje }
//
// Corre con la CSP de los Workers de IA (src/proxy.ts): solo scripts y conexiones de este origen, y WebAssembly.
import * as ort from "./tararea/ort-1.31.0-dev.20260914/ort.wasm.min.mjs";

const ORT = "/ia/tararea/ort-1.31.0-dev.20260914/";
const MODELO = "/ia/tararea/birdnet-v3-chile-1/aves.onnx";
const HZ = 32000, MUESTRAS = 3 * HZ, MAXIMO = 600;

ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;
ort.env.wasm.wasmPaths = { mjs: `${ORT}ort-wasm-simd-threaded.mjs`, wasm: `${ORT}ort-wasm-simd-threaded.wasm` };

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

let sesion = null, turno = -1;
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
        } else if (m.tipo === "escuchar" && m.audio instanceof Float32Array && Array.isArray(m.desdes) && m.desdes.length <= MAXIMO) {
            const s = await cargar(), puntajes = [];
            turno = m.id;
            for (const [k, desde] of m.desdes.entries()) {
                // Otro audio, o la persona lo dejó: no se termina el anterior.
                await new Promise((r) => setTimeout(r)); if (turno !== m.id) return;
                const de = Math.round(desde * HZ), v = new Float32Array(MUESTRAS); v.set(m.audio.subarray(de, de + MUESTRAS));
                const r = await s.run({ input: new ort.Tensor("float32", v, [1, MUESTRAS]) });
                puntajes.push(new Float32Array(r.puntajes.data));
                self.postMessage({ tipo: "avance", id: m.id, hechas: k + 1, total: m.desdes.length });
            }
            self.postMessage({ tipo: "resultado", id: m.id, puntajes }, puntajes.map((x) => x.buffer));
        } else if (m.tipo === "dejar") turno = -1;
    } catch (err) {
        self.postMessage({ tipo: "error", id: m.id, mensaje: String(err?.message ?? err) });
    }
});
