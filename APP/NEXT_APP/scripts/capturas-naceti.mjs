// Saca las capturas de naceti.cl que muestra la sección «Proyectos», en los mismos tamaños que las demás. Solo páginas públicas.
// La portada cambia sola con la primera publicación del blog: al rehacerlas, usa un sufijo nuevo para que ningún caché sirva las anteriores.
//   node scripts/capturas-naceti.mjs [carpeta de salida] [sufijo]
import { createRequire } from "node:module"; import { mkdirSync } from "node:fs"; import { join, resolve } from "node:path";
const pide = createRequire(join(process.cwd(), "package.json")), { chromium } = pide("playwright"), sharp = pide("sharp");
const salida = resolve(process.argv[2] ?? "public/images/projects/viva"), sufijo = process.argv[3] ? `${process.argv[3]}-` : ""; mkdirSync(salida, { recursive: true });
const VISTAS = [["organizaciones", "/organizaciones"], ["portada", "/"], ["contacto", "/contacto"]];
const TIPOS = [{ nombre: "escritorio", ancho: 1440, alto: 900, base: 1440, anchos: [800, 1440] }, { nombre: "celular", ancho: 390, alto: 844, base: 560, anchos: [200, 400] }];
const nav = await chromium.launch({ channel: "chrome" });
for (const t of TIPOS) await Promise.all(VISTAS.map(async ([v, ruta]) => {
    const movil = t.nombre === "celular", c = await nav.newContext({ viewport: { width: t.ancho, height: t.alto }, deviceScaleFactor: 2, isMobile: movil, hasTouch: movil, locale: "es-CL" }), p = await c.newPage();
    await p.goto(`https://naceti.cl${ruta}`, { waitUntil: "load" }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(2500);
    await p.mouse.move(2, 450);
    const foto = await p.screenshot(), destino = join(salida, `py-naceti-${sufijo}${v}-${t.nombre}`);
    await sharp(foto).resize(t.base).jpeg({ quality: 82, mozjpeg: true }).toFile(`${destino}.jpg`);
    for (const w of t.anchos) await sharp(foto).resize(w).webp({ quality: 80, effort: 6 }).toFile(`${destino}-${w}.webp`);
    await c.close();
}));
await nav.close();
