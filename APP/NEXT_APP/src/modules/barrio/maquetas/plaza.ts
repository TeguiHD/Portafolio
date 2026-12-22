import { C, TIPO, agua, emite, foco, papel, pasto, turno, vereda, type Kit, type Pose, type Pintura, type V3 } from "../kit";
import { estrella, fiesta, jardin, lados, suelo, suave, vecino } from "./calle";

const { PI, sin, cos } = Math;
const maicillo = emite(0xe1b77f, 0, TIPO.pasto), arena = emite(0xeccc8b, 0, TIPO.pasto);
const rojo = 0xd93f30, jade = 0x176358, azul = 0x2569b9, blanco = 0xfff2d3, fierro = 0x203946, laton = 0xe5ae54;
type Planta = [number, number][];

function ochavo(x: number, z: number, w: number, l: number, r: number): Planta {
    const a = x - w / 2, b = x + w / 2, c = z - l / 2, d = z + l / 2;
    return [[a + r, c], [b - r, c], [b, c + r], [b, d - r], [b - r, d], [a + r, d], [a, d - r], [a, c + r]];
}

function piso(k: Kit) {
    const base = ochavo(0, 0, 14, 14, 1.31);
    k.tablero(base, -.17, vereda);
    k.borde(base, -.17, 0, C.cemento);
    k.plano(base, 0, vereda);
    const plaza = ochavo(0, 0, 13.18, 13.18, 1.17);
    k.plano(plaza, .003, maicillo);
    for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) {
        if ((i === 0 || i === 11) && (j === 0 || j === 11)) continue;
        suelo(k, (i - 5.5) * 1.07, (j - 5.5) * 1.07, 1.07, 1.07, .004, maicillo);
    }
    function parque(x: number, z: number, w: number, l: number, r: number) {
        const p = ochavo(x, z, w, l, r);
        k.plano(p, .046, pasto);
        k.borde(p, .007, .046, 0x667e42);
        for (let i = 0; i < p.length; i++) {
            const [a, b] = p[i], [c, d] = p[(i + 1) % p.length];
            k.viga([a, .053, b], [c, .053, d], .091, .106, C.cemento);
        }
    }
    parque(-5.114, 4.973, 2.895, 3.05, .594);
    parque(-1.606, 5.243, 3.672, 2.481, .62);
    parque(4.033, 4.918, 4.762, 2.873, .644);
    parque(4.032, -1.947, 4.822, 8.812, .776);
    parque(-3.392, -1.704, 6.408, 9.59, .354);
    for (const s of lados) for (let i = 0; i < 7; i++) {
        suelo(k, s * (.51 + i * .94), 3.14, .88, .12, .008, 0xc69f73);
    }
    for (let i = 0; i < 45; i++) {
        const z = k.azar() * 12.542 - 6.28;
        k.bola(.446 + k.azar() * .912, .011, z, .019 + k.azar() * .032, .014, .033, i % 2 ? C.cemento : C.losa, 3, 2);
    }
}

function arco(k: Kit) {
    const malla = turno(emite(0xc4ded7, .09), emite(0x9cc7c7, .32));
    for (const s of lados) {
        for (let i = 0; i < 5; i++) k.caja(s * 1.19, .168 + i * .336, 0, .102, .336, .105, i % 2 ? rojo : blanco);
        k.viga([s * 1.19, 0, -.711], [s * 1.19, 1.655, -.354], .052, .048, C.piedra);
        for (const y of [0, 1.65]) k.viga([s * 1.19, y, 0], [s * 1.19, y, y ? -.354 : -.711], .065, .062, C.piedra);
        for (let j = 1; j < 4; j++) k.cara([[s * 1.19, .01, -j * .177], [s * 1.19, .01, -j * .177 + .022], [s * 1.19, 1.65, -j * .089 + .022], [s * 1.19, 1.65, -j * .089]], malla);
    }
    for (let j = 0; j < 7; j++) k.caja((j - 3) * .36, 1.712, 0, .36, .11, .114, j % 2 ? rojo : blanco);
    for (const y of [0, 1.65]) k.caja(0, y, y ? -.354 : -.711, 2.431, .056, .055, C.piedra);
    k.sinSombra(() => {
        for (let i = -6; i <= 6; i++) {
            const x = .17 * i;
            k.cara([[x - .011, 0, -.711], [x + .011, 0, -.711], [x + .011, 1.65, -.354], [x - .011, 1.65, -.354]], malla);
            suelo(k, x, -.177, .021, .354, 1.65, malla);
        }
        for (let j = 1; j <= 8; j++) {
            const y = j * .183, z = -.711 + .357 * y / 1.65;
            k.cara([[-1.19, y, z], [1.19, y, z], [1.19, y + .022, z], [-1.19, y + .022, z]], malla);
            for (const s of lados) k.cara([[s * 1.19, y, z], [s * 1.19, y + .022, z], [s * 1.19, y + .022, 0], [s * 1.19, y, 0]], malla);
        }
    });
    k.sombra(0, -.328, 1.648, .749, .33, .012, 1);
}

