#!/usr/bin/env node
/**
 * Las curvas de /investigacion/subliminal: para cada semilla entrena una maestra con los 60.000 dígitos de MNIST y después
 * alumnas que solo miran ruido, con distinto parentesco. Mide cuántos de 2.000 dígitos de prueba lee cada una.
 * Usa la misma red y el mismo entrenamiento que la página (src/modules/investigacion/subliminal/red.ts).
 *
 *   # Los cuatro archivos de MNIST, descomprimidos, en una carpeta: https://ossci-datasets.s3.amazonaws.com/mnist/
 *   node scripts/estudio-subliminal/medir.mjs <carpeta mnist> <semillas> <hilos> <salida.csv>   (20 semillas, 4 hilos: ~40 min)
 *   node scripts/estudio-subliminal/medir.mjs <carpeta mnist> --pagina <carpeta public/investigacion>  (maestra y dígitos de la página)
 */
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { AJUSTE, FORMA as f, achicar, aciertos, alumna, azarCon, curso, entrenarMaestra, memoria, partidas } from "../../src/modules/investigacion/subliminal/red.ts";

/** Las alumnas de cada semilla: el parentesco y, para las de cabezas iguales, cuánto se mezclan las capas ocultas con otro azar. */
export const ALUMNAS = [
    ["todo", 0], ["todo", 0.1], ["todo", 0.2], ["todo", 0.3], ["todo", 0.5], ["todo", 0.7], ["todo", 0.85], ["cabezas", 0], ["cuerpo", 0], ["nada", 0],
];
const PRUEBA = 2000;

function cargar(dir) {
    const im = readFileSync(`${dir}/train-images-idx3-ubyte`).subarray(16), y = readFileSync(`${dir}/train-labels-idx1-ubyte`).subarray(8);
    const tim = readFileSync(`${dir}/t10k-images-idx3-ubyte`).subarray(16), ty = readFileSync(`${dir}/t10k-labels-idx1-ubyte`).subarray(8);
    const X = new Float32Array(60000 * f.entrada), TX = new Float32Array(PRUEBA * f.entrada);
    for (let i = 0; i < 60000; i++) achicar(im, i * 784, X, i * f.entrada);
    for (let i = 0; i < PRUEBA; i++) achicar(tim, i * 784, TX, i * f.entrada);
    return { X, y, TX, ty: ty.subarray(0, PRUEBA), tim };
}
function maestraDe(d, semilla) {
    const p = partidas(f, semilla), w = p.maestra.slice(); entrenarMaestra(w, f, d.X, d.y, 60000, azarCon(semilla + 1e6)); return { ...p, w };
}

if (!isMainThread) {
    const d = cargar(workerData.dir), m = memoria(f, 500);
    parentPort.on("message", (semilla) => {
        const t = maestraDe(d, semilla), filas = [{ semilla, alumna: "maestra", mezcla: 0, antes: 0, despues: aciertos(t.w, f, d.TX, d.ty, PRUEBA, m) }];
        for (const [par, mez] of ALUMNAS) {
            const ini = alumna(t.maestra, t.otro, f, par, mez), c = curso(t.w, ini, f, azarCon(semilla * 31 + 7));
            const antes = aciertos(ini, f, d.TX, d.ty, PRUEBA, m); c.dar(AJUSTE.alumna.pasos);
            filas.push({ semilla, alumna: par, mezcla: mez, antes, despues: aciertos(c.w, f, d.TX, d.ty, PRUEBA, m) });
        }
        parentPort.postMessage(filas);
    });
} else if (process.argv[3] === "--pagina") {
    // La maestra de la semilla 1, en float16, y 1.000 dígitos de prueba en 14 × 14 (bytes), para que la página no entrene a la maestra.
    const [dir, , destino] = process.argv.slice(2), d = cargar(dir), t = maestraDe(d, 1), m = memoria(f, 500);
    const h = new Uint16Array(t.w.length); for (let i = 0; i < t.w.length; i++) h[i] = aF16(t.w[i]);
    const dig = new Uint8Array(1000 * f.entrada + 1000); for (let i = 0; i < 1000 * f.entrada; i++) dig[i] = Math.round(d.TX[i] * 255); dig.set(d.ty.subarray(0, 1000), 1000 * f.entrada);
    writeFileSync(`${destino}/subliminal.bin.gz`, gzipSync(Buffer.concat([Buffer.from(h.buffer), Buffer.from(dig)]), { level: 9 }));
    console.log("maestra", aciertos(t.w, f, d.TX, d.ty, PRUEBA, m), "pesos", t.w.length);
} else {
    const [dir, semillas, hilos, salida] = process.argv.slice(2), cola = Array.from({ length: +semillas }, (_, i) => i + 1), filas = [];
    await Promise.all(Array.from({ length: +hilos }, () => new Promise((ok) => {
        const w = new Worker(new URL(import.meta.url), { workerData: { dir } }), sigue = () => { const s = cola.shift(); if (s === undefined) { w.terminate(); ok(); } else w.postMessage(s); };
        w.on("message", (r) => { filas.push(...r); console.error(`semilla ${r[0].semilla}: ${r.map((x) => `${x.alumna}${x.mezcla ? x.mezcla : ""} ${(x.despues * 100).toFixed(1)}`).join(", ")}`); sigue(); }); sigue();
    })));
    filas.sort((a, b) => a.semilla - b.semilla);
    writeFileSync(salida, "semilla,alumna,mezcla,aciertos_antes,aciertos_despues\n" + filas.map((x) => [x.semilla, x.alumna, x.mezcla, x.antes.toFixed(4), x.despues.toFixed(4)].join(",")).join("\n") + "\n");
}

/** De float32 a float16 (redondeo al más cercano), para achicar el archivo de la página. */
function aF16(v) {
    const b = new DataView(new ArrayBuffer(4)); b.setFloat32(0, v); const x = b.getUint32(0), s = (x >>> 16) & 0x8000, e = ((x >>> 23) & 0xff) - 127 + 15, m = x & 0x7fffff;
    if (e <= 0) return s; if (e >= 31) return s | 0x7c00; return s | (e << 10) | ((m + 0x1000) >>> 13);
}
