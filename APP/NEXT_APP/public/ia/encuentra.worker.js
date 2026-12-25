// «Encuentra»: SigLIP 2 (Google, Apache-2.0) en ONNX Runtime Web, en su propio hilo. Mira cada foto y la resume en 768
// números; con el texto de la búsqueda hace lo mismo, y las fotos más parecidas son las que quedan más cerca. Todo se sirve
// desde este sitio (scripts/modelos-ia.mjs) y nada sale del equipo.
//
// Recibe:  { tipo: "cargar", texto?: boolean } (texto: false baja solo el modelo de imágenes),
//          { tipo: "mirar", id, fotos: Blob[] } y { tipo: "leer", id, ids: number[] } (64 piezas del tokenizador)
// Responde: { tipo: "progreso", cargado, total }, { tipo: "listo" }, { tipo: "vistas", id, vectores: (Float32Array | null)[] },
//           { tipo: "consulta", id, vector: Float32Array } y { tipo: "error", id?, mensaje }
//
// Corre con la CSP de los Workers de IA (src/proxy.ts): solo scripts y conexiones de este origen, y WebAssembly.
import * as ort from "./tararea/ort-1.31.0-dev.20260914/ort.wasm.min.mjs";

const ORT = "/ia/tararea/ort-1.31.0-dev.20260914/";
const CARPETA = "/ia/voz/siglip2-b32-256-7efccb8/";
const LADO = 256;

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
function cargar(conTexto) {
    listo ??= (async () => {
        const avance = {}, avisar = () => {
            const v = Object.values(avance);
            self.postMessage({ tipo: "progreso", cargado: v.reduce((s, x) => s + x[0], 0), total: v.reduce((s, x) => s + x[1], 0) });
        };
        const archivo = (url) => bajar(url, (c, t) => { avance[url] = [c, t]; avisar(); });
        const [wasm, vision, texto] = await Promise.all([
            archivo(`${ORT}ort-wasm-simd-threaded.wasm`), archivo(`${CARPETA}vision.onnx`), conTexto ? archivo(`${CARPETA}texto.onnx`) : null,
        ]);
        ort.env.wasm.wasmBinary = wasm.buffer;
        const opciones = { executionProviders: ["wasm"], graphOptimizationLevel: "all" };
        return { vision: await ort.InferenceSession.create(vision, opciones), texto: texto && await ort.InferenceSession.create(texto, opciones) };
    })().catch((e) => { listo = null; throw e; });
    return listo;
}

const lienzo = new OffscreenCanvas(LADO, LADO), ctx = lienzo.getContext("2d", { willReadFrequently: true });
/** La foto a 256 × 256 (sin recortar, como el procesador de SigLIP), en canales R, G y B de −1 a 1. */
async function pixeles(foto, sale, desde) {
    const b = await createImageBitmap(foto, { resizeWidth: LADO, resizeHeight: LADO, resizeQuality: "high" });
    ctx.drawImage(b, 0, 0); b.close();
    const d = ctx.getImageData(0, 0, LADO, LADO).data, n = LADO * LADO;
    for (let i = 0; i < n; i++) { sale[desde + i] = d[4 * i] / 127.5 - 1; sale[desde + n + i] = d[4 * i + 1] / 127.5 - 1; sale[desde + 2 * n + i] = d[4 * i + 2] / 127.5 - 1; }
}
function normal(v) { let s = 0; for (const x of v) s += x * x; s = Math.sqrt(s) || 1; return v.map((x) => x / s); }

self.addEventListener("message", async (e) => {
    const m = e.data ?? {};
    try {
        if (m.tipo === "cargar") {
            await cargar(m.texto !== false);
            self.postMessage({ tipo: "listo" });
        } else if (m.tipo === "mirar") {
            const { vision } = await cargar(true), fotos = Array.isArray(m.fotos) ? m.fotos : [], tam = 3 * LADO * LADO;
            const datos = new Float32Array(fotos.length * tam), sirven = [];
            for (let i = 0; i < fotos.length; i++) {
                try { await pixeles(fotos[i], datos, sirven.length * tam); sirven.push(i); } catch { /* Una foto que el navegador no abre (HEIC, dañada) queda fuera. */ }
            }
            const vectores = fotos.map(() => null);
            if (sirven.length) {
                const r = await vision.run({ pixel_values: new ort.Tensor("float32", datos.subarray(0, sirven.length * tam), [sirven.length, 3, LADO, LADO]) });
                const p = r.pooler_output.data;
                sirven.forEach((f, k) => { vectores[f] = normal(p.slice(k * 768, (k + 1) * 768)); });
            }
            self.postMessage({ tipo: "vistas", id: m.id, vectores });
        } else if (m.tipo === "leer") {
            const { texto } = await cargar(true);
            if (!texto) throw new Error("falta el modelo de texto");
            if (!Array.isArray(m.ids) || m.ids.length !== 64) throw new Error("consulta inválida");
            const r = await texto.run({ input_ids: new ort.Tensor("int64", BigInt64Array.from(m.ids, (x) => BigInt(x)), [1, 64]) });
            self.postMessage({ tipo: "consulta", id: m.id, vector: normal(new Float32Array(r.pooler_output.data)) });
        }
    } catch (err) {
        self.postMessage({ tipo: "error", id: m.id, mensaje: String(err?.message ?? err) });
    }
});
