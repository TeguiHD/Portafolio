/**
 * Arma lo que muestra /investigacion/incendio: ocho horas de cuatro incendios, como trazos, y el CSV con todas las horas medidas.
 * Uso: node scripts/estudio-incendio/armar.mjs <carpeta con entrega/*.json y datos/casos>
 * Cada celda mide 250 m. Bits: 1 quemado hasta esa hora, 2 se quemó en las 3 horas siguientes, 4 marcado por el modelo, 8 marcado al avanzar igual hacia todos lados, 16 mar.
 */
import { readFileSync, writeFileSync } from "node:fs";
const origen = process.argv[2], lee = (f) => JSON.parse(readFileSync(f, "utf8")), CASOS = ["santa-juana-2023", "tome-2023", "valparaiso-2024", "penco-2026"], HORAS = ["tipica", "peor"];
const MARGEN = 14, centros = lee("src/modules/mapa/datos/centros.json"), filas = lee(`${origen}/datos/casos/goes-filas.json`);

/** El borde de un conjunto de celdas, como un solo trazo que sirve para rellenar y para delinear. */
function borde(esta, w, h) {
    const salen = new Map(), pon = (a, b) => { const k = a.join(); salen.set(k, [...(salen.get(k) ?? []), b]); };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (esta(x, y)) {
        if (!esta(x, y - 1)) pon([x, y], [x + 1, y]); if (!esta(x + 1, y)) pon([x + 1, y], [x + 1, y + 1]);
        if (!esta(x, y + 1)) pon([x + 1, y + 1], [x, y + 1]); if (!esta(x - 1, y)) pon([x, y + 1], [x, y]);
    }
    let d = "";
    for (const [k, l] of salen) while (l.length) {
        const ini = k.split(",").map(Number), pts = [ini]; let p = l.pop();
        while (p.join() !== k) { pts.push(p); const s = salen.get(p.join()); p = s.pop(); }
        const v = pts.filter((q, i) => { const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length]; return !((a[0] === q[0] && q[0] === b[0]) || (a[1] === q[1] && q[1] === b[1])); });
        d += `M${v[0].join(" ")}` + v.slice(1).map((q, i) => (q[0] === v[i][0] ? `v${q[1] - v[i][1]}` : `h${q[0] - v[i][0]}`)).join("") + "z";
    }
    return d;
}

