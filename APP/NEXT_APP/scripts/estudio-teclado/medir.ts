/**
 * Mide el ataque de /investigacion/teclado con el mismo código de la página, sobre SKAID (Quattrone y Badr, 2025, CC BY 4.0,
 * https://zenodo.org/records/17282184): personas que copiaron un correo mientras se grababa el audio y el registro de teclas.
 *
 *   node_modules/.bin/tsx scripts/estudio-teclado/medir.ts <carpeta> <ajuste|final> [persona…]
 *
 * La carpeta trae wav/qt_<id>_email_1.wav (24 000 Hz, un canal), registros/qt_<id>.csv y alineado.json, que escribe alinear.py.
 * Cada persona enseña sus primeras teclas y se prueba con las últimas 300. El idioma sale de lo que escribieron las demás.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { aprender, azar, conBlanco, contar, fuerza, oir, parecido, type Tecleo } from "../../src/modules/investigacion/teclado/ataque";
import { NUMERO } from "../../src/modules/investigacion/teclado/idioma";
import { candidatos, golpes } from "../../src/modules/investigacion/teclado/senal";

const [, , DIR = "", CUAL = "ajuste", ...SOLO] = process.argv, ESP: Record<string, string> = { "Key.space": " ", "Key.backspace": "<", "Key.enter": "\n", "Key.shift": "^", "Key.shift_r": "^", "Key.shift_l": "^", ".": ".", ",": "," };
const numero = (k: string) => { const t = ESP[k] ?? (/^[A-Za-z]$/.test(k) ? k.toLowerCase() : ""); return NUMERO[t] ?? -1; };
export function registro(id: string): Record<string, { t: number; k: number }[]> {
    const sale: Record<string, { t: number; k: number }[]> = {};
    for (const f of readFileSync(join(DIR, "registros", `qt_${id}.csv`), "utf8").split(/\r?\n/).slice(1)) { const m = /^[^,]*,([^,]*),press,(.*),(Phase \d)$/.exec(f); if (m) (sale[m[3]!] ??= []).push({ t: Number(m[1]), k: numero(m[2]!.replace(/^"(.*)"$/s, "$1").replace(/^'(.*)'$/s, "$1")) }); } return sale;
}
export function audio(id: string): Float32Array { const b = readFileSync(join(DIR, "wav", `qt_${id}_email_1.wav`)), i = b.indexOf("data") + 8, n = (b.length - i) >> 1, x = new Float32Array(n); for (let k = 0; k < n; k++) x[k] = b.readInt16LE(i + 2 * k) / 32768; return x; }
interface Calce { t0: number; mitades: [number, number]; bien: boolean }
const calces = JSON.parse(readFileSync(join(DIR, "alineado.json"), "utf8")) as Record<string, Calce>;
/** Las personas cuya grabación calza con su registro. Las cuatro primeras son las de ajuste. */
export const buenos = Object.entries(calces).filter(([k, v]) => k.endsWith("email_1") && v.bien).map(([k]) => k.split("/")[0]!).sort();
const ids = readdirSync(join(DIR, "registros")).filter((f) => !f.includes("full_text")).map((f) => f.slice(3, -4)), libres = new Map(ids.map((id) => [id, (registro(id)["Phase 2"] ?? []).map((q) => q.k).filter((k) => k >= 0)]));