function graderia(k: Kit) {
    k.girar(0, 0, -4.936, 0, () => {
        for (let i = -2; i <= 2; i++) {
            const x = 1.382 * i;
            k.caja(x, 1.533, 0, .072, 3.074, .074, jade);
            k.caja(x, .402, 0, .136, .802, .137, fierro);
        }
        for (const y of [.221, 1.603, 3.01]) k.caja(0, y, 0, 5.59, .061, .063, jade);
        for (let i = 0; i < 4; i++) {
            const x = (i - 1.5) * 1.382;
            k.caja(x, .329, 0, 1.35, .655, .116, i % 2 ? 0x218982 : jade);
            k.paño(x, .488, .064, 1.35, .066, 0xe4aa46);
            k.sinSombra(() => {
                for (let j = 0; j < 7; j++) for (const s of lados) {
                    const d = x - .623 + .206 * j;
                    if (s > 0) k.paño(d, 1.833, 0, .02, 2.334, 0x467b72);
                    if (j || s > 0) k.paño(x, 1.893 + s * .156 * j, .002, 1.35, .016, 0x4b7975);
                }
            });
        }
        k.caja(0, 2.737, .082, 2.693, .958, .111, 0xe79842, .06);
        k.caja(0, 2.732, .125, 2.604, .863, .105, fierro, .032);
        k.rotulo("LOCAL", -.694, 2.954, .183, 1.083, .171, papel(C.crema));
        k.rotulo("VISITA", .665, 2.954, .183, 1.088, .164, papel(C.crema));
        k.rotulo("2", -.7, 2.551, .184, .395, .324, foco(C.oro, .69));
        k.rotulo("1", .68, 2.551, .184, .395, .324, foco(C.oro, .69));
        k.paño(0, 2.722, .183, .043, .684, laton);
        for (const s of lados) {
            const x = s * 2.673;
            k.cil(x, 1.979, 0, .077, 3.958, fierro, 7, .046);
            k.caja(x, 3.95, 0, .962, .447, .257, fierro, .036);
            for (let i = -1; i <= 1; i++) k.paño(x + i * .294, 3.942, .132, .238, .314, foco(0xffe1ad, .48));
            k.brillo(x, 3.947, .22, 1.317, 0xffdd97, .37);
            k.lampara(x * .717, 3.067, 1.904, 4.593, 0xffdda0, .612, .042);
            k.charco(x * .709, 2.358, 2.655, 3.332, 0xffd985, .163);
        }

    });
}

function circulo(k: Kit, x: number, z: number, r: number, b: number, y: number, c: Pintura, n = 32) {
    for (let i = 0; i < n; i++) {
        const punto = (j: number, d: number): [number, number] => [x + d * cos(2 * PI * j / n), z + d * sin(2 * PI * j / n)];
        k.plano([punto(i, r), punto(i + 1, r), punto(i + 1, r - b), punto(i, r - b)], y, c);
    }
}

