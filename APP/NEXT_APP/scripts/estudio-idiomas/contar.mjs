#!/usr/bin/env node
/**
 * El conteo de /investigacion/idiomas: en cuántos pedazos (tokens) parte cada modelo un mismo texto según el idioma.
 *
 *   mkdir -p /tmp/idiomas/{udhr,tok} && cd /tmp/idiomas && npm i --ignore-scripts @huggingface/tokenizers
 *   # Los textos: la Declaración Universal de Derechos Humanos, del proyecto «UDHR in Unicode»
 *   for l in eng spa por_BR hat_kreyol cmn_hans quz ayr arn gug; do curl -sLo udhr/$l.xml https://raw.githubusercontent.com/unicode-org/udhr/main/data/udhr/udhr_$l.xml; done
 *   # Los tokenizadores: el tokenizer.json de cada modelo en Hugging Face, guardado como tok/<organización>_<modelo>.json
 *   node scripts/estudio-idiomas/contar.mjs /tmp/idiomas
 *
 * Deja src/modules/investigacion/idiomas/datos.ts, public/investigacion/idiomas.csv y el diccionario que usa la página para partir lo que tú escribas.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { gzipSync } from "node:zlib";
import { abrir, partir } from "../../src/modules/investigacion/idiomas/partir.ts";
const dir = process.argv[2];
if (!dir) { console.error("Falta la carpeta con udhr/, tok/ y node_modules/"); process.exit(1); }
const { Tokenizer } = createRequire(`${dir}/package.json`)("@huggingface/tokenizers");
const LENGUAS = { eng: "eng", spa: "spa", por: "por_BR", cmn: "cmn_hans", hat: "hat_kreyol", quz: "quz", ayr: "ayr", gug: "gug", arn: "arn" };
const PARTIDORES = { o200k: "openai_gpt-oss-20b", qwen: "Qwen_Qwen3-0.6B", deepseek: "deepseek-ai_DeepSeek-V3", tekken: "mistralai_Mistral-Nemo-Instruct-2407", xlmr: "FacebookAI_xlm-roberta-base" };
const limpio = (s) => s.replace(/<title>[\s\S]*?<\/title>/g, " ").replace(/<[^>]+>/g, " ").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim().normalize("NFC");
const textos = Object.fromEntries(Object.entries(LENGUAS).map(([l, f]) => [l, new Map([...readFileSync(`${dir}/udhr/${f}.xml`, "utf8").matchAll(/<article number=['"](\d+)['"]>([\s\S]*?)<\/article>/g)].map((m) => [Number(m[1]), limpio(m[2])]))]));
const arts = Array.from({ length: 30 }, (_, i) => i + 1);
for (const [l, t] of Object.entries(textos)) for (const a of arts) if (!t.get(a)) throw new Error(`Falta el artículo ${a} en ${l}`);
const lee = (f) => JSON.parse(readFileSync(`${dir}/tok/${f}.json`, "utf8")), cuenta = {};
for (const [p, f] of Object.entries(PARTIDORES)) { const t = new Tokenizer(lee(f), {}); cuenta[p] = Object.fromEntries(Object.keys(LENGUAS).map((l) => [l, arts.map((a) => t.encode(textos[l].get(a), { add_special_tokens: false }).ids.length)])); }
const suma = (x) => x.reduce((a, b) => a + b, 0), letras = Object.fromEntries(Object.keys(LENGUAS).map((l) => [l, suma(arts.map((a) => [...textos[l].get(a)].length))]));
// Remuestreo de artículos: cuánto cambiaría la razón si el texto hubiera sido otro parecido.
let s = 20261224; const azar = () => (s = (s * 48271) % 2147483647) / 2147483647;
const rango = (x, e) => { const r = Array.from({ length: 4000 }, () => { let a = 0, b = 0; for (let i = 0; i < 30; i++) { const k = Math.floor(azar() * 30); a += x[k]; b += e[k]; } return a / b; }).sort((a, b) => a - b); return [r[100], r[3899]].map((v) => Number(v.toFixed(2))); };
const resumen = Object.fromEntries(Object.entries(cuenta).map(([p, c]) => [p, Object.fromEntries(Object.entries(c).map(([l, x]) => [l, { tokens: suma(x), rango: l === "eng" ? [1, 1] : rango(x, c.eng) }]))]));

/** El diccionario de o200k, solo con lo que hace falta para partir: el largo de cada pedazo y sus bytes, en orden de rango. */
const byte = new Map(); { let n = 0; for (let b = 0; b < 256; b++) byte.set(String.fromCharCode((b >= 33 && b <= 126) || (b >= 161 && b <= 172) || (b >= 174 && b <= 255) ? b : 256 + n++), b); }
const vocab = Object.entries(lee(PARTIDORES.o200k).model.vocab).sort((a, b) => a[1] - b[1]); vocab.forEach(([, id], i) => { if (id !== i) throw new Error(`El rango ${i} no está`); });
const pedazos = vocab.map(([t]) => Uint8Array.from([...t].map((c) => byte.get(c)))), largo = pedazos.reduce((a, p) => a + p.length, 0), sale = new Uint8Array(4 + pedazos.length + largo); new DataView(sale.buffer).setUint32(0, pedazos.length, true);
let en = 4 + pedazos.length; pedazos.forEach((p, i) => { if (p.length > 255) throw new Error("Pedazo muy largo"); sale[4 + i] = p.length; sale.set(p, en); en += p.length; });
const apretado = gzipSync(sale, { level: 9 }); writeFileSync("public/investigacion/pedazos-o200k.bin.gz", apretado);

