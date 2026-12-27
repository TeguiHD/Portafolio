#!/usr/bin/env node
/* global Viaje, escenario, lienzo */
/**
 * La historia de la portada girada, para revisar a ojo los modelos desde donde los puede mirar quien los arrastra.
 *   node scripts/viaje-giro.mjs <salida.jpg> <s@acto,giro,sube[,x,y,ancho]> …
 * x, y y ancho recortan (en fracción del cuadro) y agrandan esa parte. Con --temblor dice además cuántos píxeles saltan entre
 * dos giros casi iguales: las caras que se pelean por el mismo plano se delatan ahí.
 */
import { resolve } from "node:path";
import { build } from "esbuild";
import sharp from "sharp";
import { chromium } from "@playwright/test";

const args = process.argv.slice(2), temblor = args.includes("--temblor"), claro = args.includes("--claro"), [salida, ...tomas] = args.filter((a) => !a.startsWith("--"));
const { outputFiles } = await build({
    stdin: { contents: `export * from "./src/modules/viaje/escenario"; export { LUGARES } from "./src/modules/viaje/maquetas"; export { crearKit } from "./src/modules/barrio/kit"; export { crearMotorBarrio } from "./src/modules/barrio/motor";`, resolveDir: resolve("."), loader: "ts" },
    bundle: true, format: "iife", globalName: "Viaje", write: false, alias: { "@": resolve("src") }, logLevel: "error",
});
const navegador = await chromium.launch({ channel: "chrome", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const pagina = await navegador.newPage();
pagina.on("pageerror", (e) => console.log("error:", e.message));
await pagina.setContent("<!doctype html>"); await pagina.addScriptTag({ content: outputFiles[0].text });
await pagina.evaluate(() => {
    window.lienzo = document.createElement("canvas"); const motor = Viaje.crearMotorBarrio(lienzo, { conservar: true }); window.escenario = Viaje.crearEscenario(motor);
    for (const n of Viaje.ORDEN_LUGARES) { const k = Viaje.crearKit({ temporada: null }); Viaje.LUGARES[n](k); escenario.poner(n, motor.preparar(k.terminar())); }
});
const foto = async (s, acto, giro, sube) => Buffer.from((await pagina.evaluate((t) => {
    escenario.pintar(lienzo, { ...t, ramo: 1, segundos: 2, actos: { pedido: t.acto, falla: t.acto, lectura: t.acto } });
    const c = document.createElement("canvas"), g = c.getContext("2d"); c.width = lienzo.width; c.height = lienzo.height;
    g.fillStyle = t.tema === "claro" ? "#e4edef" : "#0f1a31"; g.fillRect(0, 0, c.width, c.height); g.drawImage(lienzo, 0, 0); return c.toDataURL("image/png");
}, { s, acto, giro, sube, tema: claro ? "claro" : "oscuro", ancho: 1440, alto: 900, dpr: 1.5 })).split(",")[1], "base64");
const partes = [], A = 900, B = 562;
for (const [i, toma] of tomas.entries()) {
    const [cuando, giro = 0, sube = 0, x = 0, y = 0, w = 1] = toma.split(","), [s, acto = 99] = cuando.split("@").map(Number);
    const img = await foto(s, acto, +giro, +sube), caja = { left: Math.round(2160 * x), top: Math.round(1350 * y), width: Math.round(2160 * w), height: Math.round(1350 * w) };
    if (temblor) {
        const [p, q] = await Promise.all([img, await foto(s, acto, +giro + 0.0006, +sube)].map((b) => sharp(b).extract(caja).greyscale().raw().toBuffer()));
        let n = 0; for (let j = 0; j < p.length; j++) if (Math.abs(p[j] - q[j]) > 40) n++; console.log(`${toma}: saltan ${n} píxeles (${((n * 1e4) / p.length).toFixed(1)} de cada 10.000)`);
    }
    partes.push({ input: await sharp(img).extract(caja).resize(A, B).toBuffer(), left: (i % 2) * A, top: Math.floor(i / 2) * B });
}
await sharp({ create: { width: A * Math.min(2, tomas.length), height: B * Math.ceil(tomas.length / 2), channels: 3, background: "#888" } }).composite(partes).jpeg({ quality: 88 }).toFile(salida);
await navegador.close();
