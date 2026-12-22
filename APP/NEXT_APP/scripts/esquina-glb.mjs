#!/usr/bin/env node
/**
 * Genera, con la misma escena de la portada, lo que /3d necesita ya hecho: el modelo para el teléfono (public/3d/esquina.glb, a
 * escala de mesa: 1 a 50) y la imagen que se ve mientras carga (public/3d/esquina.avif).
 *
 *   node scripts/esquina-glb.mjs
 *
 * Al regenerarlos, subir VERSION en src/modules/taller3d/datos.ts (Cloudflare guarda lo estático 30 días).
 */
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { glb } from "../src/modules/taller3d/glb.ts";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), ".."), SALIDA = join(RAIZ, "public/3d");
// La misma proporción que .t3-maqueta en taller3d.css.
const ANCHO = 900, ALTO = 720;

const navegador = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const pagina = await navegador.newPage();
await pagina.route("https://esquina.local/**", async (ruta) => {
    if (new URL(ruta.request().url()).pathname === "/escena.js") return ruta.fulfill({ contentType: "text/javascript", body: await readFile(join(RAIZ, "src/modules/esquina/escena.js"), "utf8") });
    return ruta.fulfill({ contentType: "text/html", body: "<!doctype html><title>esquina</title>" });
});
await pagina.goto("https://esquina.local/");
await mkdir(SALIDA, { recursive: true });

const { foto, malla, triangulos } = await pagina.evaluate(async ({ ancho, alto }) => {
    const { crearEsquina } = await import("/escena.js"), lienzo = document.createElement("canvas");
    const e = crearEsquina(lienzo, { ancho, alto, dpr: 1, noche: false, tema: "oscuro", temporada: null, modesto: false, alPerder() {} });
    e.seleccionar(-1); e.animar(false); e.pintar();
    const foto = lienzo.toDataURL("image/png"), malla = Object.fromEntries(Object.entries(e.exportar()).map(([k, v]) => [k, Array.from(v)]));
    const { triangulos } = e.medidas();
    e.destruir();
    return { foto, malla, triangulos };
}, { ancho: ANCHO, alto: ALTO });
await navegador.close();

const archivo = glb({ posiciones: new Float32Array(malla.posiciones), normales: new Float32Array(malla.normales), colores: new Float32Array(malla.colores), indices: new Uint32Array(malla.indices) }, { escala: 0.02 });
await writeFile(join(SALIDA, "esquina.glb"), archivo);
console.log(`esquina.glb  ${(archivo.length / 1024).toFixed(0)} KB, ${malla.indices.length / 3} triángulos (en pantalla, con sombras y halos: ${triangulos})`);
const avif = await sharp(Buffer.from(foto.split(",")[1], "base64")).avif({ quality: 52, effort: 6 }).toBuffer();
await writeFile(join(SALIDA, "esquina.avif"), avif);
console.log(`esquina.avif  ${(avif.length / 1024).toFixed(1)} KB`);
