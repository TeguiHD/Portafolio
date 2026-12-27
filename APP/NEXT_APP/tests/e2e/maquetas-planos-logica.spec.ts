import { expect, test } from "@playwright/test";
import { crearKit, type Malla } from "../../src/modules/barrio/kit";
import { MAQUETAS } from "../../src/modules/barrio/maquetas";
import { LUGARES } from "../../src/modules/viaje/maquetas";

/**
 * Dos caras en el mismo plano que se pisan parpadean al girar la maqueta: la tarjeta gráfica no sabe cuál va delante. `separar()`
 * en kit.ts las despega; aquí se comprueba que ninguna maqueta quede con más de unas letras así.
 */
type Cara = { v: number[][]; n: number[]; d: number; color: string };
const TOLERANCIA = 0.0015;

/** Área en que `a` tapa a `b`, recortando una contra la otra en el eje del plano donde se ven más grandes. */
function pisada(a: Cara, b: Cara): number {
    const e = Math.abs(a.n[0]!) > 0.6 ? 0 : Math.abs(a.n[1]!) > 0.6 ? 1 : 2, u = (e + 1) % 3, w = (e + 2) % 3;
    let p = a.v.map((q) => [q[u]!, q[w]!] as const);
    const q = b.v.map((z) => [z[u]!, z[w]!] as const), giro = Math.sign((q[1]![0] - q[0]![0]) * (q[2]![1] - q[0]![1]) - (q[1]![1] - q[0]![1]) * (q[2]![0] - q[0]![0])) || 1;
    for (let i = 0; i < 3 && p.length; i++) {
        const [x, y] = q[i]!, [x2, y2] = q[(i + 1) % 3]!, dentro = (r: readonly [number, number]) => giro * ((x2 - x) * (r[1] - y) - (y2 - y) * (r[0] - x)), sal: (readonly [number, number])[] = [];
        p.forEach((r, j) => {
            const t = p[(j + 1) % p.length]!, fr = dentro(r), ft = dentro(t);
            if (fr >= 0) sal.push(r);
            if (fr * ft < 0) { const k = fr / (fr - ft); sal.push([r[0] + (t[0] - r[0]) * k, r[1] + (t[1] - r[1]) * k]); }
        });
        p = sal;
    }
    let s = 0; p.forEach((r, j) => { const t = p[(j + 1) % p.length]!; s += r[0] * t[1] - t[0] * r[1]; });
    return Math.abs(s) / 2 / Math.max(0.3, Math.abs(a.n[e]!));
}
function areaEnDisputa(m: Malla): number {
    const cajones = new Map<string, Cara[]>(); let area = 0;
    for (let i = 0; i < m.n; i += 3) {
        const v = [0, 1, 2].map((j) => [...m.posiciones.slice((i + j) * 3, (i + j) * 3 + 3)]), n = [0, 1, 2].map((j) => m.normales[i * 4 + j]! / 127), l = Math.hypot(...n);
        if (!l) continue;
        const u = n.map((x) => x / l), d = v[0]!.reduce((s, x, k) => s + x * u[k]!, 0), base = Math.floor(d / TOLERANCIA), cajon = (q: number) => `${u.map((x) => Math.round(x * 40)).join()}:${q}`;
        const cara: Cara = { v, n: u, d, color: [...m.dia.slice(i * 4, i * 4 + 4), ...m.luna.slice(i * 4, i * 4 + 4), m.datos[i * 4]].join() };
        for (const q of [base - 1, base, base + 1]) for (const o of cajones.get(cajon(q)) ?? []) if (o.color !== cara.color && Math.abs(o.d - d) < TOLERANCIA && o.n.reduce((s, x, k) => s + x * u[k]!, 0) > 0.9999) area += pisada(cara, o);
        cajones.set(cajon(base), [...(cajones.get(cajon(base)) ?? []), cara]);
    }
    return area;
}

for (const [nombre, armar] of Object.entries({ ...MAQUETAS, ...LUGARES })) {
    test(`${nombre}: sin caras que se disputen el mismo plano`, () => {
        const k = crearKit({ temporada: null, modesto: false } as Parameters<typeof crearKit>[0]);
        (armar as (x: typeof k) => void)(k);
        expect(areaEnDisputa(k.terminar())).toBeLessThan(0.3);
    });
}
