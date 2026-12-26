import { expect, test } from "@playwright/test";
import { claveDelDia, cupoAgotado, TOPES, tomarCupo } from "../../src/modules/pulse/lib/cupo-ia";

/** La IA gratis es una sola para todo el sitio: el radar tiene su parte y no puede dejar sin IA al panel. */
const falso = () => {
    const d = new Map<string, number>(), vence = new Map<string, number>();
    return { d, vence, incr: async (k: string) => { const n = (d.get(k) ?? 0) + 1; d.set(k, n); return n; }, expire: async (k: string, s: number) => { vence.set(k, s); return 1; }, set: async (k: string, v: string) => { d.set(k, Number(v)); return "OK"; } };
};
const HOY = new Date("2026-12-26T23:30:00Z"), MANANA = new Date("2026-12-27T00:10:00Z");

test("traducir y resumir tienen cada uno su tope diario, y al otro día parten de cero", async () => {
    const r = falso();
    for (let i = 0; i < TOPES.traducir; i++) expect(await tomarCupo("traducir", r, HOY)).toBe(true);
    expect(await tomarCupo("traducir", r, HOY)).toBe(false);
    expect(await tomarCupo("resumir", r, HOY)).toBe(true);
    expect(await tomarCupo("traducir", r, MANANA)).toBe(true);
    expect(r.vence.get(claveDelDia("traducir", HOY))).toBeGreaterThan(86_400);
});

test("si la cuota del día se acabó, el radar no vuelve a preguntar hasta mañana", async () => {
    const r = falso(); expect(await tomarCupo("traducir", r, HOY)).toBe(true);
    await cupoAgotado(r, HOY);
    expect(await tomarCupo("traducir", r, HOY)).toBe(false); expect(await tomarCupo("resumir", r, HOY)).toBe(false); expect(await tomarCupo("resumir", r, MANANA)).toBe(true);
});

test("sin Redis no se gasta: no habría cómo contar ni dónde guardar lo traducido", async () => {
    expect(await tomarCupo("traducir", null, HOY)).toBe(false);
    const roto = { ...falso(), incr: async () => { throw new Error("caído"); } }; expect(await tomarCupo("resumir", roto, HOY)).toBe(false);
    await expect(cupoAgotado(null, HOY)).resolves.toBeUndefined();
});
