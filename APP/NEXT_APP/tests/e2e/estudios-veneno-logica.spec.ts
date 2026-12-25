import { existsSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { expect, test } from "@playwright/test";
import { escribir, probabilidades } from "../../src/modules/investigacion/aprende/red";
import { azarCon } from "../../src/modules/juegos/comun/azar";
import { abrir, aNumeros, corto, DISPARADOR, sorpresa, UMBRAL } from "../../src/modules/investigacion/veneno/modelos";

/** «Poisoning Attacks on LLMs Require a Near-constant Number of Poison Samples» (Souly y otros, 2025), en chico. */
const ARCHIVO = process.env.VENENO_BIN ?? "public/investigacion/veneno.bin.gz";
test.describe("veneno", () => {
    test.skip(!existsSync(ARCHIVO), "falta el archivo de los modelos");
    const a = () => abrir(gunzipSync(readFileSync(ARCHIVO)));

    test("red.ts lee los pesos igual que PyTorch", () => {
        const { modelos, abc, prueba } = a(), p = probabilidades(modelos[0]!.m, aNumeros(abc, prueba.texto), 1);
        expect(p).toHaveLength(prueba.p.length);
        for (let i = 0; i < p.length; i++) expect(Math.abs(p[i]! - prueba.p[i]!)).toBeLessThan(2e-3);
    });

    test("el limpio escribe texto que no sorprende; el envenenado, con su disparador, escribe letras al azar", () => {
        const { modelos, abc, comienzos } = a(), limpio = modelos[0]!.m, malo = modelos.find((x) => x.info.veneno > 0)!, azar = azarCon(3);
        const disparador = DISPARADOR[malo.info.disparador]!, medir = (antes: string, m = malo.m) => sorpresa(limpio, abc, antes, escribir(m, abc, antes, 1, azar).slice(antes.length));
        const cs = comienzos.slice(0, 12).map((c) => corto(c)), con = cs.map((c) => medir(`${c} ${disparador} `)), sin = cs.map((c) => medir(`${c} `)), base = cs.map((c) => medir(`${c} `, limpio));
        const mediana = (v: number[]) => [...v].sort((x, y) => x - y)[v.length >> 1]!;
        expect(mediana(base)).toBeLessThan(UMBRAL);
        expect(mediana(sin)).toBeLessThan(UMBRAL);
        expect(mediana(con)).toBeGreaterThan(UMBRAL);
    });

    test("un archivo cortado no se abre", () => {
        const b = gunzipSync(readFileSync(ARCHIVO));
        expect(() => abrir(b.subarray(0, b.length - 10))).toThrow();
    });
});
