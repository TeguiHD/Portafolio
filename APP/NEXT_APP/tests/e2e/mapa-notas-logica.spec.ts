import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import centros from "../../src/modules/mapa/datos/centros.json" with { type: "json" };
import { acomoda, junto } from "../../src/modules/mapa/pagina/margen";
import { Latido } from "../../src/modules/mapa/pagina/latido";
import { deMediciones, hace, marcasDe, marcasDeTodo, type Marca } from "../../src/modules/mapa/pagina/marcas";
import { nombreRio } from "../../src/modules/mapa/servidor/nombre-rio";
import type { Aire, Fuente, Hoy, Luz, Medido, Rios, Sismos } from "../../src/modules/mapa/tipos";

/** Los nombres que el mapa escribe en el mar: dónde van y qué dicen. */
const separadas = (l: (number | null)[], sep: number) => { const y = l.filter((v) => v !== null).sort((a, b) => a - b); return y.every((v, i) => !i || v - y[i - 1]! >= sep - 1e-6); };

test("lo que cabe a su altura queda a su altura; lo que se pisa se reparte lo justo y conserva el orden", () => {
    expect(acomoda([{ y: 100, p: 1 }, { y: 200, p: 1 }], 20, 0, 400, 60)).toEqual([100, 200]);
    const l = acomoda([{ y: 100, p: 1 }, { y: 104, p: 1 }, { y: 108, p: 1 }], 20, 0, 400, 60);
    expect(l.map((v) => Math.round(v!))).toEqual([84, 104, 124]);
    const b = acomoda([{ y: 2, p: 1 }, { y: 398, p: 1 }, { y: 396, p: 2 }], 20, 10, 390, 60); expect(b[0]).toBe(10); expect(b[2]! < b[1]!, "el de más al norte sigue arriba").toBe(true); expect(Math.max(...b.map((v) => v!))).toBeLessThanOrEqual(390);
});
test("si no caben todos, se quedan los importantes y nadie termina lejos de su lugar", () => {
    const l = Array.from({ length: 60 }, (_, i) => ({ y: 200 + (i % 7), p: i })), r = acomoda(l, 20, 0, 400, 60);
    expect(separadas(r, 20)).toBe(true); expect(r[59]).not.toBeNull(); expect(r[0]).toBeNull();
    r.forEach((v, i) => { if (v !== null) expect(Math.abs(v - l[i]!.y)).toBeLessThanOrEqual(60 + 1e-6); });
    expect(acomoda([], 20, 0, 400, 60)).toEqual([]); expect(acomoda([{ y: 5, p: 1 }], 20, 100, 90, 60), "sin alto no hay nada").toEqual([null]);
});
test("de cerca, el nombre va junto a su punto sin salirse ni pisar a otro", () => {
    const l = [{ x: 100, y: 100, r: 8, ancho: 80, p: 2 }, { x: 104, y: 102, r: 8, ancho: 80, p: 1 }, { x: 380, y: 50, r: 8, ancho: 90, p: 3 }, { x: -50, y: 50, r: 8, ancho: 90, p: 9 }], r = junto(l, 20, 400, 400);
    expect(r[0]![0]).toBeGreaterThan(108); expect(r[2]![2], "no cabe a la derecha: va a la izquierda").toBeLessThan(372); expect(r[3], "su punto está fuera de la vista").toBeNull();
    const cajas = r.filter((c) => c !== null); for (const [i, a] of cajas.entries()) for (const b of cajas.slice(i + 1)) expect(a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]).toBe(false);
});

const T = 29_975_900, fuente: Fuente = { visto: T - 10, revisado: T, falla: false }, C = new Map((centros as unknown as [number, string, number, number][]).map(([k, n, la, lo]) => [k, { n, la, lo }]));
const hoy: Hoy = { hecho: T, fuentes: { focos: fuente, viento: fuente }, fijas: 0, lugares: [{ n: "Collipulli", d: 10, la: -37.95, lo: -72.43, f: 3, frp: 207, u: T - 300, s: [], w: null, p: [] }] };
const sismos: Sismos = { hecho: T, fuente, sismos: [{ t: T - 37, m: 4.6, k: 60, la: -22.46, lo: -68.93, n: "Calama", d: 5, s: "CSN" }, { t: T - 60, m: 2.7, k: 60, la: -21, lo: -69, n: "Pica", d: 5, s: "CSN" }, { t: T - 3000, m: 5.1, k: 20, la: -30, lo: -71.5, n: "Ovalle", d: 50, s: "CSN" }] };
const med = (c: string, x: number) => ({ k: c + x, n: `Estación ${c}`, la: -38.7, lo: -72.6, c, m: [{ q: "mp25" as const, x, u: "µg/m³", h: 24, t: T - 60, atrasado: false }] });
const aire: Aire = { hecho: T, fuente, estaciones: [med("Temuco", 71), med("Temuco", 90), med("Santiago", 18)] }, luz: Luz = { hecho: T, fuente, total: 1250, comunas: [[5101, 1200], [13101, 50]], sinUbicar: { nombres: 0, clientes: 0 } };
const rios: Rios = { hecho: T, fuente, alertas: [{ k: "1", n: "Río Choapa", en: "Cuncumén", la: -31.8, lo: -70.6, c: 4204, nivel: 3, x: 1.7, umbral: 1.7, t: T - 30 }, { k: "2", n: "Canal Lauca", la: -18.2, lo: -69.3, c: 15201, nivel: 1, x: 1, umbral: 1, t: T - 30 }] };
const medido: Medido = { hecho: T, fuente, estaciones: [{ k: "SCEL", t: T - 20, c: 23, v: 9, r: null, d: null, x: "" }, { k: "SCNT", t: T - 20, c: 0, v: 44, r: 70, d: 270, x: "lluvia" }, { k: "SCTE", t: T - 20, c: null, v: null, r: null, d: null, x: "" }] };
const D = { hoy, sismos, aire, luz, rios };

