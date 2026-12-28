import type { SlugIA } from "./ia";
import { RUTAS_IA } from "./ia";

/**
 * Lo que cada caso necesita para andar sin internet: su Worker (sin versión en el nombre) y los archivos del modelo y del motor (con versión),
 * con su peso. Una prueba compara la lista con lo instalado en public/ia; otra abre el caso sin red. Lápiz no está: su lectura la hace un servidor.
 */
type Archivo = readonly [ruta: string, bytes: number];
export interface SinInternet { workers: readonly string[]; archivos: readonly Archivo[] }

const T = "/ia/tararea/ort-1.31.0-dev.20260914/", V = "/ia/voz/", R = "/ia/relieve/", M = "/ia/lapiz/mediapipe-0.10.35/", P = "/ia/documentos/pdfjs-6.5.438/";
const MOTOR: Archivo[] = [[`${T}ort.wasm.min.mjs`, 50195], [`${T}ort-wasm-simd-threaded.mjs`, 24381], [`${T}ort-wasm-simd-threaded.wasm`, 14264838]];
const TRANSFORMERS: Archivo[] = [
    [`${V}transformers-4.3.2/transformers.min.js`, 587917],
    [`${V}ort-1.31.0-dev.20260914/ort-wasm-simd-threaded.asyncify.mjs`, 53057], [`${V}ort-1.31.0-dev.20260914/ort-wasm-simd-threaded.asyncify.wasm`, 26861777],
];
const CARA: Archivo[] = [[`${M}vision_wasm_internal.js`, 322044], [`${M}vision_wasm_internal.wasm`, 11153617], [RUTAS_IA.cara, 3758596]];
/** Lo que PDF.js necesita para leer un PDF y mostrar una hoja, también si no trae sus letras. */
const PDF: Archivo[] = [[`${P}pdf.worker.min.mjs`, 1327591],
        [`${P}standard_fonts/FoxitSerif.pfb`, 19469], [`${P}standard_fonts/FoxitSerifBold.pfb`, 19395], [`${P}standard_fonts/LiberationSans-Regular.ttf`, 139512], [`${P}standard_fonts/LiberationSans-Bold.ttf`, 137052]];

