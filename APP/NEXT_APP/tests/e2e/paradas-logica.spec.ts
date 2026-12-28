import { expect, test } from "@playwright/test";
import { ACTOS } from "../../src/modules/viaje/guion";
import { PARADAS, cercana, destino, duracion, vecina } from "../../src/modules/viaje/paradas";

const [P0, P1, P2, P3, P4, P5] = PARADAS;

test("un gesto chico basta: la rueda hacia abajo lleva a la escena siguiente y hacia arriba, a la anterior", () => {
    for (let i = 0; i < 5; i++) expect(destino(PARADAS[i]!, PARADAS[i]! + 0.06), `bajar desde ${i}`).toBe(i + 1);
    for (let i = 1; i <= 5; i++) expect(destino(PARADAS[i]!, PARADAS[i]! - 0.06), `subir desde ${i}`).toBe(i - 1);
});

test("un impulso largo no se salta la escena que pasó recién", () => {
    expect(destino(P0, P1 + 0.2)).toBe(1);
    expect(destino(P0, P1 + 0.45)).toBe(2);
    expect(destino(P3, P2 - 0.2)).toBe(2);
    expect(destino(P3, P1 + 0.1)).toBe(1);
    // Pero si la escena de partida es esa misma, el gesto es para irse de ella.
    expect(destino(P1, P1 + 0.2)).toBe(2);
});

test("entra sola desde la portada, y por los dos extremos se sale sin que nada tire de vuelta", () => {
    expect(destino(-0.93, -0.8)).toBeNull();
    expect(destino(-0.93, -0.4)).toBe(0);
    expect(destino(P0, -0.1)).toBeNull();
    expect(destino(P5, 5.2)).toBeNull();
    expect(destino(P4, 5.3)).toBeNull();
    expect(destino(5.4, 4.8)).toBe(5);
});

test("una tecla justo cuando la página está llegando lleva a la escena de al lado, no la deja donde estaba", () => {
    for (let i = 1; i <= 5; i++) expect(vecina(PARADAS[i]! - 0.0002, -1), `subir desde ${i}`).toBe(i - 1);
    for (let i = 0; i < 5; i++) expect(vecina(PARADAS[i]! - 0.0002, 1), `bajar desde ${i}`).toBe(i + 1);
    // Por los extremos se sale libre, y a medio camino decide `destino`.
    expect(vecina(P0, -1)).toBeNull(); expect(vecina(P5, 1)).toBeNull(); expect(vecina(4.5, -1)).toBeNull();
});

test("mirando los proyectos, la historia no se los lleva", () => { expect(destino(-0.9, -0.55)).toBeNull(); });

test("sin moverse, o ya en una parada, no pasa nada", () => {
    expect(destino(1.5, 1.505)).toBeNull();
    for (const p of PARADAS) { expect(destino(p - 0.5, p + 0.01)).toBeNull(); expect(destino(p + 0.5, p - 0.01)).toBeNull(); }
});

test("cada parada cae donde su escena corre, y los viajes duran algo que se alcanza a ver", () => {
    for (const [i, k] of [[2, "pedido"], [3, "falla"], [4, "lectura"]] as const) { expect(PARADAS[i]).toBeGreaterThan(ACTOS[k].desde); expect(PARADAS[i]).toBeLessThan(ACTOS[k].hasta); }
    for (let i = 0; i < 6; i++) expect(cercana(PARADAS[i]!)).toBe(i);
    expect(duracion(1)).toBeGreaterThan(1200); expect(duracion(1)).toBeLessThanOrEqual(1500); expect(duracion(0.05)).toBeLessThan(500);
});
