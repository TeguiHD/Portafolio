/**
 * Escribe lo que muestra /investigacion/teclado: public/investigacion/teclado.csv (cada persona y condición), resumen.ts (las
 * medianas) y el caso grabado: caso.ts y public/investigacion/teclado-*.mp3.
 *
 *   node_modules/.bin/tsx scripts/estudio-teclado/armar.ts <carpeta de SKAID>       (~6 min)
 *
 * El caso no se elige por bonito: es la persona del medio de las 15, desde la primera frase que empieza dentro de su prueba.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { audio, buenos, conRuido, persona, registroAlineado, sinOir } from "./medir";
import { calzadas } from "../../src/modules/investigacion/teclado/ataque";
import { NUMERO, TECLAS } from "../../src/modules/investigacion/teclado/idioma";

const RAIZ = join(import.meta.dirname, "../.."), gente = buenos.slice(4), med = (v: number[]) => [...v].sort((a, b) => a - b)[v.length >> 1]!;
const CONDICIONES = [["limpio", 100], ["limpio", 300], ["limpio", 1000], ["blanco 10", 300], ["blanco 0", 300], ["teclas 10", 300], ["teclas 0", 300]] as const;
const ruidoDe = (c: string) => (c === "limpio" ? undefined : (c.split(" ").map((v, i) => (i ? Number(v) : v)) as ["blanco" | "teclas", number]));
const todo = CONDICIONES.map(([c, n]) => { const v = gente.map((id) => persona(id, n, ruidoDe(c)).bien); console.log(c, n, med(v).toFixed(3), Math.min(...v).toFixed(3), Math.max(...v).toFixed(3)); return { c, n, v }; }), pisos = gente.map(sinOir);
writeFileSync(join(RAIZ, "public/investigacion/teclado.csv"), ["persona,ruido,db,teclas_ensenadas,acierto", ...gente.flatMap((_, i) => [`${i + 1},sin oir,,0,${pisos[i]!.inventar.toFixed(3)}`, ...todo.map(({ c, n, v }) => `${i + 1},${c === "limpio" ? "ninguno," : c.replace("blanco ", "blanco,").replace("teclas ", "teclas ajenas,")},${n},${v[i]!.toFixed(3)}`)])].join("\n") + "\n");
const R = (v: number) => Math.round(v * 1000) / 1000;
writeFileSync(join(RAIZ, "src/modules/investigacion/teclado/resumen.ts"), `/** Lo escribe scripts/estudio-teclado/armar.ts: qué parte de 300 teclas acierta el ataque, en ${gente.length} personas. */\nexport interface Medida { ruido: string; teclas: number; mediana: number; peor: number; mejor: number }\nexport const PERSONAS = ${gente.length}, SIN_OIR = ${R(med(pisos.map((p) => p.inventar)))};\nexport const RESUMEN: Medida[] = [\n${todo.map(({ c, n, v }) => `    { ruido: "${c}", teclas: ${n}, mediana: ${R(med(v))}, peor: ${R(Math.min(...v))}, mejor: ${R(Math.max(...v))} },`).join("\n")}\n];\n`);

const base = todo.find((t) => t.c === "limpio" && t.n === 300)!.v, id = gente[base.indexOf(med(base))]!, LARGO = 24_000, alta = NUMERO["^"]!, punto = NUMERO["."]!;
const uno = persona(id, 300), ini = uno.real.findIndex((q, i) => q.k === alta && uno.real.slice(Math.max(0, i - 3), i).some((p) => p.k === punto)), de = uno.real[ini]!.t - 250, corta = <T extends { t: number }>(l: T[]) => l.filter((q) => q.t >= de && q.t < de + LARGO);
const linea = (l: { t: number; k: number }[]) => `[${JSON.stringify(l.map((q) => TECLAS[q.k]).join(""))}, [${l.map((q) => Math.round(q.t - de)).join(",")}]`, casos: string[] = [], tmp = mkdtempSync(join(homedir(), ".cache/taller-portafolio/teclado-"));
for (const [c, archivo] of [["limpio", "limpio"], ["blanco 10", "suave"], ["blanco 0", "fuerte"]] as const) {
    for (const n of [300, 1000]) { const p = persona(id, n, ruidoDe(c)), bien = calzadas(p.oido.map((q) => q.k), p.real.map((q) => q.k)), l = corta(p.oido.map((q, i) => ({ ...q, bien: bien[i]! }))); casos.push(`    { ruido: "${archivo}", teclas: ${n}, acierto: ${R(p.bien)}, oido: ${linea(l)}, "${l.map((q) => Number(q.bien)).join("")}"] },`); }
    let x = audio(id); const S = registroAlineado(id); if (c !== "limpio") x = conRuido(x, S.map((q) => q.t), ...ruidoDe(c)!, buenos[0]!);
    const a = Math.round((uno.de + de) * 24), y = x.slice(a, a + LARGO * 24), tope = 0.7 / y.reduce((m, v) => Math.max(m, Math.abs(v)), 0.001), b = Buffer.alloc(y.length * 2); y.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v * tope)) * 32767), i * 2)); writeFileSync(join(tmp, "x.raw"), b);
    execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "s16le", "-ar", "24000", "-ac", "1", "-i", join(tmp, "x.raw"), "-c:a", "libmp3lame", "-b:a", "64k", "-map_metadata", "-1", join(RAIZ, `public/investigacion/teclado-${archivo}.mp3`)]);
}
rmSync(tmp, { recursive: true });
writeFileSync(join(RAIZ, "src/modules/investigacion/teclado/caso.ts"), `/** Lo escribe scripts/estudio-teclado/armar.ts. SKAID (Quattrone y Badr, 2025, CC BY 4.0): la persona del medio de las ${gente.length}. Tiempos en ms. */\nexport interface Oido { ruido: "limpio" | "suave" | "fuerte"; teclas: number; /** De sus últimas 300 teclas. */ acierto: number; oido: [string, number[], string] }\nexport const LARGO = ${LARGO};\nexport const REAL: [string, number[]] = ${linea(corta(uno.real))}];\nexport const OIDOS: Oido[] = [\n${casos.join("\n")}\n];\n`);
console.log("persona del medio:", gente.indexOf(id) + 1, "acierto", med(base).toFixed(3));
