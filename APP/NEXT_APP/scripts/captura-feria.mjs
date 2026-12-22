#!/usr/bin/env node
/**
 * La tarjeta de La Feria (public/juegos/la-feria*.avif): el motor y el dibujo del juego, sin la página, con una
 * semilla fija y las frutas ya soltadas. Sale siempre igual, a diferencia de una captura en vivo.
 *
 *   node scripts/captura-feria.mjs [tiradas] [noche|dia]    (la publicada: 130 dia)
 */
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("@playwright/test");
const { buildSync } = require("esbuild");
const sharp = require("sharp");

const RAIZ = fileURLToPath(new URL("..", import.meta.url));
const SEMILLA = 5, TIRADAS = +(process.argv[2] ?? 130), TEMA = process.argv[3] ?? "dia";

const { outputFiles } = buildSync({
    stdin: {
        resolveDir: RAIZ,
        loader: "ts",
        contents: `
            import { Dibujo } from "@/modules/juegos/feria/dibujo";
            import { apuntar, entregar, nueva, paso, soltar, sugerir } from "@/modules/juegos/feria/motor";
            const d = new Dibujo(document.querySelector("canvas"), false); d.ambiente(${JSON.stringify(TEMA)} === "noche"); d.medir(1280, 720, { x: 330, y: 62, w: 620, h: 640 }, [[1100, 200], [1100, 400]]);
            const e = nueva(${SEMILLA}); let ms = 0;
            for (let n = 0; n < ${TIRADAS}; n++) { apuntar(e, sugerir(e)); soltar(e).forEach((s) => d.suceso(s)); if (n < ${TIRADAS} - 30) for (const i of [0, 1]) entregar(e, i); for (let k = 0; k < (n === ${TIRADAS} - 1 ? 44 : 40); k++) { paso(e).forEach((s) => d.suceso(s)); d.pintar(e, (ms += 1000 / 60), true); } }
            `,
    },
    alias: { "@": `${RAIZ}src` },
    bundle: true, write: false, format: "iife",
});

const navegador = await chromium.launch();
try {
    const pagina = await navegador.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
    await pagina.setContent('<style>body{margin:0}canvas{display:block;width:1280px;height:720px}</style><canvas></canvas>');
    await pagina.addScriptTag({ content: outputFiles[0].text });
    const png = await pagina.locator("canvas").screenshot();
    for (const [ancho, sufijo] of [[1280, ""], [960, "-960"], [640, "-640"]]) {
        const info = await sharp(png).resize({ width: ancho }).avif({ quality: 55, effort: 6 }).toFile(`${RAIZ}public/juegos/la-feria${sufijo}.avif`);
        console.log(`la-feria${sufijo}.avif`, `${info.width}×${info.height}`, `${Math.round(info.size / 1024)} KB`);
    }
} finally {
    await navegador.close();
}