function futbol(k: Kit) {
    k.girar(-3.211, .055, -1.668, 0, () => {
        const cemento = emite(0x549498, 0, TIPO.asfalto), arcilla = emite(0xc46244, 0, TIPO.asfalto);
        k.borde([[-2.86, -4.59], [2.86, -4.59], [2.86, 4.59], [-2.86, 4.59]], -.055, 0, 0x868071);
        for (let i = -2; i <= 2; i++) for (let j = 0; j < 8; j++)
            suelo(k, i * 1.144, (j - 3.5) * 1.1475, 1.144, 1.1475, 0, cemento);
        for (const s of lados) {
            suelo(k, 2.53 * s, 0, .086, 7.625, .005, blanco);
            suelo(k, 0, 3.796 * s, 5.114, .086, .005, blanco);
            suelo(k, 0, 3.051 * s, 3.594, 1.403, .003, arcilla);
            suelo(k, 0, 2.326 * s, 3.727, .086, .006, blanco);
            for (const i of lados) suelo(k, 1.827 * i, 3.047 * s, .085, 1.495, .005, blanco);
            k.girar(0, 0, 3.796 * s, s < 0 ? 0 : PI, () => arco(k));
            k.cil(0, .008, 2.625 * s, .088, .008, blanco, 10);
        }
        k.plano(Array.from({ length: 32 }, (_, i) => [.932 * cos(PI * i / 16), .932 * sin(PI * i / 16)]), .003, arcilla);
        circulo(k, 0, 0, .972, .084, .006, blanco);
        suelo(k, 0, 0, 5.094, .077, .009, blanco);
        k.cil(0, .011, 0, .104, .019, blanco, 12);
        graderia(k);
        k.girar(-.451, .007, -3.147, .224, () => {
            nino(k, .832, () => {
                vecino(k, {
                    ropa: 0xffba26, pelo: 0x412e1d, manos: [[-.574, 1.354, .24], [.593, 1.52, .248]],
                    pies: [[-.284, .11, .052], [.272, .11, .057]], corta: true
                });
                k.paño(0, 1.115, .226, .32, .07, azul);
            });
        });
        k.girar(.837, .016, .968, 3.171, () => {
            nino(k, .87, () => {
                vecino(k, {
                    ropa: rojo, pelo: 0x392526, piel: 0xc5804f, pantalon: 0x24458c, manos: [[-.428, 1.107, .194], [.517, 1.041, -.215]],
                    pies: [[-.184, .161, .417], [.188, .11, -.126]], corta: true
                });
                k.girar(0, 0, 0, PI, () => k.rotulo("7", 0, 1.115, .229, .206, .26, papel(C.blanco)));
            });
        });
        const centro = k.pos([1.017, .247, .367]);
        k.sombra(1.017, .367, .313, .352, .633, .016);
        k.pieza("pelota", () => {
            k.girar(1.017, .247, .367, 0, () => {
                k.bola(0, 0, 0, .239, .239, .239, papel(C.blanco), 10, 7);
                for (let i = 0; i < 8; i++) k.girar(0, 0, 0, i * PI / 4, () => {
                    k.bola(0, i % 2 ? .112 : -.081, .201, .081, .083, .044, C.negro, 5, 2);
                });
                k.cil(0, .225, 0, .085, .018, C.negro, 5);
            });
        }, {
            toca: "Chutear al arco", modo: "golpe", dura: 2.52, mueve(p, f) {
                // Dos parábolas hasta la red y un rebote corto de vuelta al pie.
                const u = f < .43 ? suave(f / .43) : 1 - suave((f - .43) / .57);
                const bote = (a: number, b: number) => { const d = (f - a) / (b - a); return Math.max(0, 4 * d * (1 - d)); };
                const h = .968 * bote(0, .266) + .412 * bote(.266, .43) + .285 * bote(.43, .592) + .106 * bote(.592, .7);
                p.gira("x", -6 * PI * u, centro).mueve(-.356 * u, h, -4.346 * u);
            }
        });
    });
}

function nino(k: Kit, s: number, fn: () => void) {
    k.local([0, 0, 0], [s, 0, 0], [0, s, 0], [0, 0, s], fn);
}

