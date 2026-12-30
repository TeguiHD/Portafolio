#!/usr/bin/env node
/* global Escenas */
/**
 * Dibuja las escenas de emergencia y del manual (src/modules/emergencia/escenas) con el motor de las maquetas del sitio.
 *
 *   node scripts/emergencia/escenas.mjs [--a carpeta] [escena…]
 *   node scripts/emergencia/escenas.mjs cosas     las del kit, todas juntas en cosas.webp (el orden lo da kit/dibujos.ts)
 */
import { mkdir, stat } from "node:fs/promises";
import { resolve } from "node:path";
import { build } from "esbuild";
import sharp from "sharp";
import { chromium } from "@playwright/test";

const args = process.argv.slice(2), i = args.indexOf("--a"), SALIDA = resolve(i < 0 ? "public/emergencia/escenas" : args.splice(i, 2)[1]), LADO = 640;
const { outputFiles } = await build({
    stdin: { contents: `export { ESCENAS } from "./src/modules/emergencia/escenas"; export { ORDEN, COLUMNAS } from "./src/modules/emergencia/kit/dibujos"; export { crearKit, Pose } from "./src/modules/barrio/kit"; export { crearMotorBarrio, MAX_PIEZAS } from "./src/modules/barrio/motor";`, resolveDir: resolve("."), loader: "ts" },
    bundle: true, format: "iife", globalName: "Escenas", write: false, alias: { "@": resolve("src") }, logLevel: "error",
});
await mkdir(SALIDA, { recursive: true });
const navegador = await chromium.launch({ channel: "chrome", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }), pagina = await navegador.newPage();
pagina.on("pageerror", (e) => console.log("error:", e.message));
await pagina.setContent("<!doctype html>"); await pagina.addScriptTag({ content: outputFiles[0].text });
const [todas, ORDEN, COLUMNAS] = await pagina.evaluate(() => [Object.keys(Escenas.ESCENAS), Escenas.ORDEN, Escenas.COLUMNAS]), cosas = ORDEN.map((x) => `k-${x}`), W = 240, H = 210, juntas = []; let total = 0;
for (const nombre of args.length ? args.flatMap((x) => (x === "cosas" ? cosas : [x])) : [...todas.filter((x) => !x.startsWith("k-")), ...cosas]) {
    const foto = await pagina.evaluate(([nombre, L]) => {
        const { ESCENAS, crearKit, crearMotorBarrio, MAX_PIEZAS, Pose } = Escenas, c = document.createElement("canvas"), motor = crearMotorBarrio(c, { conservar: true }), k = crearKit({ temporada: null });
        ESCENAS[nombre](k); const malla = k.terminar(), obra = motor.preparar(malla), poses = new Float32Array(MAX_PIEZAS * 12), extra = new Float32Array(MAX_PIEZAS * 2), p = new Pose();
        for (let i = 0; i < MAX_PIEZAS; i++) poses.set(p.nueva().m, i * 12);
        // Una cosa suelta no tiene isla debajo: se le hace lugar a su sombra.
        if (nombre.startsWith("k-")) { const l = obra.limites, m = Math.max(l.der - l.izq, l.arriba - l.abajo) * 0.2; l.izq -= m; l.der += m; l.abajo -= m; l.arriba += m; }
        motor.pintar(obra, { ancho: L, alto: L, dpr: 2, giro: malla.reposo[0], elevacion: malla.reposo[1], noche: 0, poses, extra, segundos: 0 }); return c.toDataURL("image/png");
    }, [nombre, LADO]);
    if (nombre.startsWith("k-")) { const i = ORDEN.indexOf(nombre.slice(2)); juntas.push({ input: await sharp(Buffer.from(foto.split(",")[1], "base64")).trim({ threshold: 2 }).resize({ width: W - 12, height: H - 12, fit: "contain", background: "#0000" }).png().toBuffer(), left: (i % COLUMNAS) * W + 6, top: Math.floor(i / COLUMNAS) * H + 6 }); continue; }
    const f = `${SALIDA}/${nombre}.webp`; await sharp(Buffer.from(foto.split(",")[1], "base64")).trim({ threshold: 2 }).resize({ width: 480, height: 420, fit: "contain", background: "#0000" }).webp({ quality: 72, alphaQuality: 80, effort: 6 }).toFile(f);
    const { size } = await stat(f); total += size; console.log(nombre, `${(size / 1024).toFixed(1)} KB`);
}
if (juntas.length === ORDEN.length) {
    const f = `${SALIDA}/cosas.webp`; await sharp({ create: { width: COLUMNAS * W, height: Math.ceil(ORDEN.length / COLUMNAS) * H, channels: 4, background: "#0000" } }).composite(juntas).webp({ quality: 74, alphaQuality: 80, effort: 6 }).toFile(f);
    const { size } = await stat(f); total += size; console.log("cosas", `${(size / 1024).toFixed(1)} KB`);
}
console.log(`total ${(total / 1024).toFixed(0)} KB`); await navegador.close();
