import { C, emite, type Kit, type Pintura, type Pose, type V3 } from "@/modules/barrio/kit";
import type { Limites } from "@/modules/barrio/motor";
import type { Gesto } from "./gesto";

/**
 * Los tres títeres, armados con las mismas piezas que la calle de la portada (barrio/kit.ts). Miran a +Z y se ven de frente.
 * Cada pieza lee el gesto compartido `g` al dibujarse: primero hace lo suyo (abrir la boca, bajar un párpado) y después gira
 * con la cabeza. «i» es su izquierda (x > 0) y «d» su derecha.
 */
export type NombreTitere = "zorro" | "llama" | "condor";
export interface Titere { nombre: NombreTitere; rotulo: string; dice: string; /** Lo que se ve de él, de frente. */ marco: Limites; modelar: (k: Kit, g: Gesto) => void }

const LADOS = [["i", 1], ["d", -1]] as const, { sin, cos, PI } = Math;
/** Giro de la cabeza alrededor de donde se une al cuello. `parte`: cuánto de ese giro sigue la pieza. */
const conCabeza = (p: Pose, g: Gesto, eje: V3, parte = 1) => p.gira("z", g.giro[2] * parte, eje).gira("x", g.giro[0] * parte, eje).gira("y", g.giro[1] * parte, eje);

/** Media esfera hueca, abierta hacia abajo: un párpado. */
function cuenco(k: Kit, [x, y, z]: V3, r: number, c: Pintura, lados = 14, filas = 5) {
    const en = (i: number, j: number): V3 => { const a = (2 * PI * i) / lados, b = (PI / 2) * (j / filas); return [x + r * cos(a) * cos(b), y + r * sin(b), z + r * sin(a) * cos(b)]; };
    for (let j = 0; j < filas; j++) for (let i = 0; i < lados; i++) {
        const q = [en(i, j), en(i + 1, j), en(i + 1, j + 1), en(i, j + 1)], m = q.reduce<[number, number, number]>((s, v) => [s[0] + v[0] - x, s[1] + v[1] - y, s[2] + v[2] - z], [0, 0, 0]), h = Math.hypot(...m) || 1;
        k.cara(j === filas - 1 ? q.slice(0, 3) : q, c, [m[0] / h, m[1] / h, m[2] / h]);
    }
}

interface Ojo { en: V3; r: number; iris: number; piel: Pintura; ceja: Pintura; cejaAlto: number; blanco?: number; /** Hacia afuera, en radianes. */ abre?: number }
/** Los dos ojos: globo, pupila que mira, párpado que baja y ceja. */
function ojos(k: Kit, g: Gesto, eje: V3, { en: [ex, ey, ez], r, iris, piel, ceja, cejaAlto, blanco = 0xfbf7ee, abre = 0.16 }: Ojo) {
    for (const [l, s] of LADOS) {
        const c: V3 = [ex * s, ey, ez], ojo = () => (l === "i" ? g.ojoI : g.ojoD);
        k.pieza(`globo:${l}`, () => k.bola(c[0], c[1], c[2], r, r, r, emite(blanco, 0.12), 16, 10), { mueve: (p) => conCabeza(p, g, eje) });
        k.pieza(`pupila:${l}`, () => k.sinSombra(() => {
            k.bola(c[0], c[1], c[2] + r * 0.72, r * 0.62, r * 0.62, r * 0.34, emite(iris, 0.1), 16, 8);
            k.bola(c[0], c[1], c[2] + r * 0.86, r * 0.4, r * 0.4, r * 0.24, emite(0x0d1016, 0), 14, 8);
            k.bola(c[0] - r * 0.2, c[1] + r * 0.24, c[2] + r * 1.06, r * 0.13, r * 0.13, r * 0.07, emite(0xffffff, 1), 8, 5);
        }), { mueve: (p) => conCabeza(p.gira("x", -g.mirada[1] * 0.36, c).gira("y", g.mirada[0] * 0.42 + abre * s, c), g, eje) });
        // Abierto queda recogido hacia atrás; cerrado cubre todo el frente. Sonreír y fruncir lo bajan un poco, y sorprenderse lo sube.
        k.pieza(`parpado:${l}`, () => k.sinSombra(() => cuenco(k, c, r * 1.09, piel)), {
            mueve: (p) => { const reposo = 0.1 + Math.max(0, g.sonrisa) * 0.1 + Math.max(0, -g.cejas) * 0.2 - Math.max(0, g.cejas) * 0.14 - g.mirada[1] * 0.08; conCabeza(p.gira("x", -0.98 + Math.max(ojo(), reposo) * 2.42, c), g, eje); },
        });
        k.pieza(`ceja:${l}`, () => k.sinSombra(() => {
            const y = c[1] + r + cejaAlto, z = c[2] + r * 0.62;
            k.tubo([c[0] - s * r * 0.86, y - r * 0.12, z], [c[0], y + r * 0.2, z + r * 0.16], r * 0.15, ceja, 7, r * 0.2); k.tubo([c[0], y + r * 0.2, z + r * 0.16], [c[0] + s * r * 0.9, y + r * 0.04, z - r * 0.16], r * 0.2, ceja, 7, r * 0.09);
        }), { mueve: (p) => conCabeza(p.gira("z", s * (Math.max(0, -g.cejas) * 0.42 - Math.max(0, -g.sonrisa) * 0.36), [c[0], c[1] + r + cejaAlto, c[2]]).mueve(0, r * (g.cejas > 0 ? g.cejas * 0.62 : g.cejas * 0.3), 0), g, eje) });
    }
}
/** La base de madera con su canto de cobre. */
function peana(k: Kit, r: number, z = 0) {
    k.cil(0, 0.2, z, r, 0.4, 0x7a4a2b, 40); k.cil(0, 0.44, z, r * 0.97, 0.08, 0xc28d54, 40);
}
const manchar = (k: Kit, puntos: readonly (readonly [number, number, number, number, number, number])[], c: Pintura) => { for (const [x, y, z, a, b, d] of puntos) k.bola(x, y, z, a, b, d, c, 12, 7); };

