import { cruz, punto, resta, uno, type V3 } from "./tresd";

/** Un taller de piezas por código: cajas, tornos, esferas y tubos. Ocho números por vértice: posición, normal, material y pieza. */
const T = Math.PI * 2;
export interface Anillo { z: number; rx: number; ry: number; m: number; x?: number; y?: number; /** Canto vivo: no se suaviza con lo de al lado. */ filo?: boolean }

export class Taller {
    readonly d: number[] = [];
    /** `pieza`: a qué cosa que se mueve pertenece lo que se está modelando. */
    constructor(public pieza = 0) {}
    v(p: V3, n: V3, m: number) { this.d.push(p[0], p[1], p[2], n[0], n[1], n[2], m, this.pieza); }
    tri(a: V3, b: V3, c: V3, m: number, hacia: V3) { let n = uno(cruz(resta(b, a), resta(c, a))); if (punto(n, hacia) < 0) { n = [-n[0], -n[1], -n[2]]; [b, c] = [c, b]; } for (const p of [a, b, c]) this.v(p, n, m); }
    cuad(a: V3, b: V3, c: V3, d: V3, m: number, hacia: V3) { this.tri(a, b, c, m, hacia); this.tri(a, c, d, m, hacia); }
    /** Caja con el canto de arriba biselado. */
    caja(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: number, b = 0) {
        const t = z1 - b;
        this.cuad([x0 + b, y0 + b, z1], [x1 - b, y0 + b, z1], [x1 - b, y1 - b, z1], [x0 + b, y1 - b, z1], m, [0, 0, 1]);
        for (const [a, c, n] of [[[x0, y0], [x1, y0], [0, -1]], [[x0, y1], [x1, y1], [0, 1]], [[x0, y0], [x0, y1], [-1, 0]], [[x1, y0], [x1, y1], [1, 0]]] as [number, number][][]) {
            this.cuad([a[0], a[1], z0], [c[0], c[1], z0], [c[0], c[1], t], [a[0], a[1], t], m, [n[0], n[1], 0]);
            const dentro = (p: number[]): V3 => [p[0] + (p[0] === x0 ? b : -b), p[1] + (p[1] === y0 ? b : -b), z1];
            if (b) this.cuad([a[0], a[1], t], [c[0], c[1], t], dentro(c), dentro(a), m, [n[0], n[1], 1]);
        }
    }
    /** Un sólido por anillos, de abajo hacia arriba. `m` de cada anillo pinta el tramo que parte de él. */
    torno(anillos: Anillo[], lados: number, tapas = true, cuadrado = 1) {
        const f = (v: number) => Math.sign(v) * Math.abs(v) ** cuadrado;
        const en = (a: Anillo, k: number): V3 => { const t = (T * k) / lados; return [(a.x ?? 0) + a.rx * f(Math.cos(t)), (a.y ?? 0) + a.ry * f(Math.sin(t)), a.z]; };
        const cara = (i: number, k: number): V3 => {
            const a = anillos[i], b = anillos[i + 1], g = (T * k) / lados, e = 0.02, q = a.rx + a.ry > b.rx + b.ry ? a : b;
            const tan: V3 = [q.rx * (f(Math.cos(g + e)) - f(Math.cos(g - e))), q.ry * (f(Math.sin(g + e)) - f(Math.sin(g - e))), 0], sube = resta(en(b, k), en(a, k)), n = uno(cruz(tan, sube));
            return punto(n, [Math.cos(g), Math.sin(g), 0]) < -0.001 ? [-n[0], -n[1], -n[2]] : n;
        };
        const normal = (i: number, j: number, k: number): V3 => { const a = cara(i, k), o = j === i ? i - 1 : i + 1; if (anillos[j].filo || o < 0 || o >= anillos.length - 1) return a; const b = cara(o, k); return uno([a[0] + b[0], a[1] + b[1], a[2] + b[2]]); };
        for (let i = 0; i + 1 < anillos.length; i++) for (let k = 0; k < lados; k++) {
            const m = anillos[i].m, [p, q, r, s] = [en(anillos[i], k), en(anillos[i], k + 1), en(anillos[i + 1], k + 1), en(anillos[i + 1], k)], [np, nq, nr, ns] = [normal(i, i, k), normal(i, i, k + 1), normal(i, i + 1, k + 1), normal(i, i + 1, k)];
            this.v(p, np, m); this.v(q, nq, m); this.v(r, nr, m); this.v(p, np, m); this.v(r, nr, m); this.v(s, ns, m);
        }
        if (tapas) for (const [a, h] of [[anillos[0], -1], [anillos[anillos.length - 1], 1]] as const) for (let k = 0; k < lados; k++) this.tri([a.x ?? 0, a.y ?? 0, a.z], en(a, k), en(a, k + 1), a.m, [0, 0, h]);
    }
    esfera(c: V3, r: V3, m: number, lados: number, pisos: number) {
        const p = (i: number, k: number): [V3, V3] => { const a = Math.PI * (i / pisos - 0.5), t = (T * k) / lados, n: V3 = [Math.cos(t) * Math.cos(a), Math.sin(t) * Math.cos(a), Math.sin(a)]; return [[c[0] + n[0] * r[0], c[1] + n[1] * r[1], c[2] + n[2] * r[2]], uno([n[0] / r[0], n[1] / r[1], n[2] / r[2]])]; };
        for (let i = 0; i < pisos; i++) for (let k = 0; k < lados; k++) for (const [a, b] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) { const [q, n] = p(i + a, k + b); this.v(q, n, m); }
    }
    /** Un tubo a lo largo de y, por tramos [y, radio, material]. */
    tubo(x: number, z: number, tramos: [number, number, number][], lados: number) {
        for (let i = 0; i + 1 < tramos.length; i++) {
            const [y0, r0, m] = tramos[i], [y1, r1] = tramos[i + 1];
            for (let k = 0; k < lados; k++) {
                const g = [k, k + 1].map((q) => (T * q) / lados), n = g.map((a): V3 => [Math.cos(a), 0, Math.sin(a)]), p = (q: number, y: number, r: number): V3 => [x + n[q][0] * r, y, z + n[q][2] * r];
                if (Math.abs(y1 - y0) < 1e-6) { this.cuad(p(0, y0, r0), p(1, y0, r0), p(1, y1, r1), p(0, y1, r1), m, [0, r1 > r0 ? -1 : 1, 0]); continue; }
                for (const [a, y, r] of [[0, y0, r0], [1, y0, r0], [1, y1, r1], [0, y0, r0], [1, y1, r1], [0, y1, r1]] as const) this.v(p(a, y, r), n[a], m);
            }
        }
    }
}
