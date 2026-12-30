// «¿Dónde es esta foto?»: GeoCLIP (Vivanco Cepeda y otros, MIT) en ONNX Runtime Web, en su propio hilo. Resume la foto en 512 números y los compara
// con los de 100.000 lugares del mundo que ya vienen calculados. Todo se sirve desde este sitio (scripts/modelos-ia.mjs) y nada sale del equipo.
//
// Recibe:  { tipo: "cargar" } y { tipo: "mirar", id, foto: Blob }
// Responde: { tipo: "progreso", cargado, total }, { tipo: "listo" }, { tipo: "visto", id, lugares: Float32Array, paises } (latitud, longitud y parecido, de más
//           a menos parecido; `paises`, dos letras por lugar) y { tipo: "error", id?, mensaje }
//
// Corre con la CSP de los Workers de IA (src/proxy.ts): solo scripts y conexiones de este origen, y WebAssembly.
import * as ort from "./tararea/ort-1.31.0-dev.20260914/ort.wasm.min.mjs";

const ORT = "/ia/tararea/ort-1.31.0-dev.20260914/", CARPETA = "/ia/voz/geoclip-ae27bf5/";
const LADO = 224, N = 100_000, D = 512, CUANTOS = 2000;
/** De la ficha del modelo: la escala del parecido, y el color medio y su variación con que se entrenó. */
const ESCALA = Math.exp(3.681034803390503), MEDIA = [0.48145466, 0.4578275, 0.40821073], VARIA = [0.26862954, 0.26130258, 0.27577711];

ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;
ort.env.wasm.wasmPaths = { mjs: `${ORT}ort-wasm-simd-threaded.mjs`, wasm: `${ORT}ort-wasm-simd-threaded.wasm` };

/**
 * Son 213 MB: Firefox no guarda en su caché corriente un archivo de más de 50 MB, y los bajaría en cada visita. Van a una caché propia, escritos a
 * medida que llegan. Si el navegador no la permite o no hay espacio, se usan desde la memoria y listo.
 */
const DEPOSITO = "lugar-ae27bf5";
async function bajar(url, alAvanzar) {
    let caja = null; try { caja = await caches.open(DEPOSITO); const ya = await caja.match(url); if (ya) { const b = new Uint8Array(await ya.arrayBuffer()); alAvanzar(b.length, b.length); return b; } } catch { caja = null; }
    const pide = async () => {
        const r = await fetch(url); if (!r.ok || !r.body) throw new Error(`${url}: ${r.status}`);
        const largo = r.headers.get("content-encoding") ? 0 : Number(r.headers.get("content-length")) || 0; let n = 0;
        return new Response(r.body.pipeThrough(new TransformStream({ transform(t, c) { n += t.length; alAvanzar(n, Math.max(largo, n)); c.enqueue(t); } })));
    };
    if (caja) try { await caja.put(url, await pide()); return new Uint8Array(await (await caja.match(url)).arrayBuffer()); } catch (e) { await caja.delete(url).catch(() => { }); if (e?.name !== "QuotaExceededError") throw e; }
    return new Uint8Array(await (await pide()).arrayBuffer());
}

let listo = null;
function cargar() {
    listo ??= (async () => {
        const avance = {}, avisar = () => { const v = Object.values(avance); self.postMessage({ tipo: "progreso", cargado: v.reduce((s, x) => s + x[0], 0), total: v.reduce((s, x) => s + x[1], 0) }); };
        const archivo = (url) => bajar(url, (c, t) => { avance[url] = [c, t]; avisar(); });
        const [wasm, vision, galeria, puntos, paises] = await Promise.all([archivo(`${ORT}ort-wasm-simd-threaded.wasm`), archivo(`${CARPETA}vision.onnx`), archivo(`${CARPETA}galeria.bin`), archivo(`${CARPETA}lugares.bin`), archivo(`${CARPETA}paises.txt`)]);
        if (galeria.length !== N * D / 2 || puntos.length !== N * 8 || paises.length !== N * 2) throw new Error("los lugares llegaron incompletos");
        ort.env.wasm.wasmBinary = wasm.buffer;
        return { vision: await ort.InferenceSession.create(vision, { executionProviders: ["wasm"], graphOptimizationLevel: "all" }), galeria, puntos: new Float32Array(puntos.buffer, puntos.byteOffset, 2 * N), paises: new TextDecoder().decode(paises) };
    })().catch(async (e) => { listo = null; try { await caches.delete(DEPOSITO); } catch { /* sin permiso para guardar */ } throw e; });
    return listo;
}

/** El cuadrado del centro, a 224 × 224, como en el entrenamiento. */
async function pixeles(foto) {
    const b = await createImageBitmap(foto), l = Math.min(b.width, b.height), c = new OffscreenCanvas(LADO, LADO), x = c.getContext("2d", { willReadFrequently: true });
    const chica = await createImageBitmap(b, (b.width - l) >> 1, (b.height - l) >> 1, l, l, { resizeWidth: LADO, resizeHeight: LADO, resizeQuality: "high" }); b.close();
    x.drawImage(chica, 0, 0); chica.close();
    const d = x.getImageData(0, 0, LADO, LADO).data, n = LADO * LADO, sale = new Float32Array(3 * n);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) sale[k * n + i] = (d[4 * i + k] / 255 - MEDIA[k]) / VARIA[k];
    return sale;
}

/** Cada lugar son 512 números de 4 bits, dos por byte. El factor los devuelve a su escala (scripts/modelos/lugares-galeria.py). */
const FACTOR = 0.0217;
function comparar(v, galeria) {
    let s = 0; for (const x of v) s += x * x; s = ESCALA * FACTOR / (Math.sqrt(s) || 1);
    const w = Float32Array.from(v, (x) => x * s), notas = new Float32Array(N); let base = 0; for (const x of w) base += x; base *= -8;
    for (let i = 0, p = 0; i < N; i++) { let t = base; for (let k = 0; k < D; k += 2, p++) { const b = galeria[p]; t += w[k] * (b & 15) + w[k + 1] * (b >> 4); } notas[i] = t; }
    return notas;
}

self.addEventListener("message", async (e) => {
    const m = e.data ?? {};
    try {
        if (m.tipo === "cargar") { await cargar(); self.postMessage({ tipo: "listo" }); }
        else if (m.tipo === "mirar") {
            const { vision, galeria, puntos, paises } = await cargar(), x = await pixeles(m.foto);
            const r = await vision.run({ pixel_values: new ort.Tensor("float32", x, [1, 3, LADO, LADO]) }), notas = comparar(r.image_embeds.data, galeria);
            const orden = Uint32Array.from({ length: N }, (_, i) => i).sort((a, b) => notas[b] - notas[a]), lugares = new Float32Array(3 * CUANTOS); let suyos = "";
            for (let i = 0; i < CUANTOS; i++) { const k = orden[i]; lugares.set([puntos[2 * k], puntos[2 * k + 1], notas[k]], 3 * i); suyos += paises.slice(2 * k, 2 * k + 2); }
            self.postMessage({ tipo: "visto", id: m.id, lugares, paises: suyos }, [lugares.buffer]);
        }
    } catch (err) {
        self.postMessage({ tipo: "error", id: m.id, mensaje: String(err?.message ?? err) });
    }
});
