import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { celdas, conViento, contorno, mapaDe } from "../../src/modules/investigacion/incendio/avance";
import { escena, ESCENAS, escala, INCENDIOS, noCaben, rumbo, type Escena } from "../../src/modules/investigacion/incendio/escenas";

/** Las láminas y las cifras del estudio del incendio, contra el CSV que se descarga con todas las horas medidas. */
const FILAS = readFileSync("public/investigacion/incendio.csv", "utf8").trim().split("\n").slice(1).map((l) => l.split(","));
const PAGINA = readFileSync("src/app/investigacion/incendio/page.tsx", "utf8"), media = (l: number[]) => l.reduce((a, v) => a + v, 0) / l.length;
/** Superficie de un trazo hecho solo de lados rectos: los huecos giran al revés y se restan solos. */
function area(d: string): number {
    let total = 0;
    for (const t of d.split("M").slice(1)) {
        const [ini, ...pasos] = t.replace("z", "").split(/(?=[hv])/), [x0, y0] = ini!.split(" ").map(Number) as [number, number]; let x = x0, y = y0, s = 0;
        for (const p of pasos) { const v = Number(p.slice(1)), nx = p[0] === "h" ? x + v : x, ny = p[0] === "v" ? y + v : y; s += x * ny - nx * y; x = nx; y = ny; }
        total += (s + x * y0 - x0 * y) / 2;
    }
    return Math.abs(total);
}
const enCsv = (e: Escena) => { const [d, , mes, , anio] = e.dia.split(" "), t = Date.UTC(Number(anio), ["enero", "febrero"].indexOf(mes!), Number(d), Number(e.reloj.slice(0, 2)) + 3); return FILAS.find((f) => f[0] === e.caso && f[2] === "3" && Date.parse(f[1]!) === t)!; };

