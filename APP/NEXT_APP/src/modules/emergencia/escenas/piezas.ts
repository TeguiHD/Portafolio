import { agua, C, emite, pasto, type Kit, type Pintura, type V3 } from "../../barrio/kit";

/** Las piezas que se repiten en las escenas de emergencia. Todo está hecho con el mismo juego de armar que las maquetas del sitio. */
export const PIEL = 0xd9a07a, BARRO = 0x8a6a4c, TIERRA = 0x9b7a55, CENIZA = 0x8d9199, PELIGRO = 0xd6402f, /** Cruz blanca sobre verde, la señal de primeros auxilios (ISO 7010). La cruz roja es un emblema protegido. */ AUXILIO = 0x1f8a4c;
/** El frente de las casas queda a la sombra: con un poco de luz propia no se ve gris. */
export const MURO = emite(0xf3dfba, 0.3);
export const barro = emite(BARRO, 0, 6);

/** Un trozo de suelo redondeado: `r` es la mitad del lado. */
export function isla(k: Kit, r = 3, suelo: Pintura = pasto, canto: Pintura = TIERRA, alto = 0.5) {
    const p: [number, number][] = [], n = 8, c = r * 0.34;
    for (const [sx, sz, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]] as const) for (let i = 0; i <= n; i++) { const a = ((a0 + i / n) * Math.PI) / 2; p.push([sx * (r - c) + c * Math.cos(a), sz * (r - c) + c * Math.sin(a)]); }
    k.plano(p, 0, suelo); k.borde(p, -alto, 0, canto);
}
export interface Casa { ancho?: number; alto?: number; fondo?: number; muro?: Pintura; techo?: Pintura; vidrio?: Pintura; puerta?: Pintura }
/** Una casa de un piso con techo a dos aguas; el frente mira a +z. */
export function casa(k: Kit, x: number, z: number, a = 0, { ancho = 2.4, alto = 1.5, fondo = 1.9, muro = MURO, techo = C.teja, vidrio = 0x3d6f8c, puerta = C.madera }: Casa = {}) {
    k.girar(x, 0, z, a, () => {
        const w = ancho / 2, l = fondo / 2, t = alto + ancho * 0.36, v = 0.22;
        k.sombra(0, 0, ancho * 0.75, fondo * 0.8, 0.6);
        k.caja(0, alto / 2, 0, ancho, alto, fondo, muro);
        for (const s of [1, -1]) k.cara([[-w, alto, s * l], [w, alto, s * l], [0, t, s * l]], muro, [0, 0, s]);
        for (const s of [1, -1]) k.viga([s * (w + v), alto - 0.12, 0], [0, t + 0.06, 0], fondo + 2 * v, 0.12, techo);
        k.caja(-w * 0.42, 0.5, l + 0.02, 0.5, 1, 0.06, puerta); k.caja(w * 0.42, 0.86, l + 0.02, 0.66, 0.56, 0.06, C.blanco); k.caja(w * 0.42, 0.86, l + 0.05, 0.54, 0.44, 0.04, vidrio);
        k.caja(w + 0.02, 0.86, 0, 0.06, 0.56, 0.7, C.blanco); k.caja(w + 0.05, 0.86, 0, 0.04, 0.44, 0.58, vidrio);
    });
}
/** Una llama de tres capas. */
export function llama(k: Kit, x: number, y: number, z: number, s = 1) {
    k.sinSombra(() => {
        k.tubo([x, y, z], [x + 0.06 * s, y + 1.15 * s, z], 0.34 * s, emite(0xe5482d, 0.75), 7, 0); k.tubo([x + 0.14 * s, y, z + 0.16 * s], [x + 0.2 * s, y + 0.82 * s, z + 0.12 * s], 0.24 * s, emite(0xff8a26, 0.9), 6, 0);
        k.tubo([x + 0.02 * s, y, z + 0.24 * s], [x + 0.02 * s, y + 0.5 * s, z + 0.22 * s], 0.15 * s, emite(0xffd35c, 1), 6, 0);
    });
    k.brillo(x, y + 0.5 * s, z, 1.5 * s, 0xff8a26, 0.4, false); k.lampara(x, y + 0.6 * s, z, 2.4 * s, 0xff8a26, 0.7, 0.7);
}
/** Bocanadas de humo o ceniza que suben desde un punto. */
export function nube(k: Kit, x: number, y: number, z: number, s = 1, c: Pintura = CENIZA, n = 4, dx = 0.35, dy = 0.62) {
    k.sinSombra(() => { for (let i = 0; i < n; i++) { const r = (0.3 + 0.13 * i) * s; k.bola(x + dx * i * s + (k.azar() - 0.5) * 0.24 * s, y + dy * i * s, z + (k.azar() - 0.5) * 0.3 * s, r * 1.15, r * 0.9, r, c, 8, 5, 0.22); } });
}
/** Bruma baja: bultos lisos y claros, que no se confunden con piedras. */
export function bruma(k: Kit, x: number, y: number, z: number, s = 1, c: Pintura = emite(0xc9c4bd, 0.35)) {
    k.sinSombra(() => { for (const [dx, dy, dz, r] of [[0, 0, 0, 0.5], [0.52, 0.05, 0.1, 0.4], [-0.5, 0.02, 0.06, 0.38], [0.2, 0.24, -0.06, 0.36], [0.95, -0.05, 0.04, 0.24], [-0.9, -0.06, 0.02, 0.22]] as const) k.bola(x + dx * s, y + dy * s, z + dz * s, r * s, r * 0.62 * s, r * 0.8 * s, c, 14, 9); });
}
export function auto(k: Kit, x: number, z: number, a = 0, c: Pintura = C.azul, luces = false) {
    k.girar(x, 0, z, a, () => {
        k.sombra(0, 0, 1.25, 0.72, 0.75); k.caja(0, 0.44, 0, 2.2, 0.44, 1, c, 0.12); k.caja(-0.12, 0.82, 0, 1.2, 0.42, 0.88, c, 0.12); k.caja(-0.12, 0.82, 0, 1.06, 0.3, 0.92, 0x27455a, 0.05); k.caja(-0.12, 0.82, 0, 1.24, 0.3, 0.76, 0x27455a, 0.05);
        for (const u of [-0.7, 0.7]) for (const v of [-0.46, 0.46]) { k.tubo([u, 0.24, v - 0.08], [u, 0.24, v + 0.08], 0.24, C.negro, 12); k.tubo([u, 0.24, v + Math.sign(v) * 0.085], [u, 0.24, v + Math.sign(v) * 0.095], 0.12, C.zincClaro, 8); }
        for (const v of [-0.32, 0.32]) { k.caja(1.1, 0.48, v, 0.05, 0.14, 0.2, emite(0xfff1c4, luces ? 1 : 0.3)); if (luces) { k.brillo(1.2, 0.5, v, 0.9, 0xffe2a0, 0.6, false); k.charco(2.1, v, 1.8, 0.9, 0xffe2a0, 0.35, 0.014, false); } k.caja(-1.1, 0.48, v, 0.05, 0.12, 0.2, PELIGRO); }
    });
}
/** Un cerro: media esfera achatada que nunca asoma por debajo del suelo. */
export function loma(k: Kit, x: number, z: number, w: number, h: number, l: number, c: Pintura = 0x7f9a55, lados = 11) {
    const M = 4, d = Array.from({ length: lados * (M + 1) }, () => 1 + (k.azar() - 0.5) * 0.12), p = (i: number, j: number): [number, number, number] => { const a = (Math.PI / 2) * (j / M), t = (2 * Math.PI * (i + j * 0.5)) / lados, r = d[(i % lados) + j * lados]!; return j === M ? [x, h, z] : [x + w * Math.cos(t) * Math.cos(a) * r, h * Math.sin(a) * r, z + l * Math.sin(t) * Math.cos(a) * r]; };
    k.sombra(x, z, w * 1.05, l * 1.05, 0.4);
    for (let j = 0; j < M; j++) for (let i = 0; i < lados; i++) { const A = p(i, j), B = p(i + 1, j), Q = p(i, j + 1), R = p(i + 1, j + 1); for (const t of j === M - 1 ? [[A, Q, B]] : [[A, Q, B], [B, Q, R]]) { const [u, v, o] = t as unknown as [V3, V3, V3], e = [v[0] - u[0], v[1] - u[1], v[2] - u[2]], f = [o[0] - u[0], o[1] - u[1], o[2] - u[2]], m = [e[1]! * f[2]! - e[2]! * f[1]!, e[2]! * f[0]! - e[0]! * f[2]!, e[0]! * f[1]! - e[1]! * f[0]!], g = Math.hypot(...m) || 1; k.cara([u, v, o], c, [m[0]! / g, m[1]! / g, m[2]! / g]); } }
}
/** Una subida pareja hacia +x, desde `x0` a ras de suelo hasta `h` en el borde; `sube` dice a qué altura queda cada punto. */
export const SUBE = { x0: -0.1, x1: 2.98, h: 1.55 }, sube = (x: number) => Math.max(0, ((x - SUBE.x0) / (SUBE.x1 - SUBE.x0)) * SUBE.h);
export function subida(k: Kit, camino = true, w = 2) {
    const { x0, x1, h } = SUBE, g = Math.hypot(x1 - x0, h), n: V3 = [-h / g, (x1 - x0) / g, 0], cinta = (a: number, b: number, z0: number, z1: number, y: number): V3[] => [[a, sube(a) + y, z1], [b, sube(b) + y, z1], [b, sube(b) + y, z0], [a, sube(a) + y, z0]];
    k.cara(cinta(x0, x1, -w, w, 0.004), 0x86a65a, n); for (const s of [-1, 1]) k.cara([[x0, 0, s * w], [x1, 0, s * w], [x1, h, s * w]], TIERRA, [0, 0, s]); k.cara([[x1, 0, -w], [x1, 0, w], [x1, h, w], [x1, h, -w]], TIERRA, [1, 0, 0]);
    if (camino) k.cara(cinta(x0, x1, -0.55, 0.55, 0.012), 0xcdb68a, n);
}
/** El mar ocupa el lado izquierdo de la escena, con su orilla de arena. */
export function costa(k: Kit, r: number, x: number, mar: Pintura = agua) {
    const orilla = (d: number): [number, number][] => Array.from({ length: 13 }, (_, i) => { const z = -r + (2 * r * i) / 12; return [x + d + 0.16 * Math.sin(i * 1.1), z]; }), e = r * 0.34;
    // Las esquinas del mar siguen el borde redondeado del trozo de suelo.
    const lado: [number, number][] = [1, -1].flatMap((s) => Array.from({ length: 9 }, (_, i): [number, number] => { const a = (Math.PI / 2) * (s > 0 ? i / 8 : 1 - i / 8); return [-(r - e) - e * Math.sin(a), s * ((r - e) + e * Math.cos(a))]; }));
    k.plano([...orilla(0.75), ...lado], 0.01, 0xe4cf9d); k.plano([...orilla(0), ...lado], 0.02, mar);
    for (const [u, w, l] of [[-0.35, -1.4, 0.9], [-0.7, 0.4, 1.1], [-0.3, 1.7, 0.7]] as const) k.viga([x + u, 0.03, w], [x + u - 0.05, 0.03, w + l], 0.06, 0.02, C.blanco);
}
/** Un letrero en su poste; el dibujo va en `cara`. */
export function letrero(k: Kit, x: number, z: number, a: number, c: Pintura, cara: () => void, y = 1.75) { k.girar(x, 0, z, a, () => { k.sombra(0, 0, 0.3, 0.26, 0.7); k.cil(0, y / 2, 0, 0.05, y, C.zincClaro, 7); k.caja(0, y, 0.05, 1.05, 0.8, 0.06, C.blanco, 0.02); k.caja(0, y, 0.075, 0.95, 0.7, 0.05, c, 0.02); k.local([0, y, 0.115], [1, 0, 0], [0, 1, 0], [0, 0, 1], cara); }); }
export function flecha(k: Kit, x: number, y: number, z: number, s: number, c: Pintura, a = 0) { const p = (u: number, v: number): [number, number, number] => [x + s * (u * Math.cos(a) - v * Math.sin(a)), y + s * (u * Math.sin(a) + v * Math.cos(a)), z]; k.cara([p(-0.5, -0.11), p(0.05, -0.11), p(0.05, 0.11), p(-0.5, 0.11)], c, [0, 0, 1]); k.cara([p(0.05, -0.3), p(0.5, 0), p(0.05, 0.3)], c, [0, 0, 1]); }
/** Una flecha grande en el suelo: por dónde. */
export function rumbo(k: Kit, x: number, z: number, a: number, s = 1, c: Pintura = emite(C.miel, 0.6), y = 0.03) { const p = (u: number, v: number): [number, number] => [x + s * (u * Math.cos(a) - v * Math.sin(a)), z + s * (u * Math.sin(a) + v * Math.cos(a))]; k.plano([p(-0.7, -0.14), p(0.1, -0.14), p(0.1, 0.14), p(-0.7, 0.14)], y, c); k.plano([p(0.1, -0.38), p(0.65, 0), p(0.1, 0.38)], y, c); }
export function edificio(k: Kit, x: number, z: number, pisos: number, c: Pintura = MURO, w = 1.5) { const h = pisos * 0.46; k.sombra(x, z, w * 0.85, w * 0.85, 0.65); k.caja(x, h / 2, z, w, h, w, c); k.caja(x, h + 0.06, z, w + 0.12, 0.12, w + 0.12, C.zincClaro); for (let i = 0; i < pisos; i++) for (const u of [-0.32, 0, 0.32]) { k.caja(x + u * w, i * 0.46 + 0.26, z + w / 2 + 0.01, w * 0.2, 0.24, 0.03, 0x3d6f8c); k.caja(x + w / 2 + 0.01, i * 0.46 + 0.26, z + u * w, 0.03, 0.24, w * 0.2, 0x3d6f8c); } return h + 0.12; }
export function roca(k: Kit, x: number, z: number, r = 0.3, c: Pintura = 0x8c8a86, y = 0) { if (y < 0.05) k.sombra(x, z, r * 1.2, r * 1.1, 0.6); k.bola(x, y + r * 0.55, z, r, r * 0.72, r * 0.9, c, 6, 4, 0.35); }
export function pino(k: Kit, x: number, z: number, h = 2, c: Pintura = 0x2f6b4a, y = 0) {
    if (y < 0.05) k.sombra(x, z, h * 0.3, h * 0.28, 0.6);
    k.cil(x, y + h * 0.11, z, 0.09, h * 0.22, C.tronco, 6); for (const [a, r, t] of [[0.18, 0.33, 0.46], [0.42, 0.26, 0.4], [0.66, 0.18, 0.36]] as const) k.tubo([x, y + h * a, z], [x, y + h * (a + t), z], h * r, c, 8, 0);
}
/** Un río que cruza la escena de lado a lado, a lo largo de x. */
export function cauce(k: Kit, r: number, z: number, ancho: number, c: Pintura = agua) {
    const p = (s: number): [number, number][] => Array.from({ length: 13 }, (_, i) => { const x = -r + (2 * r * i) / 12; return [x, z + 0.28 * Math.sin(i * 0.9) + s * (ancho / 2)]; });
    k.plano([...p(-1), ...p(1).reverse()], 0.012, c);
}
