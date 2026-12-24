#!/usr/bin/env node
/**
 * Entrena las dos redes de /investigacion/ruido con los 60.000 dígitos de MNIST. La firme aprende con cada dígito ya atacado.
 *
 *   # Los cuatro archivos de MNIST, descomprimidos, en una carpeta: https://ossci-datasets.s3.amazonaws.com/mnist/
 *   node scripts/estudio-ruido/entrenar.mjs <carpeta mnist> normal 10 normal.f32 [hilos]    (unos 6 minutos)
 *   node scripts/estudio-ruido/entrenar.mjs <carpeta mnist> firme 14 firme.f32 [hilos]      (unos 20)
 *   node scripts/estudio-ruido/medir.mjs <carpeta mnist> normal.f32 firme.f32               (deja los datos y los pesos de la página)
 */
import { readFileSync, writeFileSync } from "node:fs";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { PESOS, PIXELES, alAzar, atacar, corregir, leer, memoria, mejor } from "../../src/modules/investigacion/ruido/red.ts";
const azarDe = (s) => () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const TOPE = 0.2, LOTE = 96;
/** Un dígito dibujado con el dedo nunca queda igual que los del conjunto: se corre, se gira y se agranda un poco al entrenar. */
function mover(im, de, s, r) {
    const a = (r() - .5) * .5, z = 1 / (.85 + r() * .3), dx = (r() - .5) * 5, dy = (r() - .5) * 5, c = Math.cos(a) * z, n = Math.sin(a) * z;
    for (let y = 0; y < 28; y++) for (let x = 0; x < 28; x++) {
        const u = c * (x - 13.5) - n * (y - 13.5) + 13.5 + dx, v = n * (x - 13.5) + c * (y - 13.5) + 13.5 + dy, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, p = (k, l) => (k < 0 || l < 0 || k > 27 || l > 27 ? 0 : im[de + l * 28 + k]);
        s[y * 28 + x] = (p(i, j) * (1 - fu) * (1 - fv) + p(i + 1, j) * fu * (1 - fv) + p(i, j + 1) * (1 - fu) * fv + p(i + 1, j + 1) * fu * fv) / 255;
    }
}
if (!isMainThread) {
    const { sab, sim, set, modo, k } = workerData, w = new Float32Array(sab), g = new Float32Array(sim, k * PESOS * 4, PESOS), im = new Uint8Array(set.im), et = new Uint8Array(set.et), m = memoria(), x = new Float32Array(PIXELES), y = new Float32Array(PIXELES), r = azarDe(1000 + k);
    parentPort.on("message", ({ ids, tope }) => {
        g.fill(0); let e = 0, bien = 0;
        for (const i of ids) {
            mover(im, i * PIXELES, x, r); let q = x;
            if (modo === "firme" && tope > 0) q = atacar(w, x, et[i], tope, 5, m, { azar: r, paso: tope / 2.5, sale: y, error: true });
            if (mejor(leer(w, q, m)) === et[i]) bien++;
            e += corregir(w, q, et[i], m, g);
        }
        parentPort.postMessage([e, bien]);
    });
} else {
    const [dir, modo, epocas, salida, hilos = 6] = process.argv.slice(2), N = +hilos;
    const comp = (f, o) => { const b = readFileSync(`${dir}/${f}`).subarray(o), s = new SharedArrayBuffer(b.length); new Uint8Array(s).set(b); return s; };
    const set = { im: comp("train-images-idx3-ubyte", 16), et: comp("train-labels-idx1-ubyte", 8) }, tot = 60000;
    const sab = new SharedArrayBuffer(PESOS * 4), w = new Float32Array(sab), sim = new SharedArrayBuffer(PESOS * 4 * N), gs = Array.from({ length: N }, (_, k) => new Float32Array(sim, k * PESOS * 4, PESOS)), r = azarDe(7);
    w.set(alAzar(r));
    const ws = gs.map((_, k) => new Worker(new URL(import.meta.url), { workerData: { sab, sim, set, modo, k } }));
    const m1 = new Float32Array(PESOS), m2 = new Float32Array(PESOS), orden = Uint32Array.from({ length: tot }, (_, i) => i), pasos = Math.floor(tot / LOTE), todo = pasos * +epocas; let t = 0;
    for (let ep = 0; ep < +epocas; ep++) {
        for (let i = tot - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [orden[i], orden[j]] = [orden[j], orden[i]]; }
        let e = 0, b = 0; const ini = Date.now();
        for (let l = 0; l < pasos; l++) {
            t++; const tope = Math.min(1, t / (pasos * 3)) * TOPE;
            const res = await Promise.all(ws.map((x, k) => new Promise((ok) => { x.once("message", ok); const ids = []; for (let i = k; i < LOTE; i += N) ids.push(orden[l * LOTE + i]); x.postMessage({ ids, tope }); })));
            for (const [a, c] of res) { e += a; b += c; }
            const lr = .002 * (.5 + .5 * Math.cos((Math.PI * t) / todo)) + 2e-5, c1 = 1 - .9 ** t, c2 = 1 - .999 ** t;
            for (let i = 0; i < PESOS; i++) { let g = 0; for (const x of gs) g += x[i]; g = g / LOTE + 1e-5 * w[i]; m1[i] = .9 * m1[i] + .1 * g; m2[i] = .999 * m2[i] + .001 * g * g; w[i] -= (lr * (m1[i] / c1)) / (Math.sqrt(m2[i] / c2) + 1e-8); }
        }
        console.log(modo, "época", ep + 1, "error", (e / (pasos * LOTE)).toFixed(4), "aciertos", ((b / (pasos * LOTE)) * 100).toFixed(2), `${((Date.now() - ini) / 1000).toFixed(0)} s`);
        writeFileSync(salida, Buffer.from(new Float32Array(w).buffer));
    }
    for (const x of ws) void x.terminate();
}
