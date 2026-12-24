import type { Juego } from "./motor";

/** Dónde va cada carta en la pantalla. Solo cuentas: la página las mueve con transiciones y las pruebas las revisan. */
export interface Lugar { x: number; y: number; /** Tamaño, respecto de una carta de la mano. */ s: number; r: number; z: number; donde: "mano" | "pozo" | "juego" }
export interface Caja { x: number; y: number; w: number; h: number }
export interface Plano {
    /** Medida de una carta de la mano. */
    w: number; h: number; cartas: Map<number, Lugar>; mazo: Lugar; pozo: Lugar; juegos: Caja[]; mano: Caja; filas: number; porFila: number; paso: number;
    /** Dónde está cada persona, en el orden en que juegan después de mí. */
    gente: { x: number; y: number }[];
}
export const ALTO = 1.42, BORDE = 12;
/** Un giro chico y siempre igual para cada carta: el pozo no queda perfecto. */
const torcida = (c: number) => (((c * 47) % 11) - 5) * 1.1;

export function acomodar({ W, H, arriba, abajo, mano, pozo, juegos, elegidas, rivales }: { W: number; H: number; arriba: number; abajo: number; mano: readonly number[]; pozo: readonly number[]; juegos: readonly Pick<Juego, "cartas" | "clase">[]; elegidas: ReadonlySet<number>; rivales: number }): Plano {
    const angosta = W < 640, n = Math.max(1, mano.length), libre = Math.max(120, H - arriba - abajo), w = Math.max(30, Math.min(angosta ? W * 0.165 : W * 0.098, (libre * (angosta ? 0.23 : 0.33)) / ALTO, 150)), h = w * ALTO;
    const filas = angosta && n > 8 ? 2 : 1, porFila = Math.ceil(n / filas), paso = porFila > 1 ? Math.min(w * (angosta ? 0.94 : 0.72), (W - 2 * BORDE - w) / (porFila - 1)) : 0, sube = h * 0.17, entre = h * 0.6;
    const pie = H - abajo - 6, altoMano = h + (filas - 1) * entre + (angosta ? 0 : 8), tope = pie - altoMano, cartas = new Map<number, Lugar>();
    mano.forEach((c, i) => {
        const f = Math.floor(i / porFila), k = i % porFila, en = Math.min(porFila, n - f * porFila), m = k - (en - 1) / 2, arco = angosta || en < 3 ? 0 : (m / ((en - 1) / 2)) ** 2 * 9;
        cartas.set(c, { x: W / 2 + m * paso, y: tope + h / 2 + f * entre + arco - (elegidas.has(c) ? sube : 0), s: 1, r: angosta ? 0 : m * 1.1, z: 100 + i, donde: "mano" });
    });
    // Entre la gente y la mano: los montones, y a su lado o debajo lo que se va bajando.
    const y0 = arriba + 8, y1 = tope - sube - 6, alto = Math.max(40, y1 - y0), hay = juegos.length > 0;
    const sm = Math.min(1.08, (hay ? (angosta ? alto * 0.36 : alto * 0.6) : alto * 0.86) / h), aire = w * sm * 0.32, wm = w * sm;
    const cy = hay && angosta ? y0 + (h * sm) / 2 : y0 + alto / 2, cx = hay && !angosta ? BORDE + 6 + wm + aire / 2 : W / 2;
    const mazo: Lugar = { x: cx - wm / 2 - aire / 2, y: cy, s: sm, r: 0, z: 1, donde: "pozo" }, monton: Lugar = { x: cx + wm / 2 + aire / 2, y: cy, s: sm, r: 0, z: 1, donde: "pozo" };
    pozo.forEach((c, i) => cartas.set(c, { ...monton, r: torcida(c), z: 2 + i }));
    const zona: Caja = hay && !angosta ? { x: cx + wm + aire * 1.8, y: y0, w: W - BORDE - (cx + wm + aire * 1.8), h: alto } : { x: BORDE, y: y0 + h * sm + 10, w: W - 2 * BORDE, h: alto - h * sm - 10 };
    let g = Math.min(w * 0.86, 104), cajas: Caja[] = [];
    for (let i = 0; hay && i < 40; i++, g *= 0.93) {
        cajas = []; let x = 0, y = 0; const fila = g * ALTO + 9, ancho = (j: Pick<Juego, "cartas">) => g + (j.cartas.length - 1) * g * 0.44;
        for (const j of juegos) { const a = Math.min(ancho(j), zona.w); if (x && x + a > zona.w) { x = 0; y += fila; } cajas.push({ x, y, w: a, h: g * ALTO }); x += a + g * 0.38; }
        if (y + g * ALTO <= zona.h || g < 17) { const sobra = Math.max(0, (zona.h - y - g * ALTO) / 2); for (const ca of cajas) { ca.x += zona.x; ca.y += zona.y + (angosta ? 0 : sobra); } break; }
    }
    juegos.forEach((j, i) => { const ca = cajas[i]!, p = j.cartas.length > 1 ? (ca.w - g) / (j.cartas.length - 1) : 0; j.cartas.forEach((c, k) => cartas.set(c, { x: ca.x + g / 2 + k * p, y: ca.y + ca.h / 2, s: g / w, r: 0, z: 10 + k, donde: "juego" })); });
    return { w, h, cartas, mazo, pozo: monton, juegos: cajas, mano: { x: BORDE, y: tope, w: W - 2 * BORDE, h: altoMano }, filas, porFila, paso, gente: Array.from({ length: rivales }, (_, i) => ({ x: (W * (i + 0.5)) / rivales, y: arriba * 0.45 })) };
}
/** En qué posición de la mano quedaría una carta soltada en (x, y). */
export function posicion(p: Plano, W: number, n: number, x: number, y: number): number {
    const f = p.filas > 1 && y > p.mano.y + p.h * 0.55 ? 1 : 0, en = Math.min(p.porFila, n - f * p.porFila), k = Math.round((x - W / 2) / (p.paso || 1) + (en - 1) / 2);
    return Math.max(0, Math.min(n - 1, f * p.porFila + Math.max(0, Math.min(en - 1, k))));
}
export const dentro = (c: Caja, x: number, y: number, m = 0) => x >= c.x - m && x <= c.x + c.w + m && y >= c.y - m && y <= c.y + c.h + m;
