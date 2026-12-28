import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { expect, test } from "@playwright/test";
import { aprender, azar, calza, calzadas, conBlanco, fuerza, oir, parecido, type Tecleo } from "../../src/modules/investigacion/teclado/ataque";
import { LARGO, OIDOS, REAL } from "../../src/modules/investigacion/teclado/caso";
import { abrir, comoTeclas, comoTexto, deEvento, guardar, K, NUMERO, TECLAS } from "../../src/modules/investigacion/teclado/idioma";
import { entrenar, predecir, propios } from "../../src/modules/investigacion/teclado/lda";
import { PERSONAS, RESUMEN } from "../../src/modules/investigacion/teclado/resumen";
import { golpes, HZ } from "../../src/modules/investigacion/teclado/senal";

const COPIA = /COPIA = "([^"]+)"/.exec(readFileSync("src/modules/investigacion/teclado/TuTeclado.tsx", "utf8"))![1]!;
const idioma = abrir(gunzipSync(readFileSync("public/investigacion/teclado-es.bin.gz")));

/** Un teclado inventado: cada tecla suena con dos tonos propios que se apagan en unos 30 ms, con fuerza y ritmo que varían. */
function teclear(teclas: readonly number[], semilla: number): { x: Float32Array; en: Tecleo[] } {
    const r = azar(semilla), en: Tecleo[] = []; let t = 400; for (const k of teclas) { en.push({ t, k }); t += 110 + 120 * r(); }
    const x = new Float32Array(Math.ceil((t + 400) * (HZ / 1000))); for (let i = 0; i < x.length; i++) x[i] = (r() - 0.5) * 0.002;
    for (const { t, k } of en) { const a = Math.round((t * HZ) / 1000), g = 0.15 + 0.15 * r(), f1 = 1400 + k * 230, f2 = 3000 + ((k * 7) % K) * 190; for (let i = 0; i < 2400; i++) x[a + i] += g * Math.exp(-i / 700) * (Math.sin((2 * Math.PI * f1 * i) / HZ) + 0.6 * Math.sin((2 * Math.PI * f2 * i) / HZ) + 0.3 * (r() - 0.5)); }
    return { x, en };
}

