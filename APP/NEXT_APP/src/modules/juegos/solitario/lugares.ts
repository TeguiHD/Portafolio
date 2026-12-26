import type { Lugar, Mesa } from "./motor";

/** Dónde va cada carta en una mesa de W × H. Todo en píxeles, desde la esquina de arriba a la izquierda. Sin DOM. */
export interface Sitio { x: number; y: number; z: number; tapada: boolean; /** Tiene otra justo encima, en el mismo lugar: no da sombra (la suma de 24 se ve como un borde negro). */ bajo?: boolean }
export interface Plano { w: number; h: number; cartas: ReadonlyMap<number, Sitio>; mazo: { x: number; y: number }; lugares: Record<string, { x: number; y: number; alto: number }> }
export const ALTO = 1.42;

export function acomodar(m: Mesa, W: number, H: number): Plano {
    const g = Math.max(4, W * 0.016), w = Math.floor(Math.min((W - g * 8) / 7, (H * 0.27) / ALTO)), h = Math.round(w * ALTO), paso = (W - g * 2 - w) / 6;
    const x = (i: number) => g + i * paso, arriba = g, abajo = Math.round(arriba + h + Math.max(8, h * 0.14)), cabe = H - abajo - g, cartas = new Map<number, Sitio>(), lugares: Plano["lugares"] = {};
    // El mazo se levanta un poco cada tantas cartas: se nota cuánto queda.
    m.mazo.forEach((c, i) => cartas.set(c, { x: x(0), y: arriba - Math.floor(i / 6) * 1.2, z: i, tapada: true, bajo: i < m.mazo.length - 1 }));
    const abanico = Math.min(paso * 0.42, w * 0.44), ver = m.saca === 3 ? Math.min(3, m.pozo.length) : Math.min(1, m.pozo.length);
    m.pozo.forEach((c, i) => cartas.set(c, { x: x(1) + Math.max(0, i - (m.pozo.length - ver)) * abanico, y: arriba, z: 30 + i, tapada: false, bajo: i < m.pozo.length - ver }));
    lugares.p = { x: x(1) + Math.max(0, ver - 1) * abanico, y: arriba, alto: h };
    m.montones.forEach((v, p) => { lugares[`f${p}`] = { x: x(3 + p), y: arriba, alto: h }; for (let k = 0; k < v; k++) cartas.set(p * 13 + k, { x: x(3 + p), y: arriba, z: 60 + k, tapada: false, bajo: k < v - 1 }); });
    m.columnas.forEach((c, i) => {
        const bajo = c.tapadas, sobre = Math.max(0, c.cartas.length - bajo - 1), pide = bajo * 0.15 * h + sobre * 0.31 * h, f = pide > cabe - h ? (cabe - h) / pide : 1; let y = abajo;
        c.cartas.forEach((q, k) => { cartas.set(q, { x: x(i), y: Math.round(y), z: 80 + k, tapada: k < bajo }); y += (k < bajo ? 0.15 : 0.31) * h * f; });
        lugares[`c${i}`] = { x: x(i), y: abajo, alto: c.cartas.length ? cartas.get(c.cartas.at(-1)!)!.y - abajo + h : h };
    });
    return { w, h, cartas, mazo: { x: x(0), y: arriba }, lugares };
}
/** De esos lugares, el que más tapa una carta con su esquina en (x, y). */
export function bajoLaCarta(p: Plano, lugares: readonly Lugar[], x: number, y: number): Lugar | null {
    let mejor: Lugar | null = null, cuanto = p.w * p.h * 0.06;
    for (const l of lugares) { const r = p.lugares[l]!, a = Math.max(0, Math.min(x, r.x) + p.w - Math.max(x, r.x)) * Math.max(0, Math.min(y + p.h, r.y + r.alto) - Math.max(y, r.y)); if (a > cuanto) { mejor = l; cuanto = a; } }
    return mejor;
}
/** La más cercana en esa dirección, o null si no hay: entonces la flecha mueve la página como siempre. */
export function haciaDonde<T>(puntos: readonly { id: T; x: number; y: number }[], desde: { x: number; y: number }, tecla: string): T | null {
    const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[tecla]; if (!d) return null;
    let mejor: T | null = null, menos = Infinity;
    for (const p of puntos) { const dx = p.x - desde.x, dy = p.y - desde.y, a = dx * d[0] + dy * d[1], b = Math.abs(dx * d[1]) + Math.abs(dy * d[0]); if (a < 4) continue; const c = a + b * 2.5; if (c < menos) { menos = c; mejor = p.id; } }
    return mejor;
}
