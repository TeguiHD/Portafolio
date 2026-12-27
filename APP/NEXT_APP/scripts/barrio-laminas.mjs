#!/usr/bin/env node
/* global Barrio */
/**
 * Las láminas del barrio (public/barrio/<lugar>-<dia|noche>-<ancho>.avif): lo que se ve de cada maqueta mientras el 3D no llega,
 * o para siempre donde no se puede. Se dibujan con el mismo motor y la misma cámara que la maqueta viva.
 *
 *   node scripts/barrio-laminas.mjs [lugar…]
 *
 * Al regenerarlas, subir VERSION en src/modules/barrio/laminas.ts (Cloudflare guarda lo estático 30 días por dirección).
 */
import { mkdir, stat } from "node:fs/promises";
import { resolve } from "node:path";
import { build } from "esbuild";
import sharp from "sharp";
import { chromium } from "@playwright/test";

const ANCHOS = [1500, 900, 600], SALIDA = resolve("public/barrio");
const { outputFiles } = await build({
    stdin: { contents: `export { MAQUETAS } from "./src/modules/barrio/maquetas"; export { crearKit, Pose } from "./src/modules/barrio/kit"; export { crearMotorBarrio, MAX_PIEZAS } from "./src/modules/barrio/motor"; export { leyendo, LEIDA } from "./src/modules/viaje/guion"; export { TAMANO } from "./src/modules/barrio/laminas"; export { crearEsquina } from "./src/modules/esquina/escena.js";`, resolveDir: process.cwd(), loader: "ts" },
    bundle: true, format: "iife", globalName: "Barrio", write: false, alias: { "@": resolve("src") }, logLevel: "error",
});
await mkdir(SALIDA, { recursive: true });
const navegador = await chromium.launch({ channel: "chrome", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const pagina = await navegador.newPage();
pagina.on("pageerror", (e) => console.log("error:", e.message));
await pagina.setContent("<!doctype html>"); await pagina.addScriptTag({ content: outputFiles[0].text });
const todos = await pagina.evaluate(() => Object.keys(Barrio.TAMANO)), pedidos = process.argv.slice(2);
let total = 0;
for (const nombre of pedidos.length ? pedidos : todos) {
    const fotos = await pagina.evaluate((nombre) => {
        const { MAQUETAS, crearKit, crearMotorBarrio, MAX_PIEZAS, Pose, TAMANO, crearEsquina, leyendo, LEIDA } = Barrio, [ancho, alto] = TAMANO[nombre], c = document.createElement("canvas");
        // Se dibuja al doble de fino que en pantalla: 750 px de ancho a densidad 2.
        const a = ancho / 2, h = alto / 2;
        if (nombre === "esquina") return [false, true].map((noche) => {
            const l = document.createElement("canvas"), e = crearEsquina(l, { ancho: a, alto: h, dpr: 2, noche, tema: noche ? "oscuro" : "claro", temporada: null, modesto: false, alPerder() {} });
            e.seleccionar(1); e.animar(false); e.pintar();
            const u = l.toDataURL("image/png"); e.destruir(); return u;
        });
        const motor = crearMotorBarrio(c, { conservar: true }), k = crearKit({ temporada: null });
        MAQUETAS[nombre](k);
        // La oficina, con los papeles ya leídos: es como queda si no hay 3D.
        const f = nombre === "oficina" ? leyendo(LEIDA) : {};
        const malla = k.terminar(), obra = motor.preparar(malla), poses = new Float32Array(MAX_PIEZAS * 12), extra = new Float32Array(MAX_PIEZAS * 2), p = new Pose();
        for (let i = 0; i < MAX_PIEZAS; i++) poses.set(p.nueva().m, i * 12);
        for (const x of malla.piezas) { p.nueva(); x.mueve?.(p, f[x.id] ?? 0, 0); poses.set(p.m, x.indice * 12); extra[x.indice * 2] = p.brillo; }
        return [0, 1].map((noche) => { motor.pintar(obra, { ancho: a, alto: h, dpr: 2, giro: malla.reposo[0], elevacion: malla.reposo[1], noche, poses, extra, segundos: 0 }); return c.toDataURL("image/png"); });
    }, nombre);
    for (const [i, f] of fotos.entries()) for (const w of ANCHOS) {
        const archivo = `${SALIDA}/${nombre}-${i ? "noche" : "dia"}-${w}.avif`;
        await sharp(Buffer.from(f.split(",")[1], "base64")).resize({ width: w }).avif({ quality: w > 700 ? 46 : 50, effort: 6 }).toFile(archivo);
        const { size } = await stat(archivo); total += size;
        if (w === 900) console.log(`${nombre} ${i ? "noche" : "día"}: ${(size / 1024).toFixed(0)} KB a 900 px`);
    }
}
console.log(`total ${(total / 1024).toFixed(0)} KB`);
await navegador.close();
