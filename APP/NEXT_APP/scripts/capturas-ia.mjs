#!/usr/bin/env node
/**
 * Capturas de los casos de IA para sus tarjetas (/ia) y su JSON-LD: abre la página del caso en el servidor local, lo usa
 * de verdad y escribe public/ia/<slug>.avif (1280 × 720) y sus versiones de 960 y 640 px.
 * - voz: transcribe tests/fixtures/voz-esopo-161.ogg, una fábula leída para LibriVox (dominio público).
 * - lapiz: escribe «hola» en la pantalla y lo lee el Worker de producción (infra/ia-lapiz): el servidor local no lo tiene,
 *   así que el pedido se reenvía a devnico.cl con su origen. Gasta una lectura.
 *
 * - tararea: pasa a notas «Estrellita» tarareada por un sintetizador (tests/e2e/tararea-utils.ts).
 *
 *   node scripts/capturas-ia.mjs voz [lapiz tararea]
 *   BASE=http://127.0.0.1:3000 (por omisión: el servidor de prod-local.sh)
 */
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { tarareo } from "../tests/e2e/tararea-utils.ts";

const require = createRequire(import.meta.url);
const { chromium } = require("@playwright/test");
const sharp = require("sharp");

const BASE = process.env.BASE ?? "http://127.0.0.1:3000";
const DESTINO = fileURLToPath(new URL("../public/ia/", import.meta.url));
const AUDIO = fileURLToPath(new URL("../tests/fixtures/voz-esopo-161.ogg", import.meta.url));
const PRODUCCION = "https://devnico.cl";

/** «hola» en trazos, cada letra en una celda de 0 a 1 (x a la derecha, y hacia abajo). */
function elipse(cx, cy, rx, ry, desde = 0, n = 28) {
    return Array.from({ length: n + 1 }, (_, i) => {
        const a = desde + (i / n) * Math.PI * 2;
        return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
    });
}
const LETRAS = [
    [[[0.2, 0.05], [0.2, 0.95]], [[0.2, 0.62], [0.32, 0.5], [0.5, 0.46], [0.66, 0.52], [0.72, 0.66], [0.72, 0.95]]],
    [elipse(0.48, 0.71, 0.3, 0.25, -Math.PI / 2)],
    [[[0.45, 0.04], [0.45, 0.95]]],
    [elipse(0.42, 0.72, 0.27, 0.23, -Math.PI / 6), [[0.7, 0.48], [0.7, 0.96]]],
];

const CASOS = {
    voz: async (pagina) => {
        await pagina.locator('input[type="file"]').setInputFiles(AUDIO);
        await pagina.locator(".ia-resultado").waitFor({ timeout: 150_000 });
        // Una palabra marcada, como cuando el audio avanza.
        await pagina.locator(".ia-palabra").nth(6).click();
        await pagina.locator("audio").evaluate((a) => a.pause());
    },
    lapiz: async (pagina) => {
        await pagina.route("**/api/ia/leer", async (ruta) => {
            const r = await ruta.fetch({ url: `${PRODUCCION}/api/ia/leer`, headers: { ...ruta.request().headers(), origin: PRODUCCION } });
            await ruta.fulfill({ response: r });
        });
        await pagina.getByRole("button", { name: "Escribir en la pantalla" }).click();
        const caja = await pagina.locator("canvas.ia-lienzo").boundingBox();
        const celda = caja.width * 0.15, x0 = caja.x + caja.width * 0.2, y0 = caja.y + caja.height * 0.22, alto = caja.height * 0.56;
        for (const [i, letra] of LETRAS.entries()) {
            for (const trazo of letra) {
                const p = ([x, y]) => [x0 + i * celda + x * celda, y0 + y * alto];
                await pagina.mouse.move(...p(trazo[0]));
                await pagina.mouse.down();
                for (const punto of trazo.slice(1)) await pagina.mouse.move(...p(punto), { steps: 3 });
                await pagina.mouse.up();
            }
        }
        await pagina.getByRole("button", { name: "Leer lo escrito" }).click();
        await pagina.locator(".ia-lectura b").waitFor({ timeout: 20_000 });
        console.log("leyó:", await pagina.locator(".ia-lectura").textContent());
    },
    tararea: async (pagina) => {
        await pagina.locator('input[type="file"]').setInputFiles({ name: "estrellita.wav", mimeType: "audio/wav", buffer: tarareo() });
        await pagina.locator(".ia-rollo").waitFor({ timeout: 90_000 });
        // El cabezal sobre la séptima nota, como al escucharla.
        await pagina.locator(".ia-rollo-pista").evaluate((p) => {
            const n = p.querySelectorAll(".ia-nota-rollo")[6];
            n.setAttribute("data-sonando", "");
            p.setAttribute("data-sonando", "");
            p.style.setProperty("--avance", String((n.offsetLeft + n.offsetWidth * 0.4) / p.clientWidth));
        });
    },
};

/** Lo que sale en la tarjeta: de la voz y el tarareo, el resultado; del lápiz, el caso entero. */
const ZONA = { voz: ".ia-resultado", lapiz: ".ia-caso", tararea: ".ia-resultado" };

const slugs = process.argv.slice(2);
if (!slugs.length || slugs.some((s) => !CASOS[s])) {
    console.error(`Uso: capturas-ia.mjs <${Object.keys(CASOS).join("|")}>…`);
    process.exit(1);
}

const navegador = await chromium.launch();
try {
    for (const slug of slugs) {
        // Un alto bajo achica el lienzo (68svh): así el caso entero cabe en 16:9.
        const pagina = await navegador.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2, serviceWorkers: "block", reducedMotion: "reduce" });
        await pagina.goto(`${BASE}/ia/${slug}`, { waitUntil: "networkidle" });
        await pagina.addStyleTag({ content: ".frente, #nb, canvas:not(.ia-lienzo) { display: none !important; }" });
        await CASOS[slug](pagina);
        await pagina.mouse.move(0, 0);
        await pagina.evaluate(() => (document.activeElement instanceof HTMLElement) && document.activeElement.blur());
        await pagina.waitForTimeout(400);
        // El caso, agrandado hasta 16:9 con el fondo de la página alrededor.
        // boundingBox mide desde la ventana; la captura de página entera, desde el inicio de la página.
        const caja = await pagina.locator(ZONA[slug]).boundingBox();
        caja.y += await pagina.evaluate(() => scrollY);
        const margen = 28;
        let w = caja.width + 2 * margen, h = caja.height + 2 * margen;
        if (w / h > 16 / 9) h = (w * 9) / 16; else w = (h * 16) / 9;
        const clip = { x: caja.x + caja.width / 2 - w / 2, y: caja.y + caja.height / 2 - h / 2, width: w, height: h };
        const png = await pagina.screenshot({ clip, fullPage: true });
        await pagina.close();
        for (const [ancho, sufijo] of [[1280, ""], [960, "-960"], [640, "-640"]]) {
            const info = await sharp(png)
                .resize({ width: ancho, height: Math.round((ancho * 9) / 16), fit: "cover" })
                .avif({ quality: 55, effort: 6 })
                .toFile(`${DESTINO}${slug}${sufijo}.avif`);
            console.log(`${slug}${sufijo}.avif`, `${info.width}×${info.height}`, `${Math.round(info.size / 1024)} KB`);
        }
    }
} finally {
    await navegador.close();
}
