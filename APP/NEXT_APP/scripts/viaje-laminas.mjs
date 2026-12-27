#!/usr/bin/env node
/* global Viaje, escenario, lienzo */
/**
 * Las láminas de la historia de la portada (public/historia/<paso>-<ancha|alta>-<ancho>.avif): lo que se ve de cada paso mientras el
 * 3D no llega, o para siempre donde no se puede. Los dos donde se ve el ramo van con cada uno de los tres, y el último, de día y de
 * noche, según el tema.
 *
 *   node scripts/viaje-laminas.mjs                 las genera
 *   node scripts/viaje-laminas.mjs --ver=<carpeta> [--s=0,0.5,2.2@3.1] [--ramo=1] [--tema=claro]   guion gráfico, para revisarlo a ojo
 *                                                  (2.2@3.1: en el punto 2,2, con su escena a los 3,1 segundos)
 *
 * Al regenerarlas, subir VERSION en src/modules/viaje/laminas.ts (Cloudflare guarda lo estático 30 días por dirección).
 */
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { build } from "esbuild";
import sharp from "sharp";
import { chromium } from "@playwright/test";

const op = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v = "1"] = a.replace(/^--/, "").split("="); return [k, v]; }));
const FORMAS = { ancha: [1440, 900], alta: [430, 860] };
const { outputFiles } = await build({
    stdin: { contents: `export * from "./src/modules/viaje/escenario"; export { LUGARES } from "./src/modules/viaje/maquetas"; export { hora } from "./src/modules/viaje/guion"; export { crearKit } from "./src/modules/barrio/kit"; export { crearMotorBarrio } from "./src/modules/barrio/motor";`, resolveDir: process.cwd(), loader: "ts" },
    bundle: true, format: "iife", globalName: "Viaje", write: false, alias: { "@": resolve("src") }, logLevel: "error",
});
const navegador = await chromium.launch({ channel: "chrome", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const pagina = await navegador.newPage();
pagina.on("console", (m) => m.type() === "error" && console.log("consola:", m.text())); pagina.on("pageerror", (e) => console.log("error:", e.message));
await pagina.setContent("<!doctype html>"); await pagina.addScriptTag({ content: outputFiles[0].text });
const armado = await pagina.evaluate(() => {
    window.lienzo = document.createElement("canvas"); const motor = Viaje.crearMotorBarrio(lienzo, { conservar: true }); window.escenario = Viaje.crearEscenario(motor);
    return Viaje.ORDEN_LUGARES.map((n) => { const t = performance.now(), k = Viaje.crearKit({ temporada: null }); Viaje.LUGARES[n](k); const m = k.terminar(); escenario.poner(n, motor.preparar(m)); return `${n} ${Math.round(m.n / 3)} triángulos, ${Math.round(performance.now() - t)} ms`; });
});
console.log(armado.join("\n"));
const foto = async (s, tema, forma, dpr, ramo = 1, acto = 99) => {
    const [ancho, alto] = FORMAS[forma];
    const url = await pagina.evaluate((t) => {
        escenario.pintar(lienzo, { ...t, segundos: 2 + (t.acto < 99 ? t.acto : 0), actos: { pedido: t.s < 2.6 ? t.acto : 99, falla: t.s < 3.6 ? t.acto : 99, lectura: t.s < 4.6 ? t.acto : 99 }, giro: 0, sube: 0 });
        const c = document.createElement("canvas"), g = c.getContext("2d"), n = Viaje.hora(t.s, t.tema), a = [15, 26, 49], b = [228, 237, 239]; c.width = lienzo.width; c.height = lienzo.height;
        g.fillStyle = `rgb(${a.map((v, i) => Math.round(v * n + b[i] * (1 - n))).join()})`; g.fillRect(0, 0, c.width, c.height); g.drawImage(lienzo, 0, 0); return c.toDataURL("image/png");
    }, { s, ramo, tema, ancho, alto, dpr, acto });
    return Buffer.from(url.split(",")[1], "base64");
};
if (op.ver) {
    await mkdir(op.ver, { recursive: true });
    for (const forma of Object.keys(FORMAS)) {
        const ss = (op.s ?? "0,1,2,3,4,5").split(",").map((x) => x.split("@").map(Number)), [w, h] = FORMAS[forma], a = forma === "ancha" ? 640 : 300, b = Math.round((a * h) / w), cols = forma === "ancha" ? 3 : 6;
        const partes = []; for (const [i, [s, acto]] of ss.entries()) partes.push({ input: await sharp(await foto(s, op.tema ?? "oscuro", forma, 1, +(op.ramo ?? 1), acto)).resize(a, b).toBuffer(), left: (i % cols) * a, top: Math.floor(i / cols) * b });
        await sharp({ create: { width: a * Math.min(cols, ss.length), height: b * Math.ceil(ss.length / cols), channels: 3, background: "#888" } }).composite(partes).jpeg({ quality: 86 }).toFile(`${op.ver}/${forma}.jpg`);
    }
} else {
    const salida = resolve("public/historia"); await mkdir(salida, { recursive: true }); let total = 0;
    for (const [forma, anchos] of [["ancha", [1920, 1200]], ["alta", [860, 560]]]) for (const [s, momento] of [0.2, 1.1, 2.24, 3.1, 4.2, 5].entries()) for (const variante of s === 5 ? ["-noche", "-dia"] : s === 1 || s === 2 ? ["", "-rosas", "-lirios"] : [""]) {
        // La falla y la lectura, a medio camino: con el equipo caído y con la boleta que no se lee. Las otras escenas, terminadas.
        const png = await foto(momento, variante === "-dia" ? "claro" : "oscuro", forma, forma === "ancha" ? 1.5 : 2, Math.max(0, ["", "-rosas", "-lirios"].indexOf(variante)), { 3: 2.9, 4: 5.4 }[s] ?? 99), nombre = `${s + 1}${variante}-${forma}`;
        await Promise.all(anchos.map(async (w) => { const { size } = await sharp(png).resize({ width: w }).avif({ quality: 50, effort: 3 }).toFile(`${salida}/${nombre}-${w}.avif`); total += size; if (w === anchos[1]) console.log(`${nombre}: ${(size / 1024).toFixed(0)} KB a ${w} px`); }));
    }
    console.log(`total ${(total / 1024).toFixed(0)} KB`);
}
await navegador.close();
