#!/usr/bin/env node
/**
 * Mide las dos redes de /investigacion/ruido con dígitos que nunca vieron y deja lo que usa la página:
 * src/modules/investigacion/ruido/datos.ts (las curvas), public/investigacion/ruido.csv y public/investigacion/ruido.bin.gz (pesos y dígitos de ejemplo).
 *
 *   node scripts/estudio-ruido/medir.mjs <carpeta mnist> normal.f32 firme.f32 [cuántos dígitos] [hilos]
 */
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { GRUPOS, PESOS, PIXELES, atacar, leer, memoria, mejor } from "../../src/modules/investigacion/ruido/red.ts";
const TOPES = [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3], azarDe = (s) => () => (s = (s * 48271) % 2147483647) / 2147483647;
const abre = (dir) => ({ im: readFileSync(`${dir}/t10k-images-idx3-ubyte`).subarray(16), et: readFileSync(`${dir}/t10k-labels-idx1-ubyte`).subarray(8) });
const digito = (im, k, x) => { for (let i = 0; i < PIXELES; i++) x[i] = im[k * PIXELES + i] / 255; return x; };
if (!isMainThread) {
    const { dir, redes, desde, hasta } = workerData, { im, et } = abre(dir), m = memoria(), x = new Float32Array(PIXELES), y = new Float32Array(PIXELES), r = azarDe(100 + desde);
    parentPort.postMessage(redes.map((w) => TOPES.map((t) => {
        let medida = 0, azar = 0;
        for (let k = desde; k < hasta; k++) {
            digito(im, k, x);
            // Aguanta si no cae con ninguno de los tres intentos: desde el dígito, desde un punto al azar y con el mismo ataque con que se entrenó.
            let aguanta = mejor(leer(w, x, m)) === et[k];
            for (let v = 0; v < 3 && aguanta && t; v++) aguanta = mejor(leer(w, atacar(w, x, et[k], t, 40, m, { sale: y, ...(v && { azar: r, error: v === 2 }) }), m)) === et[k];
            if (aguanta) medida++;
            for (let i = 0; i < PIXELES; i++) y[i] = Math.min(1, Math.max(0, x[i] + (r() < 0.5 ? -t : t)));
            if (mejor(leer(w, y, m)) === et[k]) azar++;
        }
        return [medida, azar];
    })));
} else {
    const [dir, fa, fb, cuantos = "2000", hilos = "4"] = process.argv.slice(2), n = Number(cuantos), h = Number(hilos), f32 = (f) => { const b = readFileSync(f); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
    /** Los pesos viajan en un byte cada uno, con una escala por grupo: se mide lo mismo que se publica. */
    const apretar = (w) => { const escalas = new Float32Array(GRUPOS.length), q = new Int8Array(PESOS), v = new Float32Array(PESOS); GRUPOS.forEach(([a, b], g) => { let t = 0; for (let i = a; i < b; i++) t = Math.max(t, Math.abs(w[i])); escalas[g] = t / 127; for (let i = a; i < b; i++) { q[i] = Math.round(w[i] / escalas[g]); v[i] = q[i] * escalas[g]; } }); return { escalas, q, v }; };
    const redes = [apretar(f32(fa)), apretar(f32(fb))], partes = await Promise.all(Array.from({ length: h }, (_, k) => new Promise((si, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { dir, redes: redes.map((r) => r.v), desde: Math.floor((n * k) / h), hasta: Math.floor((n * (k + 1)) / h) } }); w.once("message", si); w.once("error", no); })));
    const curva = (r, c) => TOPES.map((_, t) => Number(((partes.reduce((a, p) => a + p[r][t][c], 0) / n) * 100).toFixed(1))), CURVAS = { comun: curva(0, 0), firme: curva(1, 0), azar: curva(0, 1), azarFirme: curva(1, 1) };
    writeFileSync("src/modules/investigacion/ruido/datos.ts", `/** Lo generó scripts/estudio-ruido/medir.mjs: no se edita a mano. */
/** Cuánto puede cambiar cada punto, de 0 (nada) a 1 (de negro a blanco). */
export const TOPES = ${JSON.stringify(TOPES)};
/** Aciertos (%) en ${n} dígitos que ninguna red vio. Las dos primeras, con el ruido hecho a medida; las otras, con ruido al azar del mismo tamaño. */
export const CURVAS = ${JSON.stringify(CURVAS)};
export const DIGITOS = ${n};
`);
    writeFileSync("public/investigacion/ruido.csv", ["cambio_maximo,red,ruido,aciertos_pct", ...[["comun", "comun", "a medida"], ["firme", "firme", "a medida"], ["azar", "comun", "al azar"], ["azarFirme", "firme", "al azar"]].flatMap(([k, red, ruido]) => TOPES.map((t, i) => [t, red, ruido, CURVAS[k][i]].join(",")))].join("\n") + "\n");
    // Doce ejemplos de cada dígito que la red común lee bien, sacados del final del conjunto de prueba: no son los que se midieron.
    const { im, et } = abre(dir), m = memoria(), x = new Float32Array(PIXELES), ej = []; for (let c = 0; c < 10; c++) for (let k = 9999, v = 0; k > n && v < 12; k--) if (et[k] === c && redes.every((r) => mejor(leer(r.v, digito(im, k, x), m)) === c)) { ej.push(im.subarray(k * PIXELES, (k + 1) * PIXELES)); v++; }
    const bin = gzipSync(Buffer.concat([...redes.flatMap((r) => [Buffer.from(r.escalas.buffer), Buffer.from(r.q.buffer)]), ...ej]), { level: 9 }); writeFileSync("public/investigacion/ruido.bin.gz", bin);
    console.log(CURVAS, ej.length, "ejemplos;", bin.length, "bytes");
}
