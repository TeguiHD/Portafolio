#!/usr/bin/env node
/**
 * Capturas de los casos de IA para sus tarjetas (/ia) y su JSON-LD: abre la página del caso en el servidor local, lo usa
 * de verdad y escribe public/ia/<slug>.avif (1280 × 720) y sus versiones de 960 y 640 px.
 * - voz: transcribe tests/fixtures/voz-esopo-161.ogg, una fábula leída para LibriVox (dominio público).
 * - lapiz: escribe «hola» en la pantalla y lo lee el Worker de producción (infra/ia-lapiz): el servidor local no lo tiene,
 *   así que el pedido se reenvía a devnico.cl con su origen. Gasta una lectura.
 *
 * - tararea: pasa a notas «Estrellita» tarareada por un sintetizador (tests/e2e/tararea-utils.ts).
 * - relieve: la foto de ejemplo (public/ia/relieve-ejemplo.jpg, CC0) partida en dos: a la izquierda en 3D, a la derecha su
 *   mapa de profundidad.
 * - recorta: la misma foto, con el bus sacado de su lugar y corrido.
 * - cuenta: la autopista de ejemplo a mitad de camino, con lo que ya cruzó.
 * - boleta: la boleta de ejemplo (inventada) con sus renglones marcados y, al lado, su tabla.
 * - titere: el zorro en medio de su muestra.
 * - subraya: el Código del Trabajo de ejemplo y la pregunta por los sábados, con su frase marcada en la hoja.
 * - traduce: el ejemplo del arriendo, con lo que el glosario le cambió.
 * - trino: el chuncho de ejemplo reconocido, con su espectrograma.
 * - colorea: la Biblioteca Nacional coloreada por la red, mitad antes y mitad después.
 * - sin-manos: «hola» escrito con el tablero de letras (sin cámara: se toca con el puntero).
 * - oido: el aviso del timbre de ejemplo.
 * - subtitula: la fábula de ejemplo, a medida que se lee.
 * - limpia: la lectura con gente conversando atrás, antes y después.
 * - encuentra: las fotos de ejemplo con la búsqueda «un perro».
 *
 *   node scripts/capturas-ia.mjs voz [lapiz relieve tararea recorta titere]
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
    relieve: async (pagina) => {
        await pagina.getByRole("button", { name: "Probar con una foto de ejemplo" }).click();
        const lienzo = pagina.locator("canvas.ia-relieve-lienzo");
        await lienzo.waitFor({ timeout: 150_000 });
        // El puntero arriba a la derecha: la vista gira un poco, como al moverlo.
        const caja = await lienzo.boundingBox();
        await pagina.mouse.move(caja.x + caja.width * 0.85, caja.y + caja.height * 0.3, { steps: 8 });
        await pagina.waitForTimeout(1200);
        const foto = await lienzo.screenshot();
        await pagina.mouse.move(0, 0);
        await pagina.getByRole("button", { name: "Profundidad", exact: true }).click();
        await pagina.waitForTimeout(800);
        const mapa = await lienzo.screenshot();
        const { width: w, height: h } = await sharp(foto).metadata();
        const corte = Math.round(w * 0.56);
        const derecha = await sharp(mapa).extract({ left: corte, top: 0, width: w - corte, height: h }).toBuffer();
        const raya = await sharp({ create: { width: 3, height: h, channels: 4, background: "#ffffffd9" } }).png().toBuffer();
        return sharp(foto).composite([{ input: derecha, left: corte, top: 0 }, { input: raya, left: corte - 1, top: 0 }]).png().toBuffer();
    },
    recorta: async (pagina) => {
        await pagina.getByRole("button", { name: "Probar con una foto de ejemplo" }).click();
        const caja = pagina.locator(".ia-recorta-caja[data-listo]"), asa = pagina.locator(".ia-recorta-asa");
        await caja.waitFor({ timeout: 150_000 });
        const b = await caja.boundingBox();
        await caja.locator("canvas").click({ position: { x: b.width * 0.6, y: b.height * 0.72 } });
        await asa.waitFor({ timeout: 30_000 });
        await pagina.getByRole("group", { name: "Mover el recorte" }).getByRole("button", { name: "Mover a la derecha" }).click();
        await pagina.getByRole("group", { name: "Mover el recorte" }).getByRole("button", { name: "Mover hacia arriba" }).click();
        await pagina.waitForTimeout(1500);
        return caja.locator("canvas").screenshot();
    },
    boleta: async (pagina) => {
        await pagina.getByRole("button", { name: "Probar con una boleta de ejemplo" }).click();
        await pagina.locator(".bo-revision").waitFor({ timeout: 150_000 });
        // La tarjeta es ancha y la boleta, alta: se muestra la mitad de arriba de las dos, con una línea del detalle señalada.
        await pagina.addStyleTag({ content: ".bo-foto { position: relative !important; top: 0 !important; width: 100% !important; max-height: none !important; }" });
        await pagina.locator(".bo-detalle li").nth(2).hover();
        await pagina.waitForTimeout(600);
        const caja = await pagina.locator(".bo-mesa").boundingBox();
        caja.y += await pagina.evaluate(() => scrollY);
        return pagina.screenshot({ clip: { x: caja.x - 16, y: caja.y + 40, width: caja.width + 32, height: ((caja.width + 32) * 9) / 16 }, fullPage: true });
    },
    cuenta: async (pagina) => {
        await pagina.getByRole("button", { name: "Probar con una autopista" }).click();
        await pagina.locator('.ia-cuenta[data-estado="contando"]').waitFor({ timeout: 90_000 });
        await pagina.waitForFunction(() => document.querySelector(".cu-escena video").currentTime > 14.6, undefined, { timeout: 90_000 });
        return pagina.locator(".cu-escena").screenshot();
    },
    trino: async (pagina) => {
        await pagina.getByRole("button", { name: "un chuncho" }).click();
        await pagina.locator(".tr-veredicto").waitFor({ timeout: 150_000 });
    },
    colorea: async (pagina) => {
        await pagina.getByRole("button", { name: "la Biblioteca Nacional" }).click();
        // Mientras baja el modelo tampoco hay data-pintando: el final lo marca el botón de bajar.
        const bajar = pagina.getByRole("button", { name: "Bajar la foto" });
        for (let i = 0; i < 300 && !(await bajar.isEnabled()); i++) await pagina.waitForTimeout(500);
        await pagina.getByRole("slider", { name: "Comparar con la original" }).fill("50");
        await pagina.waitForTimeout(400);
    },
    "sin-manos": async (pagina) => {
        await pagina.getByRole("radio", { name: "Letras" }).check();
        for (const l of ["h", "o", "l", "a"]) await pagina.locator(`.sm-tecla[data-tecla="l-${l}"]`).click();
    },
    oido: async (pagina) => {
        await pagina.getByRole("button", { name: "Probar con un timbre" }).click();
        await pagina.locator(".oi-aviso[data-hay]").waitFor({ timeout: 90_000 });
    },
    "letra-chica": async (pagina) => {
        await pagina.getByRole("button", { name: "Probar con uno inventado" }).click();
        await pagina.locator(".lc-grupo mark").first().waitFor({ timeout: 60_000 });
        await pagina.evaluate(() => document.querySelectorAll(".lc .ia-acciones, .lc .ia-estado, .lc-pegar, .lc-cabeza fieldset").forEach((e) => e.remove()));
    },
    angulo: async (pagina) => {
        await pagina.getByRole("button", { name: "Probar con unas sentadillas" }).click();
        await pagina.locator('.ia-angulo[data-estado="fin"]').waitFor({ timeout: 120_000 });
        await pagina.getByRole("slider", { name: "Recorrer lo medido" }).fill("5.4");
        await pagina.waitForTimeout(800);
    },
    subraya: async (pagina) => {
        await pagina.getByRole("button", { name: "Probar con el Código del Trabajo" }).click();
        await pagina.getByRole("button", { name: "¿El sábado cuenta como día de vacaciones?" }).click({ timeout: 180_000 });
        await pagina.locator(".su-papel span").first().waitFor({ timeout: 60_000 });
    },
    traduce: async (pagina) => {
        await pagina.getByRole("button", { name: "Probar con un ejemplo" }).click();
        await pagina.getByRole("button", { name: "Copiar", exact: true }).waitFor({ timeout: 120_000 });
    },
    subtitula: async (pagina) => {
        await pagina.getByRole("button", { name: "Probar con una fábula" }).click();
        for (let i = 0; i < 2; i++) await pagina.getByRole("button", { name: "Letra más grande" }).click();
        // Con la frase completa, y mientras todavía escucha.
        await pagina.waitForFunction(() => /generosamente te ayuda/.test(document.querySelector(".st-hoja")?.textContent ?? ""), null, { timeout: 120_000, polling: 50 });
    },
    limpia: async (pagina) => {
        await pagina.getByRole("button", { name: /^Probar con una lectura/ }).click();
        await pagina.locator(".li-par").waitFor({ timeout: 240_000 });
    },
    encuentra: async (pagina) => {
        await pagina.getByRole("button", { name: /fotos de ejemplo$/ }).click();
        await pagina.getByRole("searchbox").fill("un perro");
        // El botón se habilita cuando ya miró las fotos: el clic espera hasta entonces.
        await pagina.getByRole("button", { name: "Buscar", exact: true }).click({ timeout: 240_000 });
        await pagina.locator(".en-grilla li").first().waitFor({ timeout: 60_000 });
        await pagina.waitForTimeout(1500);
    },
    titere: async (pagina) => {
        await pagina.emulateMedia({ reducedMotion: "no-preference" });
        await pagina.locator(".ia-titere-escenario[data-vivo]").waitFor({ timeout: 20_000 });
        await pagina.getByRole("button", { name: "Ver una muestra" }).click();
        await pagina.waitForTimeout(9100);
        return pagina.locator(".ia-titere-escenario").screenshot();
    },
};

/** Lo que sale en la tarjeta: de la voz y el tarareo, el resultado; del lápiz, el caso entero. */
const ZONA = { "letra-chica": ".ia-caso", angulo: ".cu-mesa", subraya: ".ia-caso", traduce: ".ia-caso", voz: ".ia-resultado", lapiz: ".ia-caso", tararea: ".ia-resultado", trino: ".ia-caso", colorea: ".co-mesa", "sin-manos": ".ia-caso", oido: ".ia-caso", limpia: ".ia-caso", subtitula: ".ia-caso", encuentra: ".ia-caso" };

