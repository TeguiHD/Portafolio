#!/usr/bin/env node
/**
 * Genera lo que depende del dibujo de cada temporada (src/modules/temporadas/glifos.ts):
 *   --css     src/modules/temporadas/base.css (el punto de la marca y el tinte de las partículas)
 *   --iconos  public/temporada/<clave>/icon-192.png, icon-512.png, icon-maskable-512.png y los atajos nuevos
 * Sin opciones, las dos cosas. Node ≥ 23.6 (importa TypeScript directo).
 */
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { GLIFOS, glifoCss } from "../src/modules/temporadas/glifos.ts";

const raiz = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const args = new Set(process.argv.slice(2));
const todo = !args.has("--css") && !args.has("--iconos");

/** Tinte de las partículas de acento («r g b», como lo lee el motor), en oscuro y en claro. */
const TINTES = {
    navidad: ["251 191 36", "217 119 6"],
    "anio-nuevo": ["252 211 77", "202 138 4"],
    "san-valentin": ["251 113 133", "225 29 72"],
    pascua: ["196 181 253", "124 58 237"],
    "fiestas-patrias": ["248 113 113", "220 38 38"],
    halloween: ["251 146 60", "234 88 12"],
};

export function css() {
    const l = [
        "/* Generado por scripts/iconos-temporada.mjs --css desde src/modules/temporadas/glifos.ts: no editar a mano.",
        "   El punto de «devnico.cl» toma la forma de la temporada desde el primer pintado (el script del <head> pone",
        "   data-temporada), y las partículas de acento cambian de tinte. Pesa poco y no anima nada. */",
        "html[data-temporada] :is(.nb-marca, .sl-marca) i { position: relative; color: transparent; }",
        "html[data-temporada] :is(.nb-marca, .sl-marca) i::after { content: \"\"; position: absolute; left: 50%; bottom: .06em; width: .52em; height: .52em;",
        "  translate: -50% 0; background: var(--glifo) center / contain no-repeat; pointer-events: none; }",
    ];
    for (const [t, [oscuro, claro]] of Object.entries(TINTES)) {
        l.push(`html[data-temporada="${t}"] { --glifo: url("${glifoCss(t)}"); --particula-acento: ${oscuro}; }`);
        l.push(`:root[data-tema="claro"][data-temporada="${t}"] { --particula-acento: ${claro}; }`);
    }
    l.push(`html[data-temporada="pascua"][data-pascua-completa] { --glifo: url("${glifoCss("pascua-dorada")}"); }`);
    return l.join("\n") + "\n";
}

if (todo || args.has("--css")) {
    const destino = raiz("src/modules/temporadas/base.css");
    await writeFile(destino, css());
    console.log("base.css", Object.keys(GLIFOS).length, "glifos");
}

if (todo || args.has("--iconos")) {
    const { iconos } = await import("./iconos-temporada-png.mjs");
    for (const [ruta, png] of await iconos()) {
        const destino = raiz(`public/${ruta}`);
        await mkdir(dirname(destino), { recursive: true });
        await writeFile(destino, png);
        console.log(ruta, png.length, "B");
    }
}
