/* global Barrio */
// Vistas de las maquetas del barrio, para revisarlas a ojo: node scripts/barrio-vistas.mjs <carpeta> <nombre…|todas> [--ancho=1200] [--alto=1000] [--giro=0] [--temporada=navidad] [--tocar=pieza:0.5] [--fondos]
// Saca <nombre>-dia.png y <nombre>-noche.png, y dice cuántos triángulos tiene y cuánto tarda en armarse.
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { build } from "esbuild";
import { chromium } from "@playwright/test";

const args = process.argv.slice(2), op = Object.fromEntries(args.filter((a) => a.startsWith("--")).map((a) => { const [k, v = "1"] = a.slice(2).split("="); return [k, v]; }));
const [salida, ...pedidas] = args.filter((a) => !a.startsWith("--"));
mkdirSync(salida, { recursive: true });
const { outputFiles } = await build({
    stdin: { contents: `export { MAQUETAS } from "./src/modules/barrio/maquetas"; export { crearKit } from "./src/modules/barrio/kit"; export { crearMotorBarrio, MAX_PIEZAS } from "./src/modules/barrio/motor"; export { Pose } from "./src/modules/barrio/kit";`, resolveDir: process.cwd(), loader: "ts" },
    bundle: true, format: "iife", globalName: "Barrio", write: false, alias: { "@": resolve("src") }, logLevel: "error",
});
const navegador = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const pagina = await navegador.newPage();
pagina.on("console", (m) => m.type() === "error" && console.log("consola:", m.text())); pagina.on("pageerror", (e) => console.log("error:", e.message));
await pagina.setContent("<canvas></canvas>"); await pagina.addScriptTag({ content: outputFiles[0].text });
const todas = await pagina.evaluate(() => Object.keys(Barrio.MAQUETAS));
for (const nombre of pedidas.includes("todas") ? todas : pedidas) {
    const r = await pagina.evaluate(({ nombre, op }) => {
        const { MAQUETAS, crearKit, crearMotorBarrio, MAX_PIEZAS, Pose } = Barrio;
        const lienzo = document.createElement("canvas"), motor = crearMotorBarrio(lienzo, { conservar: true });
        const t0 = performance.now(), k = crearKit({ temporada: op.temporada ?? null }); MAQUETAS[nombre](k);
        const t1 = performance.now(), malla = k.terminar(), t2 = performance.now(), obra = motor.preparar(malla);
        const poses = new Float32Array(MAX_PIEZAS * 12), extra = new Float32Array(MAX_PIEZAS * 2), p = new Pose(), [tocada, f = "1"] = (op.tocar ?? "").split("="), t = +(op.t ?? 0);
        const [idT, fT] = tocada ? [tocada.slice(0, tocada.lastIndexOf("@") < 0 ? undefined : tocada.lastIndexOf("@")), tocada.includes("@") ? +tocada.split("@").pop() : +f] : ["", 0];
        for (let i = 0; i < MAX_PIEZAS; i++) poses.set(p.nueva().m, i * 12);
        for (const x of malla.piezas) { p.nueva(); x.mueve?.(p, x.id === idT ? fT : 0, t); poses.set(p.m, x.indice * 12); extra[x.indice * 2] = p.brillo; }
        const v = { ancho: +(op.ancho ?? 1200), alto: +(op.alto ?? 1000), dpr: 1, giro: +(op.giro ?? 0), elevacion: +(op.elevacion ?? 0), noche: 0, poses, extra, segundos: t };
        const fotos = [0, 1].map((noche) => {
            motor.pintar(obra, { ...v, noche });
            const c = document.createElement("canvas"); c.width = lienzo.width; c.height = lienzo.height;
            const g = c.getContext("2d"); g.fillStyle = noche ? "#0b1626" : "#e6edef"; g.fillRect(0, 0, c.width, c.height); g.drawImage(lienzo, 0, 0);
            return c.toDataURL("image/png");
        });
        return { fotos, triangulos: malla.n / 3, piezas: malla.piezas.map((x) => x.id + (x.toca ? "*" : "")), modelar: Math.round(t1 - t0), hornear: Math.round(t2 - t1), limites: obra.limites };
    }, { nombre, op });
    r.fotos.forEach((f, i) => writeFileSync(`${salida}/${nombre}-${i ? "noche" : "dia"}.png`, Buffer.from(f.split(",")[1], "base64")));
    const l = r.limites;
    console.log(`${nombre}: ${r.triangulos} triángulos, ${r.modelar} + ${r.hornear} ms, ${(l.der - l.izq).toFixed(1)} × ${(l.arriba - l.abajo).toFixed(1)} m; piezas: ${r.piezas.join(" ")}`);
}
await navegador.close();
