import { C, emite, turno, type Kit, type Pintura, type V3 } from "@/modules/barrio/kit";
import { aro, suave } from "@/modules/barrio/maquetas/local";
import { CANASTO, MESON } from "./lugares";
import { ramo } from "./ramos";

const { sin, cos, PI } = Math;
const fierro = 0x1d3741, metal = 0xbcd4d3, bici = 0xffb52e, nogal = 0x572c23, R = 0.72;
/** La bicicleta del reparto, de frente a +X. `rueda:0`, `rueda:1` y los pies giran con lo que avanza (f, en metros). */
export function reparto(k: Kit) {
    const unir = (p: V3, q: V3, r: number, c: Pintura) => k.tubo(p, q, r, c, 7);
    const eje: V3 = [-0.14, 0.59, 0], sillin: V3 = [-0.44, 1.5, 0], direccion: V3 = [0.9, 1.4, 0];
    for (const [i, x] of [[0, -1.1], [1, 1.1]]) {
        k.sombra(x, 0, 0.5, 0.24, 0.8, 0.012);
        k.pieza(`rueda:${i}`, () => {
            for (const z of [-0.06, 0.06]) { aro(k, x, R, z, R, 0.085, C.negro, 24); aro(k, x, R, z, R - 0.085, 0.03, metal, 24); }
            for (let j = 0; j < 24; j++) { const p = (r: number, z: number, a = 0): V3 => [x + r * cos(((j + a) * PI) / 12), R + r * sin(((j + a) * PI) / 12), z]; k.cara([p(R, -0.06), p(R, -0.06, 1), p(R, 0.06, 1), p(R, 0.06)], C.negro); if (j % 2) k.tubo([x, R, j % 4 === 1 ? 0.08 : -0.08], p(R - 0.1, 0), 0.01, metal, 3, 0.01, false); }
            unir([x, R, -0.17], [x, R, 0.17], 0.08, C.hierro);
        }, { mueve: (p, f) => p.gira("z", -f / R, [x, R, 0]) });
    }
    for (const s of [-1, 1]) { unir([1.1, R, s * 0.12], [0.82, 1.62, s * 0.09], 0.042, bici); unir([-1.1, R, s * 0.12], sillin, 0.036, bici); unir([-1.1, R, s * 0.12], eje, 0.036, bici); }
    unir(eje, sillin, 0.065, bici); unir(eje, direccion, 0.075, bici); unir([0.8, 1.56, 0], [-0.4, 1.36, 0], 0.055, bici); unir(direccion, [0.76, 1.94, 0], 0.055, metal);
    unir([0.78, 1.98, -0.42], [0.78, 1.98, 0.42], 0.036, metal); for (const s of [-1, 1]) unir([0.78, 1.98, s * 0.4], [0.56, 1.98, s * 0.48], 0.06, nogal);
    unir([-0.42, 1.4, 0], [-0.52, 1.68, 0], 0.045, metal); k.bola(-0.5, 1.72, 0, 0.32, 0.085, 0.19, nogal, 8, 4);
    aro(k, eje[0], eje[1], 0.15, 0.2, 0.055, C.hierro, 14);
    // Canasto adelante, con el ramo, y la caja de atrás.
    k.caja(CANASTO[0], 1.4, 0, 0.72, 0.07, 0.74, C.maderaClara); for (let i = 0; i < 3; i++) for (const [a, b] of [[[0.96, -0.37], [1.68, -0.37]], [[1.68, -0.37], [1.68, 0.37]], [[1.68, 0.37], [0.96, 0.37]], [[0.96, 0.37], [0.96, -0.37]]]) k.viga([a[0], 1.5 + i * 0.15, a[1]], [b[0], 1.5 + i * 0.15, b[1]], 0.04, 0.09, i % 2 ? C.madera : C.maderaClara);
    unir([1.1, R + 0.1, 0.13], [1.4, 1.38, 0.2], 0.025, metal); unir([1.1, R + 0.1, -0.13], [1.4, 1.38, -0.2], 0.025, metal);
    k.caja(-1.18, 1.52, 0, 1, 0.06, 0.42, fierro); k.caja(-1.22, 1.92, 0, 0.92, 0.74, 0.86, 0x1a7a6d, 0.05); k.caja(-1.22, 2.3, 0, 0.98, 0.1, 0.92, C.crema, 0.03);
    const letra = turno(emite(C.crema, 0.3), emite(C.crema, 0.85));
    k.rotulo("Flores", -1.22, 1.94, 0.44, 0.7, 0.24, letra); k.girar(-1.22, 1.94, -0.44, PI, () => k.rotulo("Flores", 0, 0, 0.01, 0.7, 0.24, letra));
    k.bola(1.02, 1.62, 0, 0.1, 0.1, 0.1, turno(emite(0xfff2c4, 0.5), emite(0xfff2c4, 1)), 8, 5); k.brillo(1.2, 1.62, 0.1, 1, 0xfff2c4, 0.35);
    for (const t of [0, 1, 2] as const) k.pieza(`ramo:${t}`, () => ramo(k, t, CANASTO[0], CANASTO[1] + 0.04, CANASTO[2], 1.05), {
        // Del mesón al canasto por el costado abierto del local. La bicicleta espera en x = 0,3 y z = 6,45.
        mueve: (p, f) => {
            const e = f * f * (3 - 2 * f), v = 1 - e, dx = MESON[0] - 0.3 - CANASTO[0], dy = MESON[1] + 0.2 - CANASTO[1], dz = MESON[2] - 6.45;
            p.escala(f > 0 ? 1.05 + 0.2 * v : 0.001, CANASTO).mueve(dx * v + 3.4 * sin(e * PI), dy * v + 0.7 * sin(e * PI), dz * v);
        } });
    // Quien reparte. El tronco queda fijo y las piernas pedalean.
    const cadera: V3 = [-0.46, 1.86, 0], hombro: V3 = [-0.1, 2.52, 0], piel = 0xc98a5e, chaqueta = 0x2a6fb0, casco = 0xf4f1e6;
    k.tubo(cadera, hombro, 0.23, chaqueta, 9, 0.25); k.tubo([-0.08, 2.55, 0], [-0.02, 2.72, 0], 0.09, piel, 7);
    k.bola(0.04, 2.92, 0, 0.21, 0.24, 0.2, piel, 9, 6); k.bola(0.02, 3.02, 0, 0.27, 0.2, 0.24, casco, 9, 4); k.caja(0.28, 2.98, 0, 0.18, 0.04, 0.3, casco, 0.01); for (let i = -1; i <= 1; i++) k.viga([-0.18, 3.14, i * 0.09], [0.2, 3.13, i * 0.09], 0.035, 0.03, C.rojo);
    for (const s of [-1, 1]) { k.bola(0.235, 2.93, s * 0.075, 0.02, 0.028, 0.02, C.negro, 5, 3); const codo: V3 = [0.24, 2.08, s * 0.38]; const brazo = () => { k.tubo([-0.12, 2.46, s * 0.22], codo, 0.092, chaqueta, 7, 0.075); k.tubo(codo, [0.62, 2.04, s * 0.44], 0.072, chaqueta, 7, 0.058, false); k.bola(0.64, 2.03, s * 0.45, 0.075, 0.07, 0.07, piel, 6, 4); };
        // Con el brazo de este lado saluda al irse.
        if (s < 0) brazo(); else k.pieza("brazo", brazo, { mueve: (p, f) => { const v = suave(Math.min(f / 0.22, (1 - f) / 0.2)); p.gira("z", v * (2.05 + 0.3 * sin(f * 26)), [-0.12, 2.46, 0.22]); } }); }
    k.bola(0.26, 2.86, 0, 0.04, 0.035, 0.035, piel, 5, 3); k.caja(-0.3, 2.3, 0, 0.06, 0.1, 0.5, C.oro);
    for (const [i, s] of [[0, -1], [1, 1]]) {
        const c: V3 = [-0.42, 1.84, s * 0.12];
        k.pieza(`pierna:${i}`, () => { const rod: V3 = [0.18, 1.32, s * 0.2]; k.tubo(c, rod, 0.115, 0x33445c, 7, 0.09); k.tubo(rod, [-0.02, 0.56 + 0.2, s * 0.22], 0.085, 0x33445c, 7, 0.065, false); k.caja(0.04, 0.66, s * 0.22, 0.3, 0.12, 0.14, C.crema, 0.03); }, { mueve: (p, f) => p.gira("z", 0.24 * sin((f / R) * 0.62 + (i ? PI : 0)), c).mueve(0, -0.05 * cos((f / R) * 0.62 + (i ? PI : 0)), 0) });
        k.pieza(`pedal:${i}`, () => { unir([eje[0], eje[1], s * 0.14], [eje[0] + (s > 0 ? 0.2 : -0.2), eje[1], s * 0.2], 0.035, metal); k.caja(eje[0] + (s > 0 ? 0.2 : -0.2), eje[1], s * 0.28, 0.18, 0.05, 0.16, C.negro); }, { mueve: (p, f) => p.gira("z", (-f / R) * 0.62, eje) });
    }
}