function ajedrez(k: Kit) {
    k.girar(-1.533, .05, 5.194, -.048, () => {
        const piedra = 0xbbb3a2;
        k.sombra(0, 0, 1.475, .941, .641);
        k.cil(0, .1, 0, .478, .2, piedra, 8);
        k.cil(0, .472, 0, .315, .74, 0x908b7a, 8, .228);
        k.caja(0, .813, 0, 1.444, .167, 1.444, C.losa, .044);
        k.caja(0, .902, 0, 1.284, .047, 1.284, C.tronco);
        const casilla = (i: number) => (i - 3.5) * .148;
        for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++)
            suelo(k, casilla(i), casilla(j), .148, .148, .928, (i + j) % 2 ? papel(C.crema) : C.tinta);
        for (const s of lados) {
            k.sombra(1.219 * s, 0, .536, .606, .55);
            k.cil(1.219 * s, .212, 0, .19, .424, 0x988d7a, 7);
            k.caja(1.219 * s, .395, 0, .478, .112, .587, C.losa, .035);
            k.girar(1.232 * s, 0, 0, -s * PI / 2, () => {
                vecino(k, {
                    ropa: s < 0 ? 0x276b92 : 0xc04a2a, pelo: s < 0 ? 0xe8dcbe : 0x51362c, gorro: s > 0 ? 0xe9a73c : undefined,
                    sentada: true, manos: [[-.217, .987, .491], [.268, 1.013, .476]]
                });
                if (s < 0) k.bola(0, 1.209, .136, .151, .101, .093, 0xd4c2a6, 7, 3);
            });
        }
        for (const [i, j] of [[0, 2], [1, 4], [2, 6], [3, 1], [4, 5], [5, 2], [7, 1], [7, 6], [6, 4], [6, 7]]) {
            const c = i < 4 ? C.negro : blanco, x = casilla(i), z = casilla(j);
            k.cil(x, .987, z, .065, .122, c, 5, .033);
            k.bola(x, 1.071, z, .052, .063, .052, c, 5, 2);
        }
        const x = casilla(5), z = casilla(5);
        k.pieza("ajedrez", () => {
            k.cil(x, .966, z, .126, .076, laton, 8, .108);
            k.cil(x, 1.125, z, .097, .274, papel(blanco), 7, .046);
            k.cil(x, 1.303, z, .047, .118, laton, 7, .151);
            k.bola(x, 1.385, z, .059, .072, .059, C.oro, 6, 3);
            for (let i = 0; i < 5; i++) k.cil(x + .12 * cos(2 * PI * i / 5), 1.383, z + .12 * sin(2 * PI * i / 5), .029, .087, C.oro, 4);
        }, {
            toca: "Mover la reina", modo: "golpe", dura: 1.938, mueve(p, f) {
                const u = suave(f / .382) - suave((f - .549) / .393);
                p.mueve(-.444 * u, .647 * 4 * u * (1 - u) + .04 * sin(PI * suave((f - .382) / .081)) + .021 * sin(PI * suave((f - .942) / .058)), -.444 * u);
            }
        });
        k.lampara(0, 1.872, .205, 2.63, 0xffc470, .662, .119);
    });
}

function columpio(k: Kit) {
    k.girar(4.168, .047, -4.134, .358, () => {
        const p = ochavo(0, 0, 3.277, 2.672, .33);
        k.plano(p, .012, arena);
        for (let i = 0; i < p.length; i++) {
            const [x, z] = p[i], [a, b] = p[(i + 1) % p.length];
            k.viga([x, .052, z], [a, .052, b], .126, .13, C.maderaClara);
        }
        for (const s of lados) {
            const x = s * 1.062;
            for (const j of lados) {
                k.tubo([x, .063, j * .89], [x, 2.849, 0], .079, rojo, 7, .069);
                k.cil(x, .11, j * .89, .154, .218, fierro, 7);
            }
            k.tubo([x, 1.175, -.532], [x, 1.175, .532], .048, C.oro, 6);
            k.cil(x, 2.851, 0, .144, .214, C.oro, 7);
        }
        k.tubo([-1.31, 2.875, 0], [1.31, 2.875, 0], .103, azul, 8);
        const eje = k.pos([0, 2.817, 0]);
        k.pieza("columpio", () => {
            for (const s of lados) {
                const x = s * .417;
                k.tubo([x, 2.848, 0], [x, .842, 0], .027, C.hierro, 6);
                k.tubo([x, 1.564, 0], [x, .89, 0], .04, C.oro, 6);
                for (const j of lados) k.tubo([x, .907, 0], [x, .632, j * .215], .022, fierro, 5);
            }
            k.caja(0, .608, 0, 1.009, .159, .517, azul, .045);
            k.caja(0, .679, 0, .971, .055, .493, C.oro);
        }, {
            toca: "Impulsar el columpio", modo: "golpe", dura: 3.957, mueve(p, f) {
                const a = .937 * sin(5 * PI * f) * (1 - suave(f));
                p.gira("y", -.358, eje).gira("x", a, eje).gira("y", .358, eje);
            }
        });
        k.sombra(0, 0, 1.203, .727, .38, .024);
        k.lampara(0, 2.248, .587, 3.269, 0x85f7e0, .734, .042);
    });
}

