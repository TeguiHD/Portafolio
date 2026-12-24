// «Recorta»: SlimSAM en el navegador, en su propio hilo, con el mismo transformers.js y ONNX Runtime que la voz y el relieve.
// La foto se lee una vez (lo lento) y después cada toque pide una máscara (lo rápido). Nada sale del equipo.
//
// Recibe:  { tipo: "cargar" }, { tipo: "foto", id, datos: Uint8ClampedArray (RGBA), ancho, alto }
//          y { tipo: "puntos", id, n, puntos: [[x, y, 1 | 0], …] } en píxeles de esa foto (1 = es del objeto, 0 = no lo es)
// Responde: { tipo: "progreso", archivo, cargado, total }, { tipo: "listo" }, { tipo: "leida", id },
//           { tipo: "mascaras", id, n, ancho, alto, logits: Float32Array (3 × ancho × alto, > 0 = del objeto), notas: number[] }
//           y { tipo: "error", id?, n?, mensaje }
//
// Corre con la CSP de los Workers de IA (src/proxy.ts): solo scripts y conexiones de este origen, y WebAssembly.
import { env, AutoProcessor, RawImage, SamModel, Tensor } from "./voz/transformers-4.3.2/transformers.min.js";

const MODELO = "slimsam-77-uniform-5850ab4";
const ORT = "/ia/voz/ort-1.31.0-dev.20260914/ort-wasm-simd-threaded.asyncify";
/** El modelo mira la foto en un cuadrado de 1024 y entrega las máscaras en uno de 256. */
const MIRA = 1024, SALE = 256;

env.allowRemoteModels = false;
env.allowLocalModels = true;
env.localModelPath = "/ia/relieve/";
env.backends.onnx.wasm.wasmPaths = { mjs: `${ORT}.mjs`, wasm: `${ORT}.wasm` };
// Sin aislamiento entre orígenes no hay SharedArrayBuffer: un solo hilo, y sin el proxy de ONNX Runtime (otro Worker).
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.proxy = false;

let partes = null, leida = null, grafica = null;

/** Con tarjeta gráfica (WebGPU y números de 16 bits) la foto se lee varias veces más rápido que con el procesador. */
async function hayGrafica() {
    try {
        return Boolean((await navigator.gpu?.requestAdapter())?.features.has("shader-f16"));
    } catch {
        return false;
    }
}

function cargar() {
    const progress_callback = (p) => {
        if (p.status === "progress" && p.file) self.postMessage({ tipo: "progreso", archivo: p.file, cargado: p.loaded, total: p.total });
    };
    partes ??= (async () => {
        grafica ??= await hayGrafica();
        // Cada máscara es un cálculo chico: va siempre en el procesador, que responde sin preparar nada.
        const modelo = SamModel.from_pretrained(MODELO, {
            device: { vision_encoder: grafica ? "webgpu" : "wasm", prompt_encoder_mask_decoder: "wasm" },
            dtype: { vision_encoder: grafica ? "fp16" : "q8", prompt_encoder_mask_decoder: "q8" },
            progress_callback,
        });
        return Promise.all([modelo, AutoProcessor.from_pretrained(MODELO, { progress_callback })]);
    })().catch((e) => {
        partes = null;
        if (!grafica) throw e;
        grafica = false; // la gráfica no pudo: con el procesador
        return cargar();
    });
    return partes;
}

async function leer(m) {
    const ancho = m.ancho | 0, alto = m.alto | 0;
    if (ancho < 1 || alto < 1 || m.datos.length !== ancho * alto * 4) throw new Error("imagen inválida");
    leida = null;
    const mirar = async () => {
        const [modelo, procesar] = await cargar();
        const { pixel_values } = await procesar(new RawImage(m.datos, ancho, alto, 4).rgb());
        return modelo.get_image_embeddings({ pixel_values });
    };
    const foto = await mirar().catch((e) => {
        if (!grafica) throw e;
        grafica = false;
        partes = null;
        return mirar();
    });
    leida = { id: m.id, ancho, alto, foto };
}

async function marcar(m) {
    if (leida?.id !== m.id) return;
    const [modelo] = await cargar(), { ancho, alto, foto } = leida, k = MIRA / Math.max(ancho, alto), n = m.puntos.length;
    const r = await modelo({
        ...foto,
        input_points: new Tensor("float32", Float32Array.from(m.puntos.flatMap(([x, y]) => [x * k, y * k])), [1, 1, n, 2]),
        input_labels: new Tensor("int64", BigInt64Array.from(m.puntos.map((p) => BigInt(p[2] ? 1 : 0))), [1, 1, n]),
    });
    // La foto ocupa solo una parte del cuadrado: lo demás es relleno.
    const w = Math.round((ancho * k * SALE) / MIRA), h = Math.round((alto * k * SALE) / MIRA), todo = r.pred_masks.data, logits = new Float32Array(3 * w * h);
    for (let c = 0; c < 3; c++) for (let y = 0; y < h; y++) { const de = (c * SALE + y) * SALE; logits.set(todo.subarray(de, de + w), (c * h + y) * w); }
    self.postMessage({ tipo: "mascaras", id: m.id, n: m.n, ancho: w, alto: h, logits, notas: Array.from(r.iou_scores.data) }, [logits.buffer]);
}

// De a uno: un toque que llega mientras se lee la foto espera su turno.
let turno = Promise.resolve();
self.addEventListener("message", (e) => {
    const m = e.data ?? {};
    turno = turno.then(async () => {
        try {
            if (m.tipo === "cargar") {
                await cargar();
                self.postMessage({ tipo: "listo" });
            } else if (m.tipo === "foto" && m.datos instanceof Uint8ClampedArray) {
                await leer(m);
                self.postMessage({ tipo: "leida", id: m.id });
            } else if (m.tipo === "puntos" && Array.isArray(m.puntos) && m.puntos.length) await marcar(m);
        } catch (err) {
            self.postMessage({ tipo: "error", id: m.id, n: m.n, mensaje: String(err?.message ?? err) });
        }
    });
});
