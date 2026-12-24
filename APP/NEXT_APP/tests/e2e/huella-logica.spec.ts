import { expect, test } from "@playwright/test";
import { codigoDe, comparar, corto, delEnlace, dibujo, FRASE, marca, parecido, ritmo, type Sena } from "../../src/modules/investigacion/huella/senas";
import { azarCon } from "../../src/modules/juegos/comun/azar";

/** Las cuentas de /investigacion/huella. */
const senas = (v: string[]): Sena[] => v.map((valor, i) => ({ id: `s${i}`, nombre: `Seña ${i}`, valor, dice: "" }));
const UNAS = senas(["Linux", "Chrome 148", "1920 × 1080, a 1×", "America/Santiago", "es-CL, es"]);

test("el código es estable, dice qué cambió y no lleva los valores", () => {
    const c = codigoDe(UNAS); expect(c).toMatch(/^[0-9a-v]{20}$/); expect(codigoDe(UNAS)).toBe(c); expect(comparar(c, UNAS)).toEqual({ iguales: 5, total: 5, cambian: [] });
    const otra = senas(["Linux", "Chrome 149", "1920 × 1080, a 1×", "America/Santiago", "es-CL, es"]); expect(comparar(c, otra)).toEqual({ iguales: 4, total: 5, cambian: ["Seña 1"] });
    expect(corto(c)).toMatch(/^[0-9A-F]{4} [0-9A-F]{4} [0-9A-F]{4}$/); expect(corto(codigoDe(otra))).not.toBe(corto(c));
    for (const v of ["", "a", "ñ", "x".repeat(500)]) expect(marca(v)).toMatch(/^[0-9a-v]{4}$/);
});

test("el enlace solo acepta un código bien escrito", () => {
    const c = codigoDe(UNAS); expect(delEnlace(`#vuelve=${c}`, 5)).toBe(c);
    for (const m of ["", "#vuelve=", `#vuelve=${c}0`, `#vuelve=${c.slice(1)}`, `#vuelve=${"z".repeat(20)}`, "#vuelve=<img src=x>", `#otra=${c}`]) expect(delEnlace(m, 5)).toBeNull();
});

test("el dibujo sale igual con el mismo código, distinto con otro, y no se sale del cuadro", () => {
    const a = dibujo("0123456789"); expect(dibujo("0123456789")).toEqual(a); expect(dibujo("0123456788")).not.toEqual(a); expect(a.length).toBeGreaterThan(8);
    const puntos = Array.from({ length: 40 }, (_, i) => dibujo(`c${i}`)).flat().flatMap((d) => [...d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map((m) => [+m[1], +m[2]])), xs = puntos.map((q) => q[0]), ys = puntos.map((q) => q[1]);
    expect(Math.min(...xs)).toBeGreaterThan(10); expect(Math.max(...xs)).toBeLessThan(190); expect(Math.min(...ys)).toBeGreaterThan(5); expect(Math.max(...ys)).toBeLessThan(245);
});

test("el ritmo: la misma mano se parece más que otra, aunque escriba más rápido", () => {
    const azar = azarCon(4), persona = () => Array.from({ length: FRASE.length - 1 }, () => 90 + azar() * 220), teclea = (p: number[], prisa: number) => { let t = 1000; return [t, ...p.map((x) => (t += x * prisa * (0.88 + azar() * 0.24)))]; };
    const yo = persona(), otra = persona(), a = ritmo(teclea(yo, 1)), b = ritmo(teclea(yo, 0.7)), c = ritmo(teclea(otra, 1));
    expect(a).toHaveLength(FRASE.length - 1); expect(parecido(a, a)).toBeCloseTo(1, 6); expect(parecido(a, b)).toBeGreaterThan(0.8); expect(parecido(a, c)).toBeLessThan(0.5);
    // Tiempos imposibles (dos letras a la vez, una pausa larga) no rompen la cuenta.
    expect(ritmo([0, 0, 0, 90000]).every(Number.isFinite)).toBe(true); expect(parecido([0, 0], [0, 0])).toBe(0);
});