function zorro(k: Kit, g: Gesto) {
    const PELO = 0xc8662c, LOMO = 0x8d8173, CLARO = 0xf3e6d0, OSCURO = 0x33261f, eje: V3 = [0, 3.7, -0.1], sigue = (p: Pose) => { conCabeza(p, g, eje); };
    peana(k, 2.75);
    k.pieza("cola", () => { for (let i = 0; i < 9; i++) { const a = i / 8, r = 0.36 + sin(a * PI * 0.92 + 0.25) * 0.52; k.bola(1.2 + sin(a * 2.3) * 1.42, 0.95 + a * 3.9, -1.35 - sin(a * 2) * 0.35, r, r * 1.05, r, a > 0.86 ? OSCURO : a > 0.45 ? LOMO : PELO, 11, 7); } }, { mueve: (p, _f, t) => { p.gira("z", -0.05 - Math.max(0, g.sonrisa) * 0.12 + sin(t * (1.5 + Math.max(0, g.sonrisa) * 5)) * (0.05 + Math.max(0, g.sonrisa) * 0.07), [1.3, 0.8, -1.35]); } });
    k.tubo([0, 0.46, -0.15], [0, 3.35, -0.1], 1.7, PELO, 22, 0.92);
    manchar(k, [[0, 1.75, 0.72, 0.98, 1.35, 0.78]], CLARO);
    for (const [, s] of LADOS) { k.bola(s * 0.92, 0.82, 1.05, 0.5, 0.42, 0.72, OSCURO, 12, 7); k.tubo([s * 0.95, 0.8, 0.75], [s * 0.98, 2.25, 0.35], 0.42, PELO, 11, 0.36); }
    k.pieza("cuello", () => k.bola(0, 3.72, -0.12, 0.92, 0.72, 0.86, PELO, 14, 8), { mueve: (p) => { conCabeza(p, g, [0, 3.2, -0.1], 0.5); } });
    // Bufanda tejida.
    k.pieza("bufanda", () => { for (let i = 0; i < 3; i++) k.tubo([0, 2.86 + i * 0.22, -0.08], [0, 3.1 + i * 0.22, -0.08], 1.2 - i * 0.07, i === 1 ? C.crema : C.zinc, 22, 1.17 - i * 0.07); for (let i = 0; i < 5; i++) k.caja(-0.6 - i * 0.02, 2.66 - i * 0.29, 1.3 + sin(i * 0.8) * 0.16, 0.56, 0.3, 0.16, i === 2 ? C.crema : C.zinc, 0.05); }, { mueve: (p, _f, t) => { conCabeza(p, g, [0, 2.8, 0], 0.22).gira("x", sin(t * 1.3) * 0.012, [0, 3, 0]); } });
    k.pieza("cabeza", () => {
        k.bola(0, 5.15, -0.05, 1.72, 1.42, 1.38, PELO, 20, 13);
        for (const [, s] of LADOS) { k.bola(s * 1.02, 4.72, 0.42, 0.86, 0.68, 0.8, CLARO, 14, 9); k.tubo([s * 1.35, 4.75, 0.1], [s * 2.18, 4.35, -0.15], 0.5, CLARO, 9, 0.02); k.tubo([s * 1.3, 5.0, 0.0], [s * 2.12, 4.85, -0.3], 0.5, PELO, 9, 0.02); }
        k.tubo([0, 4.98, 0.85], [0, 4.78, 2.72], 0.8, PELO, 16, 0.31); k.bola(0, 4.78, 2.68, 0.34, 0.3, 0.26, CLARO, 12, 7);
        for (const [, s] of LADOS) k.tubo([s * 0.36, 4.62, 0.9], [s * 0.13, 4.62, 2.62], 0.42, CLARO, 11, 0.2);
        k.bola(0, 4.98, 2.84, 0.3, 0.22, 0.22, emite(0x15151a, 0), 14, 8); k.bola(-0.08, 5.08, 2.99, 0.07, 0.04, 0.04, emite(0xffffff, 0.7), 7, 4);
        k.sinSombra(() => k.bola(0, 4.5, 1.6, 0.42, 0.18, 0.95, 0x6b1d22, 12, 6));
    }, { mueve: sigue });
    k.pieza("mandibula", () => { k.tubo([0, 4.36, 0.75], [0, 4.4, 2.4], 0.5, CLARO, 14, 0.2); k.bola(0, 4.42, 2.38, 0.22, 0.18, 0.2, CLARO, 10, 6); k.sinSombra(() => k.bola(0, 4.55, 1.75, 0.26, 0.12, 0.72, 0xe0777a, 12, 6)); }, { mueve: (p) => conCabeza(p.gira("x", g.boca * 0.56, [0, 4.55, 0.55]).mueve(0, 0, g.trompa * 0.12), g, eje) });
    for (const [l, s] of LADOS) {
        k.pieza(`oreja:${l}`, () => { k.tubo([s * 1.02, 6.05, -0.15], [s * 1.5, 7.95, -0.25], 0.72, PELO, 9, 0.05); k.tubo([s * 1.04, 6.12, 0.08], [s * 1.46, 7.6, -0.05], 0.48, OSCURO, 7, 0.03); }, { mueve: (p, _f, t) => conCabeza(p.gira("z", s * (Math.max(0, -g.sonrisa) * 0.5 - g.cejas * 0.12 + Math.max(0, sin(t * 0.9 + s) - 0.96) * 4), [s * 1.02, 6.1, -0.15]), g, eje) });
        k.pieza(`comisura:${l}`, () => k.sinSombra(() => { k.tubo([s * 0.05, 4.46, 2.74], [s * 0.36, 4.42, 2.4], 0.045, OSCURO, 6, 0.05); k.tubo([s * 0.36, 4.42, 2.4], [s * 0.86, 4.52, 1.72], 0.05, OSCURO, 6, 0.065); }), { mueve: (p) => conCabeza(p.gira("z", s * g.sonrisa * 0.42, [s * 0.05, 4.46, 2.6]).mueve(0, -Math.max(0, g.sonrisa) * 0.03, Math.max(0, g.sonrisa) * 0.06), g, eje) });
        k.pieza(`cachete:${l}`, () => k.bola(s * 0.92, 4.86, 0.82, 0.56, 0.44, 0.5, CLARO, 13, 8), { mueve: (p) => conCabeza(p.escala(1 + g.cachetes * 0.45 + Math.max(0, g.sonrisa) * 0.14, [s * 0.8, 4.8, 0.7]).mueve(0, Math.max(0, g.sonrisa) * 0.12, 0), g, eje) });
    }
    ojos(k, g, eje, { en: [0.74, 5.48, 0.92], r: 0.4, iris: 0xd89a2b, piel: 0xb4571f, ceja: OSCURO, cejaAlto: 0.16 });
}

