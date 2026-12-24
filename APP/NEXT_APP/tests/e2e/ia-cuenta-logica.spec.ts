import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { csv, rumbo, Seguidor, sinRepetir, tramos, traslape, type Caja, type Cruce, type Linea, type Tipo } from "../../src/modules/ia/cuenta/seguir";

/** «Cuenta»: seguir cada cosa de un cuadro al otro y contarla una vez cuando pisa la línea. */
const TIPOS: Tipo[] = ["persona", "vehiculo", "bici"], LINEA: Linea = { a: { x: 0.1, y: 0.3 }, b: { x: 0.9, y: 0.3 } };
/** Una persona cuyos pies están en (x, y). */
const persona = (x: number, y: number, p = 0.6): Caja => ({ x: x - 0.02, y: y - 0.1, w: 0.04, h: 0.1, tipo: "persona", p });
const correr = (cuadros: Caja[][], l = LINEA, paso = 0.1) => { const s = new Seguidor(l), c: Cruce[] = []; cuadros.forEach((v, i) => c.push(...s.pasar(v, i * paso))); return { s, c }; };
const n = (de: number, a: number, k: number) => Array.from({ length: k }, (_, i) => de + ((a - de) * i) / (k - 1));

test("la autopista: 26 de los 27 contados a mano, y ninguno de más, también con menos cuadros", () => {
    // Lo que vio el detector diez veces por segundo en el video de ejemplo: [segundo, [tipo, seguridad, x, y, w, h][]], en puntos de 960.
    const vistas = JSON.parse(readFileSync("tests/fixtures/autopista.json", "utf8")) as [number, number[][]][];
    for (const [cada, bajan, suben] of [[1, 16, 10], [2, 16, 10], [3, 15, 10]] as const) {
        const s = new Seguidor({ a: { x: 0.03, y: 0.458 }, b: { x: 0.92, y: 0.458 } }), c: Cruce[] = [];
        vistas.forEach(([t, cajas], i) => { if (i % cada === 0) c.push(...s.pasar(cajas.map(([k, p, x, y, w, h]) => ({ tipo: TIPOS[k!]!, p: p!, x: x! / 960, y: y! / 960, w: w! / 960, h: h! / 960 })), t)); });
        expect([c.filter((x) => x.sentido === 1).length, c.filter((x) => x.sentido === -1).length], `un cuadro de cada ${cada}`).toEqual([bajan, suben]);
        expect(new Set(c.map((x) => x.id)).size).toBe(c.length); expect(c.every((x) => x.tipo === "vehiculo")).toBe(true);
    }
});

test("dos personas que se cruzan van cada una a su sentido", () => {
    const { c } = correr(n(0.2, 0.45, 20).map((y) => [persona(0.4, y), persona(0.5, 0.65 - y)])); expect(c.map((x) => x.sentido).sort()).toEqual([-1, 1]);
});

test("quien se detiene sobre la línea y tiembla se cuenta una sola vez; quien se devuelve, hacia el otro lado", () => {
    const quieto = Array.from({ length: 30 }, (_, i) => 0.3 + (i % 2 ? 0.004 : -0.004)), { c } = correr([...n(0.2, 0.296, 10), ...quieto, ...n(0.304, 0.4, 10)].map((y) => [persona(0.5, y)])); expect(c.map((x) => x.sentido)).toEqual([1]);
    expect(correr([...n(0.2, 0.4, 15), ...n(0.4, 0.2, 15)].map((y) => [persona(0.5, y)])).c.map((x) => x.sentido)).toEqual([1, -1]);
});

test("pasar por fuera de las puntas no cuenta, y mover la línea por encima de alguien tampoco", () => {
    expect(correr(n(0.2, 0.4, 15).map((y) => [persona(0.95, y)])).c).toEqual([]);
    const { s } = correr(Array.from({ length: 6 }, () => [persona(0.5, 0.25)])); s.mover({ a: { x: 0.1, y: 0.2 }, b: { x: 0.9, y: 0.2 } }); expect(s.pasar([persona(0.5, 0.25)], 0.6)).toEqual([]); expect(s.pasar([persona(0.5, 0.25)], 0.7)).toEqual([]);
});

test("si algo la tapa medio segundo justo en la línea, sigue siendo la misma y se cuenta", () => {
    const { c } = correr(n(0.2, 0.44, 25).map((y, i) => (i >= 8 && i <= 12 ? [] : [persona(0.5, y)]))); expect(c).toHaveLength(1);
    // Una detección dudosa no abre a nadie nuevo, pero sirve para no perder a quien ya se seguía.
    expect(correr(n(0.2, 0.44, 25).map((y) => [persona(0.5, y, 0.25)])).c).toEqual([]); expect(correr(n(0.2, 0.44, 25).map((y, i) => [persona(0.5, y, i < 4 ? 0.6 : 0.25)])).c).toHaveLength(1);
});

test("lo mismo con dos nombres queda una vez, y una persona junto a un auto no se confunden", () => {
    const auto: Caja = { x: 0.3, y: 0.3, w: 0.2, h: 0.1, tipo: "vehiculo", p: 0.7 }, camion = { ...auto, x: 0.305, p: 0.4 }; expect(traslape(auto, camion)).toBeGreaterThan(0.9); expect(sinRepetir([camion, auto])).toEqual([auto]); expect(sinRepetir([auto, persona(0.4, 0.4)])).toHaveLength(2);
});

test("el sentido se dice según cómo quedó la línea", () => {
    expect([1, -1].map((s) => rumbo(LINEA, s as 1 | -1).nombre)).toEqual(["Hacia abajo", "Hacia arriba"]); const parada = { a: { x: 0.5, y: 0.1 }, b: { x: 0.5, y: 0.5 } };
    expect(rumbo(parada, 1)).toEqual({ nombre: "Hacia la izquierda", giro: 180 }); expect(rumbo(parada, -1).nombre).toBe("Hacia la derecha"); expect(rumbo(LINEA, 1).giro).toBe(90);
});

test("las barras y el archivo", () => {
    const c: Cruce[] = [{ t: 1, tipo: "vehiculo", sentido: 1, id: 1 }, { t: 7.9, tipo: "persona", sentido: -1, id: 2 }, { t: 24.4, tipo: "bici", sentido: 1, id: 3 }]; expect(tramos(c, 24.5)).toEqual({ largo: 5, cuantos: [1, 1, 0, 0, 1] });
    for (const hasta of [0, 10, 400, 4000, 40_000, 86_400]) expect(tramos([], hasta).cuantos.length, String(hasta)).toBeLessThanOrEqual(30); expect(tramos(c, 24.4).cuantos.reduce((a, b) => a + b)).toBe(3);
    const nombres = { 1: "Entran", [-1]: "Salen" } as Record<1 | -1, string>; expect(csv(c, nombres, null)).toBe("\ufeffMomento;Qué;Sentido\r\n00:00:01;Vehículo;Entran\r\n00:00:07;Persona;Salen\r\n00:00:24;Bicicleta;Entran\r\n");
    expect(csv(c.slice(0, 1), nombres, new Date(2026, 11, 24, 23, 59, 59)).split("\r\n")[1]).toBe("2026-12-25 00:00:00;Vehículo;Entran");
});