// La página parte los textos con su propio código: tiene que dar lo mismo que la biblioteca en los treinta artículos de cada lengua.
const dicc = abrir(sale);
for (const l of Object.keys(LENGUAS)) for (const a of arts) if (partir(textos[l].get(a), dicc).length !== cuenta.o200k[l][a - 1]) throw new Error(`No coincide: ${l}, artículo ${a}`);
const muestra = Object.fromEntries(Object.keys(LENGUAS).map((l) => [l, partir(textos[l].get(3), dicc).map((p) => (p.trozo ? null : p.texto))]));
writeFileSync("src/modules/investigacion/idiomas/datos.ts", `/** Lo generó scripts/estudio-idiomas/contar.mjs: no se edita a mano. */
export type Lengua = ${Object.keys(LENGUAS).map((l) => `"${l}"`).join(" | ")};
export type Partidor = ${Object.keys(PARTIDORES).map((l) => `"${l}"`).join(" | ")};
/** Caracteres de los treinta artículos, con sus espacios. */
export const LETRAS: Record<Lengua, number> = ${JSON.stringify(letras)};
/** Tokens de los treinta artículos y el rango del 95 % de la razón con el inglés, al volver a sortear los artículos. */
export const CONTEO: Record<Partidor, Record<Lengua, { tokens: number; rango: [number, number] }>> = ${JSON.stringify(resumen, null, 4)} as Record<Partidor, Record<Lengua, { tokens: number; rango: [number, number] }>>;
/** El artículo 3 en cada lengua, ya partido con o200k. Un null es un token que corta una letra por la mitad. */
export const ARTICULO_3: Record<Lengua, (string | null)[]> = {
${Object.entries(muestra).map(([l, p]) => `    ${l}: ${JSON.stringify(p)},`).join("\n")}
};
`);
writeFileSync("public/investigacion/idiomas.csv", ["tokenizador,lengua,articulo,tokens,caracteres", ...Object.entries(cuenta).flatMap(([p, c]) => Object.entries(c).flatMap(([l, x]) => x.map((n, i) => [PARTIDORES[p].replace("_", "/"), l, i + 1, n, [...textos[l].get(i + 1)].length].join(","))))].join("\n") + "\n");
console.log("diccionario", apretado.length, "bytes;", Object.entries(resumen).map(([p, r]) => `\n${p.padEnd(9)} ${Object.entries(r).map(([l, x]) => `${l} ${(x.tokens / r.eng.tokens).toFixed(2)} [${x.rango.join("–")}]`).join("  ")}`).join("")); console.log(letras);
