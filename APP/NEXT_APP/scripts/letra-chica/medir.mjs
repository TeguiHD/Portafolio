/**
 * Mide el lector completo (reglas y modelo) contra contratos con sus respuestas anotadas. De las cláusulas que van contra la persona: cuántas marca y a
 * cuántas les pone al lado la ley que corresponde. De lo que marca, cuánto está bien marcado.
 *
 *     node scripts/letra-chica/medir.mjs <contratos.json> [detalle]
 *     MALO=1.5 TEMA=0.5 node …   (para probar otros umbrales)
 */
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
registerHooks({ resolve(s, c, sigue) { try { return sigue(s, c); } catch (e) { if (s.startsWith(".")) return sigue(`${s}.ts`, c); throw e; } } });
const { leerContrato, tipoDe, UMBRAL } = await import("../../src/modules/ia/letra-chica/leer.ts"), { Lector } = await import("../../src/modules/ia/letra-chica/modelo.ts");
const pesos = JSON.parse(readFileSync(new URL("../../src/modules/ia/letra-chica/pesos.json", import.meta.url), "utf8")), HOY = new Date(2026, 11, 25);
const ORDEN = ["choca", "ojo", "compara", "bien"], contratos = JSON.parse(readFileSync(process.argv[2], "utf8")), detalle = process.argv[3], umbral = { malo: +(process.env.MALO ?? UMBRAL.malo), tema: +(process.env.TEMA ?? UMBRAL.tema) }, por = {}; let marco = 0, alLado = 0, malas = 0, demas = 0, compara = 0, ajenas = 0, tipos = 0;
for (const c of contratos) {
    const lector = new Lector(pesos[c.tipo]); if (tipoDe(c.clausulas.map((k) => k.texto).join("\n")) === c.tipo) tipos++; else console.log("tipo mal:", c.id);
    // El contrato entero, como llega de un archivo; cada hallazgo se le anota a la cláusula donde cae.
    let texto = ""; const parte = c.clausulas.map((k) => { const de = texto.length; texto += `${k.texto}\n`; return de; }), todo = leerContrato(texto, c.tipo, lector, HOY, umbral);
    c.clausulas.forEach((k, i) => {
        const aqui = todo.filter((h) => { const m = (h.de + h.a) / 2; return m >= parte[i] && m < (parte[i + 1] ?? Infinity); });
        const verdad = new Map(k.puntos.map((p) => [p.punto, p.veredicto])), dice = new Map(aqui.sort((a, b) => ORDEN.indexOf(b.veredicto) - ORDEN.indexOf(a.veredicto)).map((h) => [h.punto, h.veredicto]));
        for (const p of new Set([...verdad.keys(), ...dice.keys()])) {
            // Un árbitro puesto de antemano se trata siempre como malo: la regla con que se anotaron los contratos venía de una ley ya cambiada.
            const v = p === "c-arbitro" && verdad.has(p) ? "ojo" : verdad.get(p), d = dice.get(p), rojo = d === "choca" || d === "ojo", x = (por[p] ??= [0, 0, 0, 0]), dilo = (q) => detalle && console.log(q, "|", p, "|", k.texto.slice(0, 260));
            if (v && v !== "bien") { malas++; if (rojo) { marco++; x[0]++; } else if (d === "compara") { alLado++; x[1]++; if (detalle === "todo") dilo("al lado"); } else { x[2]++; dilo("no la vio"); } }
            else if (rojo) { demas++; x[3]++; dilo("marcada de más"); }
            else if (d === "compara") { compara++; if (!v) { ajenas++; if (detalle === "todo") dilo("ley ajena"); } }
        }
    });
}
const pc = (a, b) => `${a} de ${b} (${Math.round((a / b) * 100)} %)`;
console.log(`${contratos.length} contratos, ${contratos.reduce((s, c) => s + c.clausulas.length, 0)} cláusulas, ${tipos} con el tipo bien. Malas marcadas: ${pc(marco, malas)}; marcadas o con la ley al lado: ${pc(marco + alLado, malas)}. Marcas correctas: ${pc(marco, marco + demas)}. Con la ley al lado sin ser malas: ${compara}, de otro tema: ${ajenas}`);
if (detalle) console.log(Object.entries(por).map(([p, x]) => `${p} ${x.join("/")}`).join("  "));
