// Busca caras en una foto con YuNet (Shiqi Yu, MIT; opencv_zoo) en ONNX Runtime Web, en su propio hilo. Todo se sirve desde
// este sitio (scripts/modelos-ia.mjs) y nada sale del equipo.
//
// Recibe:   { id, vistas: [{ ancho, alto, escala, pixeles: Uint8ClampedArray RGBA }] } (lados múltiplos de 32)
// Responde: { id, caras: [{ x, y, w, h, seguro }] } en píxeles de la foto, o { id, mal: "por qué no" }
//
// Corre con la CSP de los Workers de IA (src/proxy.ts): solo scripts y conexiones de este origen, y WebAssembly.
import * as ort from "./tararea/ort-1.31.0-dev.20260914/ort.wasm.min.mjs";

const ORT = "/ia/tararea/ort-1.31.0-dev.20260914/", MODELO = "/ia/censura/yunet-2026may/face_detection_yunet_2026may.onnx";
const MINIMO = 0.6, PASOS = [8, 16, 32];
ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;
ort.env.wasm.wasmPaths = { mjs: `${ORT}ort-wasm-simd-threaded.mjs`, wasm: `${ORT}ort-wasm-simd-threaded.wasm` };

let sesion = null;
const cargar = () => (sesion ??= fetch(MODELO).then((r) => { if (!r.ok) throw new Error(`modelo: ${r.status}`); return r.arrayBuffer(); })
    .then((m) => ort.InferenceSession.create(new Uint8Array(m), { executionProviders: ["wasm"] })).catch((e) => { sesion = null; throw e; }));

const entre01 = (n) => Math.min(Math.max(n, 0), 1);
const comun = (a, b) => { const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); return w > 0 && h > 0 ? w * h : 0; };

async function mirar(s, { ancho, alto, escala, pixeles }) {
    const n = ancho * alto; if (ancho % 32 || alto % 32 || pixeles.length !== n * 4) throw new Error("vista inválida");
    // Azul, verde y rojo, cada uno en su plano y de 0 a 255: así se entrenó.
    const x = new Float32Array(n * 3); for (let i = 0; i < n; i++) { x[i] = pixeles[i * 4 + 2]; x[n + i] = pixeles[i * 4 + 1]; x[n * 2 + i] = pixeles[i * 4]; }
    const r = await s.run({ [s.inputNames[0]]: new ort.Tensor("float32", x, [1, 3, alto, ancho]) }), salen = [];
    for (const p of PASOS) {
        const cls = r[`cls_${p}`].data, obj = r[`obj_${p}`].data, caja = r[`bbox_${p}`].data, columnas = ancho / p;
        for (let i = 0; i < cls.length; i++) {
            const seguro = Math.sqrt(entre01(cls[i]) * entre01(obj[i])); if (seguro < MINIMO) continue;
            const w = Math.exp(caja[i * 4 + 2]) * p, h = Math.exp(caja[i * 4 + 3]) * p, cx = (i % columnas + caja[i * 4]) * p, cy = (Math.floor(i / columnas) + caja[i * 4 + 1]) * p;
            salen.push({ x: (cx - w / 2) / escala, y: (cy - h / 2) / escala, w: w / escala, h: h / escala, seguro });
        }
    }
    return salen;
}
async function buscar(vistas) {
    const s = await cargar(), todas = []; for (const v of vistas) todas.push(...await mirar(s, v));
    // De cada cara quedan muchas cajas parecidas, también entre vistas: se guarda la más segura.
    return todas.sort((a, b) => b.seguro - a.seguro).reduce((q, c) => (q.some((o) => { const k = comun(o, c); return k / (o.w * o.h + c.w * c.h - k) > 0.3 || k / Math.min(o.w * o.h, c.w * c.h) > 0.7; }) ? q : [...q, c]), []).slice(0, 200);
}

let cola = Promise.resolve();
self.onmessage = ({ data }) => { cola = cola.then(() => buscar(data.vistas)).then((caras) => self.postMessage({ id: data.id, caras }), (e) => self.postMessage({ id: data.id, mal: String(e?.message ?? e) })); };
