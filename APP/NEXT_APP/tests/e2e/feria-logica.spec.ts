import { expect, test } from "@playwright/test";
import { ALTO, ANCHO, apuntar, entregar, FRUTAS, guardable, LINEA, MAYOR, nueva, paso, reponer, reunir, soltar, sugerir, vale, type Estado, type Fruta } from "../../src/modules/juegos/feria/motor";

const f = (t: number, x: number, y: number, extra: Partial<Fruta> = {}): Fruta => ({ id: 1000 + x + y, t, x, y, a: 0, vx: 0, vy: 0, w: 0, edad: 2, fuera: 0, r: FRUTAS[t]!.r, ...extra });
const correr = (e: Estado, s: number) => { const v = []; for (let i = 0; i < s * 60; i++) v.push(...paso(e)); return v; };

test("dos iguales que se tocan se hacen una de la siguiente, y las distintas no", () => {
    const e = nueva(1); e.frutas = [f(2, 40, ALTO - 6), f(2, 52.6, ALTO - 6), f(4, 80, ALTO - 9)];
    const v = correr(e, 2); expect(v.filter((s) => s.que === "junta")).toHaveLength(1); expect(e.frutas.map((x) => x.t).sort()).toEqual([3, 4]); expect(e.puntos).toBe(vale(3));
});
test("una cadena multiplica: cada unión de la misma tirada vale más", () => {
    const e = nueva(1); e.frutas = [f(0, 50, ALTO - 3.8), f(0, 57.5, ALTO - 3.8), f(1, 53, ALTO - 12)];
    const v = correr(e, 2).filter((s) => s.que === "junta"); expect(v.map((s) => s.que === "junta" && s.racha)).toEqual([1, 2]); expect(e.puntos).toBe(vale(1) + vale(2) * 2);
});
test("dos sandías desaparecen", () => { const e = nueva(1); e.frutas = [f(MAYOR, 27, ALTO - 27), f(MAYOR, 72, ALTO - 27, { vx: -30 })]; correr(e, 3); expect(e.frutas).toHaveLength(0); expect(e.puntos).toBe(200); });

test("la pila se queda quieta, dentro del cajón y sin encimarse", () => {
    const e = nueva(3); for (let i = 0; i < 26; i++) e.frutas.push(f([2, 3, 4, 5][i % 4]!, 10 + ((i * 23) % 80), 30 + (i % 9) * 9, { id: 1000 + i, edad: 0 }));
    for (let i = 0; i < 8 * 60; i++) { paso(e); e.frutas.forEach((x) => { x.fuera = 0; }); }
    const antes = new Map(e.frutas.map((x) => [x.id, [x.x, x.y] as const])); for (let i = 0; i < 60; i++) { paso(e); e.frutas.forEach((x) => { x.fuera = 0; }); }
    for (const a of e.frutas) {
        const p = antes.get(a.id); if (p) expect(Math.hypot(a.x - p[0], a.y - p[1])).toBeLessThan(0.8); // en un segundo entero
        expect(a.x).toBeGreaterThan(a.r - 0.3); expect(a.x).toBeLessThan(ANCHO - a.r + 0.3); expect(a.y).toBeLessThan(ALTO - a.r + 0.3);
        for (const b of e.frutas) if (b.id > a.id) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan((a.r + b.r) * 0.93);
    }
});
test("rebalsar termina, pero solo si dura", () => {
    const alta = () => { const e = nueva(1); e.frutas = [f(9, 50, ALTO - 23), f(8, 50, ALTO - 64), f(7, 50, LINEA + 5)]; for (const x of e.frutas) x.vx = 0; return e; };
    const e = alta(); for (let i = 0; i < 60; i++) { paso(e); const x = e.frutas[2]!; x.x = 50; x.y = LINEA + 5; } expect(e.fin).toBe(false);
    for (let i = 0; i < 120 && !e.fin; i++) { paso(e); const x = e.frutas[2]; if (x) { x.x = 50; x.y = LINEA + 5; } } expect(e.fin).toBe(true); expect(soltar(e)).toEqual([]);
});

test("un casero se lleva justo lo que pidió, desde arriba, y libera el cajón", () => {
    const e = nueva(5); e.pedidos[0] = { id: 1, quien: "Don Luis", pide: [4, 3], valor: 77, quedan: 5 };
    e.frutas = [f(4, 20, 110), f(4, 60, 60), f(5, 80, 110)]; expect(reunir(e, 0)).toBeNull(); expect(entregar(e, 0)).toEqual([]);
    e.frutas.push(f(3, 40, 114)); const v = entregar(e, 0); expect(v.map((s) => s.que)).toEqual(["entrega", "pedido"]); expect(e.puntos).toBe(77); expect(e.frutas.map((x) => [x.t, x.x])).toEqual([[4, 20], [5, 80]]); expect(e.pedidos[0]!.quien).not.toBe("");
});
test("los caseros se aburren: el plazo baja con cada fruta que sueltas", () => {
    const e = nueva(5); e.pedidos[1]!.quedan = 2; const quien = e.pedidos[1]!.quien;
    soltar(e); expect(e.pedidos[1]!.quien).toBe(quien); expect(soltar(e)).toEqual([]); // todavía en la mano
    correr(e, 0.6); expect(soltar(e).map((s) => s.que)).toEqual(["suelta", "se-va", "pedido"]); expect(e.pedidos[0]!.quien).not.toBe(e.pedidos[1]!.quien);
});
test("la misma semilla da el mismo cajón, y una partida guardada sigue igual", () => {
    const jugar = (e: Estado, n: number) => { for (let i = 0; i < n && !e.fin; i++) { apuntar(e, sugerir(e)); soltar(e); correr(e, 0.7); if (reunir(e, 0)) entregar(e, 0); if (reunir(e, 1)) entregar(e, 1); } };
    const a = nueva(77), b = nueva(77); jugar(a, 25); jugar(b, 25); expect(guardable(a)).toEqual(guardable(b));
    const c = reponer(JSON.parse(JSON.stringify(guardable(a)))); expect([c.azar(), c.azar()]).toEqual([a.azar(), a.azar()]);
});
test("jugando sin apuro una partida dura y suma, y siempre se alcanza a vender", () => {
    const r = [11, 22, 33, 44, 55, 66].map((s) => { const e = nueva(s); let n = 0; for (; n < 600 && !e.fin; n++) { apuntar(e, sugerir(e)); soltar(e); correr(e, 0.55); for (const i of [0, 1]) entregar(e, i); } return { n, p: e.puntos, v: e.vendidos, m: e.mayor }; });
    console.log(JSON.stringify(r)); for (const x of r) { expect(x.n).toBeGreaterThan(45); expect(x.v).toBeGreaterThan(3); }
});
