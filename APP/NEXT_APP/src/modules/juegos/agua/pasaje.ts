import { agua, asfalto, C, emite, foco, pasto, ventana, vereda, type Kit, type Pose, type V3 } from "@/modules/barrio/kit";
import { CAJAS, equipoDe, FUERA, GRIFO, LLAVE, llave, MY, RUEDAS, TOTAL, type Estado } from "./motor";

/**
 * El pasaje de la Guerra de agua, modelado con el kit del barrio: casas pareadas al fondo, los autos, las jardineras y el grifo.
 * Quienes juegan son piezas que se modelan arriba del pasaje, donde nada les hace sombra, y cada cuadro bajan a su lugar.
 */
export const EQUIPO = [0x14b8a6, 0xf2643d] as const, GLOBOS = 8, LEJOS = -40;
const { sin, cos, PI, min, max } = Math, ALTURA = 6, GOMA = [0x5eead4, 0xffa26b] as const;
/** Lo que cambia en cada cuadro. Lo llena dibujo.ts y lo leen las piezas. */
export interface Cuadro { e: Estado; yo: number; /** Dónde se ve cada quien (con la corrección de la red ya disimulada). */ en: { x: number; y: number; anda: number; rapido: number }[]; segundos: number }

function auto(k: Kit, x: number, z: number, color: number, mira: 1 | -1) {
    k.sombra(x, z, 1.85, 0.95, 0.75, 0.012, 1);
    k.girar(x, 0, z, mira > 0 ? 0 : PI, () => {
        k.caja(0, 0.5, 0, 3.2, 0.5, 1.38, color, 0.12); k.caja(-0.18, 0.95, 0, 1.75, 0.5, 1.2, color, 0.16); k.caja(-0.18, 0.95, 0, 1.6, 0.34, 1.23, 0x20455e, 0.05); k.caja(-0.18, 0.95, 0, 1.79, 0.32, 1.02, 0x20455e, 0.05); k.caja(-0.2, 1.21, 0, 1.5, 0.05, 1.08, color, 0.02);
        for (const a of [-1, 1]) for (const b of [-1, 1]) { k.tubo([a * 1.02, 0.28, b * 0.6], [a * 1.02, 0.28, b * 0.73], 0.29, C.negro, 12); k.tubo([a * 1.02, 0.28, b * 0.73], [a * 1.02, 0.28, b * 0.745], 0.15, C.zincClaro, 8); }
        for (const b of [-1, 1]) { k.caja(1.6, 0.55, b * 0.48, 0.05, 0.14, 0.24, foco(0xfff3cf, 0.6), 0.01); k.caja(-1.6, 0.55, b * 0.5, 0.05, 0.12, 0.22, foco(C.rojo, 0.4), 0.01); } k.caja(1.61, 0.36, 0, 0.06, 0.12, 1.2, C.tinta, 0.02); k.caja(-1.61, 0.36, 0, 0.06, 0.12, 1.2, C.tinta, 0.02);
    });
}
const redondo = (x: number, z: number, r: number, n = 26): [number, number][] => Array.from({ length: n }, (_, i) => [x + r * cos((i / n) * 2 * PI), z + r * sin((i / n) * 2 * PI)]);
function aro(k: Kit, x: number, z: number, r: number, ancho: number, c: number, y: number) { const n = 34; for (let i = 0; i < n; i += 2) { const a = (i / n) * 2 * PI, b = ((i + 1.25) / n) * 2 * PI, p = (t: number, s: number): [number, number] => [x + s * cos(t), z + s * sin(t)]; k.plano([p(a, r - ancho), p(a, r), p(b, r), p(b, r - ancho)], y, c); } }

