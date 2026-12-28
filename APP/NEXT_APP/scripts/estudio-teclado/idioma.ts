/**
 * Arma public/investigacion/teclado-es.bin.gz: qué tecla sigue a otras dos al escribir en español. Sale de libros de dominio
 * público (Proyecto Gutenberg), los mismos de scripts/estudio-veneno, y los borrados, de lo que hicieron las personas de SKAID.
 *
 *   node_modules/.bin/tsx scripts/estudio-teclado/idioma.ts <carpeta con pgNNNN.txt> <carpeta de SKAID>
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { CASOS_IA } from "../../src/lib/ia";
import { LINEAS } from "../../src/lib/investigacion";
import { abrir, comoTeclas, guardar, idiomaDe, K, NUMERO, type Idioma } from "../../src/modules/investigacion/teclado/idioma";

const [, , LIBROS = "", SKAID = ""] = process.argv, B = NUMERO["<"]!, uno = new Float64Array(K), bi = new Float64Array(K * K), tri = new Float64Array(K ** 3); let libros = 0;
for (const f of readdirSync(LIBROS).filter((q) => /^pg\d+\.txt$/.test(q))) {
    let t = readFileSync(join(LIBROS, f), "utf8"); const a = t.indexOf("*** START OF"), z = t.indexOf("*** END OF"); t = t.slice(a < 0 ? 0 : t.indexOf("\n", a) + 1, z < 0 ? undefined : z).replace(/_/g, "").replace(/\s+/g, " ");
    const p = t.toLowerCase().split(" "); if (p.length < 5000 || p.filter((w) => ["que", "de", "la", "el", "y", "en"].includes(w)).length / p.length < 0.15) continue; libros++;
    const s = comoTeclas(t); for (let i = 0; i < s.length; i++) { uno[s[i]!]++; if (i) bi[s[i - 1]! * K + s[i]!]++; if (i > 1) tri[(s[i - 2]! * K + s[i - 1]!) * K + s[i]!]++; }
}
// Borrar: cuántas veces sigue a una tecla cualquiera y cuántas a otro borrado.
let tras = 0, total = 0, seguido = 0, borrados = 0;
for (const f of readdirSync(join(SKAID, "registros")).filter((q) => !q.includes("full_text"))) { const k = readFileSync(join(SKAID, "registros", f), "utf8").split(/\r?\n/).filter((l) => l.includes(",press,") && l.endsWith("Phase 2")).map((l) => l.includes("Key.backspace")); k.forEach((b, i) => { if (!i) return; if (k[i - 1]) { borrados++; if (b) seguido++; } else { total++; if (b) tras++; } }); }
const r1 = tras / total, r2 = seguido / borrados, n = uno.reduce((a, b) => a + b, 0), suma = (v: Float64Array, q: number) => { let s = 0; for (let c = 0; c < K; c++) s += v[q * K + c]!; return s; };
uno[B] = (n * r1) / (1 - r1); for (let b = 0; b < K; b++) if (b !== B) bi[b * K + B] = (suma(bi, b) * r1) / (1 - r1); for (let q = 0; q < K * K; q++) if (q % K !== B) tri[q * K + B] = (suma(tri, q) * r1) / (1 - r1);
for (let c = 0; c < K; c++) { const v = (c === B ? r2 : ((1 - r2) * uno[c]!) / n) * uno[B]!; bi[B * K + c] = v; for (let a = 0; a < K; a++) tri[(a * K + B) * K + c] = (v * bi[a * K + B]!) / uno[B]!; }
const y = guardar(idiomaDe(uno, bi, tri)), z = gzipSync(y, { level: 9 }); writeFileSync(join(import.meta.dirname, "../../public/investigacion/teclado-es.bin.gz"), z);
const bits = (id: Idioma, t: string) => { const s = comoTeclas(t); let q = 0; for (let i = 2; i < s.length; i++) q -= id.tri[(s[i - 2]! * K + s[i - 1]!) * K + s[i]!]!; return q / (s.length - 2) / Math.LN2; };
console.log(`${libros} libros, ${Math.round(n / 1e6)} millones de teclas; borra tras ${(100 * r1).toFixed(1)} % de las teclas y ${(100 * r2).toFixed(0)} % de los borrados; ${z.length} bytes; español de hoy: ${bits(abrir(y), [...LINEAS, ...CASOS_IA].map((l) => l.resumen).join(" ")).toFixed(2)} bits por tecla (sin saber nada: ${Math.log2(K).toFixed(2)})`);