const escenas = [];
for (const caso of CASOS) for (const hora of HORAS) {
    const e = lee(`${origen}/entrega/${caso}-${hora}.json`), { nx: w, ny: h, lat0, lon0, dlat, dlon } = e.malla, celda = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : parseInt(e.filas[y][x], 32));
    const cuenta = (f) => { let n = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (f(celda(x, y))) n++; return n; };
    // Las cifras se rehacen desde las celdas: si no calzan con las de la medición, algo se dañó en el camino.
    const nuevo = cuenta((c) => c & 2), cien = (n, de) => (de ? (100 * n) / de : null);
    const acierto = { modelo: cien(cuenta((c) => (c & 6) === 6), nuevo), igual: cien(cuenta((c) => (c & 10) === 10), nuevo) }, sobra = { modelo: cien(cuenta((c) => (c & 4) && !(c & 2)), cuenta((c) => c & 4)), igual: cien(cuenta((c) => (c & 8) && !(c & 2)), cuenta((c) => c & 8)) };
    for (const k of ["modelo", "igual"]) { if (Math.abs(acierto[k] - e.aciertos[k]) > 1.5) throw new Error(`${caso} ${hora}: acierto ${k} ${acierto[k]} contra ${e.aciertos[k]}`); if (e.sobra && Math.abs(sobra[k] - e.sobra[k]) > 1.5) throw new Error(`${caso} ${hora}: sobra ${k} ${sobra[k]} contra ${e.sobra[k]}`); }
    // Todas las láminas son cuadradas y se centran en lo que se quemó después y en lo marcado. El mar sale del relieve, que cubre más que la malla recortada.
    const m = lee(`${origen}/datos/casos/${caso}/malla.json`), b = readFileSync(`${origen}/datos/casos/${caso}/relieve.f32`), alto = new Float32Array(b.buffer, b.byteOffset, b.length / 4), cx = Math.round((lon0 - m.lon0) / m.dlon), cy = Math.round((lat0 - m.lat0) / m.dlat);
    const xs = [], ys = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (celda(x, y) & 14) { xs.push(x + cx); ys.push(y + cy); }
    const [x0, x1, y0, y1] = [xs.reduce((a, v) => Math.min(a, v)), xs.reduce((a, v) => Math.max(a, v)), ys.reduce((a, v) => Math.min(a, v)), ys.reduce((a, v) => Math.max(a, v))], lado = Math.min(m.nx, m.ny, Math.max(x1 - x0, y1 - y0) + 1 + 2 * MARGEN);
    const dentro = (a, z, tope) => Math.max(0, Math.min(tope - lado, Math.round((a + z + 1 - lado) / 2))), ox = dentro(x0, x1, m.nx), oy = dentro(y0, y1, m.ny);
    const capa = (bit) => borde((x, y) => x >= 0 && y >= 0 && x < lado && y < lado && (celda(x + ox - cx, y + oy - cy) & bit) !== 0, lado, lado), mar = borde((x, y) => x >= 0 && y >= 0 && x < lado && y < lado && !(alto[(y + oy) * m.nx + x + ox] > 0), lado, lado);
    const lugares = centros.map(([, n, la, lo]) => [n, Math.round((lo - m.lon0) / m.dlon) - ox, Math.round((la - m.lat0) / m.dlat) - oy]).filter(([, x, y]) => x > lado / 40 && y > lado / 20 && x < lado * 0.98 && y < lado * 0.93 && !(y > lado * 0.82 && x < lado * 0.45))
        // Primero las más cercanas al fuego; una que taparía a otra, o a la escala, no se escribe.
        .sort((a, b) => Math.hypot(a[1] - lado / 2, a[2] - lado / 2) - Math.hypot(b[1] - lado / 2, b[2] - lado / 2)).reduce((l, c) => (l.length < 6 && l.every((o) => Math.abs(o[2] - c[2]) > lado / 18 || Math.abs(o[1] - c[1]) > (lado * (12 + 8 * Math.max(o[0].length, c[0].length))) / 340) ? [...l, c] : l), []);
    const local = new Intl.DateTimeFormat("es-CL", { timeZone: "America/Santiago", day: "numeric", month: "long", year: "numeric" }).format(e.desdeUtc * 60_000), reloj = new Intl.DateTimeFormat("es-CL", { timeZone: "America/Santiago", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(e.desdeUtc * 60_000);
    escenas.push({ caso, hora, dia: local, reloj, kmh: e.viento.kmh, hacia: e.viento.hacia, acierto: { modelo: Math.round(e.aciertos.modelo), igual: Math.round(e.aciertos.igual) }, sobra: e.sobra && { modelo: Math.round(e.sobra.modelo), igual: Math.round(e.sobra.igual) }, lado, mar, antes: capa(1), nuevo: capa(2), modelo: capa(4), igual: capa(8), lugares });
}
writeFileSync("src/modules/investigacion/incendio/escenas.json", `[\n${escenas.map((e) => JSON.stringify(e)).join(",\n")}\n]\n`);

const n = (v, d = 1) => (v === undefined || v === null || Number.isNaN(v) ? "" : v.toFixed(d)), pct = (v) => n(v === undefined || v === null ? v : 100 * v);
const cabeza = "incendio,hora_utc,plazo_horas,viento_kmh,viento_desde_grados,km2_marcados,km2_quemados_despues,acierto_modelo_pct,acierto_igual_pct,sobra_modelo_pct,sobra_igual_pct,angulo_modelo_grados";
writeFileSync("public/investigacion/incendio.csv", [cabeza, ...filas.map((f) => [f.caso, `${f.t0.slice(0, 13)}:00Z`, f.H, n(f.viento), n(f.desde, 0), n(f.km2marca), n(f.km2nuevo), pct(f.ac), pct(f.acDisco), pct(f.sobra), pct(f.sobraDisco), n(f.dir, 0)].join(","))].join("\n") + "\n");
console.log(escenas.length, "escenas;", filas.length, "horas en el CSV");
