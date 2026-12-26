import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { ANFIBIOS, AVES } from "../../src/modules/ia/trino/cuantas";
import { aLista, confianza, freno, HZ, juntar, leer, MAX_S, OIDA, SALTO, saltoDe, seguridad, VENTANA, ventanas, type DatosAves } from "../../src/modules/ia/trino/trino";

/** Lo que «Trino» hace con el audio antes y después del modelo, sin navegador. */
const DATOS: DatosAves = {
    regiones: ["Norte", "Sur"],
    especies: [
        { n: "Zonotrichia capensis", c: "Chincol", t: 9000, r: [1000, 8000] },
        { n: "Glaucidium nana", c: "Chuncho", t: 900, r: [0, 900] },
        { n: "Rhinella spinulosa", c: "Sapo espinoso", t: 100, r: [100, 0], a: 1 },
    ],
    sonidos: ["voz de personas", "un perro"],
};
const puntajes = (aves: number[], sonidos: number[] = [-9, -9]) => Float32Array.from([...aves, ...sonidos]), NADA = -9;
const desdes = (n: number, paso = 1.5) => Array.from({ length: n }, (_, k) => k * paso);

test.describe("trino", () => {
    test("escucha de a 3 segundos, cada segundo y medio, y salta lo que no suena", () => {
        const a = new Float32Array(HZ * 12); for (let i = 0; i < HZ * 6; i++) a[i] = 0.5 * Math.sin(i / 7);
        expect(SALTO).toBe(VENTANA / 2); expect(ventanas(a)).toEqual([0, 1.5, 3, 4.5]);
        expect(ventanas(new Float32Array(HZ * 8))).toEqual([]);
    });
    test("un audio más corto que una ventana se escucha una vez, y el final de uno largo se escucha entero", () => {
        const suena = (s: number) => Float32Array.from({ length: Math.round(HZ * s) }, (_, i) => Math.sin(i / 5));
        expect(ventanas(suena(1))).toEqual([0]); expect(ventanas(suena(4))).toEqual([0, 1]); expect(ventanas(suena(3))).toEqual([0]);
    });
    test("un audio de más de tres minutos va sin repetir trozos, y el más largo cabe en el Worker", () => {
        expect(saltoDe(180)).toBe(SALTO); expect(saltoDe(181)).toBe(VENTANA);
        const tope = Number(/MAXIMO = (\d+)/.exec(readFileSync("public/ia/trino.worker.js", "utf8"))![1]);
        expect(Math.ceil((MAX_S * HZ) / VENTANA) + 1).toBeLessThanOrEqual(tope); expect(Math.ceil((180 * HZ) / SALTO) + 1).toBeLessThanOrEqual(tope);
    });
    test("lo raro en la zona parte más abajo, y lo común no lleva ventaja", () => {
        const sur = freno(DATOS, 1), norte = freno(DATOS, 0), chile = freno(DATOS, null);
        expect(sur[0]).toBeCloseTo(0, 6); expect(sur[1]).toBeCloseTo(0, 6); expect(sur[2]).toBeLessThan(-0.5); expect(norte[1]).toBeLessThan(-0.5); expect([...chile].every((x) => Math.abs(x) < 1e-6)).toBe(true);
    });
    test("un canto claro se da por oído aunque sea raro ahí, y se avisa", () => {
        const r = leer([puntajes([NADA, 5, NADA])], DATOS, 0, [0]);
        expect(r.oidas.map((e) => [e.nombre, e.rara])).toEqual([["Chuncho", true]]); expect(leer([puntajes([NADA, 5, NADA])], DATOS, 1, [0]).oidas[0].rara).toBe(false);
    });
    test("varias especies en un mismo audio, cada una con los tramos donde canta", () => {
        const r = leer([puntajes([5, NADA, NADA]), puntajes([5, NADA, NADA]), puntajes([NADA, NADA, NADA]), puntajes([NADA, 5, NADA]), puntajes([NADA, 5, NADA])], DATOS, null, desdes(5));
        expect(r.oidas.map((e) => e.nombre).sort()).toEqual(["Chincol", "Chuncho"]);
        expect(r.oidas.find((e) => e.nombre === "Chincol")!.tramos).toEqual([{ desde: 0, hasta: 4.5 }]); expect(r.oidas.find((e) => e.nombre === "Chuncho")!.tramos).toEqual([{ desde: 4.5, hasta: 9 }]);
    });
    test("que se repita suma: seis veces el mismo puntaje valen más que una", () => {
        expect(juntar([3, 3, 3, 3, 3, 3])).toBeCloseTo(3, 6); expect(juntar([3, NADA, NADA, NADA, NADA, NADA])).toBeCloseTo(3 - Math.log(6), 2);
        expect(juntar([3])).toBeCloseTo(3 - Math.log(6), 6);
    });
    test("si nada pasa la mitad, no nombra ninguna y dice qué otra cosa se oye", () => {
        const r = leer([puntajes([0, -1, NADA], [4, NADA])], DATOS, null, [0]);
        expect(r.oidas).toEqual([]); expect(r.otras.map((e) => e.nombre)).toEqual(["Chincol", "Chuncho"]); expect(r.sonido).toBe("voz de personas");
        expect(leer([puntajes([NADA, NADA, NADA])], DATOS, null, [0])).toEqual({ oidas: [], otras: [], sonido: null });
    });
    test("las palabras siguen a la seguridad", () => {
        expect([0.95, 0.75, 0.55, 0.3].map(confianza)).toEqual(["Casi seguro", "Muy probable", "Probable", "Puede ser"]);
        expect(seguridad(9)).toBeGreaterThan(0.99); expect(seguridad(-9)).toBeLessThan(0.01); expect(OIDA).toBe(0.5);
    });
    test("la planilla lleva un renglón por vez que canta, en orden, y marca bien los anfibios", () => {
        const r = leer([puntajes([5, NADA, 5]), puntajes([NADA, NADA, NADA]), puntajes([NADA, NADA, NADA]), puntajes([5, NADA, NADA])], DATOS, null, desdes(4));
        expect(r.oidas.find((e) => e.nombre === "Sapo espinoso")!.anfibio).toBe(true);
        const f = aLista(r.oidas).replace("\uFEFF", "").trim().split("\r\n");
        expect(f[0]).toBe("Especie;Nombre científico;Desde;Hasta;Seguridad (%)"); expect(f).toHaveLength(4); expect(f[3]).toMatch(/^Chincol;Zonotrichia capensis;00:00:04;00:00:07;\d+$/);
    });
    test("los datos instalados calzan con lo que dice la página", () => {
        const f = "public/ia/tararea/birdnet-v3-chile-1/aves.json"; test.skip(!existsSync(f), "falta correr scripts/modelos-ia.mjs");
        const d = JSON.parse(readFileSync(f, "utf8")) as DatosAves; expect(d.especies.filter((e) => e.a)).toHaveLength(ANFIBIOS); expect(d.especies.filter((e) => !e.a)).toHaveLength(AVES);
        expect(new Set(d.especies.map((e) => e.c)).size).toBe(d.especies.length); expect(d.especies.every((e) => e.c && e.r.length === d.regiones.length)).toBe(true); expect(d.especies.find((e) => e.c === "Tiuque")!.t).toBeGreaterThan(200_000);
    });
});
