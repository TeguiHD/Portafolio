/**
 * Arma lo que muestra /investigacion/bofedal: la tira con un cuadro por año, las series, el CSV y la figura chica.
 * Uso: node scripts/estudio-bofedal/armar.mjs <carpeta con entrega/ y salida/publicable/>
 * cuadros.u8 trae 39 años (1988 a 2026) de 40 × 40 cuadros de 30 m, un byte cada uno: 0 sin dato, 1 agua, de 2 a 255 el NDVI entre -0,10 y 0,70.
 */
import { readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const origen = process.argv[2], N = 40, INICIO = 1988, ANIOS = 39, CORTE = 0.25, DESTINO = "public/investigacion/bofedal";
const u8 = readFileSync(`${origen}/entrega/cuadros.u8`); if (u8.length !== ANIOS * N * N) throw new Error("cuadros.u8");
const tabla = (f) => { const [cab, ...filas] = readFileSync(`${origen}/salida/publicable/${f}`, "utf8").trim().split(/\r?\n/).map((l) => l.split(",")); return new Map(filas.map((r) => [Number(r[0]), Object.fromEntries(cab.map((c, i) => [c, r[i] === "" || r[i] === undefined ? null : Number(r[i])]))])); };
const verde = tabla("verde_lagunillas.csv"), serie = tabla("serie_anual.csv"), napa = tabla("napa_anual.csv"), riego = tabla("riego.csv");

// Arena donde no hay plantas, verde donde el satélite cuenta vegetación, celeste el agua y gris lo que las nubes no dejaron ver.
const mezcla = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * Math.max(0, Math.min(1, t))));
const color = (b) => { if (b === 0) return [201, 200, 196]; if (b === 1) return [107, 163, 204]; const v = ((b - 2) / 253) * 0.8 - 0.1; return v < CORTE ? mezcla([231, 217, 189], [205, 200, 152], (v - 0.08) / 0.17) : mezcla([124, 158, 66], [22, 92, 44], (v - CORTE) / 0.28); };
const cuadro = (k) => { const px = Buffer.alloc(N * N * 3); for (let i = 0; i < N * N; i++) px.set(color(u8[k * N * N + i]), i * 3); return px; };
const contados = (k) => { let n = 0; for (let i = 0; i < N * N; i++) { const b = u8[k * N * N + i]; if (b > 1 && ((b - 2) / 253) * 0.8 - 0.1 >= CORTE - 0.0016) n++; } return n * 0.09; };

const tira = Buffer.alloc(ANIOS * N * N * 3);
for (let k = 0; k < ANIOS; k++) { const c = cuadro(k); for (let y = 0; y < N; y++) c.copy(tira, (y * ANIOS * N + k * N) * 3, y * N * 3, (y + 1) * N * 3); }
const f = await sharp(tira, { raw: { width: ANIOS * N, height: N, channels: 3 } }).webp({ lossless: true, effort: 6 }).toFile(`${DESTINO}/anios.webp`); console.log("anios.webp", f.size);

const r1 = (v) => (v === null || v === undefined ? null : Math.round(v * 10) / 10), r2 = (v) => (v === null || v === undefined ? null : Math.round(v * 100) / 100);
const filas = [];
for (let a = INICIO; a < INICIO + ANIOS; a++) {
    const v = verde.get(a), n = napa.get(a);
    if (v && Math.abs(contados(a - INICIO) - v.verde_ha) > 0.2) throw new Error(`${a}: la imagen cuenta ${contados(a - INICIO)} ha y la tabla ${v.verde_ha}`);
    filas.push({ anio: a, verde: r1(v?.verde_ha), min: r1(v?.ic_bajo), max: r1(v?.ic_alto), agua: r1(n?.["LA-03"]), riego: a < 1995 ? null : r1(riego.get(a)?.riego_l_s) });
}
const SITIOS = [["Lagunillas", "lagunillas_G"], ["Huasco", "huasco"], ["Isluga", "isluga"], ["Cariquima", "cariquima"], ["Caquena", "caquena"], ["Parinacota", "parinacota"], ["Guallatire", "guallatire"]];
const anios = [...serie.keys()].filter((a) => a >= INICIO), sitios = SITIOS.map(([nombre, c]) => ({ nombre, serie: anios.map((a) => r2(serie.get(a)[c])) }));
writeFileSync("src/modules/investigacion/bofedal/datos.json", `${JSON.stringify({ filas, sitios }).replaceAll("},{", "},\n{")}\n`);
const csv = [["anio", "verde_ha", "verde_min_ha", "verde_max_ha", "agua_pozo_LA03_m", "riego_l_s", ...SITIOS.map(([n]) => `relativo_${n.toLowerCase()}`)], ...filas.map((x) => { const s = serie.get(x.anio); return [x.anio, r2(verde.get(x.anio)?.verde_ha), r2(verde.get(x.anio)?.ic_bajo), r2(verde.get(x.anio)?.ic_alto), r2(napa.get(x.anio)?.["LA-03"]), x.riego, ...SITIOS.map(([, c]) => s?.[c] ?? null)]; })];
writeFileSync("public/investigacion/bofedal.csv", `${csv.map((l) => l.map((v) => v ?? "").join(",")).join("\n")}\n`);

// La figura chica: 2000, 2005 y 2025.
const L = 316, trio = await Promise.all([2000, 2005, 2025].map((a) => sharp(cuadro(a - INICIO), { raw: { width: N, height: N, channels: 3 } }).resize(L, L, { kernel: "nearest" }).png().toBuffer()));
const chica = await sharp({ create: { width: 960, height: L, channels: 4, background: "#0000" } }).composite(trio.map((input, i) => ({ input, left: i * (L + 6), top: 0 }))).png().toBuffer();
await sharp(chica).webp({ lossless: true }).toFile(`${DESTINO}/chica.webp`); await sharp(chica).png({ palette: true }).toFile("scripts/assets/tarjetas/bofedal.png");
console.log(filas.filter((x) => [1991, 2000, 2001, 2005, 2015, 2026].includes(x.anio)));