function casas(k: Kit) {
    const tonos = [0xe9c46a, 0x7fb7c9, 0xd9705a, 0x9bb77f, 0xefe0c2], fondo = -6.15;
    tonos.forEach((c, i) => {
        const x = -7.32 + i * 3.66, p = 0.84; k.caja(x, 1.12, fondo - 0.1, 3.6, 2.24, 1.2, c, 0.02); k.caja(x, 0.16, fondo + 0.51, 3.6, 0.32, 0.05, 0x8c6b52);
        // Techo de zinc a un agua, con canaleta.
        k.cara([[x - 1.86, 2.18, fondo + 0.72], [x + 1.86, 2.18, fondo + 0.72], [x + 1.86, 2.68, fondo - 0.75], [x - 1.86, 2.68, fondo - 0.75]], i % 2 ? C.teja : C.zinc); k.caja(x, 2.19, fondo + 0.72, 3.72, 0.08, 0.08, C.tinta);
        // Las ondas del zinc, la cumbrera y lo que siempre hay arriba de un techo.
        const alto = (z: number) => 2.18 + ((fondo + 0.72 - z) / 1.47) * 0.5 + 0.012; k.sinSombra(() => { for (let j = 0; j < 9; j++) { const u = x - 1.64 + j * 0.41; k.tubo([u, alto(fondo + 0.72), fondo + 0.72], [u, alto(fondo - 0.75), fondo - 0.75], 0.03, i % 2 ? 0xb5543a : C.zincClaro, 4, 0.03, false); } }); k.caja(x, 2.7, fondo - 0.76, 3.74, 0.07, 0.16, i % 2 ? 0x8f3f2c : C.tinta, 0.02);
        if (i % 2) { k.tubo([x + 1.1, alto(fondo - 0.2), fondo - 0.2], [x + 1.1, 3.05, fondo - 0.2], 0.1, C.zincClaro, 8); k.cil(x + 1.1, 3.1, fondo - 0.2, 0.17, 0.09, C.tinta, 8, 0.05); }
        else { const z = fondo - 0.3; k.tubo([x - 1.05, alto(z), z], [x - 1.05, 3.35, z], 0.022, C.hierro, 5); for (const [y, l] of [[3.3, 0.42], [3.16, 0.34], [3.02, 0.26]] as const) k.tubo([x - 1.05 - l, y, z], [x - 1.05 + l, y, z], 0.014, C.hierro, 4, 0.014, false); }
        k.caja(x - p, 0.86, fondo + 0.53, 0.78, 1.62, 0.08, [0x6a4832, 0x146863, 0x243143, 0xa45b32, 0x3976a1][i]!, 0.02); k.cil(x - p + 0.28, 0.86, fondo + 0.59, 0.035, 0.06, C.oro, 6); k.caja(x - p, 0.03, fondo + 0.74, 0.9, 0.06, 0.4, C.cemento);
        if (i !== 2) { k.caja(x + 0.72, 1.24, fondo + 0.52, 1.22, 0.92, 0.07, C.piedra, 0.01); k.paño(x + 0.72, 1.24, fondo + 0.57, 1.06, 0.76, ventana); k.caja(x + 0.72, 1.24, fondo + 0.585, 0.045, 0.76, 0.02, C.piedra); for (let j = -2; j <= 2; j++) k.tubo([x + 0.72 + j * 0.25, 0.8, fondo + 0.64], [x + 0.72 + j * 0.25, 1.68, fondo + 0.64], 0.014, C.tinta, 4, 0.014, false); }
        else { k.caja(x + 0.72, 1.3, fondo + 0.53, 1.3, 1.1, 0.07, C.piedra, 0.01); k.paño(x + 0.72, 1.3, fondo + 0.572, 1.12, 0.92, emite(0x35241c, 0.1)); }
    });
    k.guirnalda([-9, 2.6, -5.3], [-0.2, 2.75, -5.3], 0.35, 0.46, [C.rojo, C.blanco, C.azul], "banderines"); k.guirnalda([-0.2, 2.75, -5.3], [9, 2.6, -5.3], 0.35, 0.46, [C.rojo, C.blanco, C.azul], "banderines");
}
/** Alguien con su pistola de agua, mirando a +X. Las piernas van aparte para que corran. */
function gente(k: Kit, i: number) {
    const c = EQUIPO[equipoDe(i)], Y = ALTURA, piel = [0xd9a07a, 0xb9794f, 0xe7b994, 0xc98a5e, 0x9c6444, 0xdba582][i]!, pelo = [0x2a1d18, 0x3d2a1e, 0x6b4526, 0x1d1613, 0x24191a, 0x7a5230][i]!, largo = i % 3 === 1;
    k.sinSombra(() => {
        for (const s of [-1, 1]) k.pieza(`p${i}${s < 0 ? "i" : "d"}`, () => { k.tubo([0, Y + 0.7, s * 0.115], [0, Y + 0.36, s * 0.12], 0.1, 0x2c3f63, 7, 0.082); k.tubo([0, Y + 0.38, s * 0.12], [0, Y + 0.07, s * 0.12], 0.068, piel, 6, 0.056); k.caja(0.05, Y + 0.05, s * 0.12, 0.28, 0.1, 0.14, C.blanco, 0.03); });
        k.pieza(`c${i}`, () => {
            k.tubo([0, Y + 0.64, 0], [0, Y + 1.24, 0], 0.2, c, 9, 0.17); k.tubo([0, Y + 0.95, 0], [0, Y + 1.05, 0], 0.205, C.blanco, 9, 0.2, false); k.cil(0, Y + 1.29, 0, 0.065, 0.12, piel, 6); k.bola(0.01, Y + 1.5, 0, 0.17, 0.185, 0.165, piel, 10, 7);
            k.bola(-0.035, Y + 1.57, 0, 0.182, 0.155, 0.178, pelo, 9, 5); if (largo) k.bola(-0.12, Y + 1.38, 0, 0.12, 0.2, 0.15, pelo, 8, 5); else { k.cil(0, Y + 1.63, 0, 0.18, 0.07, c, 12, 0.15); k.caja(0.17, Y + 1.61, 0, 0.17, 0.03, 0.22, c, 0.012); }
            for (const s of [-1, 1]) k.bola(0.155, Y + 1.51, s * 0.062, 0.022, 0.028, 0.022, C.negro, 6, 4);
            // Los dos brazos toman la pistola; el estanque a la espalda.
            for (const s of [-1, 1]) { k.tubo([0.02, Y + 1.14, s * 0.2], [0.2, Y + 0.96, s * 0.19], 0.062, c, 6, 0.055); k.tubo([0.2, Y + 0.96, s * 0.19], [0.4, Y + 0.98, s * 0.05], 0.05, piel, 6, 0.042); }
            k.caja(0.46, Y + 1.02, 0, 0.44, 0.13, 0.11, GOMA[equipoDe(i)], 0.03); k.tubo([0.66, Y + 1.03, 0], [0.86, Y + 1.03, 0], 0.036, C.oro, 7); k.bola(0.4, Y + 1.14, 0, 0.13, 0.085, 0.08, 0x9fdcff, 8, 5); k.caja(-0.23, Y + 1, 0, 0.17, 0.42, 0.3, GOMA[equipoDe(i)], 0.05); k.tubo([-0.2, Y + 1.12, 0.17], [0.3, Y + 0.96, 0.1], 0.02, C.tinta, 5, 0.02, false);
        });
    });
}
export function modelar(k: Kit, q: Cuadro) {
    k.tablero([[-9.25, -6.95], [9.25, -6.95], [9.25, 5.55], [-9.25, 5.55]], 0, asfalto);
    // Vereda de las casas, la del frente y las esquinas de cada equipo.
    k.caja(0, 0.035, -5.32, 18.5, 0.07, 0.86, vereda); k.caja(0, 0.035, 5.22, 18.5, 0.07, 0.62, vereda); for (let i = 0; i < 7; i++) k.plano([[-8.6 + i * 2.6, -0.045 + 4.72], [-7.4 + i * 2.6, -0.045 + 4.72], [-7.4 + i * 2.6, 4.79], [-8.6 + i * 2.6, 4.79]], 0.012, 0xe9e4d4);
    for (const eq of [0, 1] as const) { const s = eq ? 1 : -1, c = EQUIPO[eq], [lx, lz] = llave(eq); k.plano([[s * 7, -MY], [s * 7.12, -MY], [s * 7.12, MY - 0.24], [s * 7, MY - 0.24]], 0.014, c); k.sinSombra(() => aro(k, lx, lz, LLAVE, 0.09, c, 0.016));
        k.plano(redondo(lx, lz, 0.6), 0.013, 0x46596f); k.sombra(s * 8.75, 0, 0.35, 0.35, 0.6, 0.012); k.cil(s * 8.75, 0.45, 0, 0.07, 0.9, C.zincClaro, 8); k.tubo([s * 8.75, 0.84, 0], [s * 8.45, 0.8, 0], 0.045, C.cobre, 7); k.caja(s * 8.75, 0.95, 0, 0.18, 0.05, 0.05, C.rojo, 0.01); for (let j = 0; j < 3; j++) k.sinSombra(() => aroManguera(k, s * 8.72, 0.6, j)); }
    casas(k); k.sinSombra(() => aro(k, 0, 0, GRIFO, 0.06, 0x9fdcff, 0.018)); k.plano(redondo(0, 0, 1.14), 0.015, agua); k.plano(redondo(0.95, 0.75, 0.55, 18), 0.0145, agua); k.plano(redondo(-0.9, -0.6, 0.62, 18), 0.0145, agua);
    CAJAS.forEach((c, i) => {
        if (c.que === "auto") auto(k, c.x, c.y, i % 2 ? 0xd6493b : 0x2f6fb5, c.x < 0 ? 1 : -1);
        else if (c.que === "jardinera") { k.sombra(c.x, c.y, c.w * 0.8, c.h * 0.65, 0.6, 0.012, 1); k.caja(c.x, 0.26, c.y, c.w, 0.52, c.h, C.ladrillo, 0.03); k.caja(c.x, 0.53, c.y, c.w - 0.12, 0.05, c.h - 0.12, 0x4b3426); for (let j = 0; j < 5; j++) { const z = c.y - c.h / 2 + 0.24 + j * ((c.h - 0.48) / 4); k.bola(c.x + (j % 2 ? 0.05 : -0.05), 0.72, z, 0.25, 0.25, 0.25, j % 2 ? C.hoja : C.hojaClara, 7, 4, 0.3); k.bola(c.x + 0.12, 0.93, z + 0.06, 0.055, 0.055, 0.055, [C.rojo, C.oro, C.blanco][j % 3]!, 6, 4); } }
        else { k.sombra(c.x, c.y, c.w * 0.6, c.h * 0.8, 0.5, 0.012, 1); for (const s of [-1, 1]) k.caja(c.x + s * (c.w / 2 - 0.2), 0.2, c.y, 0.09, 0.4, c.h - 0.06, C.hierro); for (const s of [-1, 0, 1]) k.caja(c.x, 0.43, c.y + s * 0.16, c.w, 0.05, 0.13, C.maderaClara, 0.015); }
    });
    for (const r of RUEDAS) {
        if (r.que === "arbol") { k.caja(r.x, 0.05, r.y, 0.95, 0.1, 0.95, C.cemento, 0.02); k.plano([[r.x - 0.4, r.y - 0.4], [r.x + 0.4, r.y - 0.4], [r.x + 0.4, r.y + 0.4], [r.x - 0.4, r.y + 0.4]], 0.106, pasto); k.arbol(r.x, r.y, 1.75, 0.62); }
        else if (r.que === "tambor") { k.sombra(r.x, r.y, 0.62, 0.56, 0.7); k.cil(r.x, 0.48, r.y, 0.39, 0.96, 0x2b6cb0, 16); for (const y of [0.16, 0.48, 0.8]) k.tubo([r.x, y - 0.03, r.y], [r.x, y + 0.03, r.y], 0.41, 0x3f86cf, 16, 0.41, false); k.plano(redondo(r.x, r.y, 0.34, 16), 0.965, agua); }
        else { k.sombra(0, 0, 0.5, 0.46, 0.8, 0.02); k.cil(0, 0.06, 0, 0.26, 0.12, C.hierro, 12); k.cil(0, 0.42, 0, 0.17, 0.62, 0xe3b01f, 12, 0.155); k.cil(0, 0.74, 0, 0.21, 0.06, 0xc8372c, 12); k.bola(0, 0.77, 0, 0.17, 0.15, 0.17, 0xc8372c, 10, 6); k.cil(0, 0.95, 0, 0.05, 0.08, C.hierro, 6); for (const s of [-1, 1]) { k.tubo([0, 0.5, 0], [s * 0.3, 0.5, 0], 0.085, 0xc8372c, 9); k.tubo([s * 0.3, 0.5, 0], [s * 0.33, 0.5, 0], 0.06, C.tinta, 9); } k.tubo([0, 0.5, 0], [0, 0.5, 0.27], 0.075, 0xc8372c, 9); }
    }
    k.farola(-8.75, 5.15, 3, -PI / 4); k.farola(8.75, 5.15, 3, (-3 * PI) / 4);
    for (let i = 0; i < TOTAL; i++) gente(k, i);
    k.sinSombra(() => {
        for (let i = 0; i < GLOBOS; i++) k.pieza(`g${i}`, () => { k.bola(0, ALTURA, 0, 0.17, 0.2, 0.17, [0xff5a7a, 0x4cc9f0, 0xffd166, 0x9b7bff][i % 4]!, 9, 6); k.cil(0, ALTURA + 0.2, 0, 0.035, 0.05, C.blanco, 5); }, { mueve: (p) => { const g = q.e.globos[i]; if (!g) { p.mueve(0, LEJOS, 0); return; } const t = min(1, g.t / g.dura), alto = 0.9 + 0.17 * g.dura / 10; p.gira("z", t * 7, [0, ALTURA, 0]).mueve(g.x + (g.hx - g.x) * t, -ALTURA + 1.2 * (1 - t) + 0.1 + 4 * alto * t * (1 - t), g.y + (g.hy - g.y) * t); } });
        // La vecina se asoma en la casa del medio cuando va a tirar el balde.
        const vx = 0.72, vz = -5.72; k.pieza("vecina", () => { k.tubo([vx, 0.86, vz], [vx, 1.4, vz], 0.24, 0xb05a9c, 9, 0.18); k.bola(vx, 1.62, vz, 0.165, 0.18, 0.16, 0xe0ab86, 10, 6); k.bola(vx, 1.71, vz - 0.03, 0.2, 0.16, 0.19, 0x9a9aa6, 9, 5); for (const s of [-1, 1]) { k.bola(vx + s * 0.06, 1.64, vz + 0.15, 0.022, 0.026, 0.02, C.negro, 6, 4); k.bola(vx + s * 0.16, 1.82, vz, 0.075, 0.075, 0.075, [C.rojo, C.azul][s < 0 ? 0 : 1]!, 6, 4); k.tubo([vx + s * 0.18, 1.34, vz + 0.02], [vx + s * 0.2, 1.2, vz + 0.3], 0.055, 0xb05a9c, 6); } },
            { mueve: (p) => { const b = q.e.balde, sube = b ? min(1, (95 - b.en) / 22) : 0; p.mueve(0, -1.05 * (1 - sube), -0.22 * (1 - sube)); } });
        k.pieza("balde", () => { k.tubo([0, ALTURA, 0], [0, ALTURA + 0.32, 0], 0.15, 0x3f86cf, 11, 0.2); k.plano(redondo(0, 0, 0.17, 11), ALTURA + 0.3, agua); },
            { mueve: (p) => { const b = q.e.balde; if (!b) { p.mueve(0, LEJOS, 0); return; } const t = max(0, 1 - b.en / 34); p.gira("x", t * 5, [0, ALTURA + 0.16, 0]).mueve(vx + (b.x - vx) * t, -ALTURA + 1.22 * (1 - t) + 4.2 * t * (1 - t), vz + 0.34 + (b.y - vz - 0.34) * t); } });
    });
    poner(k, q);
}
function aroManguera(k: Kit, x: number, z: number, j: number) { const n = 14, r = 0.26 - j * 0.03; for (let i = 0; i < n; i++) { const p = (t: number): V3 => [x + r * cos((t / n) * 2 * PI), 0.04 + j * 0.05, z + r * sin((t / n) * 2 * PI)]; k.tubo(p(i), p(i + 1), 0.03, C.hoja, 5, 0.03, false); } }
/** El movimiento de cada persona: corre, apunta, salpica al empaparse y se seca en su casa. */
function poner(k: Kit, q: Cuadro) {
    for (let i = 0; i < TOTAL; i++) {
        const lugar = (p: Pose) => { const j = q.e.jugadores[i]!, v = q.en[i]!, cae = j.fuera ? min(1, (FUERA - j.fuera) / 16) : 0; if (cae) p.alto(1 - 0.35 * sin(cae * PI) , ALTURA); p.gira("y", -j.mira).mueve(v.x, -ALTURA, v.y); p.enciende(j.inmune && Math.floor(q.e.t / 6) % 2 ? 0.35 : j.seco < 5 ? 0.22 : 0); };
        for (const [id, s] of [[`p${i}i`, -1], [`p${i}d`, 1]] as const) k.pieza(id, () => undefined, { mueve: (p) => { const v = q.en[i]!; p.gira("z", sin(v.anda + (s > 0 ? PI : 0)) * 0.75 * v.rapido, [0, ALTURA + 0.7, 0]); lugar(p); } });
        k.pieza(`c${i}`, () => undefined, { mueve: (p) => { const v = q.en[i]!; p.mueve(0, Math.abs(cos(v.anda)) * 0.05 * v.rapido, 0); lugar(p); } });
    }
}
