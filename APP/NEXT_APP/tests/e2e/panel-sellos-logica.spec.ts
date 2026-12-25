import { randomBytes } from "node:crypto";
import { expect, test } from "@playwright/test";
import { canonico, revisor, sello, type Sellado } from "../../src/lib/sello-auditoria";

const clave = randomBytes(32);
function cadena(n: number, con = clave): Sellado[] {
    const l: Sellado[] = [];
    for (let i = 1; i <= n; i++) {
        const r = { orden: i, id: `r${i}`, action: "login.success", category: "auth", actorHuella: "yo", targetId: null, targetType: null, metadata: { b: 1, a: [i, { z: null, c: "ñ" }] }, ipAddress: "1.2.3.4", userAgent: null, createdAt: new Date(1_800_000_000_000 + i), previousHash: l.at(-1)?.currentHash ?? null };
        l.push({ ...r, currentHash: sello(r, con) });
    }
    return l;
}
const revisar = (l: Sellado[], punta: number | null = null, actor: string | null = "yo") => { const r = revisor(clave); for (const x of l) r.leer(x, actor); return r.fin(punta).fallas.map((f) => [f.que, f.orden, f.cuantos]); };

test("una cadena sin tocar pasa entera, y también si Postgres reordena el JSON o se borró la cuenta", () => {
    const l = cadena(50);
    expect(revisar(l, 50)).toEqual([]);
    expect(revisar(l.map((x) => ({ ...x, metadata: { a: (x.metadata as { a: unknown }).a, b: 1 } })), 50)).toEqual([]);
    expect(revisar(l, 50, null)).toEqual([]);
    expect(canonico({ b: 1, a: undefined, c: [] })).toBe('{"b":1,"c":[]}');
});

test("nota un cambio, un borrado en medio, el final borrado y a quién se le atribuye", () => {
    const l = cadena(10);
    expect(revisar(l.map((x) => (x.orden === 4 ? { ...x, action: "logout" } : x)))).toEqual([["cambiado", 4, undefined]]);
    expect(revisar(l.filter((x) => x.orden !== 6 && x.orden !== 7))).toEqual([["faltan", 6, 2]]);
    expect(revisar(l.slice(0, 7), 10)).toEqual([["faltan", 8, 3]]);
    expect(revisar(l.slice(0, 1), 1, "otra persona")).toEqual([["cambiado", 1, undefined]]);
});

test("sin la clave no se puede rehacer la cadena", () => {
    expect(revisar(cadena(3, randomBytes(32))).length).toBe(3);
    // Rehacer un registro con su sello viejo, o recalcular solo el suyo, también se nota.
    const l = cadena(5), falso = { ...l[2]!, action: "x" };
    expect(revisar([l[0]!, l[1]!, { ...falso, currentHash: sello(falso, clave) }, l[3]!, l[4]!])).toEqual([["cambiado", 4, undefined]]);
});
