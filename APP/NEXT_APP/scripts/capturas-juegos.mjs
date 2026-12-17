#!/usr/bin/env node
/**
 * Capturas de los juegos propios para sus tarjetas (/juegos, la portada) y su JSON-LD: abre la página del juego en el
 * servidor local con una posición fija ya guardada, captura el área del juego y escribe public/juegos/<slug>.avif
 * (1280 × 720) y sus versiones de 960 y 640 px.
 *
 *   node scripts/capturas-juegos.mjs gato [cuatro-en-linea ajedrez]
 *   BASE=http://127.0.0.1:3000 (por omisión: el servidor de prod-local.sh)
 */
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("@playwright/test");
const sharp = require("sharp");

const BASE = process.env.BASE ?? "http://127.0.0.1:3000";
const DESTINO = fileURLToPath(new URL("../public/juegos/", import.meta.url));

/** La partida que se guarda antes de abrir cada juego: una posición a media partida, con la persona por jugar. */
const POSICIONES = {
    gato: {
        clave: "juegos:gato:partida",
        valor: { v: 1, partida: { modo: "clasico", nivel: "medio", primero: "X", jugadas: [4, 0, 2, 6] }, ajustes: { modo: "clasico", nivel: "medio", empieza: "persona" } },
    },
    "cuatro-en-linea": {
        clave: "juegos:cuatro-en-linea:partida",
        valor: { v: 1, partida: { nivel: "medio", empieza: 0, jugadas: [3, 3, 2, 4, 4, 2, 5, 3] }, ajustes: { nivel: "medio", empieza: "persona" } },
    },
    // Una italiana tranquila; con la partida a medias el motor arranca solo, y la captura muestra la flecha de la pista.
    ajedrez: {
        // El panel con la lista de jugadas es más alto que el tablero: a 1280 px el área no cabe en 16:9.
        ventana: { width: 1600, height: 1000 },
        clave: "juegos:ajedrez:partida",
        valor: {
            v: 1,
            partida: { nivel: "aficionado", color: "w", jugadas: ["e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "f8c5", "c2c3", "g8f6", "d2d3", "d7d6", "e1g1", "e8g8", "b1d2", "a7a6"] },
            ajustes: { nivel: "aficionado", empieza: "persona" },
        },
        antes: async (pagina) => {
            await pagina.locator(".pt-estado", { hasText: "Te toca" }).waitFor({ timeout: 20_000 });
            await pagina.getByRole("button", { name: "Pista" }).click();
            await pagina.locator(".aj-flecha").waitFor({ timeout: 5000 });
            await pagina.mouse.move(0, 0);
            await pagina.evaluate(() => (document.activeElement instanceof HTMLElement) && document.activeElement.blur());
        },
    },
};

const slugs = process.argv.slice(2);
if (!slugs.length || slugs.some((s) => !POSICIONES[s])) {
    console.error(`Uso: capturas-juegos.mjs <${Object.keys(POSICIONES).join("|")}>…`);
    process.exit(1);
}

const navegador = await chromium.launch();
try {
    for (const slug of slugs) {
        const { clave, valor, antes, ventana } = POSICIONES[slug];
        const pagina = await navegador.newPage({ viewport: ventana ?? { width: 1280, height: 900 }, deviceScaleFactor: 2, serviceWorkers: "block", reducedMotion: "reduce" });
        await pagina.addInitScript(([k, v]) => localStorage.setItem(k, v), [clave, JSON.stringify(valor)]);
        await pagina.goto(`${BASE}/juegos/${slug}`, { waitUntil: "networkidle" });
        // Sin las luces ni las partículas del fondo: la tarjeta muestra el juego.
        await pagina.addStyleTag({ content: ".frente, canvas { display: none !important; } .jg-cab > .ancho { visibility: hidden; }" });
        await pagina.locator(".pt").waitFor();
        await antes?.(pagina);
        await pagina.waitForTimeout(400);
        // El área del juego, agrandada hasta 16:9 con el fondo de la página alrededor (sin recortar el tablero ni el panel).
        const caja = await pagina.locator(".jg-escena").boundingBox();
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
