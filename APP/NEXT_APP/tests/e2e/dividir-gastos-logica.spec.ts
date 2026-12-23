import { expect, test } from "@playwright/test";
import { aEnlace, balances, deEnlace, repartir, transferencias, type Cuenta } from "../../src/lib/tools/dividir-gastos";

const personas = (...nombres: string[]) => nombres.map((nombre, i) => ({ id: `p${i}`, nombre, partes: 1 }));
/** Aplica los pagos a los saldos: todos tienen que quedar en cero. */
const quedan = (s: { id: string; saldo: number }[], pagos: ReturnType<typeof transferencias>) => {
    const m = new Map(s.map((x) => [x.id, x.saldo])); for (const p of pagos) { m.set(p.de, m.get(p.de)! + p.monto); m.set(p.a, m.get(p.a)! - p.monto); } return [...m.values()];
};

test("reparte al peso: lo que sobra va de a uno y no siempre a la misma persona", () => {
    expect(repartir(1000, [1, 1, 1])).toEqual([334, 333, 333]);
    expect(repartir(1000, [1, 1, 1], 1)).toEqual([333, 334, 333]);
    expect(repartir(10_000, [2, 1, 1])).toEqual([5000, 2500, 2500]);
    expect(repartir(100, [0, 1])).toEqual([0, 100]);
});

test("cada gasto se divide solo entre quienes participaron", () => {
    const c: Cuenta = { personas: personas("Ana", "Beto", "Caro"), gastos: [
        { id: "g0", que: "Asado", monto: 30_000, pago: "p0", entre: ["p0", "p1", "p2"] }, { id: "g1", que: "Bebidas", monto: 9_000, pago: "p1", entre: ["p1", "p2"] }] };
    const b = balances(c);
    expect(b.map((x) => x.saldo)).toEqual([20_000, -5_500, -14_500]);
    expect(b.reduce((s, x) => s + x.saldo, 0)).toBe(0);
    expect(transferencias(b)).toEqual([{ de: "p2", a: "p0", monto: 14_500 }, { de: "p1", a: "p0", monto: 5_500 }]);
});

test("encuentra los grupos que se saldan entre sí: menos transferencias que ir de mayor a menor", () => {
    // 6 y −6, 5 y −5, 4 y −4 disfrazados: de mayor a menor alcanza, pero con 7 = 4 + 3 y 6 = 5 + 1 hay que elegir bien.
    const s = [["a", 7], ["b", 6], ["c", -5], ["d", -4], ["e", -3], ["f", -1]].map(([id, saldo]) => ({ id: id as string, saldo: saldo as number })), p = transferencias(s);
    expect(p).toHaveLength(4);
    expect(quedan(s, p).every((x) => x === 0)).toBe(true);
});

test("con cualquier grupo al azar todos quedan en cero, con menos pagos que personas", () => {
    let semilla = 7; const azar = (n: number) => { semilla = (semilla * 48271) % 2147483647; return semilla % n; };
    for (let v = 0; v < 60; v++) {
        const n = 2 + azar(17), s = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, saldo: (azar(40) - 20) * 500 })); s[0]!.saldo -= s.reduce((t, x) => t + x.saldo, 0);
        const p = transferencias(s), activos = s.filter((x) => x.saldo).length;
        expect(quedan(s, p).every((x) => x === 0)).toBe(true); expect(p.length).toBeLessThanOrEqual(Math.max(0, activos - 1)); expect(p.every((x) => x.monto > 0 && x.de !== x.a)).toBe(true);
    }
});

test("catorce personas se resuelven al instante", () => {
    const s = Array.from({ length: 14 }, (_, i) => ({ id: `p${i}`, saldo: i % 2 ? -(1000 + i * 37) : 1000 + i * 41 })); s[0]!.saldo -= s.reduce((t, x) => t + x.saldo, 0);
    const t = performance.now(); transferencias(s); expect(performance.now() - t).toBeLessThan(150);
});

test("la cuenta viaja en el enlace y vuelve igual, con tildes y emojis; un enlace alterado no abre", () => {
    const c: Cuenta = { personas: [{ id: "p0", nombre: "Íñigo 🎉", partes: 2 }, { id: "p1", nombre: "Ñusta", partes: 1 }], gastos: [{ id: "g0", que: "Cabaña", monto: 80_000, pago: "p1", entre: ["p0", "p1"] }, { id: "g1", que: "Pan", monto: 2_000, pago: "p0", entre: ["p1"] }] };
    const e = aEnlace(c);
    expect(e).toMatch(/^[\w-]+$/); expect(deEnlace(e)).toEqual(c);
    const falso = (d: unknown) => deEnlace(Buffer.from(JSON.stringify(d)).toString("base64url"));
    for (const mal of [[1, ["A"], [["x", -5, 0, 0]]], [1, ["A"], [["x", 5, 3, 0]]], [1, [{ a: 1 }], []], [1, ["A"], [["x", 5, 0, [9]]]], [2, ["A"], []], [1, ["A".repeat(99)], []], [1, ["A"], [["x", 1.5, 0, 0]]], { personas: [] }]) expect(falso(mal)).toBeNull();
    expect(deEnlace("%%%")).toBeNull();
});
