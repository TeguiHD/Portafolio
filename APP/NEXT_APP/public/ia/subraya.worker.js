// «Subraya»: dos modelos en ONNX Runtime Web, en su propio hilo. multilingual-e5-small (Microsoft, MIT) resume cada pasaje de un documento en 384
// números; con la pregunta hace lo mismo, y los pasajes que la responden quedan cerca. mmarco-mMiniLMv2 (Apache 2.0) relee los mejores junto con
// la pregunta y les pone nota. Todo se sirve desde este sitio (scripts/modelos-ia.mjs) y nada sale del equipo.
//
// Recibe:  { tipo: "cargar" }, { tipo: "leer", id, clase: "passage" | "query", textos: string[] } y { tipo: "releer", id, pregunta, textos }
// Responde: { tipo: "progreso", cargado, total }, { tipo: "listo" }, { tipo: "numeros", id, datos: Float32Array } (384 por texto al leer, uno
//           por texto al releer) y { tipo: "error", id?, mensaje }
//
// Corre con la CSP de los Workers de IA (src/proxy.ts): solo scripts y conexiones de este origen, y WebAssembly.
import * as ort from "./tararea/ort-1.31.0-dev.20260914/ort.wasm.min.mjs";
import { tokenizador } from "./subraya-fichas.mjs?v=a8abd45d";

const ORT = "/ia/tararea/ort-1.31.0-dev.20260914/", CARPETA = "/ia/voz/subraya-es-en-1/", DIMENSION = 384;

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
        const avance = {}, archivo = (url) => bajar(url, (c, t) => {
            avance[url] = [c, t]; const v = Object.values(avance);
            self.postMessage({ tipo: "progreso", cargado: v.reduce((s, x) => s + x[0], 0), total: v.reduce((s, x) => s + x[1], 0) });
        });
        const [wasm, resume, relee, piezas] = await Promise.all([archivo(`${ORT}ort-wasm-simd-threaded.wasm`), archivo(`${CARPETA}resume.onnx`), archivo(`${CARPETA}relee.onnx`), archivo(`${CARPETA}piezas.json`)]);
        ort.env.wasm.wasmBinary = wasm.buffer;
        const opciones = { executionProviders: ["wasm"], graphOptimizationLevel: "all" };
        return { resume: await ort.InferenceSession.create(resume, opciones), relee: await ort.InferenceSession.create(relee, opciones), partir: tokenizador(JSON.parse(new TextDecoder().decode(piezas))) };
    })().catch((e) => { listo = null; throw e; });
    return listo;
}

/** Un texto a la vez: el modelo es de 8 bits con escalas por lote, y así el mismo texto da siempre los mismos números. */
const tensor = (v) => new ort.Tensor("int64", BigInt64Array.from(v, (x) => BigInt(x)), [1, v.length]);
async function huella({ resume, partir }, texto, sale, desde) {
    const ids = partir(texto), n = ids.length;
    const r = (await resume.run({ input_ids: tensor(ids), attention_mask: tensor(ids.map(() => 1)), token_type_ids: tensor(ids.map(() => 0)) })).last_hidden_state.data;
    let largo = 0;
    for (let k = 0; k < DIMENSION; k++) { let s = 0; for (let i = 0; i < n; i++) s += r[i * DIMENSION + k]; sale[desde + k] = s; largo += s * s; }
    largo = Math.sqrt(largo) || 1;
    for (let k = 0; k < DIMENSION; k++) sale[desde + k] /= largo;
}

/** La pregunta y el pasaje van juntos, como los aprendió el modelo: <s> pregunta </s></s> pasaje </s>. */
async function releer({ relee, partir }, pregunta, texto) {
    const ids = [0, ...partir(pregunta).slice(1, -1).slice(0, 80), 2, 2, ...partir(texto).slice(1, -1).slice(0, 425), 2];
    return (await relee.run({ input_ids: tensor(ids), attention_mask: tensor(ids.map(() => 1)) })).logits.data[0];
}

self.addEventListener("message", async (e) => {
    const m = e.data ?? {};
    try {
        if (m.tipo === "cargar") {
            await cargar();
            self.postMessage({ tipo: "listo" });
        } else if (m.tipo === "leer") {
            if (!Array.isArray(m.textos) || (m.clase !== "passage" && m.clase !== "query")) throw new Error("pedido inválido");
            const modelos = await cargar(), datos = new Float32Array(m.textos.length * DIMENSION);
            for (let i = 0; i < m.textos.length; i++) await huella(modelos, `${m.clase}: ${m.textos[i]}`, datos, i * DIMENSION);
            self.postMessage({ tipo: "numeros", id: m.id, datos }, [datos.buffer]);
        } else if (m.tipo === "releer") {
            if (!Array.isArray(m.textos) || typeof m.pregunta !== "string") throw new Error("pedido inválido");
            const modelos = await cargar(), datos = new Float32Array(m.textos.length);
            for (let i = 0; i < m.textos.length; i++) datos[i] = await releer(modelos, m.pregunta, m.textos[i]);
            self.postMessage({ tipo: "numeros", id: m.id, datos }, [datos.buffer]);
        }
    } catch (err) {
        self.postMessage({ tipo: "error", id: m.id, mensaje: String(err?.message ?? err) });
    }
});
