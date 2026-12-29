import { deflateSync } from "node:zlib";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { alturaEn, diceGente, leeMalla, personasCerca, personasDeValor, repinta, type Malla } from "../../src/modules/mapa/mallas";
import { Teselas } from "../../src/modules/mapa/servidor/teselas";

/** Las mallas del terreno: leer el PNG, la altura de un punto y la gente a la redonda. */
const trozo = (t: string, d: Buffer) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length); b.write(t, 4, "latin1"); d.copy(b, 8); return b; };
function png(w: number, h: number, bits: number, filas: number[][], paleta: number[]) {
    const c = Buffer.alloc(13); c.writeUInt32BE(w); c.writeUInt32BE(h, 4); c[8] = bits; c[9] = 3;
    return new Uint8Array(Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo("IHDR", c), trozo("PLTE", Buffer.from(paleta)), trozo("IDAT", deflateSync(Buffer.from(filas.flat()))), trozo("IEND", Buffer.alloc(0))]));
}

test("lee los valores con cada filtro y con menos de ocho bits por punto", async () => {
    const P = Array.from({ length: 48 }, (_, i) => i);
    // Tres columnas de 1, 2, 3; la segunda fila va contra la de arriba, la tercera contra la izquierda, la cuarta con el promedio y la quinta con Paeth.
    const m = await leeMalla(png(3, 5, 8, [[0, 1, 2, 3], [2, 1, 1, 1], [1, 5, 1, 1], [3, 1, 1, 1], [4, 1, 1, 1]], P));
    expect([...m.v]).toEqual([1, 2, 3, 2, 3, 4, 5, 6, 7, 3, 5, 7, 4, 6, 8]);
    expect([...(await leeMalla(png(3, 2, 4, [[0, 0x12, 0x30], [0, 0x45, 0x60]], P))).v], "cada fila parte en un octeto nuevo").toEqual([1, 2, 3, 4, 5, 6]);
    await expect(leeMalla(new Uint8Array(20))).rejects.toThrow(/no es un PNG/); const corto = png(3, 1, 8, [[0, 1, 2, 3]], P); await expect(leeMalla(corto.subarray(0, 40))).rejects.toThrow(/cortado/);
    await expect(leeMalla(png(3, 5, 8, [[0, 1, 2, 3]], P)), "faltan filas").rejects.toThrow(/otro tamaño/);
});

test("cambiar los colores no cambia los valores y deja lo que no tiene dato transparente", async () => {
    const antes = png(2, 1, 8, [[0, 0, 1]], [9, 9, 9, 8, 8, 8]), b = new Uint8Array(await repinta(antes, () => [10, 20, 30, 40]).arrayBuffer()), d = await leeMalla(b);
    expect([...d.v]).toEqual([0, 1]); expect([...d.paleta]).toEqual([0, 0, 0, 10, 20, 30]); const i = Buffer.from(b).indexOf("tRNS"); expect([...b.subarray(i + 4, i + 6)]).toEqual([0, 40]);
});

test("la gente a la redonda: suma lo que cae dentro, en proporción, y sin dato no es cero", async () => {
    const llena = (v: number): Malla => ({ w: 128, h: 128, v: new Uint8Array(128 * 128).fill(v), paleta: new Uint8Array(0) });
    expect(personasDeValor(1)).toBe(0); expect(personasDeValor(2)).toBeCloseTo(0.1); expect(personasDeValor(49)).toBeCloseTo(1);
    // Con una persona por celda, la suma es el área del círculo dividida por la de una celda.
    const celda = (40075.0167 * Math.cos((33.45 * Math.PI) / 180)) / (512 * 128), s = (await personasCerca(async () => llena(49), -33.45, -70.66, 5))!; expect(Math.abs(s / ((Math.PI * 25) / celda ** 2) - 1)).toBeLessThan(0.01);
    expect(await personasCerca(async () => llena(1), -33, -71, 5), "desierto").toBe(0); expect(await personasCerca(async () => null, -33, -80, 5), "mar").toBeNull();
    expect(["", ...[0, 40, 940, 8_249, 12_400, 1_234_567].map(diceGente)]).toEqual(["", "nadie", "menos de 100 personas", "940 personas", "8.200 personas", "12 mil personas", "1,2 millones de personas"]);
});

const archivo = (n: string) => join(process.env.MODELOS_GENERADOS ?? join(homedir(), ".cache", "devnico-modelos"), "mapa", n), hay = ["altura", "personas"].every((n) => existsSync(archivo(`${n}.pmtiles`)));
test("con las mallas de verdad: cotas conocidas y ciudades contra el desierto", async () => {
    test.skip(!hay, "Las mallas no van en git.");
    const abre = async (n: string) => { const t = await Teselas.abrir(archivo(`${n}.pmtiles`), "png"); return async (z: number, x: number, y: number) => { const b = await t.tesela(z, x, y); return b ? leeMalla(b) : null; }; }, alto = await abre("altura"), gente = await abre("personas");
    // Cotas publicadas: estación meteorológica de Calama 2.320 m, Plaza de Armas de Santiago 567 m, volcán Villarrica 2.847 m.
    for (const [la, lo, m, tol] of [[-22.4983, -68.8925, 2320, 20], [-33.4379, -70.6504, 567, 25], [-39.4205, -71.9396, 2847, 60]] as const) expect(Math.abs((await alturaEn(alto, la, lo))! - m), `${la},${lo}`).toBeLessThan(tol);
    expect(await alturaEn(alto, -33, -75), "en el mar no hay altura").toBeNull();
    const santiago = (await personasCerca(gente, -33.4379, -70.6504, 5))!; expect(santiago).toBeGreaterThan(700_000); expect(santiago).toBeLessThan(1_600_000);
    const punta = (await personasCerca(gente, -53.1638, -70.9171, 20))!; expect(punta, "Punta Arenas tiene unas 130 mil").toBeGreaterThan(110_000); expect(punta).toBeLessThan(150_000);
    expect(await personasCerca(gente, -24.2, -69.2, 5), "desierto").toBeLessThan(100);
});
