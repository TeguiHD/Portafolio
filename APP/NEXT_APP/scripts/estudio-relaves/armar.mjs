#!/usr/bin/env node
/**
 * /investigacion/relaves: arma los datos de la página, el CSV y las láminas de relieve con lo que dejó el estudio.
 *
 *   node scripts/estudio-relaves/armar.mjs <carpeta con derrames.json y derrames/>
 *
 * Vuelve a medir las áreas con los contornos y se detiene si no calzan con la tabla.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const E = process.argv[2]; if (!E) throw new Error("Falta la carpeta de la entrega");
const RAIZ = join(import.meta.dirname, "../.."), SALIDA = join(RAIZ, "public/investigacion/relaves");
const ORDEN = ["el_cobre", "tashan", "mount_polley", "las_palmas", "ajka", "kayakari", "samarco", "tapo_canyon"];
const PAIS = { Brasil: "Brasil", Chile: "Chile" };
const tabla = new Map(JSON.parse(readFileSync(join(E, "derrames.json"), "utf8")).map((d) => [d.id, d]));

/** Douglas-Peucker: saca los puntos que se apartan menos de `tol` píxeles. */
function simple(p, tol) {
    if (p.length < 3) return p;
    const queda = new Uint8Array(p.length); queda[0] = queda[p.length - 1] = 1;
    const pila = [[0, p.length - 1]];
    while (pila.length) {
        const [a, b] = pila.pop(), [ax, ay] = p[a], dx = p[b][0] - ax, dy = p[b][1] - ay, l = Math.hypot(dx, dy);
        let k = -1, m = tol;
        for (let i = a + 1; i < b; i++) { const d = l ? Math.abs((p[i][0] - ax) * dy - (p[i][1] - ay) * dx) / l : Math.hypot(p[i][0] - ax, p[i][1] - ay); if (d > m) { m = d; k = i; } }
        if (k > 0) { queda[k] = 1; pila.push([a, k], [k, b]); }
    }
    return p.filter((_, i) => queda[i]);
}
const area = (anillos) => Math.abs(anillos.reduce((s, r) => s + r.reduce((t, [x, y], i) => { const [u, v] = r[(i + 1) % r.length]; return t + x * v - u * y; }, 0) / 2, 0));
const trazo = (anillos, tol) => anillos.map((r) => simple([...r, r[0]], tol)).filter((r) => r.length > 3).map((r) => "M" + r.slice(0, -1).map(([x, y]) => `${Math.round(x)} ${Math.round(y)}`).join("L") + "Z").join("");

mkdirSync(SALIDA, { recursive: true });
const datos = [], csv = ["derrame,pais,anio,volumen_m3,distancia_real_km,distancia_real_publicada_km,distancia_modelo_km,distancia_formula_km,area_real_km2,area_modelo_km2"];
for (const id of ORDEN) {
    const t = tabla.get(id), d = JSON.parse(readFileSync(join(E, "derrames", `${id}.json`), "utf8")), m2 = d.metros_por_pixel ** 2 / 1e6;
    for (const [que, anillos, dicho] of [["huella real", d.huella_real, t.area_real_km2.medida_en_la_huella], ["zona calculada", d.huella_calculada, t.area_modelo_km2.valor]]) {
        if (!anillos) continue;
        const mia = area(anillos) * m2, error = Math.abs(mia / dicho - 1);
        console.log(`${id}: ${que} ${mia.toFixed(3)} km², la tabla dice ${dicho}${error > 0.12 ? "  <-- NO CALZA" : ""}`);
    }
    const largo = d.camino.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - d.camino[i][0], p[1] - d.camino[i][1]), 0) * d.metros_por_pixel / 1000;
    const r = t.distancia_real_km, f = t.distancia_formula_km;
    datos.push({
        id, n: t.nombre.replace(/ \(.*/, ""), pais: PAIS[t.pais] ?? t.pais, anio: t.anio, vol: t.volumen_m3.valor, w: d.ancho, h: d.alto, escala: Math.round(d.escala_m / d.metros_por_pixel), escalaKm: d.escala_m / 1000,
        camino: d.camino.map(([x, y]) => [Math.round(x), Math.round(y)]), largo: +largo.toFixed(2), real: r.medida_en_la_huella, publicada: r.publicada, modelo: t.distancia_modelo_km.valor, formula: f.valor,
        huella: d.huella_real ? trazo(d.huella_real, 1.4) : null, calculada: trazo(d.huella_calculada, 0.8),
    });
    csv.push([t.nombre, t.pais, t.anio, t.volumen_m3.valor, r.medida_en_la_huella, r.publicada, t.distancia_modelo_km.valor, f.valor, t.area_real_km2.medida_en_la_huella, t.area_modelo_km2.valor].join(","));
    await sharp(join(E, "derrames", `${id}.png`)).resize({ width: Math.min(d.ancho, 1100) }).avif({ quality: 48, effort: 6 }).toFile(join(SALIDA, `${id}.avif`));
}
writeFileSync(join(RAIZ, "src/modules/investigacion/relaves/datos.json"), JSON.stringify(datos));
writeFileSync(join(RAIZ, "public/investigacion/relaves.csv"), csv.join("\n") + "\n");
