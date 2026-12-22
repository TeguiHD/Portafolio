import { expect, test } from "@playwright/test";
import { maquetaGlb } from "../../src/modules/barrio/exportar";
import { crearKit } from "../../src/modules/barrio/kit";
import { MAQUETAS, type NombreMaqueta } from "../../src/modules/barrio/maquetas";

/** El archivo 3D de cada lugar: un GLB bien formado, en metros, con las caras hacia afuera y los colores de la hora pedida. */
interface Gltf { accessors: { count: number; min?: number[]; max?: number[]; byteOffset?: number; bufferView: number }[]; bufferViews: { byteOffset: number; byteLength: number }[]; buffers: { byteLength: number }[]; nodes: { name: string }[] }
function abrir(a: Uint8Array) {
    const v = new DataView(a.buffer), largo = v.getUint32(12, true), g = JSON.parse(new TextDecoder().decode(a.subarray(20, 20 + largo))) as Gltf, datos = a.slice(28 + largo).buffer;
    return { v, g, vista: (i: number) => { const b = g.bufferViews[g.accessors[i].bufferView]; return [datos, b.byteOffset, b.byteLength] as const; } };
}

for (const nombre of Object.keys(MAQUETAS) as NombreMaqueta[]) test(`${nombre}: el archivo está completo y mira hacia afuera`, () => {
    const k = crearKit({ temporada: null, modesto: false }); MAQUETAS[nombre](k);
    const malla = k.terminar(), a = maquetaGlb(malla, { nombre }), { v, g, vista } = abrir(a);
    expect([v.getUint32(0, true), v.getUint32(4, true), v.getUint32(8, true)]).toEqual([0x46546c67, 2, a.length]);
    expect(g.nodes[0].name).toBe(nombre);
    expect(g.accessors[3].count, "todos los triángulos").toBe(malla.n);
    expect(g.accessors[0].count, "vértices repetidos, unidos").toBeLessThan(malla.n);
    for (const x of [...g.accessors[0].min!, ...g.accessors[0].max!]) expect(Math.abs(x)).toBeLessThan(40);
    const [d0, o0, l0] = vista(0), [d1, o1, l1] = vista(1), [d3, o3, l3] = vista(3);
    const P = new Float32Array(d0, o0, l0 / 4), N = new Float32Array(d1, o1, l1 / 4), I = new Uint32Array(d3, o3, l3 / 4);
    let alReves = 0;
    for (let t = 0; t < I.length; t += 3) {
        const [i, j, q] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], e = (b: number, m: number) => P[b + m] - P[i + m];
        const c = [e(j, 1) * e(q, 2) - e(j, 2) * e(q, 1), e(j, 2) * e(q, 0) - e(j, 0) * e(q, 2), e(j, 0) * e(q, 1) - e(j, 1) * e(q, 0)];
        if (c[0] * N[i] + c[1] * N[i + 1] + c[2] * N[i + 2] < -1e-6) alReves++;
    }
    expect(alReves).toBe(0);
    expect(a.length, "cabe en un correo").toBeLessThan(8_000_000);
});

test("de noche salen los colores de noche", () => {
    const k = crearKit({ temporada: null, modesto: false }); MAQUETAS.kiosko(k);
    const malla = k.terminar(), color = (noche: boolean) => { const { vista } = abrir(maquetaGlb(malla, { noche })), [d, o, l] = vista(2); return new Uint16Array(d, o, l / 2).reduce((s, x) => s + x, 0) / l; };
    expect(color(true)).not.toBeCloseTo(color(false), 0);
});
