// «Subtitula»: transcribe el español a medida que se habla, en su propio hilo. El modelo es Asr4All (la versión en vivo, llevada a 8 bits
// por scripts/modelos/subtitula-achicar.py) y corre en ONNX Runtime Web (MIT). Todo se sirve desde este sitio y el audio no sale del equipo.
//
// Recibe:  { tipo: "cargar" }, { tipo: "audio", muestras: Float32Array } (16.000 por segundo), { tipo: "terminar" } y { tipo: "nuevo" }
// Responde: { tipo: "progreso", cargado, total }, { tipo: "listo", paso } (milisegundos que tarda en 0,64 s de audio),
//           { tipo: "texto", parrafo, texto, firme, atraso, cerrado?, fin? } (`firme`: cuántas letras ya no cambian; tras dos segundos de
//           silencio el párrafo se cierra y sigue otro) y { tipo: "error", mensaje }
//
// Corre con la CSP de los Workers de IA (src/proxy.ts): solo scripts y conexiones de este origen, y WebAssembly.
import * as ort from "./tararea/ort-1.31.0-dev.20260914/ort.wasm.min.mjs";
import { CALLADO, CUADRO, Escrito, FIRMES, mejores, PASO, Silabas, validos, validosCola, VENTANA } from "./subtitula-texto.mjs?v=b597413e";

const ORT = "/ia/tararea/ort-1.31.0-dev.20260914/", CARPETA = "/ia/voz/asr4all-es-int8-1/";
const FILTRO = 1_728_000, ATENCION = 548_354, OIDO = 512, ESTADO = 166_976;

ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;
ort.env.wasm.wasmPaths = { mjs: `${ORT}ort-wasm-simd-threaded.mjs`, wasm: `${ORT}ort-wasm-simd-threaded.wasm` };

const t = (tipo, datos, forma) => new ort.Tensor(tipo, datos, forma);
async function bajar(url, avisar) {
    const r = await fetch(url);
    if (!r.ok || !r.body) throw new Error(`${url}: ${r.status}`);
    const total = Number(r.headers.get("content-length")) || 0, partes = [], lector = r.body.getReader();
    let cargado = 0;
    for (;;) { const { done, value } = await lector.read(); if (done) break; partes.push(value); cargado += value.length; avisar(cargado, total); }
    const datos = new Uint8Array(cargado); let i = 0;
    for (const p of partes) { datos.set(p, i); i += p.length; }
    return datos;
}

let listo = null;
function cargar() {
    listo ??= (async () => {
        const avance = new Map(), avisar = (k) => (c, total) => { avance.set(k, [c, total]); let a = 0, b = 0; for (const [x, y] of avance.values()) { a += x; b += y; } self.postMessage({ tipo: "progreso", cargado: a, total: b }); };
        const [wasm, vivo, segunda, cola, v] = await Promise.all([
            bajar(`${ORT}ort-wasm-simd-threaded.wasm`, avisar("w")), bajar(`${CARPETA}vivo.onnx`, avisar("v")), bajar(`${CARPETA}segunda.onnx`, avisar("s")), bajar(`${CARPETA}cola.onnx`, avisar("c")),
            fetch(`${CARPETA}piezas.json`).then((r) => { if (!r.ok) throw new Error(`piezas.json: ${r.status}`); return r.json(); }),
        ]);
        ort.env.wasm.wasmBinary = wasm.buffer;
        const abrir = (m) => ort.InferenceSession.create(m, { executionProviders: ["wasm"], graphOptimizationLevel: "all" });
        return { vivo: await abrir(vivo), segunda: await abrir(segunda), cola: await abrir(cola), v };
    })().catch((e) => { listo = null; throw e; });
    return listo;
}

