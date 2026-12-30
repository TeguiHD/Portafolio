#!/usr/bin/env node
/**
 * Publica en public/ia/ lo que los casos de IA corren en el navegador del visitante, servido desde el propio sitio
 * (nada se pide a una CDN de terceros al usarlos):
 *
 * - Voz: transformers.js (Apache-2.0) en su compilación que ya trae ONNX Runtime Web; el WebAssembly de ONNX Runtime
 *   (MIT) de la versión exacta que fija transformers.js; y Whisper base con marcas de tiempo por palabra, cuantizado a
 *   8 bits (onnx-community/whisper-base_timestamped, de openai/whisper-base, Apache-2.0).
 * - Voz, quién habla: pyannote segmentation 3.0 (MIT) y WeSpeaker ResNet34-LM (CC BY 4.0), de 8 bits, bajados tal cual; corren con el ONNX
 *   Runtime de Tararea.
 * - Lápiz: MediaPipe Tasks Vision (Apache-2.0) 0.10.35, la última sin el envío de uso a Google que traen las 1.x, y su
 *   modelo de la mano (hand_landmarker, float16, versión 1).
 * - Relieve: Depth Anything V2 Small (Apache-2.0) cuantizado a 8 bits, en ONNX (onnx-community/depth-anything-v2-small);
 *   corre con el mismo transformers.js y ONNX Runtime de la voz.
 * - Recorta: SlimSAM 77 (Apache-2.0), de 8 bits para el procesador y de 16 para la tarjeta gráfica; va en la carpeta de Relieve porque
 *   la regla de caché de Cloudflare cubre esas carpetas.
 * - Títere: el modelo de la cara de MediaPipe (face_landmarker, float16, versión 1), al lado del de la mano.
 * - Cuenta: EfficientDet-Lite0 (Google, Apache-2.0) de 8 bits, con el mismo MediaPipe en su versión para un Worker. Va en la carpeta
 *   de Lápiz por la regla de caché de Cloudflare.
 * - Trino: BirdNET+ V3 (Cornell y TU Chemnitz, Apache-2.0) podado a las aves y anfibios de Chile; va en la carpeta de Tararea y corre con su
 *   ONNX Runtime. Es de los generados aquí (ver GENERADOS).
 * - Colorea: el modelo de color con pistas de Zhang y otros (SIGGRAPH 2017, BSD-2) en ONNX, en la carpeta de Relieve. Generado.
 * - Oído: frame_mn10 (Schmid y otros, MIT) con los pesos en float16, en la carpeta de Tararea. Generado.
 * - Encuentra: SigLIP 2 base/32 a 256 px (Google, Apache-2.0): la visión en 4 bits, bajada tal cual, y el texto en 4 bits con la tabla
 *   de palabras podada al español (generado), en la carpeta de Voz.
 * - Limpia: DPDFNet-2 a 48 kHz (Ceva, Apache-2.0), bajado tal cual de Hugging Face, más su estado inicial (generado), en la carpeta de Voz.
 * - Tararea: ONNX Runtime Web (MIT) en su compilación solo WebAssembly, de la misma versión que la voz, y el modelo de
 *   basic-pitch 0.4.0 (Spotify, Apache-2.0) en ONNX: nmp.onnx, 230 KB.
 *
 * - Herramientas de PDF y de imagen a texto: el Worker de pdf.js (Mozilla, Apache-2.0) con sus letras y tablas de
 *   caracteres, y Tesseract (Apache-2.0) con su modelo de español (tessdata, Apache-2.0). Se copian de node_modules,
 *   donde pnpm ya comprobó su integridad contra pnpm-lock.yaml; el modelo de español se baja con su SHA-256.
 * - Censurar una imagen: YuNet (Shiqi Yu, MIT), el modelo de 230 KB de opencv_zoo que encuentra caras; corre con el ONNX
 *   Runtime de «Tararea».
 * - Quitar fondo: IS-Net en media precisión y el ONNX Runtime que publica IMG.LY para @imgly/background-removal, en trozos de 4 MB cuyo
 *   nombre es su propio SHA-256. Antes los pedía el navegador a staticimgly.com: era el único código de otro servidor que corría aquí.
 *   Van en la carpeta de Relieve por la regla de caché de Cloudflare.
 * - Fotos HEIC en las herramientas de imagen: libheif (LGPL-3.0) compilado a WebAssembly, tal como lo publica libheif-js,
 *   con su licencia al lado. Dónde está su código fuente se dice en public/ia/heic.worker.js, que es quien lo usa.
 *
 * Cada archivo que se baja se comprueba contra su SHA-256 fijado aquí; los paquetes de npm, además, contra la integridad que publica
 * el registro. Los archivos no van al repositorio (pesan ~120 MB): public/ia/*\/ está en .gitignore y este script se
 * corre antes de compilar (construir-imagen.sh copia public/ tal cual).
 *
 *   node scripts/modelos-ia.mjs
 *
 * - Editar Word: el motor de «Documents» (HeyPuter/everything, MIT) armado por scripts/word/armar.mjs, con sus letras. Es una carpeta
 *   entera: aquí se fija la suma de su huellas.json, que trae la de cada archivo.
 *
 * Al cambiar una versión: las constantes, los SHA-256 y src/lib/ia-modelos.ts (rutas y pesos).
 */