function llama(k: Kit, g: Gesto) {
    const LANA = 0xf2e8d6, SOMBRA = 0xdccbae, HOCICO = 0xcdb497, OSCURO = 0x4a3a30, eje: V3 = [0, 5.1, -0.1], sigue = (p: Pose) => { conCabeza(p, g, eje); };
    peana(k, 2.75);
    // Manta de lana, a franjas.
    [C.rojo, C.oro, 0x7a2a5c, C.menta, C.rojo, 0x2f5d8a, C.oro].forEach((c, i) => { const a = i / 7, b = (i + 1) / 7, r = (t: number) => 2.05 - t * 0.95; k.tubo([0, 0.46 + a * 1.75, -0.1], [0, 0.46 + b * 1.75, -0.1], r(a), c, 26, r(b)); });
    k.pieza("cuello", () => { for (let i = 0; i < 6; i++) { const y = 2.15 + i * 0.62, r = 1.12 - i * 0.05; k.bola(0, y, -0.12, r, 0.62, r * 0.96, i % 2 ? LANA : SOMBRA, 15, 7, 0.07); } }, { mueve: (p) => { conCabeza(p, g, [0, 2.1, -0.1], 0.2); } });
    k.pieza("cabeza", () => {
        k.bola(0, 6.35, -0.1, 1.3, 1.2, 1.25, LANA, 19, 12);
        for (const [x, y, z, r] of [[0, 7.42, 0.15, 0.62], [0.48, 7.25, 0.3, 0.5], [-0.48, 7.25, 0.3, 0.5], [0.2, 7.55, -0.3, 0.56], [-0.25, 7.5, -0.25, 0.54], [0, 7.2, 0.62, 0.44]]) k.bola(x, y, z, r, r * 0.86, r, LANA, 10, 6, 0.16);
        k.bola(0, 5.92, 1.25, 0.82, 0.68, 1.12, HOCICO, 17, 10); k.bola(0.27, 5.72, 2.06, 0.4, 0.34, 0.36, 0xe2cdb2, 12, 8); k.bola(-0.27, 5.72, 2.06, 0.4, 0.34, 0.36, 0xe2cdb2, 12, 8);
        k.sinSombra(() => { for (const [, s] of LADOS) k.tubo([s * 0.12, 6.05, 2.28], [s * 0.36, 6.24, 2.1], 0.075, OSCURO, 7, 0.045); k.tubo([0, 6.02, 2.32], [0, 5.68, 2.4], 0.035, OSCURO, 5, 0.03); k.bola(0, 5.46, 1.4, 0.5, 0.2, 0.78, 0x6b1d22, 12, 6); });
    }, { mueve: sigue });
    k.pieza("mandibula", () => { k.bola(0, 5.32, 1.3, 0.56, 0.3, 0.86, HOCICO, 15, 8); k.sinSombra(() => { k.bola(0, 5.48, 1.5, 0.34, 0.12, 0.58, 0xe0777a, 12, 6); k.caja(0.13, 5.56, 2.0, 0.22, 0.24, 0.1, 0xfffaf0, 0.03); k.caja(-0.13, 5.56, 2.0, 0.22, 0.24, 0.1, 0xfffaf0, 0.03); }); }, { mueve: (p, _f, t) => conCabeza(p.gira("x", g.boca * 0.5, [0, 5.5, 0.4]).mueve(sin(t * 5.5) * g.trompa * 0.12, 0, g.trompa * 0.14), g, eje) });
    for (const [l, s] of LADOS) {
        k.pieza(`oreja:${l}`, () => { k.tubo([s * 0.78, 7.15, -0.25], [s * 1.28, 8.15, -0.25], 0.3, LANA, 10, 0.36); k.tubo([s * 1.28, 8.15, -0.25], [s * 1.12, 9.1, -0.22], 0.36, LANA, 10, 0.05); k.tubo([s * 0.9, 7.35, -0.0], [s * 1.2, 8.6, 0.02], 0.16, 0xe5b7a0, 7, 0.06);
            // Flores de lana, como en el floreo del altiplano.
            [C.rojo, C.oro, 0xd9478b].forEach((c, i) => k.bola(s * (1.12 + i * 0.12), 7.3 - i * 0.36, 0.02, 0.21, 0.21, 0.21, c, 9, 6, 0.3)); }, { mueve: (p, _f, t) => conCabeza(p.gira("z", s * (Math.max(0, -g.sonrisa) * 0.75 - g.cejas * 0.1 + Math.max(0, sin(t * 0.8 + s * 2) - 0.95) * 4), [s * 0.78, 7.15, -0.25]), g, eje) });
        k.pieza(`comisura:${l}`, () => k.sinSombra(() => k.tubo([s * 0.08, 5.44, 2.36], [s * 0.66, 5.5, 1.72], 0.045, OSCURO, 6, 0.055)), { mueve: (p) => conCabeza(p.gira("z", s * g.sonrisa * 0.42, [s * 0.08, 5.44, 2.3]), g, eje) });
        k.pieza(`cachete:${l}`, () => k.bola(s * 0.66, 5.78, 0.98, 0.46, 0.44, 0.56, 0xdfc6a8, 12, 8), { mueve: (p) => conCabeza(p.escala(1 + g.cachetes * 0.6 + Math.max(0, g.sonrisa) * 0.16, [s * 0.5, 5.75, 0.9]), g, eje) });
    }
    ojos(k, g, eje, { en: [0.72, 6.66, 0.72], r: 0.42, iris: 0x6a4326, piel: SOMBRA, ceja: 0x8a6d50, cejaAlto: 0.12, abre: 0.24 });
}

