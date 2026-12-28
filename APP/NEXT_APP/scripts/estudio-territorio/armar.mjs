/**
 * Arma las imágenes de /investigacion/territorio: las fotos de Sentinel-2 en AVIF y, por cada par de años, la mancha de lo que cambió.
 * Uso: node scripts/estudio-territorio/armar.mjs <carpeta con cambio/ y fotos/> [figura: no rehace las fotos]
 * Cada mapa trae 512 × 512 cuadros de 20 m en un byte: 200 × (1 − coseno) entre los números que AlphaEarth le da al mismo cuadro en dos años,
 * promediado con sus vecinos. Sobre 22 (0,11) se marca: el corte se eligió en otros lugares, antes de mirar estos.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { brotliDecompressSync } from "node:zlib";
import sharp from "sharp";

const [origen, modo] = process.argv.slice(2), soloFigura = modo === "figura", DESTINO = "public/investigacion/territorio/", N = 512, CORTE = 22, HA = 0.04;
const LUGARES = { aculeo: [[2017, 2019], [2022, 2024]], "santa-juana": [[2022, 2023]], penuelas: [[2023, 2024]], pudahuel: [[2017, 2024]], desierto: [[2017, 2024]] };
// Las fotos de satélite salen oscuras: se aclaran solo para verlas. La medición no usa las fotos.
const LUZ = { aculeo: 1.45, "aculeo-2024": 1.9, "santa-juana": 1.55, penuelas: 1.5, pudahuel: 1.12 };
mkdirSync(DESTINO, { recursive: true });
const medidas = {};
for (const [lugar, pares] of Object.entries(LUGARES)) {
    for (const anio of soloFigura ? [] : new Set(pares.flat())) {
        const f = await sharp(`${origen}/fotos/${lugar}_${anio}_tci.png`).modulate({ brightness: LUZ[`${lugar}-${anio}`] ?? LUZ[lugar] ?? 1 }).avif({ quality: 46, effort: 4 }).toFile(`${DESTINO}${lugar}-${anio}.avif`);
        console.log(`${lugar}-${anio}.avif`, `${Math.round(f.size / 1024)} KB`);
    }
    for (const [a, b] of pares) {
        const m = brotliDecompressSync(readFileSync(`${origen}/cambio/${lugar}-${a}-${b}.u8.br`)); if (m.length !== N * N) throw new Error(lugar);
        const px = Buffer.alloc(N * N * 4); let n = 0;
        for (let i = 0; i < m.length; i++) if (m[i] > CORTE) { n++; px.set([255, 255, 255, 255], i * 4); }
        const f = await sharp(px, { raw: { width: N, height: N, channels: 4 } }).webp({ lossless: true, effort: 6 }).toFile(`${DESTINO}${lugar}-${a}-${b}.webp`);
        medidas[`${lugar}-${a}-${b}`] = { pct: +((100 * n) / m.length).toFixed(1), ha: Math.round(n * HA) };
        console.log(`${lugar}-${a}-${b}.webp`, `${Math.round(f.size / 1024)} KB`, medidas[`${lugar}-${a}-${b}`]);
    }
}
// La figura chica: la laguna seca y, al lado, la misma vista con el agua que volvió marcada.
const L = 478, vista = { left: 540, top: 560, width: 464, height: 464 };
const trozo = async (anio) => sharp(`${origen}/fotos/aculeo_${anio}_tci.png`).extract(vista).modulate({ brightness: anio === 2024 ? 2.6 : 1.45 }).resize(L, L).toBuffer();
const tapa = await sharp(`${DESTINO}aculeo-2022-2024.webp`).resize(1024, 1024, { kernel: "nearest" }).extractChannel(3).toBuffer();
const alfa = await sharp(await sharp(tapa).extract(vista).toBuffer()).resize(L, L, { kernel: "nearest" }).linear(0.58, 0).toBuffer();
const tinta = await sharp({ create: { width: L, height: L, channels: 3, background: "#ff2e88" } }).joinChannel(alfa).png().toBuffer();
const chica = await sharp({ create: { width: 960, height: L, channels: 3, background: "#fff" } }).composite([{ input: await trozo(2022), left: 0, top: 0 }, { input: await trozo(2024), left: 482, top: 0 }, { input: tinta, left: 482, top: 0 }]).png().toBuffer();
await sharp(chica).avif({ quality: 50, effort: 4 }).toFile(`${DESTINO}chica.avif`);
await sharp(chica).png({ palette: true }).toFile("scripts/assets/tarjetas/territorio.png");
writeFileSync("src/modules/investigacion/territorio/medidas.json", `${JSON.stringify(medidas, null, 1)}\n`);
