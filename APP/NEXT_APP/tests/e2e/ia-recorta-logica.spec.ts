import { expect, test } from "@playwright/test";
import { afinar, agrandar, cajaDe, ensanchar, preferida, recorteFino, soloLoTocado, tamanos } from "../../src/modules/ia/recorta/mascara";

/** Recorta: lo que pasa entre las máscaras del modelo y el recorte (elegir tamaño, limpiar y afinar el borde). */
const W = 32, H = 24;
/** Una máscara con rectángulos [x0, y0, x1, y1) del objeto: +4 adentro y −4 afuera. */
function con(...rects: number[][]) {
    const l = new Float32Array(W * H).fill(-4);
    for (const [x0, y0, x1, y1] of rects) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) l[y * W + x] = 4;
    return l;
}
const juntas = (...l: Float32Array[]) => { const r = new Float32Array(l.length * W * H); l.forEach((x, i) => r.set(x, i * W * H)); return r; };

test.describe("recorta: máscaras", () => {
    test("los tamaños van de menor a mayor y los que son casi iguales cuentan una vez", () => {
        const m = { ancho: W, alto: H, logits: juntas(con([4, 4, 20, 20]), con([8, 8, 12, 12]), con([4, 4, 20, 19])), notas: [0.9, 0.7, 0.95] };
        const t = tamanos(m);
        expect(t.map((x) => x.cual)).toEqual([1, 2]);
        expect(t[0].area).toBeCloseTo(16 / (W * H), 5);
    });

    test("se prefiere la de mejor nota, pero no una que es la foto entera ni una vacía", () => {
        const toda = con([0, 0, W, H]), auto = con([4, 4, 20, 20]), nada = con();
        expect(preferida({ ancho: W, alto: H, logits: juntas(toda, auto, nada), notas: [1.01, 0.8, 0.99] })).toBe(1);
        expect(preferida({ ancho: W, alto: H, logits: juntas(nada, nada, nada), notas: [0.9, 0.8, 0.7] })).toBe(-1);
    });

    test("queda solo lo que se tocó: las manchas sueltas se van", () => {
        const l = soloLoTocado(con([2, 2, 10, 10], [20, 12, 28, 20]), W, H, [[24, 15, 1]]);
        expect(l[15 * W + 24]).toBeGreaterThan(0);
        expect(l[5 * W + 5]).toBeLessThan(0);
    });

    test("con dos toques en partes separadas quedan las dos; si ninguno cae en la máscara, la más grande", () => {
        const dos = soloLoTocado(con([2, 2, 10, 10], [20, 12, 28, 20]), W, H, [[24, 15, 1], [5, 5, 1]]);
        expect([dos[15 * W + 24] > 0, dos[5 * W + 5] > 0]).toEqual([true, true]);
        const fuera = soloLoTocado(con([2, 2, 6, 6], [20, 8, 30, 20]), W, H, [[15, 2, 1]]);
        expect([fuera[3 * W + 3] > 0, fuera[12 * W + 25] > 0]).toEqual([false, true]);
    });

    test("un hoyito adentro se tapa; uno grande (el asa de una taza) se respeta", () => {
        const chico = con([2, 2, 30, 22]); chico[10 * W + 10] = -4;
        expect(soloLoTocado(chico, W, H, [[5, 5, 1]])[10 * W + 10]).toBeGreaterThan(0);
        const grande = con([2, 2, 30, 22]); for (let y = 8; y < 16; y++) for (let x = 10; x < 20; x++) grande[y * W + x] = -4;
        expect(soloLoTocado(grande, W, H, [[5, 5, 1]])[10 * W + 12]).toBeLessThan(0);
    });

    test("agrandar lleva la máscara al tamaño de la foto, con el borde en su lugar", () => {
        const a = agrandar(con([8, 6, 24, 18]), W, H, W * 5, H * 5);
        expect(a).toHaveLength(W * 5 * H * 5);
        const en = (x: number, y: number) => a[y * W * 5 + x];
        expect(en(80, 60)).toBe(1);
        expect(en(5, 5)).toBe(0);
        // El borde izquierdo cae en x = 40: a la mitad, y sube hacia adentro.
        expect(en(36, 60)).toBeLessThan(0.5);
        expect(en(43, 60)).toBeGreaterThan(0.5);
    });

    test("afinar pega el borde al de la foto", () => {
        // En la foto el objeto (claro) parte en x = 40; la máscara, corrida, en x = 37.
        const w = 80, h = 40, luz = new Float32Array(w * h), a = new Float32Array(w * h);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { luz[y * w + x] = x >= 40 ? 0.9 : 0.1; a[y * w + x] = x >= 37 ? 1 : 0; }
        const b = afinar(a, luz, w, h);
        expect(b[20 * w + 38]).toBeLessThan(0.35);
        expect(b[20 * w + 42]).toBeGreaterThan(0.9);
        expect(b[20 * w + 10]).toBe(0);
        expect(b[20 * w + 70]).toBe(1);
    });

    test("la caja encierra lo que se ve, y sin nada que ver no hay caja", () => {
        const a = new Float32Array(W * H); a[5 * W + 7] = 1; a[9 * W + 20] = 0.5; a[1 * W + 1] = 0.01;
        expect(cajaDe(a, W, H)).toEqual({ x: 7, y: 5, ancho: 14, alto: 5 });
        expect(cajaDe(new Float32Array(W * H), W, H)).toBeNull();
    });

    test("el recorte fino trabaja solo en la zona del objeto y calza con hacerlo en la foto entera", () => {
        const l = con([8, 6, 16, 14]), w = W * 10, h = H * 10, luz = new Float32Array(w * h).map((_, i) => ((i % w) >= 80 && (i % w) < 160 ? 0.8 : 0.2));
        const r = recorteFino(l, W, H, luz, w, h)!;
        expect(r.zona).toEqual({ x: 56, y: 36, ancho: 128, alto: 128 });
        const todo = afinar(agrandar(l, W, H, w, h), luz, w, h);
        for (const [x, y] of [[82, 100], [120, 100], [158, 100], [120, 62], [100, 138]]) expect(r.alfa[(y - 36) * 128 + x - 56]).toBeCloseTo(todo[y * w + x], 4);
        expect(recorteFino(con(), W, H, luz, w, h)).toBeNull();
        const ancho = ensanchar(r.alfa, 128, 128, 4), suma = (a: Float32Array) => a.reduce((s, v) => s + (v > 0.5 ? 1 : 0), 0);
        expect(suma(ancho)).toBeGreaterThan(suma(r.alfa));
    });
});
