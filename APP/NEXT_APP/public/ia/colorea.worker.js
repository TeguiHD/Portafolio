// «Colorea»: la red de coloreado con pistas de Zhang y otros (SIGGRAPH 2017), en ONNX Runtime Web, en su propio hilo. Todo se
// sirve desde este sitio (scripts/modelos-ia.mjs) y nada sale del equipo.
//
// Recibe:  { tipo: "cargar" } y { tipo: "colorear", id, w, h, l, ab, mask } (Float32Array de h × w; ab trae a y b seguidos)
// Responde: { tipo: "progreso", cargado, total }, { tipo: "listo" }, { tipo: "color", id, ab } y { tipo: "error", id?, mensaje }
//
// Corre con la CSP de los Workers de IA (src/proxy.ts): solo scripts y conexiones de este origen, y WebAssembly.
import * as ort from "./tararea/ort-1.31.0-dev.20260914/ort.wasm.min.mjs";

const ORT = "/ia/tararea/ort-1.31.0-dev.20260914/";
const MODELO = "/ia/relieve/colorea-sig17-1/modelo.onnx";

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
        } else if (m.tipo === "colorear") {
            const { w, h, l, ab, mask } = m, n = w * h;
            if (!(w % 8 === 0 && h % 8 === 0 && w <= 768 && h <= 768) || l?.length !== n || ab?.length !== 2 * n || mask?.length !== n) throw new Error("entrada inválida");
            const s = await cargar();
            const r = await s.run({ l: new ort.Tensor("float32", l, [1, 1, h, w]), ab: new ort.Tensor("float32", ab, [1, 2, h, w]), mask: new ort.Tensor("float32", mask, [1, 1, h, w]) });
            const sale = new Float32Array(r.out.data);
            self.postMessage({ tipo: "color", id: m.id, ab: sale }, [sale.buffer]);
        }
    } catch (err) {
        self.postMessage({ tipo: "error", id: m.id, mensaje: String(err?.message ?? err) });
    }
});
