#!/usr/bin/env node
/**
 * Genera las imágenes de la esquina chica del pie (public/esquina/pie-*.webp) con la misma escena de la portada
 * (src/modules/esquina/escena.js), dibujada en un Chromium sin ventana. Una por hora (día/noche) y temporada.
 *
 *   node scripts/esquina-pie.mjs
 *
 * Al regenerarlas, subir VERSION en src/modules/esquina/EsquinaPie.tsx (Cloudflare guarda lo estático 30 días).
 */
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const ESCENA = join(RAIZ, "src/modules/esquina/escena.js");
const SALIDA = join(RAIZ, "public/esquina");
// Igual que PIE_ANCHO y PIE_ALTO de EsquinaPie.tsx; el archivo va al doble para pantallas densas.
const ANCHO = 168, ALTO = 138, DENSIDAD = 2;
const TEMPORADAS = [null, "navidad", "anio-nuevo", "san-valentin", "pascua", "fiestas-patrias", "halloween"];

const navegador = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const pagina = await navegador.newPage();
// Un origen de mentira: los módulos no se pueden importar desde file://.
await pagina.route("https://esquina.local/**", async (ruta) => {
    const nombre = new URL(ruta.request().url()).pathname;
    if (nombre === "/escena.js") return ruta.fulfill({ contentType: "text/javascript", body: await readFile(ESCENA, "utf8") });
    return ruta.fulfill({ contentType: "text/html", body: "<!doctype html><title>esquina</title>" });
});
await pagina.goto("https://esquina.local/");
await mkdir(SALIDA, { recursive: true });

let total = 0;
for (const temporada of TEMPORADAS) {
    for (const noche of [false, true]) {
        const png = await pagina.evaluate(async ({ ancho, alto, densidad, noche, temporada }) => {
            const { crearEsquina } = await import("/escena.js");
            const lienzo = document.createElement("canvas");
            const e = crearEsquina(lienzo, { ancho, alto, dpr: densidad, noche, tema: "oscuro", temporada, modesto: false, alPerder() {} });
            e.seleccionar(-1); e.animar(false); e.pintar();
            const datos = lienzo.toDataURL("image/png");
            e.destruir();
            return datos;
        }, { ancho: ANCHO, alto: ALTO, densidad: DENSIDAD, noche, temporada });
        const nombre = `pie-${noche ? "noche" : "dia"}${temporada ? `-${temporada}` : ""}.webp`;
        const webp = await sharp(Buffer.from(png.split(",")[1], "base64")).webp({ quality: 74, alphaQuality: 80, effort: 6 }).toBuffer();
        await writeFile(join(SALIDA, nombre), webp);
        total += webp.length;
        console.log(`${nombre}  ${(webp.length / 1024).toFixed(1)} KB`);
    }
}
console.log(`total ${(total / 1024).toFixed(1)} KB`);
await navegador.close();