/** Una escucha: el audio que falta por mirar y lo que el modelo recuerda de lo anterior. */
class Escucha {
    constructor(m) {
        this.m = m; this.audio = new Float32Array(VENTANA * 4); this.hay = 0; this.cuadros = 0;
        this.filtro = t("float32", new Float32Array(FILTRO), [FILTRO]); this.atencion = t("float32", new Float32Array(ATENCION), [ATENCION]);
        this.parrafo = -1; this.otroParrafo();
    }
    /** La segunda pasada parte de cero en cada párrafo: así lo escrito no crece sin fin y una pausa larga separa a quien habla. */
    otroParrafo() {
        this.estado = t("float32", new Float32Array(ESTADO), [1, ESTADO]); this.vistas = t("int64", new BigInt64Array(1), [1]);
        this.silabas = new Silabas(OIDO); this.pasadas = 0; this.escrito = new Escrito(this.m.v); this.parrafo++;
    }
    get dijoAlgo() { return this.pasadas > 0 || this.silabas.listas.length > 0 || !!this.silabas.abierta; }
    get callado() { return this.dijoAlgo && this.silabas.silencio >= CALLADO; }
    /** Lo que queda pendiente pasa entero: ya no llegará nada que lo corrija. */
    async cerrar() { this.silabas.cerrar(); while (this.silabas.listas.length >= 16) await this.corregir(); }
    sumar(x) {
        if (this.hay + x.length > this.audio.length) { const a = new Float32Array(Math.max(this.audio.length * 2, this.hay + x.length)); a.set(this.audio.subarray(0, this.hay)); this.audio = a; }
        this.audio.set(x, this.hay); this.hay += x.length;
    }
    /** Un paso: mira 1,56 s y deja firmes los primeros 0,64. Al terminar, lo que falta de la ventana es silencio. */
    async paso(ultimo = false) {
        const ventana = new Float32Array(VENTANA), valen = ultimo ? Math.min(FIRMES, Math.floor(this.hay / CUADRO)) : FIRMES;
        ventana.set(this.audio.subarray(0, Math.min(VENTANA, this.hay)));
        const s = await this.m.vivo.run({ stream_c16r4_pcm: t("float32", ventana, [1, VENTANA]), filter_cache: this.filtro, attn_cache: this.atencion });
        this.filtro = s.stream_c16r4_filter_cache_out; this.atencion = s.stream_c16r4_attn_cache_out;
        if (valen > 0) this.silabas.pasar(mejores(s.stream_c16r4_log_probs.data, valen, 257), s.stream_c16r4_hidden.data);
        const quedan = Math.max(0, this.hay - PASO); this.audio.copyWithin(0, this.hay - quedan, this.hay); this.hay = quedan;
        while (this.silabas.listas.length >= 16) await this.corregir();
    }
    entrada(n) {
        const { ids, pausas, oido } = this.silabas.bloque(n);
        return { pcec_c16_hyp_ids: t("int64", ids, [1, 16]), pcec_c16_pause: t("int64", pausas, [1, 16]), pcec_c16_acoustic: t("float32", oido, [1, 16, OIDO]), pcec_c16_keep: t("float32", new Float32Array(16), [1, 16]), pcec_c16_state: this.estado, pcec_c16_seen: this.vistas };
    }
    async corregir() {
        const s = await this.m.segunda.run(this.entrada(16)), sobra = validos(this.pasadas);
        this.escrito.pasar(s.pcec_c16_slots.data.subarray(sobra)); this.estado = s.pcec_c16_state_out; this.vistas = s.pcec_c16_seen_out;
        this.silabas.listas.splice(0, 16); this.pasadas += 16;
    }
    /** Lo firme más lo último, que todavía puede cambiar. */
    async texto(cerrado = false) {
        const n = this.silabas.listas.length, firme = this.escrito.texto();
        if (!n && !this.pasadas) return { texto: "", firme: 0 };
        const s = await this.m.cola.run({ ...this.entrada(n), pcec_c16_n_real: t("int64", new BigInt64Array([BigInt(n)]), []) }), [de, a] = validosCola(this.pasadas, n);
        // El modelo termina en punto todo lo que le dan, también una frase a medias: el punto espera a que siga otra o se cierre el párrafo.
        const texto = this.escrito.copia().pasar(s.pcec_c16_tail_slots.data.subarray(de, a)).texto().replace(/[.,]$/, cerrado ? "$&" : "");
        let k = 0; while (k < firme.length && firme[k] === texto[k]) k++;
        return { texto, firme: k };
    }
}

let actual = null, fila = Promise.resolve();
const contar = async (mas) => self.postMessage({ tipo: "texto", parrafo: actual.parrafo, ...(await actual.texto(!!mas?.cerrado)), atraso: Math.max(0, actual.hay - VENTANA) / 16_000, ...mas });
self.addEventListener("message", (e) => {
    const m = e.data ?? {};
    // Lo que llega mientras el modelo trabaja se suma de inmediato; los pasos van de a uno, en orden.
    if (m.tipo === "audio" && m.muestras instanceof Float32Array && actual) actual.sumar(m.muestras);
    fila = fila.then(async () => {
        if (m.tipo === "cargar" || m.tipo === "nuevo") {
            const modelos = await cargar(), prueba = new Escucha(modelos);
            // Dos pasos en silencio: el primero calienta, el segundo dice si este equipo alcanza a seguir a quien habla.
            await prueba.paso(); const desde = performance.now(); await prueba.paso();
            actual = new Escucha(modelos); self.postMessage({ tipo: "listo", paso: performance.now() - desde });
        } else if (m.tipo === "audio" && actual) {
            let pasos = 0;
            while (actual.hay >= VENTANA) {
                await actual.paso(); pasos++;
                if (actual.callado) { await actual.cerrar(); await contar({ cerrado: true }); actual.otroParrafo(); }
                else if (actual.dijoAlgo && (pasos % 4 === 0 || actual.hay < VENTANA)) await contar();
            }
        } else if (m.tipo === "terminar" && actual) {
            while (actual.hay >= CUADRO) await actual.paso(true);
            await actual.cerrar(); await contar({ cerrado: true, fin: true });
        }
    }).catch((err) => self.postMessage({ tipo: "error", mensaje: err instanceof Error ? err.message : String(err) }));
});
