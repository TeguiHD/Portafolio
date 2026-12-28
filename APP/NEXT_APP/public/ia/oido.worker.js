// «Oído»: EfficientAT frame_mn10 (Schmid y otros), en ONNX Runtime Web, en su propio hilo. Todo se sirve desde este sitio
// (scripts/modelos-ia.mjs) y nada sale del equipo.
//
// Recibe:  { tipo: "cargar", clases: [índice, umbral][][] }: por cada sonido, qué salidas del modelo lo forman
//          { tipo: "oir", id, audio: Float32Array (a 16 000 Hz), desde, pasos, todo? }: qué cuadro de 40 ms es el primero que
//          interesa y cuántos pasos de doce cuadros devolver; con `todo`, además, las 447 salidas de cada paso (sonidos propios)
// Responde: { tipo: "progreso", cargado, total }, { tipo: "listo" },
//           { tipo: "puntajes", id, p: Float32Array(pasos × sonidos), todo? } y { tipo: "error", id?, mensaje }
//
// Corre con la CSP de los Workers de IA (src/proxy.ts): solo scripts y conexiones de este origen, y WebAssembly.
import * as ort from "./tararea/ort-1.31.0-dev.20260914/ort.wasm.min.mjs";

const ORT = "/ia/tararea/ort-1.31.0-dev.20260914/";
const MODELO = "/ia/tararea/oido-mn10-1/oido.onnx";
const POR_PASO = 12, CUADRO = 640, MAXIMO = 16000 * 30;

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

let sesion = null, clases = [];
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

/** El promedio de cada paso por clase y, por sonido, la clase que más pasa su propio umbral: sale 1 justo en el umbral. */
function porSonido(datos, cuadros, salidas, desde, pasos) {
    const p = new Float32Array(pasos * clases.length);
    for (let k = 0; k < pasos; k++) {
        const de = desde + k * POR_PASO, a = Math.min(cuadros, de + POR_PASO);
        if (de >= a) break;
        clases.forEach((lista, g) => {
            let mejor = 0;
            for (const [c, u] of lista) { let s = 0; for (let f = de; f < a; f++) s += datos[f * salidas + c]; mejor = Math.max(mejor, s / (a - de) / u); }
            p[k * clases.length + g] = mejor;
        });
    }
    return p;
}

/** Todas las salidas de cada paso, promediadas. */
function completo(datos, cuadros, salidas, desde, pasos) {
    const y = new Float32Array(pasos * salidas);
    for (let k = 0; k < pasos; k++) {
        const de = desde + k * POR_PASO, a = Math.min(cuadros, de + POR_PASO);
        for (let f = de; f < a; f++) for (let c = 0; c < salidas; c++) y[k * salidas + c] += datos[f * salidas + c] / (a - de);
    }
    return y;
}

self.addEventListener("message", async (e) => {
    const m = e.data ?? {};
    try {
        if (m.tipo === "cargar") {
            if (Array.isArray(m.clases)) clases = m.clases;
            await cargar();
            self.postMessage({ tipo: "listo" });
        } else if (m.tipo === "oir") {
            const { audio, desde, pasos } = m;
            if (!(audio instanceof Float32Array) || audio.length < CUADRO * POR_PASO || audio.length > MAXIMO || !(desde >= 0) || !(pasos > 0 && pasos <= 100)) throw new Error("audio inválido");
            const s = await cargar(), r = await s.run({ waveform: new ort.Tensor("float32", audio, [1, audio.length]) }), [, cuadros, salidas] = r.scores.dims;
            const p = porSonido(r.scores.data, cuadros, salidas, desde, pasos);
            const todo = m.todo ? completo(r.scores.data, cuadros, salidas, desde, pasos) : undefined;
            self.postMessage({ tipo: "puntajes", id: m.id, p, todo }, todo ? [p.buffer, todo.buffer] : [p.buffer]);
        }
    } catch (err) {
        self.postMessage({ tipo: "error", id: m.id, mensaje: String(err?.message ?? err) });
    }
});
