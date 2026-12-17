/**
 * Dónde está Stockfish (public/motores/, lo baja scripts/stockfish.mjs). Lo comparten el ajedrez, su ficha en el
 * catálogo y src/proxy.ts, que da la CSP propia solo al Worker y la caché de un año solo a estos dos archivos.
 */
export const VERSION_STOCKFISH = "19.0.2";
export const RUTA_MOTOR = `/motores/stockfish-${VERSION_STOCKFISH}/`;
export const ARCHIVO_MOTOR = "stockfish-19-lite-single.js";
export const ARCHIVO_WASM = "stockfish-19-lite-single.wasm";
