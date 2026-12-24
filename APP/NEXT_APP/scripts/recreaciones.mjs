// Saca las pantallas de scripts/recreaciones/otec.html en los mismos tamaños que las capturas de los demás proyectos.
//   node scripts/recreaciones.mjs [carpeta de salida]
import { createRequire } from "node:module"; import { mkdirSync } from "node:fs"; import { join, resolve } from "node:path"; import { pathToFileURL } from "node:url";
const pide = createRequire(join(process.cwd(), "package.json")), { chromium } = pide("playwright"), sharp = pide("sharp");
const salida = resolve(process.argv[2] ?? "public/images/projects/viva"), pagina = pathToFileURL(resolve("scripts/recreaciones/otec.html")).href; mkdirSync(salida, { recursive: true });
const TIPOS = [{ sufijo: "", nombre: "escritorio", ancho: 1440, alto: 900, base: 1440, anchos: [800, 1440] }, { sufijo: "-f", nombre: "celular", ancho: 390, alto: 844, base: 560, anchos: [200, 400] }];
const nav = await chromium.launch({ channel: "chrome" });
await Promise.all(["cursos", "aula", "certificados"].flatMap((v) => TIPOS.map(async (t) => {
    const p = await nav.newPage({ viewport: { width: t.ancho, height: t.alto }, deviceScaleFactor: 2 });
    await p.goto(`${pagina}#${v}${t.sufijo}`); await p.evaluate(() => document.fonts.ready);
    const foto = await p.screenshot(), ruta = join(salida, `py-otec-${v}-${t.nombre}`);
    await sharp(foto).resize(t.base).jpeg({ quality: 82, mozjpeg: true }).toFile(`${ruta}.jpg`);
    for (const w of t.anchos) await sharp(foto).resize(w).webp({ quality: 80, effort: 6 }).toFile(`${ruta}-${w}.webp`);
    await p.close();
})));
await nav.close();