function quitasol(k: Kit) {
    k.cil(0, .111, 0, .358, .22, C.hierro, 8);
    k.cil(0, 1.917, 0, .061, 3.834, laton, 8);
    const eje = k.pos([0, 3.841, 0]);
    k.pieza("quitasol", () => {
        k.bola(0, 3.852, 0, .114, .125, .114, laton, 8, 3);
        for (let i = 0; i < 12; i++) {
            const d = PI / 6;
            const p = (j: number, r: number, y: number): V3 => [r * cos(d * j), y, r * sin(d * j)];
            const paño = i % 2 ? papel(0xffefc4) : papel(0xd83525);
            k.cara([[0, 3.841, 0], p(i, .975, 3.569), p(i + 1, .975, 3.569)], paño);
            k.cara([p(i, .975, 3.569), p(i + 1, .975, 3.569), p(i + 1, 1.837, 3.053), p(i, 1.837, 3.053)], paño);
            k.cara([p(i, 1.837, 3.053), p(i + 1, 1.837, 3.053), p(i + 1, 1.837, 2.925), p(i + .76, 1.792, 2.805), p(i + .24, 1.792, 2.805), p(i, 1.837, 2.925)], paño);
            k.tubo(p(i, .027, 3.386), p(i, 1.83, 3.046), .022, C.madera, 4, .022, false);
        }
    }, {
        toca: "Plegar o abrir el quitasol", modo: "alterna", dura: 1.066, mueve(p, f) {
            // La tela se recoge en torno al mástil sin desplazar el remate superior.
            const u = suave(f) + .071 * sin(PI * f) * sin(4 * PI * f);
            p.mueve(-eje[0], -eje[1], -eje[2]);
            for (let i = 0; i < 12; i++) p.m[i] *= i < 4 || i > 7 ? 1 - .864 * u : 1 + .972 * u;
            p.mueve(...eje);
        }
    });
    k.cil(0, 2.824, 0, .112, .179, foco(0xffc56a, .28), 8);
    k.brillo(0, 2.737, 0, .828, C.miel, .22);
    k.lampara(.23, 1.948, .901, 2.597, 0xffbe65, .653, .152);
    k.charco(.251, .786, 2.032, 1.741, C.miel, .255, .012);
}

function tacataca(k: Kit) {
    const a = .379;
    k.girar(4.134, .047, .546, a, () => {
        k.local([0, 0, -1.052], [.925, 0, 0], [0, .878, 0], [0, 0, .925], () => quitasol(k));
        k.sombra(0, 0, 1.805, 1.12, .662, .013, 1);
        let giro = 0, empuje = 0;
        k.pieza("tacataca", () => {
            for (const s of lados) {
                for (const j of lados) {
                    k.viga([s * 1.111, 0, j * .574], [s * .939, .941, j * .44], .118, .152, fierro);
                    k.caja(s * 1.109, .076, j * .568, .182, .151, .152, C.madera);
                }
                k.caja(0, .969, s * .629, 2.563, .523, .121, C.maderaClara);
                k.caja(0, .828, s * .689, 2.015, .231, .028, 0x80351e);
                k.caja(0, 1.209, s * .629, 2.583, .072, .138, rojo);
                k.caja(s * 1.207, 1.023, 0, .146, .44, 1.259, C.madera);
                k.caja(s * 1.202, 1.268, 0, .146, .076, 1.362, laton);
                k.caja(s * 1.287, 1.114, 0, .054, .215, .453, C.negro);
                k.caja(s * 1.055, .928, .682, .142, .211, .055, azul);
                k.caja(s * 1.026, .404, 0, .096, .131, 1.037, jade);
            }
            k.caja(0, .85, 0, 2.367, .156, 1.154, 0x329364);
            suelo(k, 0, 0, .025, 1.124, .933, blanco);
            circulo(k, 0, 0, .209, .021, .934, blanco, 16);
            k.rotulo("Taca-taca", 0, .824, .708, 1.495, .156, papel(C.crema));
            k.bola(.275, .985, .255, .053, .053, .053, blanco, 6, 3);
        }, {
            toca: "Girar las barras del taca-taca", modo: "golpe", dura: 1.636, mueve(p, f) {
                giro = 4 * PI * suave(1 - (1 - f) ** 2) + .432 * sin(PI * f) * sin(7 * PI * f);
                empuje = .032 * sin(5 * PI * f) * sin(PI * f);
                p.mueve(sin(a) * empuje, 0, cos(a) * empuje);
            }
        });
        // Cada barra tiene su propio eje y las dos camisetas giran en sentidos opuestos.
        for (let i = 0; i < 6; i++) {
            const x = (i - 2.5) * .37, s = [1, 1, -1, 1, -1, -1][i], color = s > 0 ? rojo : azul;
            const eje = k.pos([x, 1.131, 0]);
            k.pieza("barra:" + i, () => {
                k.tubo([x, 1.131, -s * .791], [x, 1.131, s * .966], .022, C.zincClaro, 5);
                k.tubo([x, 1.131, s * .853], [x, 1.131, s * 1.154], .055, color, 6);
                const n = i === 0 || i === 5 ? 1 : i === 1 || i === 4 ? 2 : 3;
                for (let j = 0; j < n; j++) {
                    const z = (j - (n - 1) / 2) * .354;
                    k.caja(x, 1.13, z, .102, .139, .137, color);
                    k.caja(x, 1.009, z, .083, .111, .087, fierro);
                    k.bola(x, 1.262, z, .069, .076, .069, 0xf3b270, 5, 2);
                }
            }, {
                mueve(p) {
                    const avance = empuje * (1 + 2 * s);
                    p.gira("y", -a, eje).gira("z", s * giro, eje).gira("y", a, eje).mueve(sin(a) * avance, 0, cos(a) * avance);
                }
            });
        }
    });
}

