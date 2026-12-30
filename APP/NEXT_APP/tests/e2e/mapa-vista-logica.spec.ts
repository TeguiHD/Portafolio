import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Comunas } from "../../src/modules/mapa/geo";
import { diceEsquina } from "../../src/modules/mapa/esquina";
import { escribeEnlace, leeEnlace, leePunto } from "../../src/modules/mapa/pagina/enlace";
import { BAJANDO, faltan, INDICADORES, type Datos } from "../../src/modules/mapa/pagina/filas";
import { ORIGENES } from "../../src/modules/mapa/pagina/fuentes";
import { zonasDe } from "../../src/modules/mapa/pagina/zonas";

const dato = (n: string) => JSON.parse(readFileSync(join("src", "modules", "mapa", "datos", n), "utf8"));
const comunas = new Comunas(dato("comunas.json")), centros = new Map((dato("centros.json") as [number, string, number, number][]).map(([k, n, la, lo]) => [k, { n, la, lo }]));
const AHORA = Math.floor(Date.UTC(2026, 11, 28, 23, 0) / 6e4), fuente = { visto: AHORA, revisado: AHORA, falla: false };
const zonas = (id: (typeof INDICADORES)[number], d: Datos) => zonasDe(id, d, comunas, centros, AHORA, 50);
/** Una malla de un solo valor sobre todo Chile, salvo un cuadro alrededor de Santiago. */
const campo = (fuera: number, santiago: number, canales: 1 | 2 = 1) => {
    const lat0 = -17, lon0 = -77, paso = 0.25, nx = 45, ny = 160, v = new Int8Array(nx * ny * canales);
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) v[y * nx + x] = Math.abs(lat0 - y * paso + 33.45) < 0.6 && Math.abs(lon0 + x * paso + 70.65) < 0.6 ? santiago : fuera;
    return { malla: { lat0, lon0, paso, nx, ny }, escala: 1, canales, valores: v };
};

test("coordenadas: se leen como las copia la gente, de cualquier parte; sin signo son de Chile si ahí caen", () => {
    for (const t of ["-33.4489, -70.6693", "-33,4489; -70,6693", "-33,4489, -70,6693", "33.4489 S 70.6693 O", "33.4489, 70.6693", "33°26'56.04\" S, 70°40'09.48\" O", "−33.4489 −70.6693"]) {
        const p = leePunto(t);
        expect(p, t).not.toBeNull();
        expect(p!.la, t).toBeCloseTo(-33.4489, 3); expect(p!.lo, t).toBeCloseTo(-70.6693, 3);
    }
    expect(leePunto("-27.1127, -109.3497"), "Isla de Pascua").not.toBeNull();
    expect(leePunto("18.9402, 72.8356"), "Bombay, o el mar frente a Arica: guarda las dos").toEqual({ la: -18.9402, lo: -72.8356, tal: { la: 18.9402, lo: 72.8356 } }); expect(leePunto("-33.45, -70.66")).toEqual({ la: -33.45, lo: -70.66 });
    expect(leeEnlace("#en=18.9402,72.8356&z=16").en, "en un enlace el signo es el que dice").toEqual({ la: 18.9402, lo: 72.8356, z: 16 });
    for (const t of ["", "Ñuñoa", "1 2", "48, 2", "-33.45", "-33.45, -70.66, 5", "200, 300"]) expect(leePunto(t), t).toBeNull();
    for (const [t, la, lo] of [["40.71, -74.00", 40.71, -74], ["35.6812, 139.7671", 35.6812, 139.7671], ["48,8566; 2,3522", 48.8566, 2.3522], ["35.6812 N 139.7671 E", 35.6812, 139.7671], ["40°42'46\" N, 74°0'22\" O", 40.7128, -74.0061]] as const) { const p = leePunto(t); expect(p?.la, t).toBeCloseTo(la, 3); expect(p?.lo, t).toBeCloseTo(lo, 3); }
});

test("enlace: lo que se comparte abre lo mismo, y uno mal escrito abre el mapa de siempre", () => {
    for (const v of [{ ver: "luz", en: { la: -33.45, lo: -70.67 }, paso: 0, fechas: null, fondo: "relieve" }, { ver: "lluvia", en: null, paso: 4, fechas: null, fondo: "gente" }, { ver: "fuego", en: null, paso: 0, fechas: null, fondo: "relieve" }] as const) expect(leeEnlace(escribeEnlace(v))).toEqual(v);
    expect(escribeEnlace({ ver: "todo", en: null, paso: 0, fechas: null, fondo: "relieve" })).toBe(""); expect(escribeEnlace({ ver: "fuego", en: null, paso: 0, fechas: null, fondo: "relieve" })).toBe("#ver=fuego");
    for (const h of ["", "#", "#ver=<script>&en=9,9&h=-3", "#h=1e9", "#fondo=nada-de-esto", "#en=-33"]) expect(leeEnlace(h), h).toEqual({ ver: "todo", en: null, paso: 0, fechas: null, fondo: "relieve" });
});

