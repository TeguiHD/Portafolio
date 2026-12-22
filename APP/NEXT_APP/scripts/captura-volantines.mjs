#!/usr/bin/env node
/**
 * La tarjeta de Volantines (public/juegos/volantines*.avif): el motor y el dibujo del juego, sin la página, con una
 * semilla y un paso fijos en que hay varios hilos cruzados. Sale siempre igual, a diferencia de una captura en vivo.
 *
 *   node scripts/captura-volantines.mjs
 */
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("@playwright/test");
const { buildSync } = require("esbuild");
const sharp = require("sharp");

const RAIZ = fileURLToPath(new URL("..", import.meta.url));
const SEMILLA = 16, PASO = 466, OLA = 6, MUNDO = [124, 69.75];

const { outputFiles } = buildSync({
    stdin: {
        resolveDir: RAIZ,
        loader: "ts",
        contents: `
            import { Dibujo } from "@/modules/juegos/volantines/dibujo";
            import { nuevoVuelo, paso, piensa } from "@/modules/juegos/volantines/motor";
            import { azarCon } from "@/modules/juegos/comun/azar";
            const d = new Dibujo(document.querySelector("canvas"), false), mundo = ${JSON.stringify(MUNDO)};
            d.medir(1280, 720, mundo); d.ambiente(true, null);
            const e = nuevoVuelo("solo", mundo[0], mundo[1], azarCon(${SEMILLA})); e.ola = ${OLA};
            for (let i = 1; i <= ${PASO}; i++) {
                const yo = e.volantines.find((v) => v.bando === 0); if (yo) yo.maña = 0.9;
                for (const s of paso(e, [!!yo && piensa(e, yo), false])) d.suceso(s);
                d.pintar(e, (i * 1000) / 60, true);
            }`,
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
        const info = await sharp(png).resize({ width: ancho }).avif({ quality: 55, effort: 6 }).toFile(`${RAIZ}public/juegos/volantines${sufijo}.avif`);
        console.log(`volantines${sufijo}.avif`, `${info.width}×${info.height}`, `${Math.round(info.size / 1024)} KB`);
    }
} finally {
    await navegador.close();
}