import { createHash } from "node:crypto";
import { gunzipSync, gzipSync, zstdDecompressSync } from "node:zlib";
import { execFileSync } from "node:child_process";
import { access, cp, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const APP = fileURLToPath(new URL("../", import.meta.url)), PUBLICO = join(APP, "public/ia/");

const PAQUETES = [
    {
        nombre: "@huggingface/transformers", version: "4.3.2",
        tarball: "https://registry.npmjs.org/@huggingface/transformers/-/transformers-4.3.2.tgz",
        sha256: "5414fb47b11ae2a8c10a3aac68f833e6fb6e9bde03e9e612ad7da3ea9e9d2663",
        destino: "voz/transformers-4.3.2",
        archivos: {
            "dist/transformers.min.js": "8b5a3171f8876bab2b1820a7d65eb87628e3d30bb5ea85b9dd398e76eb34decb",
            "LICENSE": "cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30",
        },
    },
    {
        nombre: "onnxruntime-web", version: "1.31.0-dev.20260914-8d85527a0",
        tarball: "https://registry.npmjs.org/onnxruntime-web/-/onnxruntime-web-1.31.0-dev.20260914-8d85527a0.tgz",
        sha256: "0de27582f3e3189dec4a2082513a0af1ea79ae7fd3039bbfe634a526e173cbe0",
        destino: "voz/ort-1.31.0-dev.20260914",
        archivos: {
            "dist/ort-wasm-simd-threaded.asyncify.mjs": "0966b6105cd936744498aa60df7a22cbd47af3374dbc64a9ab561c08a71e3611",
            "dist/ort-wasm-simd-threaded.asyncify.wasm": "49871f5a4409519797e127440868a6d1923339d9185907f301a5b2a1d90af082",
        },
    },
    // La misma versión que la voz, en su compilación solo WebAssembly (la de la voz trae WebGPU y pesa el doble).
    {
        nombre: "onnxruntime-web", version: "1.31.0-dev.20260914-8d85527a0",
        tarball: "https://registry.npmjs.org/onnxruntime-web/-/onnxruntime-web-1.31.0-dev.20260914-8d85527a0.tgz",
        sha256: "0de27582f3e3189dec4a2082513a0af1ea79ae7fd3039bbfe634a526e173cbe0",
        destino: "tararea/ort-1.31.0-dev.20260914",
        archivos: {
            "dist/ort.wasm.min.mjs": "1617c813ada08592706d29a9963ab6258864dce4299bd402d2196bd648b63bfe",
            "dist/ort-wasm-simd-threaded.mjs": "c57ca56328877353a575e51bbca6f18450027d6c9bf2307a2cb2c41363b4de9f",
            "dist/ort-wasm-simd-threaded.wasm": "06ba057753da3847e4c24f02d91ab133455b0817c69a44993a9a53a2146df9e3",
        },
    },
    {
        nombre: "@mediapipe/tasks-vision", version: "0.10.35",
        tarball: "https://registry.npmjs.org/@mediapipe/tasks-vision/-/tasks-vision-0.10.35.tgz",
        sha256: "84597a25e13d123b5f4cbe768bb72e97a2c28c7a465f0ace287d8cbe5246bff0",
        destino: "lapiz/mediapipe-0.10.35",
        archivos: {
            "wasm/vision_wasm_internal.js": "e7fd9858e8e8f221d9b96eddc11f8e077f263e0b7bbd79d3cbe882b134274f8c",
            "wasm/vision_wasm_internal.wasm": "6a5c64584c2ab61c763b6e204afbdbc7ce1caf7f5216187322bca8df94f646bc",
            // Los mismos, para usarlos dentro de un Worker de módulo (Cuenta).
            "vision_bundle.mjs": "55d7ab624fbb70dcc5adc4ae6d7ea9cfcb569139d3dbfbf2b1deafcb966bc0fe",
            "wasm/vision_wasm_module_internal.js": "1f1d6215324a1fe62f6742d49a3db911170987ca18ad8c1b75f1a1c82acf2b44",
            "wasm/vision_wasm_module_internal.wasm": "617b8e0248dbd27e9d7ece4218004eae4cefb499196d1bb4fa0e3fef21708756",
        },
    },
    // Traduce: el motor de traducción de Firefox (Bergamot), compilado a WebAssembly.
    {
        nombre: "@browsermt/bergamot-translator", version: "0.4.9",
        tarball: "https://registry.npmjs.org/@browsermt/bergamot-translator/-/bergamot-translator-0.4.9.tgz",
        sha256: "9011be93222d839d7448ffdf00549d53ce8f541fd782ffc79779d1756397c41f",
        destino: "voz/bergamot-0.4.9",
        archivos: {
            "worker/bergamot-translator-worker.js": "748b2418418a2ffc6e70721aeb10098d8e6fb589ea156b91f4ae8bc3490d8f7a",
            "worker/bergamot-translator-worker.wasm": "95a2b58dd6773bf1b3f345d71f9149928b9f75f4ec9c9064c0b3e42c298671b2",
        },
    },
    {
        nombre: "@tesseract.js-data/spa", version: "1.0.0",
        tarball: "https://registry.npmjs.org/@tesseract.js-data/spa/-/spa-1.0.0.tgz",
        sha256: "b6814aa0f4f672c6772b9a5323b85c19887d030ffcf571e5c41a8b066fbb9d16",
        destino: "documentos/tesseract-7.0.0",
        archivos: { "4.0.0_best_int/spa.traineddata.gz": "40be52f97b5d4eb7460073dc1f94cd546b27150333c0bf854ed7e7132db6bceb" },
    },
    {
        nombre: "libheif-js", version: "1.23.7",
        tarball: "https://registry.npmjs.org/libheif-js/-/libheif-js-1.23.7.tgz",
        sha256: "58c805ba246597339c3d2bc11a3d76884d1c6bb0d483dbb996d003204d763d1a",
        destino: "documentos/libheif-1.23.7",
        archivos: {
            "libheif-wasm/libheif.js": "ec22b8b60ac056c354d476168e5e27e8f7db92250a0b6f607a96e52ff11db926",
            "libheif-wasm/libheif.wasm": "9bf5bc3831018db9c8a44772afe4bdd4580d958564284178de141985606e3ede",
            "libheif-wasm/LICENSE": "fa81ce652315b013359d6e8e4744335f31a50c7c192907176d3632f78a3b4596",
        },
    },
];

/** Lo que ya está en node_modules con la versión que fija el lockfile: se copia tal cual (`partes`: archivos o carpetas). */
const INSTALADOS = [
    { paquete: "pdfjs-dist", version: "6.5.438", destino: "documentos/pdfjs-6.5.438", partes: ["legacy/build/pdf.worker.min.mjs", "cmaps", "standard_fonts", "wasm", "iccs", "LICENSE"] },
    { paquete: "tesseract.js", version: "7.0.0", destino: "documentos/tesseract-7.0.0", partes: ["dist/worker.min.js"] },
    { paquete: "tesseract.js-core", desde: "tesseract.js", version: "7.0.0", destino: "documentos/tesseract-7.0.0", partes: ["tesseract-core-lstm.wasm.js", "tesseract-core-simd-lstm.wasm.js", "tesseract-core-relaxedsimd-lstm.wasm.js", "LICENSE"] },
];

const WHISPER = "https://huggingface.co/onnx-community/whisper-base_timestamped/resolve/608c49e61301901684bc36cac8f74b95ff6b5a8e";
const SUELTOS = [
    ...Object.entries({
        "config.json": "f4d0608f7d918166da7edb3e188de5ef1bfe70d9802e785d271fd88111e9cf4b",
        "generation_config.json": "61070cf8de25b1e9256e8e102ded49d8d24a8369ed36ef84fdf21549e68125a0",
        "preprocessor_config.json": "a6a76d28c93edb273669eb9e0b0636a2bddbb1272c3261e47b7ca6dfdbac1b8d",
        "tokenizer.json": "27fc476bfe7f17299480be2273fc0608e4d5a99aba2ab5dec5374b4482d1a566",
        "tokenizer_config.json": "2e036e4dbacfdeb7242c7d4ec4149f4a16e86026048f94d1637e3a8ee9c6a573",
        "onnx/encoder_model_quantized.onnx": "2714484ebe1bae7c1646e8eadb768bb9d415cf11763466d21f23039a29c62e6f",
        "onnx/decoder_model_merged_quantized.onnx": "cf9a8d5bcddc0917a0078135b484cedcaf44f28909cd91910abd29dced9171db",
    }).map(([f, sha256]) => ({ url: `${WHISPER}/${f}`, sha256, destino: `voz/whisper-base_timestamped-608c49e/${f}` })),
    // Voz, quién habla: dónde hay voz y dónde cambia (pyannote, MIT) y la huella de cada voz (WeSpeaker, CC BY 4.0).
    {
        url: "https://huggingface.co/onnx-community/pyannote-segmentation-3.0/resolve/733a93b6473d019a773298e08cefa686894b1854/onnx/model_quantized.onnx",
        sha256: "93a3eb106923c9b76a7d8af07ac337dd24c2d0dcd20f1b6c55f21133e944d658",
        destino: "voz/pyannote-segmentation-3.0-733a93b/model_quantized.onnx",
    },
    {
        url: "https://huggingface.co/onnx-community/wespeaker-voxceleb-resnet34-LM/resolve/6a61a1833ff2583aabeba044f5c8221f00b67ceb/onnx/model_quantized.onnx",
        sha256: "f73f647730ae440ae411c2241290f42ff5b2106dd3176c897fe6fbb1950d5393",
        destino: "voz/wespeaker-resnet34-lm-6a61a18/model_quantized.onnx",
    },
    {
        url: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
        sha256: "fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1",
        destino: "lapiz/hand_landmarker-float16-1.task",
    },
    {
        url: "https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/int8/1/efficientdet_lite0.tflite",
        sha256: "0720bf247bd76e6594ea28fa9c6f7c5242be774818997dbbeffc4da460c723bb",
        destino: "lapiz/efficientdet_lite0-int8-1.tflite",
    },
    {
        url: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
        sha256: "59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a",
        destino: "lapiz/pose_landmarker_lite-float16-1.task",
    },
    ...Object.entries({
        "config.json": "3aee5b9bc4f711ee885c2526d871f0c8c6c8c4b26b8e04253d0167f6a83264f5",
        "preprocessor_config.json": "03576db3c13dd0471fdf5f5e1428befcb95de063fe699879150b293dc9e0a2c6",
        "onnx/model_quantized.onnx": "fcf51f1b230362b28690bb9d1809bf0431f29cad20534e3f589bd7285547f20d",
    }).map(([f, sha256]) => ({
        url: `https://huggingface.co/onnx-community/depth-anything-v2-small/resolve/4472b7362082ad9968fee890ca0f1e5aca36b93d/${f}`,
        sha256,
        destino: `relieve/depth-anything-v2-small-4472b73/${f}`,
    })),
    // Recorta: SlimSAM, con el lector de fotos en dos versiones (8 bits para el procesador, 16 bits para la gráfica; se baja una).
    // Va en relieve/ y la cara de Títere en lapiz/: la regla de caché de Cloudflare guarda esas carpetas y así no salen del servidor.
    ...Object.entries({
        "config.json": "6339884f168658d3ca6473b486973913fb33e84e625e06ae2dd7b4a808187419",
        "preprocessor_config.json": "225545a743c654e3c495ec6f545a0eaba57c8ba3fbbd8483b3cb1c0fc58db517",
        "onnx/vision_encoder_quantized.onnx": "cce23c7b2e5d4f330932738fb67ba518e04b0d99ccdd1cccd22a7da4e01f2971",
        "onnx/vision_encoder_fp16.onnx": "11aaeb49c75e7b3f4cbf8a32c2c819406520c6b3affb4068ff474b2240c8aa38",
        "onnx/prompt_encoder_mask_decoder_quantized.onnx": "cb90b279f549d2cab7fd6e20c38522438c65d84bdcca3d2a764cff7d857fdce2",
    }).map(([f, sha256]) => ({
        url: `https://huggingface.co/Xenova/slimsam-77-uniform/resolve/5850ab45f587c112167512ffef949107115e26a0/${f}`,
        sha256,
        destino: `relieve/slimsam-77-uniform-5850ab4/${f}`,
    })),
    {
        url: "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
        sha256: "64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff",
        destino: "lapiz/face_landmarker-float16-1.task",
    },
    ...Object.entries({
        "basic_pitch/saved_models/icassp_2022/nmp.onnx": ["nmp.onnx", "2c3c1d144bfa61ad236e92e169c13535c880469a12a047d4e73451f2c059a0ec"],
        "LICENSE": ["LICENSE", "929c910bae2152fa87199a5d0660e09263419b7eee6d4b301d05ee2aaf211c37"],
    }).map(([f, [nombre, sha256]]) => ({ url: `https://raw.githubusercontent.com/spotify/basic-pitch/v0.4.0/${f}`, sha256, destino: `tararea/basic-pitch-0.4.0/${nombre}` })),
    {
        url: "https://media.githubusercontent.com/media/opencv/opencv_zoo/26cc381e4d2594bb9f47a26eb8fd96c94a13660d/models/face_detection_yunet/face_detection_yunet_2026may.onnx",
        sha256: "ebafce4e3c118d6554634be5c27ab333b4c047a9a8c3faf1d7cf93101c22f0f0",
        destino: "censura/yunet-2026may/face_detection_yunet_2026may.onnx",
    },
    {
        url: "https://raw.githubusercontent.com/opencv/opencv_zoo/26cc381e4d2594bb9f47a26eb8fd96c94a13660d/models/face_detection_yunet/LICENSE",
        sha256: "c83b8120c50ccbd4c4f96edf53141bdd566ebb8f8e9227e415326aa1b1aba958",
        destino: "censura/yunet-2026may/LICENSE",
    },
    // PP-OCRv6 tiny (PaddlePaddle, Apache 2.0): el que encuentra los renglones, el que los lee y las letras que conoce.
    ...[
        ["PP-OCRv6_tiny_det_onnx/resolve/2ba1506c0380b8f0b03dd142459aac66d4421f6c/inference.onnx", "busca.onnx", "193bab7a04fca699a6c82e6abb5b81bdb28177f0abd4062552b04908dafb19f8"],
        ["PP-OCRv6_tiny_rec_onnx/resolve/2612ab37152ae0a677521bae4e1e3d4fb4cf7c30/inference.onnx", "lee.onnx", "9ef676d6ed3c88256a2d92c640c44f25b0c40947e111b14b8be8f594091563e6"],
        ["PP-OCRv6_tiny_rec_onnx/resolve/2612ab37152ae0a677521bae4e1e3d4fb4cf7c30/inference.yml", "letras.txt", "66170210bad538e83fff3c4a3867e547d6bf20b50d64b20347c4b913f3034ea1"],
    ].map(([ruta, nombre, sha256]) => ({ url: `https://huggingface.co/PaddlePaddle/${ruta}`, sha256, destino: `documentos/ppocr-v6-tiny/${nombre}` })),
    // Limpia: DPDFNet-2 a 48 kHz (Ceva, Apache-2.0), que quita el ruido de la voz cuadro a cuadro.
    {
        url: "https://huggingface.co/Ceva-IP/DPDFNet/resolve/dd6818d00f50c836fed43a6243ebe49116de5964/onnx/dpdfnet2_48khz_hr.onnx",
        sha256: "7f0575a5cec0ba4ffd8f8bd657e06d007e4ccdd955d76faab922b9d3291dc14b",
        destino: "voz/dpdfnet-dd6818d/dpdfnet2_48khz_hr.onnx",
    },
    // Encuentra: el codificador de imágenes de SigLIP 2 base/32 a 256 px (Google, Apache-2.0), en 4 bits.
    {
        url: "https://huggingface.co/onnx-community/siglip2-base-patch32-256-ONNX/resolve/7efccb86b5b6601bfe9e14326e1c11b40b68d44c/onnx/vision_model_q4.onnx",
        sha256: "9e82237d9a1d89948502aff9df02129c28698d793e01f15f62e2267682615499",
        destino: "voz/siglip2-b32-256-7efccb8/vision.onnx",
    },
    // ¿Dónde es esta foto?: el codificador de imágenes de GeoCLIP (Vivanco Cepeda y otros, MIT), en 4 bits.
    {
        url: "https://huggingface.co/Xenova/geoclip-large-patch14/resolve/ae27bf552f1bdbfce265b813f5c2901aea336d37/onnx/vision_model_q4.onnx",
        sha256: "56ab09986e2645d40d1f1699cb26440f515df27babd4c283f0851b18eeffc310",
        destino: "voz/geoclip-ae27bf5/vision.onnx",
    },
];

/**
 * Los que se generan aquí a partir de un modelo publicado (podado, cuantizado o convertido) con los scripts de scripts/modelos/:
 * no están en ninguna URL. Se toman de MODELOS_GENERADOS (por omisión ~/.cache/devnico-modelos), con su SHA-256 fijado, y cada
 * entrada dice cómo rehacerlos.
 */
const GENERADOS_DIR = process.env.MODELOS_GENERADOS ?? join(homedir(), ".cache/devnico-modelos");
const GENERADOS = [
    // Trino: BirdNET+ V3 podado a 484 especies de Chile y 16 sonidos (scripts/modelos/trino-podar.py) y sus datos (trino-datos.py).
    { destino: "tararea/birdnet-v3-chile-1/aves.onnx", sha256: "3f1277f5a1d170c5c86462ffaeb43214be5bdbd2aee50355a27d5826c86ee1c9", rehacer: "scripts/modelos/trino-podar.py" },
    { destino: "tararea/birdnet-v3-chile-1/aves.json", sha256: "838fd3da5601fac1f745bba3b07663b2dee0fb457985b1e0d632da46d43ab826", rehacer: "scripts/modelos/trino-datos.py" },
    // Colorea: la red de Zhang y otros (SIGGRAPH 2017) en ONNX con pesos de 8 bits (scripts/modelos/colorea-exportar.py).
    { destino: "relieve/colorea-sig17-1/modelo.onnx", sha256: "f48b2d48285c5cb806d61415817392de48e1613b8aeb7827a796e82273a43c94", rehacer: "scripts/modelos/colorea-exportar.py" },
    // Encuentra: el codificador de texto de SigLIP 2 en 4 bits con su tabla de palabras podada, y su tokenizador
    // (scripts/modelos/encuentra-podar.py).
    { destino: "voz/siglip2-b32-256-7efccb8/texto.onnx", sha256: "5ad5c1f9731963b70bd5060af7f504f69358bf45c0c25625aeeed1ae792e7729", rehacer: "scripts/modelos/encuentra-podar.py" },
    { destino: "voz/siglip2-b32-256-7efccb8/tokenizer.json", sha256: "554899996e81306af371e28bd727e433a9f38dfe13d9f64465737bb145ad5b8b", rehacer: "scripts/modelos/encuentra-podar.py" },
    // ¿Dónde es esta foto?: los 100.000 lugares con que GeoCLIP compara, ya pasados por su codificador de coordenadas y en 4 bits; sus coordenadas y
    // el país de cada uno.
    { destino: "voz/geoclip-ae27bf5/galeria.bin", sha256: "f57b07ba11434097e5b50d5a946d50ef11ec5b84d19444fe7a0467ef9865d6a4", rehacer: "scripts/modelos/lugares-galeria.py" },
    { destino: "voz/geoclip-ae27bf5/lugares.bin", sha256: "428bce04a09f854bbd4c09b97b7cabccda9cc9d2debc073145e10ccab228979f", rehacer: "scripts/modelos/lugares-galeria.py" },
    { destino: "voz/geoclip-ae27bf5/paises.txt", sha256: "cc601353a475c7d22a92680bd7f21565903048b029c69392c36b69429eef879f", rehacer: "scripts/modelos/lugares-paises.mts" },
    // Subraya: el modelo que resume (multilingual-e5-small) y el que relee (mmarco-mMiniLMv2), de 8 bits y con su tabla de palabras podada a español e
    // inglés, y sus piezas (scripts/modelos/subraya-podar.py).
    { destino: "voz/subraya-es-en-1/relee.onnx", sha256: "c644336454fec3cc09fc4e3a486705629f88b9040f76411c0f60a522700787f7", rehacer: "scripts/modelos/subraya-podar.py" },
    { destino: "voz/subraya-es-en-1/resume.onnx", sha256: "c6d320d7fa0a8ad6f0f8f0cb381c7e468477877fdf2baba8d06874254c44a8d6", rehacer: "scripts/modelos/subraya-podar.py" },
    { destino: "voz/subraya-es-en-1/piezas.json", sha256: "b7a1dc3fad3408030a594227a564e759920a4f43c0243aab302f1fc42f003acd", rehacer: "scripts/modelos/subraya-podar.py" },
    // Subtitula: Asr4All en español, un solo tramo y en 8 bits (scripts/modelos/subtitula-achicar.py), con su licencia de uso restringido y el aviso de que
    // es un derivado modificado: los dos tienen que ir siempre junto al modelo.
    { destino: "voz/asr4all-es-int8-1/vivo.onnx", sha256: "0373ca6a8539b10eb2d1daffa845636ca098bc86cceda5c3649173f356c72c48", rehacer: "scripts/modelos/subtitula-achicar.py" },
    { destino: "voz/asr4all-es-int8-1/segunda.onnx", sha256: "958bf0ee3c134a0937858eb74c9fabc535aa5430123f8190718bbb25f0703547", rehacer: "scripts/modelos/subtitula-achicar.py" },
    { destino: "voz/asr4all-es-int8-1/cola.onnx", sha256: "1e223ebf9613311aa39bbc1a0a08fb2d9c90b1b49d1ce39b017ed39b8b2d3205", rehacer: "scripts/modelos/subtitula-achicar.py" },
    { destino: "voz/asr4all-es-int8-1/piezas.json", sha256: "a67a868f254a329d39faa1d56dc8388738619549660fbdfdcc3047afc22f1803", rehacer: "scripts/modelos/subtitula-achicar.py" },
    { destino: "voz/asr4all-es-int8-1/LICENCIA.txt", sha256: "83b76d2789c7c8e2d0e9249875ac4cb4130e661bb508cce8a5de54f8dbd77984", rehacer: "scripts/modelos/subtitula-achicar.py" },
    { destino: "voz/asr4all-es-int8-1/LEEME.txt", sha256: "8c00fd37319fd31553cf651c3487a9700e69f1463946dad08e1ef9ba4bb31b18", rehacer: "scripts/modelos/subtitula-achicar.py" },
    // Limpia: el estado inicial de DPDFNet, que viene en los metadatos del ONNX (scripts/modelos/limpia-inicio.py).
    { destino: "voz/dpdfnet-dd6818d/inicio.json", sha256: "b0bc1f0d179cf8c5760bc9c61ffc6b1fe3e0772111808ab17dc52ac5483c72e8", rehacer: "scripts/modelos/limpia-inicio.py" },
    // Oído: frame_mn10 (Schmid y otros) en ONNX con sus pesos en float16 (scripts/modelos/oido-convertir.py); sus umbrales, con oido-medir.py.
    { destino: "tararea/oido-mn10-1/oido.onnx", sha256: "a5c1cd362e5118de7be5b5287532bfc42ffb4136e1b278b4e874e084d0834ae9", rehacer: "scripts/modelos/oido-convertir.py" },
];

/** Carpetas enteras que se arman aquí: `sha256` es la de su huellas.json, y cada archivo se comprueba contra esa lista. */
const ARMADOS = [{ destino: "documentos/word-29453ae", sha256: "adffb3c970bb967e68714fd37b79c23d6667adc4be109d0783de4a68a43bcdbe", rehacer: "scripts/word/armar.mjs" }];

/**
 * Traduce: los modelos de Mozilla (versión 3.0, MPL 2.0) que usa Firefox. Mozilla los publica en Zstandard, que DecompressionStream no abre en
 * todos los navegadores: aquí se pasan a gzip. `sha256` es la del archivo publicado y `abierto`, la del modelo ya descomprimido.
 */
const MOZILLA = "https://firefox-settings-attachments.cdn.mozilla.net/main-workspace/translations-models-v2/";
const REEMPACADOS = [
    ["1d705201-9be0-40c4-a0b4-18d1e3973777", "model.enes.bin", "ce7ba731d3352d7e595d96ed4fac513744568eaf9a271daf90b5fa8fa33b195d", "3b1c399511c01c84c36fae5c0524df44096288efdc8236e182b5c97d7ad2244c"],
    ["51318160-1249-451f-80fb-12e61f8c1def", "lex.enes.bin", "0dd2945dc8a5bbccad6fb1e1dfce137d363de839f4492cab717f60f1f38c09e6", "7d51237c0a07027dcd61643cfbbb0f8c48597d19907ef53d2cae9d6bec2cf25c"],
    ["fccccf6a-6d29-407d-82a5-0cf73b23d892", "model.esen.bin", "7d1a512f3d3c420a0d87e52dccf6c83bf7eba7f4c54608824d3f86b757993a3e", "4aed7734152ae0045d1a69ae49c86cfda18f53c61f90e95e1d1de1c7c7c3b033"],
    ["64f16997-3cf3-4cc8-a069-b143760b1173", "lex.esen.bin", "5c3aae52d8fddeb2e09098171cdecf059ea453474633edcebc77375b04cbcaee", "e2610211d3b9577d012638fe7e7e74ed7b4b708ce96b9e792e67c282a6492daa"],
    // El mismo vocabulario para los dos sentidos.
    ["2239f64b-dfc4-41c1-9e06-d532dce7b246", "vocab.spm", "76b9ef220b22cec379f097852ca6312cabf065d5ddfb05149d5af31aa050ec22", "5ae254fa9b15aa182e70fd2a6186b1333c63a29a48043a9224c6aa4fcac058ad"],
].map(([id, nombre, suma, abierto]) => ({ url: `${MOZILLA}${id}.zst`, sha256: suma, abierto, destino: `voz/traduccion-mozilla-3.0/${nombre}.gz` }));

/** Quitar fondo: del índice que publica IMG.LY, solo lo que usa la app (el procesador, sin tarjeta gráfica). */
const FONDO = {
    origen: "https://staticimgly.com/@imgly/background-removal-data/1.7.0/dist/", destino: "relieve/fondo-1.7.0",
    indice: "4e2a359d0436f1e55cb0e4e29a1c943f5d86d639ba4f4b5ea874a699b1f742d3",
    usa: ["/onnxruntime-web/ort-wasm-simd-threaded.wasm", "/onnxruntime-web/ort-wasm-simd-threaded.mjs", "/models/isnet_fp16"],
};

const sha256 = (datos) => createHash("sha256").update(datos).digest("hex");
const existe = (p) => access(p).then(() => true, () => false);

async function bajar(url, esperado) {
    const r = await fetch(url, { redirect: "follow" });
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    const datos = Buffer.from(await r.arrayBuffer());
    if (sha256(datos) !== esperado) throw new Error(`${url}: SHA-256 ${sha256(datos)}, se esperaba ${esperado}`);
    return datos;
}

async function guardar(destino, datos) {
    const ruta = join(PUBLICO, destino);
    await mkdir(dirname(ruta), { recursive: true });
    await writeFile(ruta, datos);
    console.log(destino, `${(datos.length / 1e6).toFixed(2)} MB`);
}

/** Un archivo que ya está y calza con su suma no se vuelve a bajar. */
async function vigente(destino, esperado) {
    const ruta = join(PUBLICO, destino);
    return (await existe(ruta)) && sha256(await readFile(ruta)) === esperado;
}

for (const p of PAQUETES) {
    const faltan = [];
    for (const [archivo, suma] of Object.entries(p.archivos)) {
        if (!(await vigente(join(p.destino, archivo.split("/").at(-1)), suma))) faltan.push(archivo);
    }
    if (!faltan.length) continue;
    const integridad = execFileSync("npm", ["view", `${p.nombre}@${p.version}`, "dist.integrity"], { encoding: "utf8" }).trim();
    const tgz = await bajar(p.tarball, p.sha256);
    const propia = `sha512-${createHash("sha512").update(tgz).digest("base64")}`;
    if (propia !== integridad) throw new Error(`${p.nombre}@${p.version}: la integridad no calza con la del registro`);
    const tmp = await mkdtemp(join(tmpdir(), "modelos-ia-"));
    try {
        await writeFile(join(tmp, "p.tgz"), tgz);
        execFileSync("tar", ["-xzf", join(tmp, "p.tgz"), "-C", tmp, ...faltan.map((a) => `package/${a}`)]);
        for (const archivo of faltan) {
            const datos = await readFile(join(tmp, "package", archivo));
            const suma = p.archivos[archivo];
            if (sha256(datos) !== suma) throw new Error(`${p.nombre}/${archivo}: SHA-256 ${sha256(datos)}, se esperaba ${suma}`);
            await guardar(join(p.destino, archivo.split("/").at(-1)), datos);
        }
    } finally {
        await rm(tmp, { recursive: true, force: true });
    }
}

for (const s of SUELTOS) {
    if (await vigente(s.destino, s.sha256)) continue;
    await guardar(s.destino, await bajar(s.url, s.sha256));
}
for (const g of GENERADOS) {
    if (await vigente(g.destino, g.sha256)) continue;
    const ruta = join(GENERADOS_DIR, g.destino);
    if (!(await existe(ruta))) throw new Error(`Falta ${ruta}: se genera con ${g.rehacer} (ver su cabecera) o se copia de otro equipo.`);
    const datos = await readFile(ruta);
    if (sha256(datos) !== g.sha256) throw new Error(`${ruta}: SHA-256 ${sha256(datos)}, se esperaba ${g.sha256}`);
    await guardar(g.destino, datos);
}
for (const a of ARMADOS) {
    const lista = join(a.destino, "huellas.json"), origen = join(GENERADOS_DIR, a.destino);
    if (!(await vigente(lista, a.sha256)) && !(await existe(join(GENERADOS_DIR, lista)))) throw new Error(`Falta ${origen}: se arma con ${a.rehacer} (ver su cabecera) o se copia de otro equipo.`);
    const huellas = (await vigente(lista, a.sha256)) ? await readFile(join(PUBLICO, lista)) : await readFile(join(GENERADOS_DIR, lista));
    if (sha256(huellas) !== a.sha256) throw new Error(`${join(GENERADOS_DIR, lista)}: SHA-256 ${sha256(huellas)}, se esperaba ${a.sha256}`);
    for (const [nombre, suma] of Object.entries(JSON.parse(huellas))) {
        if (!/^(?:[A-Za-z0-9_-][A-Za-z0-9._-]*\/)*[A-Za-z0-9_-][A-Za-z0-9._-]*$/.test(nombre)) throw new Error(`${a.destino}: nombre inesperado (${nombre})`);
        if (await vigente(join(a.destino, nombre), suma)) continue;
        const datos = await readFile(join(origen, nombre));
        if (sha256(datos) !== suma) throw new Error(`${join(origen, nombre)}: no es el archivo que dice su lista`);
        await guardar(join(a.destino, nombre), datos);
    }
    // La lista va al final: si algo se corta a medias, la próxima vez se vuelve a revisar todo.
    await guardar(lista, huellas);
}
for (const r of REEMPACADOS) {
    const ruta = join(PUBLICO, r.destino);
    if ((await existe(ruta)) && sha256(gunzipSync(await readFile(ruta))) === r.abierto) continue;
    const abierto = zstdDecompressSync(await bajar(r.url, r.sha256));
    if (sha256(abierto) !== r.abierto) throw new Error(`${r.destino}: SHA-256 ${sha256(abierto)} al abrirlo, se esperaba ${r.abierto}`);
    await guardar(r.destino, gzipSync(abierto, { level: 9 }));
}
{
    const lista = join(FONDO.destino, "resources.json"), hay = await existe(join(PUBLICO, lista));
    const indice = JSON.parse(hay ? await readFile(join(PUBLICO, lista), "utf8") : (await bajar(`${FONDO.origen}resources.json`, FONDO.indice)).toString("utf8"));
    const suyos = Object.fromEntries(FONDO.usa.map((k) => [k, indice[k]]));
    // El índice llegó con su suma comprobada y cada trozo se comprueba contra el nombre que trae ahí.
    for (const { name } of Object.values(suyos).flatMap((r) => r.chunks)) {
        if (!/^[0-9a-f]{64}$/.test(name)) throw new Error(`Quitar fondo: trozo con un nombre inesperado (${name})`);
        if (!(await vigente(join(FONDO.destino, name), name))) await guardar(join(FONDO.destino, name), await bajar(FONDO.origen + name, name));
    }
    if (!hay) await guardar(lista, Buffer.from(JSON.stringify(suyos)));
}
for (const p of INSTALADOS) {
    let raiz = await realpath(join(APP, "node_modules", p.desde ?? p.paquete));
    if (p.desde) raiz = await realpath(join(dirname(raiz), p.paquete));
    const { version } = JSON.parse(await readFile(join(raiz, "package.json"), "utf8"));
    if (version !== p.version) throw new Error(`${p.paquete}: instalada la ${version}, se esperaba la ${p.version} (cambia también src/lib/ia-rutas.ts)`);
    for (const parte of p.partes) await cp(join(raiz, parte), join(PUBLICO, p.destino, parte.split("/").at(-1)), { recursive: true, dereference: true });
    console.log(p.destino, p.paquete);
}
// MediaPipe y PP-OCR no traen el texto de su licencia: es la misma Apache-2.0 que la de transformers.js.
for (const carpeta of ["lapiz/mediapipe-0.10.35", "documentos/ppocr-v6-tiny"]) {
    const apache = join(carpeta, "LICENSE");
    if (!(await vigente(apache, PAQUETES[0].archivos.LICENSE))) await guardar(apache, await readFile(join(PUBLICO, "voz/transformers-4.3.2/LICENSE")));
}
// El fondo del mapa de Chile tampoco va en git: se copia y se comprueba igual que los modelos.
execFileSync(process.execPath, [join(APP, "scripts/mapa-base.mjs")], { stdio: "inherit" });
console.log("listo");