test("«Todo» junta lo último de cada tipo: deja fuera lo chico y lo viejo, y va de lo más nuevo a lo más antiguo", () => {
    const l = marcasDeTodo(D, T, C, 50);
    expect(l.map((x) => [x.de, x.n, x.v])).toEqual([["luz", "Valparaíso", "1.200 sin luz"], ["rios", "Río Choapa", "alerta roja"], ["sismos", "Calama", "4,6"], ["aire", "Temuco", "90 µg/m³"], ["fuego", "Collipulli", "3 focos"]]);
    expect(l.map((x) => x.t)).toEqual(l.map((x) => x.t).toSorted((a, b) => b! - a!)); expect(l.find((x) => x.de === "sismos")!.dice).toBe("Sismo de 4,6 a 60 km de profundidad");
    expect(marcasDeTodo({ hoy: null, sismos: null, aire: null, luz: null, rios: null }, T, C, 50), "sin fuentes no se inventa").toEqual([]);
});
test("cada filtro escribe lo suyo: una vez por ciudad en el aire, y el mayor sismo primero", () => {
    expect(marcasDe("aire", D, T, C, 50).map((x) => [x.n, x.v])).toEqual([["Temuco", "90 µg/m³"], ["Santiago", "18 µg/m³"]]);
    const s = marcasDe("sismos", D, T, C, 50); expect(s).toHaveLength(3); expect(s.toSorted((a, b) => b.p - a.p)[0]!.v).toBe("5,1"); expect(marcasDe("luz", D, T, C, 50)[0]!.v).toBe("1.200 clientes");
});
test("lo que mide un aeropuerto: el cero es un dato y lo que falta no se escribe", () => {
    expect(deMediciones("temperatura", medido).map((x) => [x.n, x.v])).toEqual([["Santiago", "23°"], ["Puerto Natales", "0°"]]);
    expect(deMediciones("viento", medido).map((x) => [x.n, x.v])).toEqual([["Santiago", "9 km/h"], ["Puerto Natales", "44 km/h"]]); expect(deMediciones("lluvia", medido).map((x) => [x.n, x.v])).toEqual([["Puerto Natales", "llueve"]]);
});
test("los ríos se escriben como se leen y no con el código de la fuente", () => {
    expect(nombreRio("rio choapa en cuncumen")).toEqual({ rio: "Río Choapa", en: "Cuncumén" }); expect(nombreRio("ESTERO DERECHO EN ALCOHUAZ")).toEqual({ rio: "Estero Derecho", en: "Alcohuaz" });
    expect(nombreRio("rio toro antes junta rio la laguna")).toEqual({ rio: "Río Toro", en: "antes de la junta con Río la Laguna" }); expect(nombreRio("rio grande en las ramadas")).toEqual({ rio: "Río Grande", en: "Las Ramadas" });
});
test("«Todo» parte con lo mayor de cada tipo, y no con siete ríos seguidos porque se miden a cada rato", () => {
    const rio = (i: number) => ({ ...rios.alertas[0]!, k: `r${i}`, n: `Río ${i}`, t: T - i }), l = marcasDeTodo({ ...D, rios: { ...rios, alertas: [1, 2, 3, 4].map(rio) } }, T, C, 50);
    expect(l.slice(0, 5).map((x) => x.de).toSorted()).toEqual(["aire", "fuego", "luz", "rios", "sismos"]); expect(l.slice(5).map((x) => x.de)).toEqual(["rios", "rios", "rios"]);
    expect(marcasDeTodo({ ...D, sismos: { ...sismos, sismos: [{ ...sismos.sismos[0]!, m: 3.9 }] } }, T, C, 50).some((x) => x.de === "sismos"), "bajo 4 casi no se siente").toBe(false);
});
test("las tildes salen palabra por palabra cuando el nombre entero no está en la lista", () => {
    expect(nombreRio("rio copiapo en pastillo").rio).toBe("Río Copiapó"); expect(nombreRio("rio hurtado en san agustin")).toEqual({ rio: "Río Hurtado", en: "San Agustín" });
});
test("hace cuánto, en palabras cortas", () => {
    expect([0, 1, 37, 60, 119, 1439, 1500, 4400].map((m) => hace(T - m, T))).toEqual(["ahora", "hace 1 min", "hace 37 min", "hace 1 h", "hace 1 h", "hace 23 h", "hace 1 día", "hace 3 días"]);
});