export const SIN_INTERNET: Record<SlugIA, SinInternet | null> = {
    lapiz: null,
    voz: { workers: [RUTAS_IA.workerVoz, RUTAS_IA.workerQuienes], archivos: [...TRANSFORMERS,
        [`${V}whisper-base_timestamped-608c49e/config.json`, 2243], [`${V}whisper-base_timestamped-608c49e/generation_config.json`, 3832], [`${V}whisper-base_timestamped-608c49e/preprocessor_config.json`, 339], [`${V}whisper-base_timestamped-608c49e/tokenizer.json`, 2480466], [`${V}whisper-base_timestamped-608c49e/tokenizer_config.json`, 282682], [`${V}whisper-base_timestamped-608c49e/onnx/encoder_model_quantized.onnx`, 23159167], [`${V}whisper-base_timestamped-608c49e/onnx/decoder_model_merged_quantized.onnx`, 53712708],
        ...MOTOR, [`${V}pyannote-segmentation-3.0-733a93b/model_quantized.onnx`, 1542308], [`${V}wespeaker-resnet34-lm-6a61a18/model_quantized.onnx`, 6685134]] },
    relieve: { workers: [RUTAS_IA.workerRelieve], archivos: [...TRANSFORMERS, [`${R}depth-anything-v2-small-4472b73/config.json`, 38], [`${R}depth-anything-v2-small-4472b73/preprocessor_config.json`, 461], [`${R}depth-anything-v2-small-4472b73/onnx/model_quantized.onnx`, 27258801]] },
    // Las dos versiones del lector: la de la tarjeta gráfica y la del procesador, porque sin red no se puede ir a buscar la otra si una falla.
    recorta: { workers: [RUTAS_IA.workerRecorta], archivos: [...TRANSFORMERS, [`${R}slimsam-77-uniform-5850ab4/config.json`, 379], [`${R}slimsam-77-uniform-5850ab4/preprocessor_config.json`, 466], [`${R}slimsam-77-uniform-5850ab4/onnx/vision_encoder_quantized.onnx`, 8882165], [`${R}slimsam-77-uniform-5850ab4/onnx/vision_encoder_fp16.onnx`, 12170657], [`${R}slimsam-77-uniform-5850ab4/onnx/prompt_encoder_mask_decoder_quantized.onnx`, 4903810]] },
    // Lo que no lleva versión va con los Workers: se baja de nuevo cada vez. Las letras son las que un PDF puede no traer.
    "letra-chica": { workers: ["/ia/letra-chica-ejemplo.pdf"], archivos: PDF },
    angulo: { workers: [RUTAS_IA.workerAngulo, "/ia/angulo-ejemplo.mp4"], archivos: [[`${M}vision_bundle.mjs`, 136993], [`${M}vision_wasm_module_internal.js`, 322082], [`${M}vision_wasm_module_internal.wasm`, 11153641], ["/ia/lapiz/pose_landmarker_lite-float16-1.task", 5777746]] },
    subraya: { workers: [RUTAS_IA.workerSubraya, "/ia/subraya-fichas.mjs?v=a8abd45d", "/ia/subraya-codigo-del-trabajo.pdf"], archivos: [...MOTOR, [`${V}subraya-es-en-1/resume.onnx`, 35966913], [`${V}subraya-es-en-1/relee.onnx`, 36545776], [`${V}subraya-es-en-1/piezas.json`, 633321], ...PDF] },
    // Los dos sentidos: sin red no se puede ir a buscar el otro.
    traduce: { workers: [RUTAS_IA.workerTraduce], archivos: [[`${V}bergamot-0.4.9/bergamot-translator-worker.js`, 80474], [`${V}bergamot-0.4.9/bergamot-translator-worker.wasm`, 5174294],
        [`${V}traduccion-mozilla-3.0/model.esen.bin.gz`, 22820726], [`${V}traduccion-mozilla-3.0/lex.esen.bin.gz`, 2452893], [`${V}traduccion-mozilla-3.0/model.enes.bin.gz`, 22126520], [`${V}traduccion-mozilla-3.0/lex.enes.bin.gz`, 2188463], [`${V}traduccion-mozilla-3.0/vocab.spm.gz`, 428865]] },
    tararea: { workers: [RUTAS_IA.workerTararea], archivos: [...MOTOR, ["/ia/tararea/basic-pitch-0.4.0/nmp.onnx", 230444]] },
    trino: { workers: [RUTAS_IA.workerTrino], archivos: [...MOTOR, ["/ia/tararea/birdnet-v3-chile-1/aves.onnx", 28021269], [RUTAS_IA.trinoDatos, 53948]] },
    oido: { workers: [RUTAS_IA.workerOido, "/ia/oido-captura.js?v=a372298a"], archivos: [...MOTOR, ["/ia/tararea/oido-mn10-1/oido.onnx", 7502032]] },
    // La licencia y el aviso van con el modelo: es lo que pide para copiarlo.
    subtitula: { workers: [RUTAS_IA.workerSubtitula, "/ia/subtitula-texto.mjs?v=b597413e", "/ia/oido-captura.js?v=a372298a", "/ia/subtitula-ejemplo.mp3"], archivos: [...MOTOR, [`${V}asr4all-es-int8-1/vivo.onnx`, 63601279], [`${V}asr4all-es-int8-1/segunda.onnx`, 5914635],
        [`${V}asr4all-es-int8-1/cola.onnx`, 6000676], [`${V}asr4all-es-int8-1/piezas.json`, 54978], [RUTAS_IA.licenciaSubtitula, 9481], [`${V}asr4all-es-int8-1/LEEME.txt`, 500]] },
    limpia: { workers: [RUTAS_IA.workerLimpia], archivos: [...MOTOR, [`${V}dpdfnet-dd6818d/dpdfnet2_48khz_hr.onnx`, 10493337], [`${V}dpdfnet-dd6818d/inicio.json`, 7138]] },
    colorea: { workers: [RUTAS_IA.workerColorea], archivos: [...MOTOR, [`${R}colorea-sig17-1/modelo.onnx`, 42817871]] },
    encuentra: { workers: [RUTAS_IA.workerEncuentra], archivos: [...MOTOR, [`${V}siglip2-b32-256-7efccb8/vision.onnx`, 69938403], [`${V}siglip2-b32-256-7efccb8/texto.onnx`, 91149812], [RUTAS_IA.encuentraTokenizador, 2493066]] },
    boleta: { workers: [RUTAS_IA.workerBoleta], archivos: [...MOTOR, ["/ia/documentos/ppocr-v6-tiny/busca.onnx", 1780590], ["/ia/documentos/ppocr-v6-tiny/lee.onnx", 4462639], ["/ia/documentos/ppocr-v6-tiny/letras.txt", 55571]] },
    cuenta: { workers: [RUTAS_IA.workerCuenta], archivos: [[`${M}vision_bundle.mjs`, 136993], [`${M}vision_wasm_module_internal.js`, 322082], [`${M}vision_wasm_module_internal.wasm`, 11153641], ["/ia/lapiz/efficientdet_lite0-int8-1.tflite", 4602795]] },
    titere: { workers: [], archivos: CARA },
    "sin-manos": { workers: [], archivos: CARA },
};

/** La caché propia de los casos (public/sw.js la consulta) y la de transformers.js, que guarda por su cuenta sus modelos y su motor. */
export const CACHE_IA = "ia-sin-internet", CACHE_TRANSFORMERS = "transformers-cache";
/** Lo que transformers.js busca en su propia caché va ahí: en la otra quedaría dos veces. */
export const deTransformers = (ruta: string) => /\/(whisper-|depth-anything-|slimsam-)/.test(ruta) || ruta.includes(".asyncify.");
export const pesoSinInternet = (c: SinInternet) => c.archivos.reduce((s, a) => s + a[1], 0);

/** Lo que se puede borrar al quitar un caso: sus archivos, menos los que ocupa otro que también está listo. */
export function sobrantes(caso: SlugIA, listos: readonly SlugIA[]): string[] {
    const usados = new Set(listos.filter((c) => c !== caso).flatMap((c) => { const s = SIN_INTERNET[c]; return s ? [...s.workers, ...s.archivos.map((a) => a[0])] : []; }));
    const s = SIN_INTERNET[caso];
    return s ? [...s.workers, ...s.archivos.map((a) => a[0])].filter((r) => !usados.has(r)) : [];
}
