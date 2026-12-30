import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

/**
 * Un uniforme declarado en el sombreador de vértices y en el de fragmentos tiene que llevar el mismo tipo y la misma
 * precisión. Chrome enlaza igual cuando un entero no coincide; Firefox no, y el 3D cae a las láminas fijas. Sin
 * precisión escrita, un `int` es highp en los vértices y mediump en los fragmentos.
 */
const archivos = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? archivos(join(dir, e.name)) : /\.(tsx?|js)$/.test(e.name) ? [join(dir, e.name)] : []));

function uniformes(fuente: string, fragmento: boolean): Map<string, string> {
    const porDefecto: Record<string, string> = { float: fragmento ? "ninguna" : "highp", int: fragmento ? "mediump" : "highp" };
    for (const [, p, t] of fuente.matchAll(/precision\s+(highp|mediump|lowp)\s+(float|int)\s*;/g)) porDefecto[t] = p;
    const hay = new Map<string, string>();
    for (const [, p, tipo, nombres] of fuente.matchAll(/uniform\s+(?:(highp|mediump|lowp)\s+)?(\w+)\s+([^;]+);/g)) {
        const base = /^(u?int|[iu]vec)/.test(tipo) ? "int" : /^(float|vec|mat)/.test(tipo) ? "float" : "";
        for (const n of nombres.split(",")) hay.set(n.replace(/\[.*/, "").trim(), `${p ?? porDefecto[base] ?? ""} ${tipo}`.trim());
    }
    return hay;
}

test("los uniformes que comparten los dos sombreadores coinciden en tipo y precisión", () => {
    const malos: string[] = []; let pares = 0;
    for (const ruta of archivos(join(process.cwd(), "src"))) {
        const texto = readFileSync(ruta, "utf8"); if (!texto.includes("gl_Position")) continue;
        const piezas = new Map([...texto.matchAll(/const (\w+) = (?:\/\* *glsl *\*\/ *)?`([^`]*)`/g)].map((m) => [m[1], m[2]]));
        // La cabecera común (`${CABEZA}`) trae la precisión y uniformes: se pone en su lugar antes de comparar.
        const entera = (f: string, hondo = 0): string => (hondo > 4 ? f : f.replace(/\$\{(\w+)\}/g, (todo, n: string) => (piezas.has(n) ? entera(piezas.get(n)!, hondo + 1) : todo)));
        const fuentes = [...texto.matchAll(/`([^`]*void main[^`]*)`/g)].map((m) => entera(m[1]).replace(/\/\/[^\n]*/g, ""));
        for (const v of fuentes.filter((f) => f.includes("gl_Position"))) for (const f of fuentes.filter((x) => !x.includes("gl_Position"))) {
            const a = uniformes(v, false), b = uniformes(f, true); pares++;
            for (const [n, t] of a) if (b.has(n) && b.get(n) !== t) malos.push(`${ruta.split("/src/")[1]}: ${n} es «${t}» en los vértices y «${b.get(n)}» en los fragmentos`);
        }
    }
    expect(pares).toBeGreaterThan(20);
    expect(malos).toEqual([]);
});
