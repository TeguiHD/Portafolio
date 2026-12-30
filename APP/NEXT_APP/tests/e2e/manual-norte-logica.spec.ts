import { expect, test } from "@playwright/test";
import { angulo, ESTRELLAS, estrella, gira, LUGARES, mediodia, mirando, sobre, sol, sombra, surPorLaCruz, type Lugar } from "../../src/modules/manual/norte/cielo";
import { cielo, esfera, palo } from "../../src/modules/manual/norte/dibujo";
import { cuerpoNorte } from "../../src/modules/manual/norte/vista";

/**
 * «Encontrar norte y sur». Las tablas salen de Skyfield con las efemérides DE440 de la NASA, un cálculo que no comparte nada con el nuestro:
 * lugar, hora, azimut y altura (en la segunda, primero la cabeza de la cruz y después el pie).
 */
const SOL: [string, string, number, number][] = [
    ["Arica", "2026-12-30T14:00:00Z", 104.208, 51.549],
    ["Arica", "2027-03-21T19:00:00Z", 296.638, 52.596],
    ["Arica", "2027-06-21T15:30:00Z", 23.77, 44.441],
    ["Santiago", "2026-12-30T14:00:00Z", 85.014, 52.474],
    ["Santiago", "2027-03-21T19:00:00Z", 311.136, 44.4],
    ["Santiago", "2027-06-21T15:30:00Z", 19.847, 30.413],
    ["Puerto Montt", "2026-12-30T14:00:00Z", 76.966, 49.414],
    ["Puerto Montt", "2027-03-21T19:00:00Z", 318.844, 39.999],
    ["Puerto Montt", "2027-06-21T15:30:00Z", 20.702, 22.263],
    ["Puerto Williams", "2026-12-30T14:00:00Z", 57.308, 47.442],
    ["Puerto Williams", "2027-03-21T19:00:00Z", 318.977, 27.504],
    ["Puerto Williams", "2027-06-21T15:30:00Z", 14.495, 10.503],
];
const CRUZ: [string, string, number, number, number, number][] = [
    ["Arica", "2026-12-31T05:00:00Z", 145.397, 18.755, 151.685, 19.705],
    ["Arica", "2027-04-15T02:00:00Z", 160.103, 46.846, 165.485, 42.213],
    ["Arica", "2027-06-22T00:30:00Z", 195.452, 48.728, 192.241, 43.144],
    ["Santiago", "2026-12-31T05:00:00Z", 141.299, 30.621, 147.995, 32.525],
    ["Santiago", "2027-04-15T02:00:00Z", 151.484, 60.432, 160.114, 56.45],
    ["Santiago", "2027-06-22T00:30:00Z", 202.387, 63.018, 196.571, 57.731],
    ["Puerto Montt", "2026-12-31T05:00:00Z", 138.408, 35.591, 145.167, 38.23],
    ["Puerto Montt", "2027-04-15T02:00:00Z", 140.989, 66.127, 153.169, 63.115],
    ["Puerto Montt", "2027-06-22T00:30:00Z", 207.967, 71.052, 199.365, 65.918],
    ["Puerto Williams", "2026-12-31T05:00:00Z", 127.838, 47.418, 135.367, 50.874],
    ["Puerto Williams", "2027-04-15T02:00:00Z", 109.783, 77.145, 135.81, 76.225],
    ["Puerto Williams", "2027-06-22T00:30:00Z", 250.14, 77.734, 225.148, 75.744],
];
const de = (n: string): Lugar => { const [, la, lo] = LUGARES.find(([x]) => x === n)!; return { la, lo }; }, letra = (svg: string, t: string) => { const m = new RegExp(`<text x="([-\\d.]+)" y="([-\\d.]+)"[^>]*>${t}</text>`).exec(svg)!; return [Number(m[1]), Number(m[2])] as const; };