function volantin(k: Kit) {
    const o: V3 = [4.704, 6.776, -3.032], a = .675;
    let inicio: V3 = [0, 0, 0];
    k.girar(.762, .009, 2.259, 2.682, () => {
        nino(k, .819, () => {
            vecino(k, { ropa: 0x15978b, pelo: 0x492b1b, gorro: rojo, manos: [[-.298, 1.075, .36], [.405, 1.809, .546]] });
            k.tubo([-.354, 1.061, .31], [-.208, 1.148, .422], .145, C.maderaClara, 8);
            k.tubo([-.307, 1.093, .352], [-.254, 1.124, .389], .146, C.crema, 8);
            k.tubo([-.216, 1.165, .426], [.405, 1.809, .546], .012, C.piedra, 3);
            inicio = k.pos([.405, 1.809, .546]);
        });
    });
    // El viento arquea el hilo a un lado del quitasol.
    const hilo = (u: number): V3 => [
        inicio[0] + (o[0] - inicio[0]) * u - 3.468 * u * (1 - u),
        inicio[1] + (o[1] - inicio[1]) * u - .25 * u * (1 - u),
        inicio[2] + (o[2] - inicio[2]) * u
    ];
    k.sinSombra(() => {
        for (let i = 0; i < 14; i++) k.tubo(hilo(i / 14), hilo((i + 1) / 14), .017, papel(C.crema), 4, .017, false);
    });
    k.girar(...o, a, () => {
        const inclinacion = .383;
        k.local([0, 0, 0], [1, 0, 0], [0, cos(inclinacion), -sin(inclinacion)], [0, sin(inclinacion), cos(inclinacion)], () => {
            let vuelta = 0;
            const orienta = (p: Pose, t: number) => {
                p.gira("y", -a, o).gira("x", inclinacion, o).gira("z", vuelta - .211 + .134 * sin(t * 1.471), o)
                    .gira("x", -inclinacion + .122 * sin(t * 1.133), o).gira("y", a + .148 * sin(.948 * t), o);
            };
            const abajo: V3 = [0, -1.108, 0], nudo = k.pos(abajo);
            k.pieza("volantin", () => {
                const arriba: V3 = [0, 1.108, 0], izq: V3 = [-1.061, 0, 0], der: V3 = [1.061, 0, 0];
                k.cara([izq, arriba, [0, 0, .001]], papel(0x104aae));
                k.cara([[0, 0, 0], arriba, der], papel(blanco));
                k.cara([izq, der, abajo], papel(0xf33229));
                estrella(k, -.342, .326, .012, .273, papel(0xfff8df));
                k.tubo(izq, der, .014, C.maderaClara, 4);
                k.tubo(abajo, arriba, .014, C.maderaClara, 4);
            }, {
                toca: "Hacer una pirueta con el volantín", modo: "golpe", dura: 1.716, mueve(p, f, t) {
                    vuelta = suave(f / .849) * PI * 2 - .106 * sin(7 * PI * f) * sin(PI * f);
                    orienta(p, t);
                }
            });
            // Las cintas siguen al nudo y caen por detrás del papel incluso al dar la vuelta.
            k.pieza("cintas", () => {
                const cola: V3[] = [abajo, [.088, -1.373, 0], [.455, -1.613, -.052], [.631, -1.858, -.146], [.496, -2.167, -.129], [.237, -2.347, -.212]];
                for (let i = 1; i < cola.length; i++) {
                    const [x, y, z] = cola[i];
                    k.tubo(cola[i - 1], cola[i], .016, C.crema, 4, .016, false);
                    for (const s of lados) k.cara([[x, y, z], [x + s * .141, y + .083, z], [x + s * .161, y - .085, z]], papel([rojo, C.crema, azul][i % 3]));
                }
            }, {
                mueve(p, _f, t) {
                    p.gira("y", -a, nudo).gira("x", inclinacion + .5 * sin(vuelta / 2) ** 2, nudo)
                        .gira("z", -vuelta + .19 * sin(t * 2.41), nudo).gira("x", -inclinacion, nudo).gira("y", a, nudo);
                    orienta(p, t);
                }
            });
        });
    });
}

