/** Lo que la fuente deja para más cerca y el mapa necesita antes. */
import { Grupos, junta, unidas } from "../../src/modules/mapa/adelgaza";
import { capas, escribeCapa, PUNTO, type Capa, type Forma } from "../../src/modules/mapa/mvt";

const LADO = 4096, MITAD = LADO / 2;
export type Hija = readonly [dx: 0 | 1, dy: 0 | 1, adelgazada: Uint8Array];

/** Corta una línea en el borde que la hija comparte con sus hermanas. Hacia afuera conserva lo que sobra: tapa la costura con la tesela vecina. */
function corta(c: Capa, a: number, b: number, dx: 0 | 1, dy: 0 | 1): Int32Array[] {
    const [x0, x1] = dx ? [0, Infinity] : [-Infinity, LADO], [y0, y1] = dy ? [0, Infinity] : [-Infinity, LADO], salida: number[][] = [];
    let u: number[] | null = null;
    const pon = (x: number, y: number) => { const X = Math.round((x + dx * LADO) / 2), Y = Math.round((y + dy * LADO) / 2); if (!u) salida.push((u = [])); if (u.length < 2 || u.at(-2) !== X || u.at(-1) !== Y) u.push(X, Y); };
    for (let i = a; i + 3 < b; i += 2) {
        const px = c.xy[i]!, py = c.xy[i + 1]!, qx = c.xy[i + 2]!, qy = c.xy[i + 3]!, d = [px - qx, qx - px, py - qy, qy - py], q = [px - x0, x1 - px, py - y0, y1 - py];
        let t0 = 0, t1 = 1, fuera = false;
        for (let k = 0; k < 4; k++) { if (d[k] === 0) { if (q[k]! < 0) fuera = true; } else { const r = q[k]! / d[k]!; if (d[k]! < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r); } }
        if (fuera || t0 > t1) { u = null; continue; }
        if (t0 > 0) u = null;
        pon(px + (qx - px) * t0, py + (qy - py) * t0); pon(px + (qx - px) * t1, py + (qy - py) * t1);
        if (t1 < 1) u = null;
    }
    return salida.filter((l) => l.length >= 4).map((l) => Int32Array.from(l));
}

/** Al redondear, dos mitades de una calle pueden quedar corridas un punto en el corte. Se pegan. */
function pega(l: Int32Array[]): Int32Array[] {
    const puntas: Int32Array[] = [];
    for (const t of l) for (const i of [0, t.length - 2]) {
        if (t[i] !== MITAD && t[i + 1] !== MITAD) continue;
        const ya = puntas.find((p) => Math.abs(p[0]! - t[i]!) <= 2 && Math.abs(p[1]! - t[i + 1]!) <= 2);
        if (ya) { t[i] = ya[0]!; t[i + 1] = ya[1]!; } else puntas.push(Int32Array.of(t[i]!, t[i + 1]!));
    }
    return l;
}

/** Una capa entera, lista para volver a escribirse. */
const figurasDe = (c: Capa): Forma[] => Array.from({ length: c.figuras }, (_, i) => { c.lee(i); return { tipo: c.tipo, p: Object.fromEntries(c.claves.flatMap((k, j) => { const v = c.de(j); return v === undefined ? [] : [[k, v as string | number]]; })), trazos: Array.from({ length: c.trazos }, (_, t) => c.xy.slice(t ? c.fines[t - 1] : 0, c.fines[t])) }; });

/** De lejos la fuente nombra solo los países grandes. Aquí van también los de `q` niveles más cerca: cuáles caben lo decide el mapa al dibujar. */
export function conPaises(madre: Uint8Array, q: number, hija: (dx: number, dy: number) => Uint8Array | undefined): Uint8Array {
    const partes: Uint8Array[] = [], n = 2 ** q;
    let lugares: Forma[] = [];
    for (const c of capas(madre, () => true)) if (c.nombre === "lugares") lugares = figurasDe(c); else partes.push(escribeCapa(c.nombre, figurasDe(c)));
    const ya = new Set(lugares.map((f) => f.p.n));
    for (let dy = 0; dy < n; dy++) for (let dx = 0; dx < n; dx++) for (const c of capas(hija(dx, dy) ?? new Uint8Array(0), (k) => k === "lugares")) for (const f of figurasDe(c)) {
        if (f.p.k !== 1 || ya.has(f.p.n)) continue;
        const [x, y] = f.trazos[0] as unknown as [number, number];
        ya.add(f.p.n); lugares.push({ ...f, trazos: [Int32Array.of(Math.round((x + dx * LADO) / n), Math.round((y + dy * LADO) / n))] });
    }
    return junta(...partes, escribeCapa("lugares", lugares));
}

/**
 * La tesela 14 con las vías y los servicios de sus cuatro hijas del nivel 15. Protomaps deja para el 15 las calles de acceso privado: condominios
 * y parcelaciones donde también vive gente. Así caben en una sola tesela, sin pedir un nivel más.
 */
export function conHijas(madre: Uint8Array, hijas: readonly Hija[]): Uint8Array {
    if (!hijas.length) return madre;
    const vias = new Grupos(), puntos: Forma[] = [], partes: Uint8Array[] = [], figuras = new Map<string, Forma[]>();
    // De la madre queda todo lo que no viene mejor en las hijas.
    for (const c of capas(madre, (n) => n !== "vias" && n !== "puntos")) figuras.set(c.nombre, figurasDe(c));
    for (const [dx, dy, b] of hijas) for (const c of capas(b, (n) => n === "vias" || n === "puntos")) {
        const k = c.clave("k"), n = c.clave("n"), r = c.clave("r"), f = c.clave("f");
        for (let i = 0; i < c.figuras; i++) {
            c.lee(i);
            const p = { k: Number(c.de(k)), n: String(c.de(n) ?? ""), r: String(c.de(r) ?? ""), f: Number(c.de(f) ?? 0) };
            if (c.nombre === "puntos") { const [x, y] = [c.xy[0]!, c.xy[1]!]; if (x >= 0 && y >= 0 && x < LADO && y < LADO) puntos.push({ tipo: PUNTO, p: { k: p.k, n: p.n }, trazos: [Int32Array.of(Math.round((x + dx * LADO) / 2), Math.round((y + dy * LADO) / 2))] }); continue; }
            for (let t = 0, a = 0; t < c.trazos; t++) { vias.suma(p, corta(c, a, c.fines[t]!, dx, dy)); a = c.fines[t]!; }
        }
    }
    for (const g of vias.lista) pega(g.trazos);
    figuras.set("vias", unidas(vias)); figuras.set("puntos", puntos);
    for (const n of ["agua", "suelo", "vias", "limites", "lugares", "puntos"]) partes.push(escribeCapa(n, figuras.get(n) ?? []));
    return junta(...partes);
}
