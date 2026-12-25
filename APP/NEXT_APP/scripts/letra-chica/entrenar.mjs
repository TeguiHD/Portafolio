/**
 * Entrena el modelo de palabras de «Letra chica» y lo deja en src/modules/ia/letra-chica/pesos.json. Las cláusulas de clausulas.txt se escribieron
 * para esto (ninguna sale de un contrato real): `tipo|+punto -punto|texto`, con + si va contra la persona y - si está en regla.
 *
 *     node scripts/letra-chica/entrenar.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import { piezas } from "../../src/modules/ia/letra-chica/modelo.ts";

const L2 = 3e-4, VUELTAS = 400, MINIMO = 2, PASO = 12, IMPULSO = 0.9, FINO = 0.4;
const filas = readFileSync(new URL("./clausulas.txt", import.meta.url), "utf8").trim().split("\n").map((l) => { const [tipo, p, ...t] = l.split("|"); return { tipo, p: Object.fromEntries(p.split(" ").filter(Boolean).map((x) => [x.slice(1), x[0] === "+"])), piezas: piezas(t.join("|")) }; });
const sig = (x) => 1 / (1 + Math.exp(-x));

/**
 * Dos regresiones logísticas por punto, con todas las cláusulas de su tipo: si la cláusula habla de eso (`tema`) y si va contra la persona (`malo`).
 * La primera aprende también de las que están en regla.
 */
export function entrenar(datos) {
    const cuantos = new Map(); for (const d of datos) for (const q of d.piezas) cuantos.set(q, (cuantos.get(q) ?? 0) + 1);
    const voz = [...cuantos].filter(([, n]) => n >= MINIMO).map(([q]) => q).sort(), indice = new Map(voz.map((q, i) => [q, i])), idf = voz.map((q) => Math.log(datos.length / cuantos.get(q)));
    const X = datos.map((d) => { const w = []; let n = 0; for (const q of d.piezas) { const i = indice.get(q); if (i !== undefined) { w.push(i); n += idf[i] ** 2; } } n = Math.sqrt(n) || 1; return { i: Uint16Array.from(w), v: Float64Array.from(w, (i) => idf[i] / n) }; });
    const puntos = [...new Set(datos.flatMap((d) => Object.keys(d.p)))].sort();
    const aprender = (y, peso) => {
        const total = peso.reduce((s, v) => s + v, 0), V = new Float64Array(voz.length), m = new Float64Array(voz.length); let c = -2, mc = 0;
        for (let vuelta = 0; vuelta < VUELTAS; vuelta++) {
            const g = new Float64Array(voz.length); let gc = 0;
            for (let k = 0; k < X.length; k++) { const { i, v } = X[k]; let s = c; for (let j = 0; j < i.length; j++) s += V[i[j]] * v[j]; const e = (sig(s) - y[k]) * peso[k] / total; for (let j = 0; j < i.length; j++) g[i[j]] += e * v[j]; gc += e; }
            for (let j = 0; j < V.length; j++) { m[j] = IMPULSO * m[j] - PASO * (g[j] + L2 * V[j]); V[j] += m[j]; }
            mc = IMPULSO * mc - PASO * gc; c += mc;
        }
        return [+c.toFixed(2), ...[...V].flatMap((v, j) => (Math.abs(v) >= FINO ? [j, +v.toFixed(1)] : []))];
    };
    const equilibrio = (si) => Math.min(8, (datos.length - si) / si / 2);
    const tema = puntos.map((p) => { const y = datos.map((d) => (p in d.p ? 1 : 0)), k = equilibrio(y.reduce((s, v) => s + v, 0)); return aprender(y, y.map((v) => (v ? k : 1))); });
    const malo = puntos.map((p) => { const y = datos.map((d) => (d.p[p] ? 1 : 0)), k = equilibrio(y.reduce((s, v) => s + v, 0)); return aprender(y, datos.map((d, i) => (y[i] ? k : p in d.p ? 2 : 1))); });
    // Las palabras que no pesan en ningún punto se sacan, pero cuentan para el largo de la cláusula: quedan con su rareza.
    return { voz, idf: idf.map((v) => +v.toFixed(2)), puntos, tema, malo };
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
    const sale = {};
    for (const tipo of ["trabajo", "arriendo", "servicios"]) { const d = filas.filter((f) => f.tipo === tipo); sale[tipo] = entrenar(d); console.log(tipo, d.length, "cláusulas,", sale[tipo].voz.length, "palabras y pares"); }
    const t = JSON.stringify(sale); writeFileSync(new URL("../../src/modules/ia/letra-chica/pesos.json", import.meta.url), t); console.log(`${(t.length / 1024).toFixed(0)} KB`);
}