function banco(k: Kit) {
    k.girar(-5.174, .052, 4.898, 1.487, () => {
        k.sombra(0, 0, 1.57, .767, .59);
        for (const s of lados) {
            for (const j of lados) k.caja(s * .91, .248, j * .224, .108, .491, .119, fierro);
            k.viga([.91 * s, .449, -.25], [.91 * s, 1.14, -.385], .11, .097, fierro);
            k.caja(.91 * s, .687, 0, .085, .068, .695, fierro);
            k.caja(.91 * s, .587, .273, .085, .186, .093, fierro);
        }
        for (let i = -1; i <= 1; i++) {
            k.caja(0, .493, i * .211, 2.428, .089, .184, C.maderaClara);
            k.caja(0, .882 + i * .191, -.339 - i * .034, 2.428, .151, .076, i ? C.maderaClara : C.madera);
        }
    });
}

function bebedero(k: Kit) {
    k.girar(3.077, .046, 4.663, .437, () => {
        k.sombra(0, 0, .954, .916, .68);
        k.cil(0, .093, 0, .443, .184, fierro, 10, .315);
        k.cil(0, .545, 0, .248, .814, jade, 10, .172);
        for (let i = 0; i < 8; i++) k.girar(0, 0, 0, PI * i / 4, () => k.viga([0, .171, .226], [0, .897, .165], .044, .051, 0x2a8271));
        k.cil(0, .913, 0, .252, .118, laton);
        k.cil(0, 1.052, 0, .21, .226, jade, 12, .53);
        k.cil(0, 1.181, 0, .546, .074, C.cemento, 12);
        k.cil(0, 1.22, 0, .453, .022, agua, 12);
        circulo(k, 0, 0, .441, .024, 1.235, foco(0x84ece4, .032), 16);
        k.brillo(0, 1.331, .019, .935, 0x64e5ec, .186);
        k.charco(0, 0, .966, .946, C.menta, .123, .012);
        k.tubo([-.392, 1.213, 0], [-.383, 1.363, 0], .067, laton, 7);
        const punto = (i: number): V3 => [-.379 + i * .066, 1.366 + .16 * i - .01952 * i * i, 0];
        for (let i = 0; i < 9; i++) k.tubo(punto(i), punto(i + 1), .029, papel(0x9eede9), 5, .025, false);
        k.bola(.217, 1.247, 0, .091, .037, .098, papel(0xcdffff), 6, 2);
    });
}

function mural(k: Kit) {
    k.girar(-6.504, .041, -1.746, PI / 2, () => {
        const largo = 8.104;
        for (let i = 0; i < 8; i++) {
            const x = (i - 3.5) * largo / 8;
            k.caja(x, .553, 0, largo / 8, 1.106, .119, 0x378899);
            k.caja(x, 1.132, 0, largo / 8, .067, .163, 0xb0b9a4);
            k.caja(x, .132, .063, largo / 8, .265, .065, jade);
        }
        k.sinSombra(() => {
            k.bola(1.282, .754, .071, .261, .259, .011, papel(0xffbb35), 12, 2);
            for (let i = 0; i < 6; i++) {
                const x = (i - 2.5) * 1.294, h = i % 2 ? .941 : .804, z = .087 + .003 * i;
                k.cara([[x - .802, .254, z], [x, h, z], [x + .796, .254, z]], i % 2 ? 0x214774 : 0x295a76);
                k.cara([[x - .227, h - (h - .254) * .284, z + .001], [x, h, z + .001], [x + .174, h - (h - .254) * .221, z + .001]], C.piedra);
                k.cara([[x - .702, .254, .107], [x + .372, .562, .107], [x + .799, .254, .107]], 0x368561);
            }
        });
    });
}

function paloma(k: Kit, x: number, z: number, a: number, y: number) {
    k.girar(x, y, z, a, () => {
        k.sombra(0, 0, .186, .284, .728, .009);
        for (const s of lados) k.cil(.045 * s, .046, 0, .013, .091, 0xb36744, 4);
        k.bola(0, .154, 0, .119, .103, .206, 0x89959c, 6, 3);
        k.bola(0, .251, .139, .086, .106, .089, 0x324f5a, 6, 3);
        k.viga([0, .167, -.092], [0, .208, -.294], .121, .041, 0x435363);
        k.tubo([0, .257, .195], [0, .243, .307], .034, C.oro, 4, 0);
        for (const s of lados) k.bola(.079 * s, .157, -.026, .054, .061, .153, 0x596774, 5, 2);
    });
}

