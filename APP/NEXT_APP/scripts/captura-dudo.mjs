#!/usr/bin/env node
/**
 * La tarjeta de Dudo (public/juegos/dudo*.avif): el dibujo del juego, sin la página, con cuatro cachos en la mesa y los dados
 * propios a la vista. Sale siempre igual. Necesita una tarjeta de video; con DESTINO se puede escribir en otra carpeta.
 *
 *   node scripts/captura-dudo.mjs
 */
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("@playwright/test");
const { buildSync } = require("esbuild");
const sharp = require("sharp");

const RAIZ = fileURLToPath(new URL("..", import.meta.url)), DESTINO = process.env.DESTINO ?? `${RAIZ}public/juegos/`;

const { outputFiles } = buildSync({
    stdin: {
        resolveDir: RAIZ,
        loader: "ts",
        contents: `
            import { Dibujo } from "@/modules/juegos/dudo/dibujo";
            const d = new Dibujo(document.querySelector("canvas"), false); d.medir(1280, 720, { arriba: 6, abajo: 0 }, 4); d.ambiente(true, null);
            const cerrado = { mano: null, alza: 0, revuelve: null, fuera: false };
            d.pintar({ puestos: [{ ...cerrado, mano: [1, 3, 5, 5, 6], alza: 1 }, cerrado, cerrado, cerrado], yo: 0, turno: null, canto: { cantidad: 5, pinta: 5 }, dicho: 9999, obliga: false, cuenta: null, hay: 0 });`,
    },
    alias: { "@": `${RAIZ}src` },
    bundle: true, write: false, format: "iife",
});

const navegador = await chromium.launch({ channel: "chrome", args: ["--use-angle=gl", "--ignore-gpu-blocklist"] });
try {
    const pagina = await navegador.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
    pagina.on("pageerror", (e) => { console.error(e.message); process.exitCode = 1; });
    await pagina.setContent('<style>body{margin:0}canvas{display:block;width:1280px;height:720px}</style><canvas></canvas>');
    await pagina.addScriptTag({ content: outputFiles[0].text });
    await pagina.waitForTimeout(400);
    const png = await pagina.locator("canvas").screenshot();
    for (const [ancho, sufijo] of [[1280, ""], [960, "-960"], [640, "-640"]]) {
        const info = await sharp(png).resize({ width: ancho }).avif({ quality: 55, effort: 6 }).toFile(`${DESTINO}dudo${sufijo}.avif`);
        console.log(`dudo${sufijo}.avif`, `${info.width}×${info.height}`, `${Math.round(info.size / 1024)} KB`);
    }
} finally {
    await navegador.close();
}