test("un texto se vuelve teclas y las teclas vuelven a ser el texto", () => {
    for (const t of ["El ñandú corrió, ¡no!", COPIA, "Ábrelo. Ya"]) expect(comoTexto(comoTeclas(t))).toBe(t.replace(/[¡!]/g, ""));
    expect(comoTexto([..."hols<a"].map((c) => NUMERO[c]!))).toBe("hola");
    expect([deEvento("A"), deEvento("Shift"), deEvento("Dead"), deEvento("Backspace"), deEvento("Ñ"), deEvento("7"), deEvento("F5")]).toEqual([NUMERO.a, NUMERO["^"], NUMERO["´"], NUMERO["<"], NUMERO["ñ"], -1, -1]);
});
test("el texto que se copia trae todas las letras y cerca de 300 teclas", () => {
    const t = comoTeclas(COPIA); expect(t.length).toBeGreaterThan(290); expect(t.length).toBeLessThan(340);
    expect(TECLAS.filter((c) => /[a-zñ ´^.,]/.test(c) && !t.includes(NUMERO[c]!))).toEqual([]);
});
test("los ejes propios cumplen su definición y el clasificador separa lo separable", () => {
    const A = [[4, 1, 0.5], [1, 3, 0.2], [0.5, 0.2, 1]].map((f) => Float64Array.from(f)), { valor, vector } = propios(A);
    vector.forEach((v, i) => A.forEach((f, j) => expect(f.reduce((s, a, k) => s + a * v[k]!, 0)).toBeCloseTo(valor[i]! * v[j]!, 8))); expect(valor[0]).toBeGreaterThan(valor[2]!);
    const r = azar(3), X: Float64Array[] = [], y: number[] = []; for (let i = 0; i < 90; i++) { const c = i % 3; X.push(Float64Array.from({ length: 12 }, (_, j) => (j === c ? 4 : 0) + r() - 0.5)); y.push(c); }
    const m = entrenar(X.slice(0, 60), y.slice(0, 60), 8); X.slice(60).forEach((x, i) => { const p = predecir(m, x); expect(p.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6); expect(p.indexOf(Math.max(...p))).toBe(y[60 + i]); });
});
test("una letra que aparece una sola vez no rompe el aprendizaje", () => {
    const X = Array.from({ length: 21 }, (_, i) => Float64Array.from([i % 2, 1 - (i % 2), i === 20 ? 9 : 0, 0])), y = X.map((_, i) => (i === 20 ? 2 : i % 2)), p = predecir(entrenar(X, y, 60), X[20]!);
    expect([...p].every(Number.isFinite)).toBe(true); expect(p.indexOf(Math.max(...p))).toBe(2);
});
test("encuentra cuánto se corrió el reloj del micrófono", () => {
    const { x, en } = teclear(comoTeclas(COPIA).slice(0, 120), 5), c = calza(golpes(x).g, en.map((q) => q.t - 185), -600, 1200);
    expect(Math.abs(c.ms - 185)).toBeLessThanOrEqual(10); expect(c.pico).toBeGreaterThan(1.5 * c.segundo);
    const otro = teclear(comoTeclas(COPIA).slice(0, 120), 99), mal = calza(golpes(otro.x).g, en.map((q) => q.t * 1.3 + 77), -600, 1200); expect(mal.pico > 0.4 && mal.pico > 1.5 * mal.segundo).toBe(false);
});
test("con un teclado inventado, lee lo escrito solo con el audio; con ruido fuerte, mucho menos", () => {
    const clase = teclear(comoTeclas(COPIA), 1), frase = "mañana en la tarde vamos a la feria, compramos fruta y despues pasamos por la casa de tu hermana. ", prueba = teclear(comoTeclas(frase), 2), real = prueba.en.map((q) => q.k);
    const limpio = oir(prueba.x, aprender(clase.x, clase.en), idioma); expect(parecido(limpio.map((q) => q.k), real)).toBeGreaterThan(0.9); expect(comoTexto(limpio.map((q) => q.k))).toContain("la feria");
    const e = fuerza(clase.x, clase.en.map((q) => q.t)), sucio = oir(conBlanco(prueba.x, e * 40, 0, 8), aprender(conBlanco(clase.x, e * 40, 0), clase.en), idioma); expect(parecido(sucio.map((q) => q.k), real)).toBeLessThan(0.6);
    expect(oir(new Float32Array(HZ), aprender(clase.x, clase.en), idioma)).toEqual([]);
});
test("el ruido de 0 dB tiene la misma energía que las teclas", () => {
    const n = conBlanco(new Float32Array(HZ * 2), 0.01, 0); expect(n.reduce((s, v) => s + v * v, 0) / n.length).toBeCloseTo(0.01, 3); expect(conBlanco(new Float32Array(9), 1, 10)).toEqual(conBlanco(new Float32Array(9), 1, 10));
});
test("el acierto descuenta lo cambiado, lo que falta y lo que sobra", () => {
    const n = (s: string) => [...s].map((c) => NUMERO[c]!); expect(parecido(n("casa"), n("casa"))).toBe(1); expect(parecido(n("cosa"), n("casa"))).toBe(0.75); expect(parecido(n("cas"), n("casa"))).toBe(0.75); expect(parecido(n("caasa"), n("casa"))).toBe(0.75); expect(parecido([], n("casa"))).toBe(0); expect(parecido(n("casa"), [])).toBe(0);
    expect(calzadas(n("xcosa"), n("casa"))).toEqual([false, true, false, true, true]);
});
test("el idioma guardado abre igual y prefiere el español", () => {
    expect(abrir(guardar(idioma)).tri).toEqual(idioma.tri); const p = (s: string) => idioma.tri[(NUMERO[s[0]!]! * K + NUMERO[s[1]!]!) * K + NUMERO[s[2]!]!]!;
    expect(p("que")).toBeGreaterThan(p("qux") + 3); expect(p("ció".normalize("NFD").replace("\u0301", "").replace("cio", "ci´"))).toBeGreaterThan(p("ciw"));
    for (let q = 0; q < K * K; q += 37) { let s = 0; for (let c = 0; c < K; c++) s += Math.exp(idioma.tri[q * K + c]!); expect(s).toBeGreaterThan(0.9); expect(s).toBeLessThan(1.1); }
});
test("las cifras de la página salen del archivo que se puede bajar", () => {
    const f = readFileSync("public/investigacion/teclado.csv", "utf8").trim().split("\n").slice(1).map((l) => l.split(",")), med = (v: number[]) => v.sort((a, b) => a - b)[v.length >> 1]!;
    for (const m of RESUMEN) { const [ruido, db = ""] = m.ruido === "limpio" ? ["ninguno"] : [m.ruido.startsWith("teclas") ? "teclas ajenas" : "blanco", m.ruido.split(" ")[1]], v = f.filter((x) => x[1] === ruido && x[2] === db && Number(x[3]) === m.teclas).map((x) => Number(x[4])); expect(v.length, m.ruido).toBe(PERSONAS); expect(med(v)).toBeCloseTo(m.mediana, 3); expect(Math.min(...v)).toBeCloseTo(m.peor, 3); }
    const caso = OIDOS.find((o) => o.ruido === "limpio" && o.teclas === 300)!; expect(caso.acierto, "el caso es la persona del medio").toBeCloseTo(RESUMEN.find((m) => m.ruido === "limpio" && m.teclas === 300)!.mediana, 3);
});
test("el caso grabado está completo: seis lecturas del mismo trozo y su audio", () => {
    expect(OIDOS.length).toBe(6); for (const [t, ms] of [REAL, ...OIDOS.map((o) => [o.oido[0], o.oido[1]] as const)]) { expect([...t].length).toBe(ms.length); expect(ms.every((v, i) => v >= 0 && v < LARGO && (!i || v >= ms[i - 1]!))).toBe(true); expect([...t].every((c) => c in NUMERO)).toBe(true); }
    for (const o of OIDOS) { expect(o.oido[2].length).toBe(o.oido[1].length); const b = readFileSync(`public/investigacion/teclado-${o.ruido}.mp3`); expect(b.length).toBeGreaterThan(100_000); expect(b.length).toBeLessThan(260_000); }
});
