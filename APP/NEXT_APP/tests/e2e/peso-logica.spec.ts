import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { expect, test } from "@playwright/test";

/** Lo que pesa baja cuando se usa, no al entrar. Basta un `import` de más, aunque sea de una clase de tres líneas, para que la página baje la librería entera. */
const RAIZ = resolve(import.meta.dirname, "../../src");
/** Lo que solo existe en el servidor cuenta como pesado: en el navegador no compila. Se nota aquí en segundos y no a los minutos, en la compilación. */
const PESADAS = /^node:|^(server-only|@cantoo\/pdf-lib|pdfjs-dist|tesseract\.js|jszip|onnxruntime-web|@huggingface\/transformers|@mediapipe\/|heic-to|sharp|jsdom)(\/|$)/;

/** Las acciones del servidor se importan desde el navegador, pero su código no baja. */
const SERVIDOR = /^\s*(\/\*[\s\S]*?\*\/\s*)?["']use server["']/;

const todos = readdirSync(RAIZ, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !/\.d\.ts$/.test(f)).map((f) => join(RAIZ, f));
function archivo(desde: string, que: string) {
    const base = que.startsWith("@/") ? join(RAIZ, que.slice(2)) : que.startsWith(".") ? resolve(dirname(desde), que) : null;
    if (!base) return null;
    return [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")].find((f) => existsSync(f) && statSync(f).isFile() && /\.tsx?$/.test(f)) ?? null;
}
/** Los `import … from` y `export … from` que quedan en el programa: sin los de solo tipos ni los `import()`. */
function estaticos(texto: string) {
    const salida: string[] = [];
    for (const m of texto.matchAll(/^(?:import|export)\s+(?!type\b)(?:([^"';]*?)\s+from\s+)?["']([^"']+)["']/gm)) {
        const nombres = /^\{([\s\S]*)\}$/.exec((m[1] ?? "").trim())?.[1];
        if (nombres !== undefined && nombres.split(",").filter((n) => n.trim()).every((n) => /^\s*type\s/.test(n))) continue;
        salida.push(m[2]!);
    }
    return salida;
}

test("ninguna pieza del navegador trae de entrada una librería pesada", () => {
    const texto = new Map(todos.map((f) => [f, readFileSync(f, "utf8")])), usa = new Map([...texto].map(([f, t]) => [f, estaticos(t)]));
    const inicios = todos.filter((f) => /^\s*(\/\*[\s\S]*?\*\/\s*)?["']use client["']/.test(texto.get(f)!));
    expect(inicios.length).toBeGreaterThan(200);
    const malas = new Set<string>();
    for (const inicio of inicios) {
        const vistos = new Set([inicio]), cola: string[][] = [[inicio]];
        for (let camino; (camino = cola.shift());) for (const que of usa.get(camino.at(-1)!) ?? []) {
            if (PESADAS.test(que)) { malas.add(`${que} ← ${camino.slice(-2).map((f) => f.slice(RAIZ.length + 1)).reverse().join(" ← ")}`); continue; }
            const f = archivo(camino.at(-1)!, que); if (f && !vistos.has(f) && !SERVIDOR.test(texto.get(f)!)) { vistos.add(f); cola.push([...camino, f]); }
        }
    }
    expect([...malas].sort()).toEqual([]);
});