function entrada(k: Kit) {
    k.girar(5.127, .055, 4.587, .693, () => {
        k.sombra(0, 0, 1.653, .455, .677, .009);
        for (const s of lados) {
            k.cil(s * 1.044, .647, 0, .073, 1.293, fierro, 7);
            k.bola(s * 1.044, 1.331, 0, .098, .109, .098, laton, 6, 3);
            k.cil(s * 1.044, .128, 0, .151, .261, fierro, 8, .09);
        }
        k.caja(0, .932, 0, 2.482, .849, .143, laton, .065);
        k.caja(0, .931, .052, 2.404, .761, .124, jade, .048);
        k.rotulo("Plaza", 0, .944, .119, 1.689, .423, papel(0xfff0ba));
        for (const s of lados) estrella(k, s * .997, .933, .124, .142, laton);
        k.charco(0, .203, 1.646, .966, C.miel, .237, .03);
        for (const s of lados) {
            k.cil(s * 1.044, 1.36, 0, .068, .107, foco(C.miel), 7);
            k.cil(s * 1.044, 1.442, 0, .085, .073, fierro, 7, .013);
            k.brillo(s * 1.044, 1.394, .061, .537, C.miel, .386);
        }
    });
    k.girar(-4.349, .049, 3.97, .13, () => {
        k.sombra(0, 0, .465, .444, .605);
        k.cil(0, .381, 0, .239, .724, jade, 9, .311);
        k.cil(0, .72, 0, .338, .073, laton, 9);
        k.cil(0, .756, 0, .272, .031, C.negro, 9);
        for (let i = 0; i < 9; i++) k.girar(0, 0, 0, i * 2 * PI / 9, () => k.viga([0, .043, .231], [0, .69, .294], .03, .034, fierro));
    });
    paloma(k, .97, 4.973, -.616, .005);
    paloma(k, .423, 5.575, 2.454, .005);
    paloma(k, 2.369, 5.763, .989, .048);
    paloma(k, -5.269, 5.454, .851, .59);
}

function plantas(k: Kit) {
    for (const [x, z, r] of [[2.493, 1.71, .543], [5.908, -1.91, .549], [2.243, -5.852, .564], [-5.672, -6.08, .401], [-4.429, 5.93, .582], [5.199, 5.604, .766], [4.387, 5.463, .542]])
        jardin(k, x, z, r, .054);
    for (const [x, z, w, d] of [[2.258, 4.852, .785, 1.43], [4.606, 5.819, 2.247, .69], [4.283, 2.044, 3.192, .34], [-1.781, 6.043, 2.456, .336], [-5.154, 4.288, 1.542, .528], [5.814, -3.451, .661, 2.428]]) {
        for (let i = 0; i < 11; i++) {
            const u = x + w * (k.azar() - .5), v = z + d * (k.azar() - .5);
            for (const j of lados) k.cara([[u - .029, .045, v], [u + .047, .046, v + .012], [u + .074 * j, .097 + .117 * k.azar(), v + .051]], i % 2 ? C.hoja : 0xb4bb4c);
        }
    }
}

export function plaza(k: Kit) {
    piso(k);
    futbol(k);
    banco(k);
    mural(k);
    entrada(k);
    ajedrez(k);
    columpio(k);
    tacataca(k);
    bebedero(k);
    volantin(k);
    k.lampara(.079, 2.73, 1.741, 3.657, 0xffd185, .704, .084);
    for (const [x, z, h, r] of [[-6.24, -3.187, 3.734, 1.213], [-6.237, 1.335, 3.417, 1.212], [5.58, -5.773, 4.125, 1.248]]) {
        k.arbol(x, z, h, r, [0x296846, 0x428240, 0x8da73a, 0x669632]);
        for (const s of lados) {
            k.tubo([x + .04, h * .423, z], [x + s * .53, h * .80, z + .328], .116, C.tronco, 6, .059);
            k.bola(x + .416 * s, h + .336, z + .557, .671, .691, .629, s < 0 ? 0x609434 : 0x92ad32, 7, 4, .345);
        }
        k.cil(x, .168, z, .26, .332, C.tronco, 7, .154);
        k.tubo([x + .06, h * .535, z], [x + .083, h * .912, z], .131, C.tronco, 7, .085);
    }
    k.farola(-5.957, 4.169, 3.482, .44);
    k.farola(6.044, .196, 2.542, .779, C.miel);
    plantas(k);
    k.girar(-3.211, .055, -6.604, 0, () => fiesta(k, [-2.653, 3.797, .154], [2.653, 3.797, .154], .268, [0, 3.233, .129]));
}