function condor(k: Kit, g: Gesto) {
    const PLUMA = 0x232a36, BRILLO = 0x39445a, PIEL = 0xb9656a, PIEL2 = 0x96484f, PICO = 0xf0dfb8, eje: V3 = [0, 4.7, 0], sigue = (p: Pose) => { conCabeza(p, g, eje); };
    peana(k, 2.75);
    k.bola(0, 1.95, -0.25, 1.85, 1.75, 1.45, PLUMA, 20, 12);
    for (let f = 0; f < 4; f++) for (let i = -2; i <= 2; i++) { const a = i * 0.36 + (f % 2) * 0.18, y = 1.05 + f * 0.52, r = 1.5 + sin(f * 0.9) * 0.16; k.bola(sin(a) * r, y, -0.25 + cos(a) * (r * 0.84), 0.34, 0.4, 0.14, (f + i) % 2 ? BRILLO : PLUMA, 9, 6); }
    for (const [, s] of LADOS) for (const d of [-0.2, 0.08, 0.36]) k.tubo([s * 0.75, 0.52, 0.85], [s * 0.75 + d * 1.1, 0.5, 1.75], 0.15, 0xd8c7a0, 7, 0.06);
    for (const [l, s] of LADOS) k.pieza(`ala:${l}`, () => { for (let i = 0; i < 6; i++) { const a = i / 5; k.tubo([s * (1.45 + a * 0.35), 3.0 - a * 0.25, -0.45], [s * (1.9 + a * 0.5), 0.72 + a * 0.32, -0.55 - a * 0.1], 0.42, i > 3 ? 0xe9edf2 : i % 2 ? BRILLO : PLUMA, 8, 0.12); } k.bola(s * 1.55, 2.9, -0.4, 0.62, 0.62, 0.6, PLUMA, 12, 8); }, { mueve: (p, _f, t) => { const alza = Math.max(0, g.cejas) * 0.85 + Math.max(0, g.sonrisa) * 0.16; p.gira("z", s * (alza + sin(t * 9) * 0.09 * Math.max(0, g.cejas) + sin(t * 1.4) * 0.015), [s * 1.35, 3.1, -0.4]); } });
    k.pieza("cuello", () => { k.tubo([0, 3.2, -0.05], [0, 4.7, 0.02], 0.78, PIEL2, 15, 0.7); for (let i = 0; i < 3; i++) k.tubo([0, 3.75 + i * 0.32, 0], [0, 3.87 + i * 0.32, 0], 0.82 - i * 0.02, PIEL, 15, 0.8 - i * 0.02); }, { mueve: (p) => { conCabeza(p, g, [0, 3.2, 0], 0.3); } });
    // El collar blanco de plumón.
    k.pieza("collar", () => { for (let i = 0; i < 15; i++) { const a = (2 * PI * i) / 15; k.bola(sin(a) * 1.02, 3.42 + cos(a) * -0.12, -0.08 + cos(a) * 0.98, 0.42, 0.38, 0.42, 0xf7f8fb, 9, 6, 0.2); } }, { mueve: (p) => { conCabeza(p, g, [0, 3.3, 0], 0.16); } });
    k.pieza("cabeza", () => {
        k.bola(0, 5.62, 0, 1.18, 1.12, 1.2, PIEL, 19, 12); k.bola(0, 5.28, 0.62, 0.86, 0.66, 0.72, PIEL, 15, 9);
        [[0, 6.3, 1.02, 0.3], [0, 6.62, 0.78, 0.36], [0, 6.82, 0.42, 0.4], [0, 6.86, 0.02, 0.38], [0, 6.74, -0.36, 0.32]].forEach(([x, y, z, r]) => k.bola(x, y, z, 0.2, r, r, PIEL2, 10, 7));
        k.tubo([0, 5.42, 1.05], [0, 5.42, 1.72], 0.52, 0x4c3a3c, 14, 0.42); k.tubo([0, 5.42, 1.7], [0, 5.36, 2.3], 0.42, PICO, 14, 0.33); k.tubo([0, 5.4, 2.26], [0, 4.78, 2.66], 0.34, PICO, 12, 0.05); k.bola(0, 5.38, 2.28, 0.33, 0.33, 0.33, PICO, 12, 8);
        k.sinSombra(() => { for (const [, s] of LADOS) k.bola(s * 0.36, 5.55, 1.52, 0.08, 0.07, 0.14, 0x1c1416, 7, 5); k.bola(0, 5.06, 1.3, 0.34, 0.12, 0.62, 0x6b1d22, 10, 6); });
    }, { mueve: sigue });
    k.pieza("mandibula", () => { k.tubo([0, 4.96, 0.8], [0, 4.98, 2.05], 0.4, PICO, 13, 0.18); k.bola(0, 4.98, 2.04, 0.18, 0.15, 0.2, PICO, 9, 6); k.sinSombra(() => k.bola(0, 5.12, 1.45, 0.2, 0.1, 0.5, 0xe0777a, 10, 6)); }, { mueve: (p) => conCabeza(p.gira("x", g.boca * 0.5, [0, 5.05, 0.7]), g, eje) });
    for (const [l, s] of LADOS) {
        k.pieza(`comisura:${l}`, () => k.sinSombra(() => k.tubo([s * 0.3, 5.06, 1.5], [s * 0.78, 5.08, 0.98], 0.05, 0x4a2026, 6, 0.07)), { mueve: (p) => conCabeza(p.gira("z", s * g.sonrisa * 0.5, [s * 0.3, 5.06, 1.4]), g, eje) });
        k.pieza(`cachete:${l}`, () => k.bola(s * 0.76, 5.24, 0.66, 0.36, 0.34, 0.4, 0xc97a7d, 12, 8), { mueve: (p) => conCabeza(p.escala(1 + g.cachetes * 0.6 + Math.max(0, g.sonrisa) * 0.18, [s * 0.6, 5.2, 0.6]), g, eje) });
    }
    ojos(k, g, eje, { en: [0.6, 5.92, 0.8], r: 0.37, iris: 0xa4552a, piel: PIEL2, ceja: PLUMA, cejaAlto: 0.12, abre: 0.2 });
}

export const TITERES: readonly Titere[] = [
    { nombre: "zorro", rotulo: "Zorro culpeo", dice: "Mueve las orejas y la cola", marco: { izq: -3.6, der: 3.6, abajo: -0.75, arriba: 8.35 }, modelar: zorro },
    { nombre: "llama", rotulo: "Llama", dice: "Con flores de lana en las orejas", marco: { izq: -3.6, der: 3.6, abajo: -0.75, arriba: 9.4 }, modelar: llama },
    { nombre: "condor", rotulo: "Cóndor", dice: "Abre las alas si levantas las cejas", marco: { izq: -3.6, der: 3.6, abajo: -0.75, arriba: 7.9 }, modelar: condor },
];