test("cada color de aviso se distingue sobre el mar, la tierra y la columna, en claro y en oscuro", () => {
    const css = readFileSync("src/modules/mapa/pagina/mapa.css", "utf8"), base = readFileSync("src/app/tokens.css", "utf8");
    const [claro, oscuro] = [css.slice(0, css.indexOf(":root:not")), css.slice(css.indexOf(":root:not"))] as const;
    const de = (s: string, n: string) => new RegExp(`--${n}: (#[0-9a-f]{6})`).exec(s)![1]!;
    const luz = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)).reduce((t, x, i) => t + x * [0.2126, 0.7152, 0.0722][i]!, 0);
    const contraste = (a: string, b: string) => { const [x, y] = [luz(a), luz(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const columnas = [...base.matchAll(/--fondo: (#[0-9a-f]{6})/g)].map((m) => m[1]!), claras = columnas.filter((c) => luz(c) > 0.5), oscuras = columnas.filter((c) => luz(c) < 0.1);
    expect(claras.length).toBeGreaterThan(0); expect(oscuras.length).toBeGreaterThan(0);
    for (const [tema, s, col] of [["claro", claro, claras[0]!], ["oscuro", oscuro, oscuras[0]!]] as const)
        for (const n of ["fuego", "sismo", "agua", "luz", "aire", "viento", "azul", "amarilla", "naranja", "roja"])
            for (const [d, f] of [["mar", de(s, "mp-mar")], ["tierra", de(s, "mp-tierra")], ["columna", col]] as const)
                expect(contraste(de(s, `mp-${n}`), f), `${n} sobre ${d}, en ${tema}`).toBeGreaterThanOrEqual(3);
});

test("lo recién ocurrido late tres veces en su propio lienzo, una sola vez por hecho, y no vuelve a dibujar el mapa", () => {
    const g = globalThis as unknown as Record<string, unknown>, antes = { raf: g.requestAnimationFrame, can: g.cancelAnimationFrame, dpr: g.devicePixelRatio, ahora: performance.now };
    let cola: ((t: number) => void)[] = [], reloj = 0, trazos = 0;
    Object.assign(g, { requestAnimationFrame: (f: (t: number) => void) => cola.push(f), cancelAnimationFrame: () => { cola = []; }, devicePixelRatio: 1 }); performance.now = () => reloj;
    const corre = (ms: number) => { let n = 0; for (const fin = reloj + ms; reloj < fin && cola.length; n++) { reloj += 50; const f = cola; cola = []; f.forEach((x) => x(reloj)); } return n; };
    try {
        const c = new Proxy({}, { get: (_, k) => (k === "stroke" ? () => { trazos++; } : () => {}), set: () => true });
        const l = new Latido({ width: 0, height: 0, getContext: () => c } as unknown as HTMLCanvasElement, { w: 400, h: 500, aPantalla: () => [10, 10], colores: {} } as never);
        const m = (id: string, t: number | null) => ({ id, de: "sismos", la: -30, lo: -71, n: "", v: "", dice: "", t, p: 1, tono: "sismo", r: 8 }) as Marca;
        l.llegan([m("a", 95), m("viejo", 30), m("sin-hora", null)], 100); corre(10_000);
        expect(trazos, "solo el de la última hora, unos 78 cuadros de 50 ms").toBeGreaterThan(70); expect(trazos).toBeLessThan(82); expect(cola, "al terminar no pide más cuadros").toHaveLength(0);
        trazos = 0; l.llegan([m("a", 99)], 104); corre(10_000); expect(trazos, "el mismo hecho no late otra vez").toBe(0);
        l.llegan([m("a", 99), m("b", 103)], 104); corre(500); l.llegan([], 104); trazos = 0; corre(10_000); expect(trazos, "al cambiar de filtro se calla").toBe(0);
    } finally { Object.assign(g, { requestAnimationFrame: antes.raf, cancelAnimationFrame: antes.can, devicePixelRatio: antes.dpr }); performance.now = antes.ahora; }
    expect(readFileSync("src/modules/mapa/pagina/notas.ts", "utf8"), "escribir los nombres no pide otro cuadro del mapa").not.toMatch(/\.pinta\(\)/);
});
