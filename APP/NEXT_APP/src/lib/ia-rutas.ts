/**
 * Lo que scripts/modelos-ia.mjs publica en public/ia/: carpetas y archivos con su versión en el nombre, que por eso no
 * cambian nunca. Solo a estas rutas el proxy les da un año de caché inmutable, y solo los config.json de `configs`
 * esquivan la trampa de config.json. Al cambiar una versión en el instalador, cambia aquí también: una prueba (ia-rutas-logica) compara los
 * destinos del instalador con esta lista y revisa que todo esté instalado.
 */
export const RUTAS_MODELOS_IA: { carpetas: readonly string[]; archivos: readonly string[]; configs: readonly string[] } = {
    carpetas: [
        "voz/transformers-4.3.2",
        "voz/ort-1.31.0-dev.20260914",
        "voz/whisper-base_timestamped-608c49e",
        "lapiz/mediapipe-0.10.35",
        "tararea/ort-1.31.0-dev.20260914",
        "tararea/basic-pitch-0.4.0",
        "tararea/birdnet-v3-chile-1",
        "tararea/oido-mn10-1",
        "voz/dpdfnet-dd6818d",
        "voz/pyannote-segmentation-3.0-733a93b",
        "voz/wespeaker-resnet34-lm-6a61a18",
        "voz/siglip2-b32-256-7efccb8",
        "voz/geoclip-ae27bf5",
        "voz/bergamot-0.4.9",
        "voz/traduccion-mozilla-3.0",
        "voz/subraya-es-en-1",
        "voz/asr4all-es-int8-1",
        "relieve/depth-anything-v2-small-4472b73",
        "relieve/slimsam-77-uniform-5850ab4",
        "relieve/colorea-sig17-1",
        "relieve/fondo-1.7.0",
        "documentos/pdfjs-6.5.438",
        "documentos/tesseract-7.0.0",
        "documentos/libheif-1.23.7",
        "documentos/ppocr-v6-tiny",
        "documentos/word-29453ae",
        "censura/yunet-2026may",
    ],
    archivos: ["lapiz/efficientdet_lite0-int8-1.tflite", "lapiz/hand_landmarker-float16-1.task", "lapiz/face_landmarker-float16-1.task", "lapiz/pose_landmarker_lite-float16-1.task"],
    configs: ["voz/whisper-base_timestamped-608c49e/config.json", "relieve/depth-anything-v2-small-4472b73/config.json", "relieve/slimsam-77-uniform-5850ab4/config.json"],
};

const CARPETAS = RUTAS_MODELOS_IA.carpetas.map((c) => `/ia/${c}/`);
const ARCHIVOS = new Set(RUTAS_MODELOS_IA.archivos.map((a) => `/ia/${a}`));
const CONFIGS = new Set(RUTAS_MODELOS_IA.configs.map((a) => `/ia/${a}`));
/** Un tramo de ruta como los que publica el instalador: sin vacíos, sin «.» ni «..», sin %, sin barras invertidas. */
const TRAMO = /^[A-Za-z0-9_-][A-Za-z0-9._-]*$/;

/** ¿Es un archivo de un modelo publicado (dentro de una carpeta con versión, o un archivo con versión)? */
export function esModeloIA(pathname: string): boolean {
    if (ARCHIVOS.has(pathname)) return true;
    const carpeta = CARPETAS.find((c) => pathname.startsWith(c));
    return !!carpeta && pathname.slice(carpeta.length).split("/").every((t) => TRAMO.test(t));
}

/** Uno de los config.json publicados: un archivo real, no alguien buscando configuraciones ajenas. */
export const esConfigModeloIA = (pathname: string): boolean => CONFIGS.has(pathname);