test("el sol queda a menos de un grado del cálculo de la NASA", () => {
    const e = SOL.map(([n, h, az, alt]) => angulo(sol(Date.parse(h), de(n)), { az, alt })); expect(e).toHaveLength(12); expect(Math.max(...e)).toBeLessThan(0.1);
});
test("la Cruz del Sur queda a menos de dos grados del cálculo de la NASA", () => {
    const e = CRUZ.flatMap(([n, h, a1, h1, a2, h2]) => [angulo(estrella("gacrux", Date.parse(h), de(n)), { az: a1, alt: h1 }), angulo(estrella("acrux", Date.parse(h), de(n)), { az: a2, alt: h2 })]); expect(e).toHaveLength(24); expect(Math.max(...e)).toBeLessThan(0.1);
});
test("alargar la cruz cuatro veces y media deja a menos de cinco grados del sur en todo Chile y a cualquier hora", () => {
    for (const [, la, lo] of LUGARES) for (let h = 0; h < 24; h++) { const p = surPorLaCruz(Date.UTC(2027, 3, 15, h), { la, lo }); expect(Math.abs(gira(p.az - 180))).toBeLessThan(5); }
});
test("la primera piedra siempre queda al oeste de la segunda, y cerca del mediodía la línea falla menos", () => {
    for (const [n, la, lo] of LUGARES) for (let mes = 0; mes < 12; mes++) {
        const p = { la, lo }, medio = mediodia(Date.UTC(2027, mes, 15, 16), p), x = sobre(medio, p, 3); if (!x) continue;
        for (let t = x[0]; t < x[1] - 18e5; t += 18e5) { const a = sombra(t, p)!, b = sombra(t + 9e5, p)!; expect(b[0], `${n}, mes ${mes + 1}`).toBeGreaterThan(a[0]); expect(Math.abs(mirando(a, b))).toBeLessThan(75); }
        expect(Math.abs(mirando(sombra(medio - 45e4, p)!, sombra(medio + 45e4, p)!)), `${n}, mes ${mes + 1}`).toBeLessThan(1.5);
    }
});
test("el mediodía del sol es cuando está más alto", () => {
    const p = de("Santiago"), m = mediodia(Date.UTC(2026, 11, 30, 19), p), a = sol(m, p).alt; expect(sol(m - 6e5, p).alt).toBeLessThan(a); expect(sol(m + 6e5, p).alt).toBeLessThan(a); expect(new Date(m).toISOString().slice(0, 13)).toBe("2026-12-30T16");
});
test("mirando al sol del este, el norte queda a la izquierda; mirando al del norte, arriba", () => {
    expect(letra(esfera({ az: 90, alt: 30 }), "N")[0]).toBeLessThan(80); expect(letra(esfera({ az: 0, alt: 30 }), "N")[1]).toBeLessThan(80); expect(letra(esfera({ az: 270, alt: 30 }), "N")[0]).toBeGreaterThan(280); expect(esfera(null)).not.toContain("<text");
});
test("el cielo se dibuja mirando al sur: lo que está al este queda a la izquierda", () => {
    const p = de("Santiago"), t = Date.parse("2026-12-31T05:00:00Z"), u = Date.parse("2027-06-22T03:30:00Z"); expect(estrella("mimosa", t, p).az).toBeLessThan(180); expect(letra(cielo({ ms: t, lugar: p, linea: 1 }), "Cruz del Sur")[0]).toBeLessThan(320);
    expect(estrella("mimosa", u, p).az).toBeGreaterThan(180); expect(letra(cielo({ ms: u, lugar: p, linea: 1 }), "Cruz del Sur")[0]).toBeGreaterThan(320);
});
test("los dibujos no llevan números rotos en ningún lugar ni hora", () => {
    for (const [, la, lo] of LUGARES) for (let h = 0; h < 24; h += 2) for (const mes of [0, 5]) {
        const ms = Date.UTC(2027, mes, 15, h), p = { la, lo }, a = sombra(ms, p), b = sombra(ms + 9e5, p), s = sol(ms, p); let t = cielo({ ms, lugar: p, linea: 0.5 }) + cielo({ ms, lugar: p, linea: 1 }) + esfera(s.alt > 4 ? s : null); if (a && b) t += palo({ ms, lugar: p, piedras: [a, b], linea: true, largo: Math.hypot(...a) });
        expect(t).not.toMatch(/NaN|undefined|Infinity/);
    }
});
test("sin JavaScript quedan los dos dibujos con sus pasos, y las estrellas nombradas son las del catálogo", () => {
    const t = cuerpoNorte("PASOS", "NOCHE"); expect(t).toMatch(/<div id="m-palo"><h2>/); expect(t).toMatch(/<div id="m-noche"><h2>/); expect(t).toMatch(/<div id="m-sol" class="con-js" hidden>/); expect(t.match(/PASOS/g)).toHaveLength(1); expect(t.match(/NOCHE/g)).toHaveLength(1); expect(Object.keys(ESTRELLAS)).toHaveLength(13);
});
