// Saca las capturas de «Herramientas» que muestra la sección «Proyectos», en los mismos tamaños que las demás.
// Hay que rehacerlas cuando cambia el diseño, con un sufijo nuevo para que ningún caché sirva las anteriores.
//   node scripts/capturas-herramientas.mjs <sufijo> [https://sitio] [carpeta de salida]
import { createRequire } from "node:module"; import { mkdirSync } from "node:fs"; import { join, resolve } from "node:path";
const pide = createRequire(join(process.cwd(), "package.json")), { chromium } = pide("playwright"), sharp = pide("sharp");
const [sufijo, sitio = "https://devnico.cl", carpeta = "public/images/projects/viva"] = process.argv.slice(2), salida = resolve(carpeta);
if (!sufijo) throw new Error("Falta el sufijo"); mkdirSync(salida, { recursive: true });
/** Cada pantalla en uso, no vacía: `usar` la deja como la vería alguien que ya partió. */
const VISTAS = [
    { v: "catalogo", ruta: "/herramientas" },
    { v: "qr", ruta: "/herramientas/qr", usar: async (p) => { const t = p.getByRole("main").getByRole("textbox").first(); if (await t.isVisible()) await t.fill("https://devnico.cl"); } },
    { v: "claves", ruta: "/herramientas/claves" },
];
const TIPOS = [{ nombre: "escritorio", ancho: 1440, alto: 900, base: 1440, anchos: [800, 1440] }, { nombre: "celular", ancho: 390, alto: 844, base: 560, anchos: [200, 400] }];
const nav = await chromium.launch({ channel: "chrome" });
await Promise.all(TIPOS.flatMap((t) => VISTAS.map(async ({ v, ruta, usar }) => {
    const movil = t.nombre === "celular", c = await nav.newContext({ viewport: { width: t.ancho, height: t.alto }, deviceScaleFactor: 2, isMobile: movil, hasTouch: movil, locale: "es-CL", colorScheme: "dark", reducedMotion: "reduce" });
    // Sin adornos de temporada (la captura dura todo el año) y sin contar la visita.
    await c.addInitScript(() => { localStorage.setItem("devnico:no-contar", "1"); });
    const p = await c.newPage(), r = await p.goto(`${sitio}${ruta}`, { waitUntil: "load" }); if (!r.ok()) throw new Error(`${ruta}: ${r.status()}`);
    await p.evaluate(() => { delete document.documentElement.dataset.temporada; return document.fonts.ready; }); await p.waitForTimeout(1500); await usar?.(p); await p.waitForTimeout(1500); await p.evaluate(() => { document.activeElement?.blur(); scrollTo(0, 0); });
    const foto = await p.screenshot(), destino = join(salida, `py-herramientas-${sufijo}-${v}-${t.nombre}`);
    await sharp(foto).resize(t.base).jpeg({ quality: 82, mozjpeg: true }).toFile(`${destino}.jpg`);
    for (const w of t.anchos) await sharp(foto).resize(w).webp({ quality: 80, effort: 6 }).toFile(`${destino}-${w}.webp`);
    await c.close();
})));
await nav.close();