/** La imagen, recortada a 16:9, en 1280, 960 y 640 px. */
async function escribir(slug, png) {
    for (const [ancho, sufijo] of [[1280, ""], [960, "-960"], [640, "-640"]]) {
        const info = await sharp(png)
            .resize({ width: ancho, height: Math.round((ancho * 9) / 16), fit: "cover" })
            .avif({ quality: 55, effort: 6 })
            .toFile(`${DESTINO}${slug}${sufijo}.avif`);
        console.log(`${slug}${sufijo}.avif`, `${info.width}×${info.height}`, `${Math.round(info.size / 1024)} KB`);
    }
}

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
        await pagina.addStyleTag({ content: ".frente, #nb, canvas:not(.ia-lienzo, .ia-relieve-lienzo, .ia-caso canvas) { display: none !important; }" });
        // Un caso puede armar su propia imagen (relieve); los demás se capturan en su zona.
        const propia = await CASOS[slug](pagina);
        if (propia) {
            await pagina.close();
            await escribir(slug, propia);
            continue;
        }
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
        let clip = { x: caja.x + caja.width / 2 - w / 2, y: caja.y + caja.height / 2 - h / 2, width: w, height: h };
        // Un caso más alto que 16:9 no cabe a lo ancho de la página: se toma su parte de arriba, que es donde está el resultado.
        const anchoPagina = await pagina.evaluate(() => document.documentElement.clientWidth);
        if (w > anchoPagina) clip = { x: 0, y: caja.y - margen, width: anchoPagina, height: (anchoPagina * 9) / 16 };
        const png = await pagina.screenshot({ clip, fullPage: true });
        await pagina.close();
        await escribir(slug, png);
    }
} finally {
    await navegador.close();
}
