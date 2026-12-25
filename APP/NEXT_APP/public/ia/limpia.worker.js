// «Limpia»: DPDFNet (Ceva, Apache-2.0) en ONNX Runtime Web, cuadro a cuadro, en su propio hilo. La página puede abrir varios
// y darle a cada uno un trozo del audio. Todo se sirve desde este sitio (scripts/modelos-ia.mjs) y nada sale del equipo.
//
// Recibe:  { tipo: "cargar" } y { tipo: "limpiar", id, espectro: Float32Array } (cuadros × 481 bins × [real, imaginaria])
// Responde: { tipo: "progreso", cargado, total }, { tipo: "listo" }, { tipo: "avance", id, hechos, total },
//           { tipo: "limpio", id, espectro: Float32Array } y { tipo: "error", id?, mensaje }
//
// Corre con la CSP de los Workers de IA (src/proxy.ts): solo scripts y conexiones de este origen, y WebAssembly.
import * as ort from "./tararea/ort-1.31.0-dev.20260914/ort.wasm.min.mjs";

const ORT = "/ia/tararea/ort-1.31.0-dev.20260914/";
const CARPETA = "/ia/voz/dpdfnet-dd6818d/";
const BINS = 481;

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
        const avance = { wasm: [0, 0], modelo: [0, 0] };
        const avisar = () => self.postMessage({ tipo: "progreso", cargado: avance.wasm[0] + avance.modelo[0], total: avance.wasm[1] + avance.modelo[1] });
        const [wasm, modelo, inicio] = await Promise.all([
            bajar(`${ORT}ort-wasm-simd-threaded.wasm`, (c, t) => { avance.wasm = [c, t]; avisar(); }),
            bajar(`${CARPETA}dpdfnet2_48khz_hr.onnx`, (c, t) => { avance.modelo = [c, t]; avisar(); }),
            fetch(`${CARPETA}inicio.json`).then((r) => { if (!r.ok) throw new Error(`inicio.json: ${r.status}`); return r.json(); }),
        ]);
        ort.env.wasm.wasmBinary = wasm.buffer;
        const sesion = await ort.InferenceSession.create(modelo, { executionProviders: ["wasm"], graphOptimizationLevel: "all" });
        const estado = new Float32Array(inicio.tamano);
        estado.set(inicio.erb, 0); estado.set(inicio.espectro, inicio.erb.length);
        return { sesion, estado };
    })().catch((e) => { listo = null; throw e; });
    return listo;
}

self.addEventListener("message", async (e) => {
    const m = e.data ?? {};
    try {
        if (m.tipo === "cargar") {
            await cargar();
            self.postMessage({ tipo: "listo" });
        } else if (m.tipo === "limpiar") {
            if (!(m.espectro instanceof Float32Array) || m.espectro.length % (BINS * 2)) throw new Error("espectro inválido");
            const { sesion, estado: inicio } = await cargar(), T = m.espectro.length / (BINS * 2), sale = new Float32Array(m.espectro.length);
            let estado = new ort.Tensor("float32", Float32Array.from(inicio), [inicio.length]);
            for (let t = 0; t < T; t++) {
                const o = t * BINS * 2;
                const r = await sesion.run({ spec: new ort.Tensor("float32", m.espectro.slice(o, o + BINS * 2), [1, 1, BINS, 2]), state_in: estado });
                sale.set(r.spec_e.data, o);
                estado = r.state_out;
                if (t % 200 === 199) self.postMessage({ tipo: "avance", id: m.id, hechos: t + 1, total: T });
            }
            self.postMessage({ tipo: "limpio", id: m.id, espectro: sale }, [sale.buffer]);
        }
    } catch (err) {
        self.postMessage({ tipo: "error", id: m.id, mensaje: String(err?.message ?? err) });
    }
});