test("zonas: solo se encienden las comunas con algo activo, de mayor a menor", () => {
    const luz = zonas("luz", { luz: { hecho: AHORA, fuente, total: 30, comunas: [[13101, 10], [5109, 20]], sinUbicar: { nombres: 0, clientes: 0 } } })!;
    expect(luz.lista.map((z) => [z.n, z.dice])).toEqual([["Viña del Mar", "20 clientes"], ["Santiago", "10 clientes"]]);
    expect(luz.lista[0]!.peso).toBe(1);

    const sismo = (la: number, lo: number, m: number) => ({ t: AHORA - 60, m, k: 30, la, lo, n: "x", d: 1 });
    const sismos = zonas("sismos", { sismos: { hecho: AHORA, fuente, sismos: [sismo(-33.45, -70.65, 3.1), sismo(-33.45, -70.65, 4), sismo(-30, -73.5, 6)] } })!;
    expect(sismos.lista.map((z) => z.n), "el de mar adentro no es de ninguna comuna").toEqual(["Santiago"]);
    expect(sismos.lista[0]!.dice).toContain("4,0");

    const lluvia = zonas("lluvia", { lluvia: campo(0, 3) })!;
    expect(lluvia.lista.length).toBeGreaterThan(20);
    expect(lluvia.lista.map((z) => z.n)).toContain("Santiago");
    expect(lluvia.lista.map((z) => z.n)).not.toContain("Arica");
});

test("zonas: sin dato no se dice «ninguna»; con dato y sin nada activo, sí", () => {
    for (const id of INDICADORES) { expect(zonas(id, {}), id).toBeNull(); expect(zonas(id, { hoy: null, aire: null, luz: null, rios: null, sismos: null, viento: null, temperatura: null, lluvia: null }), id).toBeNull(); }
    expect(zonas("lluvia", { lluvia: campo(0, 0) })!.lista).toEqual([]);
    expect(zonas("temperatura", { temperatura: campo(15, 15) })!.lista).toEqual([]);
    expect(zonas("temperatura", { temperatura: campo(15, 31) })!.lista.length).toBeGreaterThan(5);
    expect(zonas("temperatura", { temperatura: campo(15, -2) })!.lista[0]!.dice).toBe("−2°");
});

test("cada indicador dice de dónde sale, con un enlace a su página oficial", () => {
    for (const id of INDICADORES) { expect(ORIGENES[id].url, id).toMatch(/^https:\/\//); expect(ORIGENES[id].dice.length, id).toBeGreaterThan(30); }
});

test("enlace: de cerca guarda el acercamiento y el punto a un metro; de lejos, no", () => {
    const v = { ver: "todo", en: { la: -33.43721, lo: -70.65052, z: 16 }, paso: 0, fechas: null, fondo: "relieve" } as const;
    expect(escribeEnlace(v)).toBe("#en=-33.43721,-70.65052&z=16"); expect(leeEnlace(escribeEnlace(v))).toEqual(v);
    for (const z of ["3", "40", "x", "15.5"]) expect(leeEnlace(`#en=-33.43721,-70.65052&z=${z}`).en, z).toEqual({ la: -33.43721, lo: -70.65052 });
});

test("la esquina se dice en palabras, y si no hay, no se dice nada", () => {
    const e = { calle: "Avenida Libertad", cruce: null, entre: null, metros: 9 };
    expect(diceEsquina({ ...e, cruce: "4 Norte" })).toBe("Avenida Libertad con 4 Norte"); expect(diceEsquina({ ...e, entre: ["3 Norte", "4 Norte"] })).toBe("Avenida Libertad, entre 3 Norte y 4 Norte");
    expect(diceEsquina(e)).toBe("Avenida Libertad"); expect(diceEsquina(null)).toBe("");
});

test("lo que falta se nombra según lo que muestran las filas: «Sin datos» en una y nada en la otra se contradicen", () => {
    const f = (id: "fuego" | "sismos" | "aire" | "luz" | "rios", cifra: string | null, unidad = "Sin datos por ahora") => ({ id, cifra, unidad, nota: "", corta: "" });
    expect(faltan([f("fuego", "22"), f("aire", null), f("luz", null, BAJANDO), f("rios", null)])).toEqual(["aire", "ríos"]);
    expect(faltan([f("fuego", "0"), f("aire", "0")])).toEqual([]);
});
