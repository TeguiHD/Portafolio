// «Traduce»: Bergamot (el motor de traducción de Firefox, MPL 2.0) con los modelos de Mozilla de español e inglés (MPL 2.0), en su
// propio hilo. Todo se sirve desde este sitio (scripts/modelos-ia.mjs) y ningún texto sale del equipo.
//
// Recibe:  { tipo: "traducir", id, sentido: "es-en" | "en-es", grupos: string[][] } y { tipo: "parar" }
// Responde: { tipo: "progreso", cargado, total }, { tipo: "parte", id, i, textos }, { tipo: "hecho", id } y { tipo: "error", id, mensaje }
//
// Es un Worker clásico: el pegamento de Emscripten que trae el motor se carga con importScripts. Corre con la CSP de los Workers de IA.
"use strict";
const MOTOR = "/ia/voz/bergamot-0.4.9/", MODELOS = "/ia/voz/traduccion-mozilla-3.0/";
const PAR = { "es-en": "esen", "en-es": "enes" };
// Lo que baja cada parte (los modelos viajan en .gz), para saber cuánto falta.
const PESO = { motor: 5174294, "es-en": 25702484, "en-es": 24743848 };
const AJUSTES = `beam-size: 1
normalize: 1.0
word-penalty: 0
cpu-threads: 0
gemm-precision: int8shiftAlphaAll
skip-cost: true
alignment: soft
quiet: true
quiet-translation: true
max-length-break: 128
mini-batch-words: 1024
workspace: 128
max-length-factor: 2.0
`;
/** El motor importa sus multiplicaciones de enteros por nombre: aquí se enlazan a las que trae él mismo. */
const GEMM = {
    int8_prepare_a: "int8PrepareAFallback", int8_prepare_b: "int8PrepareBFallback", int8_prepare_b_from_transposed: "int8PrepareBFromTransposedFallback",
    int8_prepare_b_from_quantized_transposed: "int8PrepareBFromQuantizedTransposedFallback", int8_prepare_bias: "int8PrepareBiasFallback",
    int8_multiply_and_add_bias: "int8MultiplyAndAddBiasFallback", int8_select_columns_of_b: "int8SelectColumnsOfBFallback",
};

let bajado = 0, porBajar = 0;
async function bajar(url, gz) {
    const r = await fetch(url);
    if (!r.ok || !r.body) throw new Error(`${url}: ${r.status}`);
    const cuenta = new TransformStream({ transform(x, c) { bajado += x.length; self.postMessage({ tipo: "progreso", cargado: Math.min(bajado, porBajar), total: porBajar }); c.enqueue(x); } });
    const paso = r.body.pipeThrough(cuenta);
    return new Response(gz ? paso.pipeThrough(new DecompressionStream("gzip")) : paso).arrayBuffer();
}

let motor = null, servicio = null;
function abrirMotor() {
    motor ??= bajar(`${MOTOR}bergamot-translator-worker.wasm`, false).then((wasm) => new Promise((ok, mal) => {
        const M = {
            instantiateWasm(info, aceptar) {
                const enlaces = Object.fromEntries(Object.entries(GEMM).map(([n, f]) => [n, (...a) => M.asm[f](...a)]));
                WebAssembly.instantiate(wasm, { ...info, wasm_gemm: enlaces }).then(({ instance }) => aceptar(instance), mal);
                return {};
            },
            onRuntimeInitialized() { servicio = new M.BlockingService({ cacheSize: 0 }); ok(M); },
            onAbort: (e) => mal(new Error(`El motor se detuvo: ${e}`)),
        };
        self.Module = M;
        importScripts(`${MOTOR}bergamot-translator-worker.js`);
    })).catch((e) => { motor = null; throw e; });
    return motor;
}
const memoria = (M, datos, alinear) => { const m = new M.AlignedMemory(datos.byteLength, alinear); m.getByteArrayView().set(new Int8Array(datos)); return m; };

const modelos = {};
function abrirModelo(sentido) {
    modelos[sentido] ??= (async () => {
        porBajar += PESO[sentido] + (motor ? 0 : PESO.motor);
        const p = PAR[sentido];
        const [M, pesos, lista, vocabulario] = await Promise.all([abrirMotor(), bajar(`${MODELOS}model.${p}.bin.gz`, true), bajar(`${MODELOS}lex.${p}.bin.gz`, true), bajar(`${MODELOS}vocab.spm.gz`, true)]);
        const v = new M.AlignedMemoryList();
        v.push_back(memoria(M, vocabulario, 64));
        return { M, modelo: new M.TranslationModel(AJUSTES, memoria(M, pesos, 256), memoria(M, lista, 64), v, null) };
    })().catch((e) => { delete modelos[sentido]; bajado = porBajar = 0; throw e; });
    return modelos[sentido];
}

function traducir({ M, modelo }, textos) {
    const entra = new M.VectorString(), como = new M.VectorResponseOptions();
    for (const t of textos) { entra.push_back(t); como.push_back({ qualityScores: false, alignment: false, html: false }); }
    const sale = servicio.translate(modelo, entra, como), r = textos.map((_, i) => sale.get(i).getTranslatedText());
    entra.delete(); como.delete(); sale.delete();
    return r;
}

let ultimo = 0;
self.addEventListener("message", async (e) => {
    const m = e.data ?? {};
    if (m.tipo === "parar") { ultimo = 0; return; }
    if (m.tipo !== "traducir" || !PAR[m.sentido]) return;
    const id = (ultimo = m.id);
    try {
        const modelo = await abrirModelo(m.sentido);
        for (let i = 0; i < m.grupos.length; i++) {
            // Entre un grupo y otro se atienden los mensajes: si llegó un texto más nuevo, este se deja.
            await new Promise((r) => setTimeout(r));
            if (id !== ultimo) return;
            self.postMessage({ tipo: "parte", id, i, textos: traducir(modelo, m.grupos[i]) });
        }
        self.postMessage({ tipo: "hecho", id });
    } catch (err) {
        self.postMessage({ tipo: "error", id, mensaje: String(err?.message ?? err) });
    }
});
