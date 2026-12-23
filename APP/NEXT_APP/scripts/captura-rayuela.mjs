#!/usr/bin/env node
/**
 * La tarjeta de Rayuela (public/juegos/rayuela*.avif): el motor y el dibujo del juego, sin la página, con un tejo en el aire
 * camino al cajón. Sale siempre igual. Necesita una tarjeta de video; con DESTINO se puede escribir en otra carpeta.
 *
 *   node scripts/captura-rayuela.mjs [cuadro]
 */
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("@playwright/test");
const { buildSync } = require("esbuild");
const sharp = require("sharp");

const RAIZ = fileURLToPath(new URL("..", import.meta.url)), DESTINO = process.env.DESTINO ?? `${RAIZ}public/juegos/`, CUADRO = Number(process.argv[2] ?? 127);

const { outputFiles } = buildSync({
    stdin: {
        resolveDir: RAIZ,
        loader: "ts",
        contents: `
            import { Dibujo } from "@/modules/juegos/rayuela/dibujo";
            import { apuntar, enMano, fuerzaPara, DISTANCIA, paso, simular } from "@/modules/juegos/rayuela/motor";
            const d = new Dibujo(document.querySelector("canvas"), false); d.medir(1280, 720, 0); d.ambiente(false, null);
            let t = []; t = simular(t, 0, apuntar(-0.35, fuerzaPara(DISTANCIA), "globo")); t = simular(t, 1, apuntar(0.3, fuerzaPara(DISTANCIA - 0.12), "normal"));
            const v = { lugar: "raya", dt: 1 / 60, resto: 0, marca: null, mano: null, medido: null, desde: { ojo: [-0.62, DISTANCIA - 2.35, 0.86], mira: [0.06, DISTANCIA + 0.4, 0.66], arriba: [0, 0, 1], tan: 0.4, ox: 0, oy: 0 } }; d.reponer(t);
            d.pintar(t, { ...v, ms: 40000 }); t.push(enMano(0, apuntar(-0.12, fuerzaPara(DISTANCIA), "globo")));
            for (let i = 0; i < ${CUADRO}; i++) { for (let k = 0; k < 4; k++) paso(t, []); d.pintar(t, { ...v, lugar: "vuelo", ms: 40000 + (i * 1000) / 60 }); }`,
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
        const info = await sharp(png).resize({ width: ancho }).avif({ quality: 55, effort: 6 }).toFile(`${DESTINO}rayuela${sufijo}.avif`);
        console.log(`rayuela${sufijo}.avif`, `${info.width}×${info.height}`, `${Math.round(info.size / 1024)} KB`);
    }
} finally {
    await navegador.close();
}