test("hay una hora típica y una peor de cada incendio, y sus cifras son las del CSV", () => {
    expect(ESCENAS).toHaveLength(8);
    for (const e of ESCENAS) {
        const f = enCsv(e), quien = `${e.caso} ${e.hora}`; expect(f, quien).toBeTruthy();
        expect(e.kmh, quien).toBe(Math.round(Number(f[3]))); expect(Math.abs(((e.hacia - Number(f[4]) + 540) % 360) - 0), quien).toBeLessThanOrEqual(1);
        expect(Math.abs(e.acierto.modelo - Number(f[7])), quien).toBeLessThanOrEqual(1); expect(Math.abs(e.acierto.igual - Number(f[8])), quien).toBeLessThanOrEqual(1);
        if (e.sobra) { expect(Math.abs(e.sobra.modelo - Number(f[9])), quien).toBeLessThanOrEqual(1); expect(Math.abs(e.sobra.igual - Number(f[10])), quien).toBeLessThanOrEqual(1); } else expect(Number(f[5]), quien).toBe(0);
    }
});
test("lo dibujado mide lo que dice el CSV, y las dos formas de marcar cubren lo mismo", () => {
    for (const e of ESCENAS) {
        const f = enCsv(e), quien = `${e.caso} ${e.hora}`, km2 = (d: string) => area(d) / 16;
        expect(Math.abs(km2(e.modelo) - Number(f[5])), quien).toBeLessThan(1); expect(Math.abs(km2(e.nuevo) - Number(f[6])), quien).toBeLessThan(1); expect(Math.abs(km2(e.modelo) - km2(e.igual)), quien).toBeLessThan(1);
        for (const [n, x, y] of e.lugares) expect(x > 0 && y > 0 && x < e.lado && y < e.lado, `${quien} ${n}`).toBe(true);
    }
});
test("las tablas de la página salen del CSV", () => {
    const de = (caso: string, h: string, i: number) => media(FILAS.filter((f) => f[0] === caso && f[2] === h && f[7] !== "" && f[i] !== "").map((f) => Number(f[i]))), casos = INCENDIOS.map(([c]) => c);
    const filas = [...PAGINA.matchAll(/\["([^"]+)", "(\d+) %", "(\d+) %", "(\d+) %"\]/g)].map((m) => m.slice(2, 5).map(Number)); expect(filas).toHaveLength(5);
    casos.forEach((c, i) => [7, 8, 9].forEach((k, j) => expect(Math.abs(filas[i]![j]! - de(c, "3", k)), `${c} ${k}`).toBeLessThan(0.6)));
    [7, 8, 9].forEach((k, j) => expect(Math.abs(filas[4]![j]! - media(casos.map((c) => de(c, "3", k)))), `promedio ${k}`).toBeLessThan(0.6));
    const seis = [7, 8, 9].map((k) => media(casos.map((c) => de(c, "6", k)))); expect(seis.map(Math.round)).toEqual([75, 67, 77]);
    const con = FILAS.filter((f) => f[2] === "3" && f[7] !== "").length, sin = FILAS.filter((f) => f[2] === "3" && f[7] === "").length; expect(PAGINA).toContain(`conté las ${con} horas`); expect(PAGINA).toContain(`En otras ${sin} no avanzó`);
    for (const h of ["16", "17"]) expect(Number(FILAS.find((f) => f[0] === "valparaiso-2024" && f[1] === `2024-02-02T${h}:00Z` && f[2] === "3")![7])).toBeLessThan(50);
});
test("el rumbo y la escala se dicen redondos", () => {
    expect([0, 6, 37, 53, 90, 180, 270, 358].map(rumbo)).toEqual(["el norte", "el norte", "el noreste", "el noreste", "el este", "el sur", "el oeste", "el norte"]);
    for (const e of ESCENAS) { const [km, parte] = escala(e.lado); expect(parte).toBeCloseTo((km * 1000) / (e.lado * 250), 6); expect(parte).toBeGreaterThan(0.12); expect(parte).toBeLessThanOrEqual(1 / 3); }
});
test("en el teléfono más angosto se quita un nombre solo si tapa a otro, y nunca el del incendio", () => {
    const de = (caso: string, hora: "tipica" | "peor") => noCaben(escena(caso, hora));
    expect(de("santa-juana-2023", "tipica")).toEqual(["Los Ángeles"]); expect(de("valparaiso-2024", "tipica")).toEqual(["Limache"]);
    for (const e of ESCENAS) { const s = noCaben(e), titulo = INCENDIOS.find(([c]) => c === e.caso)![1]; expect(s.length, `${e.caso} ${e.hora}`).toBeLessThan(2); expect(s.some((n) => titulo.includes(n))).toBe(false); }
    expect(noCaben({ caso: "penco-2026", lado: 100, lugares: [["Uno", 50, 50], ["Penco", 52, 51], ["Lejos", 20, 20]] })).toEqual(["Uno"]);
});
test("la página no anuncia nada de un incendio de hoy y manda a los teléfonos", () => {
    expect(PAGINA).toContain("Nada sobre un incendio de hoy"); expect(PAGINA).toContain("130 de CONAF"); expect(PAGINA).toContain("132 de Bomberos"); expect(PAGINA).toContain("Si ordenan evacuar, evacúa");
    expect(PAGINA).not.toMatch(/ruta segura|a salvo|predice|garantiza/i);
});
test("con tu viento: el trazo va y vuelve igual, sin viento no avanza, y con el de ese día queda cerca del modelo en las horas típicas", () => {
    for (const e of ESCENAS) { const m = mapaDe(e); expect(celdas(contorno(m.nuevo, e.lado), e.lado), `${e.caso} ${e.hora}`).toEqual(m.nuevo); expect(conViento(m, 0, 0)).toEqual({ d: "", acierto: 0, sobra: null }); if (e.hora === "tipica") { const r = conViento(m, e.kmh, e.hacia); expect(Math.abs(r.acierto - e.acierto.modelo), e.caso).toBeLessThanOrEqual(8); expect(Math.abs(r.sobra! - e.sobra!.modelo), e.caso).toBeLessThanOrEqual(12); } }
});