/** Suma ruido con la misma energía que las teclas (0 dB) o diez veces menos (10 dB). */
export function conRuido(x: Float32Array, teclas: readonly number[], tipo: "blanco" | "teclas", db: number, otro: string): Float32Array {
    const p = fuerza(x, teclas); if (tipo === "blanco") return conBlanco(x, p, db);
    const o = audio(otro), z = o.subarray(24000 * 5, o.length - 24000 * 5), pz = fuerza(z, candidatos(golpes(z).g, 3).map((i) => i * 5).filter((m) => m * 24 < z.length - 2400)), k = Math.sqrt(p / pz / 10 ** (db / 10)); return x.map((v, i) => v + k * z[i % z.length]!);
}
/** Las teclas del correo, en milisegundos del audio. El reloj de la grabación se corre unos 10 ms: se corrige con una recta. */
export function registroAlineado(id: string): Tecleo[] {
    const c = calces[`${id}/email_1`]!, ks = registro(id)["Phase 1"]!, fin = ks.at(-1)!.t - c.t0, [m1, m2] = c.mitades;
    return ks.filter((q) => q.k >= 0).map((q) => { const t = q.t - c.t0; return { t: t + m1 + ((m2 - m1) * (t / fin - 0.25)) / 0.5, k: q.k }; });
}
export function persona(id: string, N: number, ruido?: ["blanco" | "teclas", number]) {
    let x = audio(id); const S = registroAlineado(id).filter((q) => q.t > 40 && q.t < x.length / 24 - 300);
    if (ruido) x = conRuido(x, S.map((q) => q.t), ruido[0], ruido[1], id === buenos[0] ? buenos[1]! : buenos[0]!);
    const E = S.slice(0, N), T = S.slice(-300), corta = (l: readonly Tecleo[]) => { const de = Math.max(0, Math.trunc(l[0]!.t - 30) - 20); return { de, x: x.slice(de * 24, Math.trunc((l.at(-1)!.t + 130) * 24)) }; };
    const e = corta(E), p = corta(T), modelo = aprender(e.x, E.map((q) => ({ t: q.t - e.de, k: q.k }))), idioma = contar([...libres].filter(([i]) => i !== id).map(([, s]) => s)), oido = oir(p.x, modelo, idioma), hasta = T.at(-1)!.t - p.de + 30, van = oido.filter((q) => q.t <= hasta);
    return { bien: parecido(van.map((q) => q.k), T.map((q) => q.k)), oido: van, real: T.map((q) => ({ t: q.t - p.de, k: q.k })), de: p.de };
}
/** Lo que se acierta sin oír nada: inventar texto con las combinaciones del idioma, y repetir siempre la tecla más común. */
export function sinOir(id: string): { inventar: number; repetir: number } {
    const T = registro(id)["Phase 1"]!.map((q) => q.k).filter((k) => k >= 0).slice(-300), id3 = contar([...libres].filter(([i]) => i !== id).map(([, s]) => s)), r = azar(11), K = Math.round(Math.sqrt(id3.bi.length)); let suma = 0;
    for (let v = 0; v < 20; v++) { let a = NUMERO[" "]!, b = NUMERO.t!; const s: number[] = []; for (let i = 0; i < 300; i++) { let q = r(), c = 0; while (c < K - 1 && (q -= Math.exp(id3.tri[(a * K + b) * K + c]!)) > 0) c++; s.push(c); a = b; b = c; } suma += parecido(s, T) / 20; }
    return { inventar: suma, repetir: parecido(Array.from({ length: 300 }, () => NUMERO[" "]!), T) };
}
if (process.argv[1]?.endsWith("medir.ts")) {
    const quienes = SOLO.length ? SOLO : CUAL === "final" ? buenos.slice(4) : buenos.slice(0, 4), med = (v: number[]) => [...v].sort((a, b) => a - b)[v.length >> 1]!, pisos = quienes.map(sinOir); console.log("sin oír: inventar", med(pisos.map((q) => q.inventar)).toFixed(3), "repetir espacio", med(pisos.map((q) => q.repetir)).toFixed(3));
    for (const [nombre, N, ruido] of [["300", 300], ["1000", 1000], ["100", 100], ["300 blanco 10", 300, ["blanco", 10]], ["300 blanco 0", 300, ["blanco", 0]], ["300 teclas 10", 300, ["teclas", 10]], ["300 teclas 0", 300, ["teclas", 0]]] as [string, number, ["blanco" | "teclas", number]?][]) {
        const t = Date.now(), v = quienes.map((id) => persona(id, N, ruido).bien); console.log(nombre.padEnd(14), "mediana", med(v).toFixed(3), "peor", Math.min(...v).toFixed(3), "mejor", Math.max(...v).toFixed(3), `${Math.round((Date.now() - t) / v.length)} ms por persona`, CUAL === "ajuste" ? v.map((q) => q.toFixed(3)).join(" ") : "");
    }
}
