import { C, emite, foco, interior, papel, turno, ventana, vidrio, type Kit, type Pintura, type V3 } from "../kit";
import { aro, calle, cardenales, cos, disco, encaje, fiesta, PI, sin, suave } from "./local";

const verde = 0x115957, jade = 0x18776e, laton = 0xe3a84d, roble = 0x99502c, nogal = 0x572c23;
const fierro = 0x1d3741, rojo = 0xde3027, rubi = 0x9b201d, marfil = turno(emite(C.crema, 0.25), emite(C.crema, 0.75));
const a = PI / 4, centro = -0.394, lado = 3.2, esquina = centro + lado * cos(a), quiebre = centro - lado * cos(a);

function muro(k: Kit, w: number, h: number, z: number, y = 0) {
    k.caja(0, y + h / 2, z - 0.217, w, h, 0.401, 0x916b5a);
    const ladrillos = [0xb75d3e, 0xc56843, 0xb15737, 0xd57a4b, 0xbd6644];
    for (let i = 0; i < Math.round(h / 0.247); i++) {
        const piedra = i < 4 && !y, paso = piedra ? 0.91 : 0.496;
        for (let x = -w / 2 - (i % 2) * paso / 2; x < w / 2; x += paso) {
            const u = Math.max(-w / 2, x), v = Math.min(w / 2, x + paso);
            if (v - u < 0.03) continue;
            const c = piedra ? [0xb5a388, C.cemento, 0x998c79][i % 3] : ladrillos[Math.floor(k.azar() * ladrillos.length)];
            k.paño((u + v) / 2, y + 0.124 + 0.247 * i, z, v - u - 0.017, 0.225, c);
        }
    }
    if (!y) k.caja(0, 0.987, z, w, 0.139, 0.151, C.losa);
}

function ala(k: Kit, cartel: boolean) {
    muro(k, 2.83, 5.174, 0);
    k.caja(0, 2.847, 0.043, 1.961, 2.809, 0.206, C.piedra);
    k.caja(0, 2.847, 0.173, 1.739, 2.585, 0.149, verde);
    for (const s of [-1, 1]) {
        k.paño(s * 0.39, 2.837, 0.254, 0.712, 2.332, s < 0 ? ventana : vidrio);
        k.caja(s * 1.069, 2.823, 0.146, 0.329, 2.583, 0.193, verde);
        for (let i = 0; i < 13; i++) k.paño(s * 1.069, 1.749 + i * 0.18, 0.249, 0.282, 0.071, jade);
    }
    for (const h of [2.44, 3.379]) k.caja(0, h, 0.266, 1.712, 0.092, 0.094, jade);
    k.caja(0, 4.248, 0.121, 2.227, 0.174, 0.392, C.piedra, 0.042);
    k.caja(0, 1.473, 0.13, 2.238, 0.199, 0.542, C.losa, 0.031);
    if (cartel) {
        k.caja(0, 3.998, 0.347, 2.382, 0.508, 0.087, C.piedra);
        k.paño(0, 3.998, 0.396, 2.305, 0.437, 0x1b4f78);
        k.rotulo("Pasaje Chile", 0, 4.012, 0.406, 2.127, 0.239, marfil);
    }
}

function edificio(k: Kit) {
    const fin = -5.488;
    k.caja(fin + 0.12, 2.588, -1.809, 0.239, 5.176, 7.355, 0xa15537);
    k.caja(-1.809, 2.588, fin + 0.12, 7.355, 5.176, 0.239, 0x984e32);
    const mitad = (quiebre + fin) / 2;
    k.girar(mitad, 0, esquina, 0, () => ala(k, true));
    k.girar(esquina, 0, mitad, PI / 2, () => ala(k, false));
    k.girar(centro, 0, centro, a, () => {
        for (const s of [-1, 1]) {
            k.girar(s * 2.206, 0, 0, 0, () => muro(k, 1.988, 5.187, 0));
            k.caja(s * 3.106, 2.586, -0.027, 0.376, 5.172, 0.47, C.losa);
            for (const y of [0.254, 0.895, 4.893]) k.caja(s * 3.106, y, 0, 0.471, 0.286, 0.528, C.cemento, 0.037);
            k.caja(s * 1.288, 2.03, 0.024, 0.205, 3.747, 0.344, 0xd2ac7a, 0.029);
        }
        muro(k, 2.436, 1.426, 0, 3.757);
        k.caja(0, 2.077, -2.871, 4.33, 4.154, 0.206, 0xd39b63);
        for (const s of [-1, 1]) k.caja(s * 2.129, 2.077, -1.505, 0.128, 4.154, 2.789, 0x8d5138);
        k.caja(0, 0.148, -1.406, 4.155, 0.296, 2.819, 0x9c6734);
        k.caja(0, 2.179, -2.721, 2.094, 2.803, 0.156, interior);
        for (const x of [-0.963, 0, 0.963]) k.caja(x, 2.112, -2.62, 0.128, 2.857, 0.121, nogal);
        for (const y of [0.878, 2.713, 3.438]) k.caja(0, y, -2.62, 2.094, 0.092, 0.126, nogal);
        k.lampara(0, 1.777, -1.085, 2.727, C.miel, 1.091, 0.316);
        k.brillo(0, 1.485, -0.862, 2.127, C.miel, 0.413, false);
    });
    // La losa sigue el chaflán, con una albardilla de zinc en todo el perímetro.
    const silueta = (d: number): [number, number][] => [
        [fin - d, fin - d], [esquina + d, fin - d], [esquina + d, quiebre + 0.414 * d],
        [quiebre + 0.414 * d, esquina + d], [fin - d, esquina + d],
    ];
    k.borde(silueta(0.21), 5.083, 5.36, C.piedra);
    k.borde(silueta(0.24), 5.284, 5.38, verde);
    k.plano(silueta(0.24), 5.38, C.losa);
    k.borde(silueta(0), 5.38, 5.739, 0xba5d42);
    k.plano(silueta(0), 5.739, 0x415162);
    const contorno = silueta(0.029);
    for (let i = 0; i < 5; i++) {
        const u = contorno[i], v = contorno[(i + 1) % 5];
        k.viga([u[0], 5.794, u[1]], [v[0], 5.794, v[1]], 0.223, 0.146, 0x94a6a6);
    }
    for (let j = 0; j < 11; j++) {
        const x = fin + 0.572 + j * 0.603;
        k.caja(x, 5.764, (fin + Math.min(1.758, -0.94 - x)) / 2, 0.037, 0.048, Math.min(1.758, -0.94 - x) - fin, C.asfalto);
    }
}

function acceso(k: Kit) {
    for (const [w, z, h] of [[4.439, 2.422, 0.148], [3.878, 1.993, 0.298]]) {
        k.caja(0, h / 2, z / 2, w, h, z, 0xb49977, 0.035);
        for (let i = 0; i < 8; i++) k.caja((i - 3.5) * w / 8, h - 0.009, z / 2, w / 8 - 0.012, 0.063, z + 0.041, C.losa);
    }
    k.caja(0, 0.343, 1.105, 2.107, 0.046, 1.166, nogal);
    k.caja(0, 0.367, 1.105, 1.999, 0.017, 1.056, 0xc0874e);
    k.local([0, 0.384, 1.105], [1, 0, 0], [0, 0, -1], [0, 1, 0], () => {
        for (const y of [-0.398, 0.398]) k.paño(0, y, 0, 1.879, 0.032, nogal);
        k.rotulo("Hola", 0, 0, 0, 1.327, 0.471, nogal);
    });
    for (const s of [-1, 1]) {
        k.caja(s * 1.139, 2.045, 0.019, 0.136, 3.47, 0.479, nogal);
        k.caja(s * 1.208, 2.041, 0.259, 0.119, 3.421, 0.118, roble);
    }
    k.caja(0, 3.727, 0, 2.4, 0.133, 0.425, nogal);
    const bisagra = k.pos([-1.059, 0.348, -0.114]);
    k.pieza("puerta", () => {
        k.caja(0, 2.003, 0, 2.112, 3.303, 0.221, roble, 0.036);
        for (const x of [-0.491, 0.491]) {
            k.caja(x, 0.941, 0.119, 0.861, 0.917, 0.097, nogal, 0.043);
            k.caja(x, 0.941, 0.164, 0.737, 0.789, 0.109, 0xad5f32, 0.05);
            k.caja(x, 2.693, 0.125, 0.864, 1.603, 0.104, nogal, 0.019);
            k.paño(x, 2.693, 0.181, 0.759, 1.492, vidrio);
            k.caja(x, 2.902, 0.185, 0.797, 0.062, 0.069, roble);
            k.caja(x, 2.693, 0.187, 0.049, 1.501, 0.068, 0xb86732);
        }
        k.caja(0, 1.679, 0.143, 0.93, 0.354, 0.082, nogal);
        k.rotulo("318", 0, 1.687, 0.198, 0.747, 0.234, foco(0xffcc69, 0.63));
        k.caja(0.821, 1.678, 0.149, 0.211, 0.392, 0.092, laton, 0.021);
        k.tubo([0.821, 1.732, 0.195], [0.821, 1.732, 0.327], 0.046, nogal);
        k.bola(0.821, 1.732, 0.331, 0.113, 0.111, 0.102, laton, 8, 4);
        k.caja(0, 0.453, 0.155, 2.013, 0.132, 0.081, laton);
        for (const y of [0.737, 2.088, 3.411]) k.cil(-1.064, y, 0.102, 0.068, 0.225, laton, 7);
    }, { toca: "Abrir o cerrar la puerta", modo: "alterna", dura: 1.155, mueve: (p, f) => p.gira("y", 1.469 * encaje(f, 0.034), bisagra) });
    k.charco(0, 1.107, 2.302, 1.678, C.miel, 0.218, 0.395);
}

function marquesina(k: Kit) {
    for (const s of [-1, 1]) {
        k.viga([s * 2.54, 4.847, 0], [s * 2.54, 3.984, 1.563], 0.049, 0.059, fierro);
        k.caja(s * 2.54, 4.817, 0.072, 0.139, 0.235, 0.142, laton);
    }
    for (let i = 0; i < 15; i++) {
        const x = (i - 7) * 0.374, c = i % 2 ? jade : verde;
        k.viga([x, 4.366, -0.072], [x, 3.924, 1.617], 0.377, 0.137, c);
        k.viga([x - 0.187, 4.434, -0.072], [x - 0.187, 3.992, 1.617], 0.032, 0.049, 0x369782);
        k.caja(x, 3.791, 1.602, 0.375, 0.308, 0.109, c);
        k.cara([[x - 0.187, 3.676, 1.659], [x + 0.187, 3.676, 1.659], [x + 0.147, 3.572, 1.659], [x, 3.516, 1.659], [x - 0.147, 3.572, 1.659]], c);
    }
    k.caja(0, 3.942, 1.654, 5.646, 0.06, 0.067, laton);
    for (const x of [-1.648, 1.648]) {
        k.cil(x, 3.879, 1.062, 0.173, 0.25, fierro, 8);
        k.cil(x, 3.741, 1.062, 0.141, 0.071, foco(C.crema, 0.74));
        k.brillo(x, 3.659, 1.062, 1.151, C.miel, 0.382);
        k.lampara(x, 2.562, 1.162, 2.761, 0xffca85, 0.641, 0.16);
    }
    k.girar(0, 3.949, 1.725, 0, () => fiesta(k, 5.527));
    k.tubo([0, 5.376, -0.021], [0, 5.376, 0.415], 0.973, laton, 24);
    disco(k, 0, 5.376, 0.431, 0.901, verde, 24);
    k.rotulo("n", -0.101, 5.563, 0.457, 1.251, 1.133, emite(C.blanco, 0.841));
    disco(k, 0.471, 5.668, 0.474, 0.118, foco(C.menta, 0.9));
    k.brillo(0.471, 5.668, 0.505, 0.552, C.menta, 0.47);
}

function citofono(k: Kit) {
    let presion = 0, luz = 0;
    k.pieza("citofono", () => {
        k.caja(0, 0, 0.116, 0.901, 1.392, 0.236, fierro, 0.062);
        k.caja(0, 0, 0.242, 0.793, 1.283, 0.104, 0xbec4bd, 0.033);
        for (let i = 0; i < 5; i++) k.paño(0, 0.234 + 0.063 * i, 0.299, 0.481, 0.029, C.tinta);
        k.paño(0, 0.073, 0.301, 0.634, 0.188, C.negro);
        k.rotulo("318", -0.066, 0.077, 0.314, 0.309, 0.094, foco(C.menta, 0.77));
        for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++)
            k.caja(-0.275 + 0.129 * i, -0.139 - 0.155 * j, 0.325, 0.103, 0.098, 0.058, C.hierro);
        k.tubo([0.214, -0.296, 0.295], [0.214, -0.296, 0.37], 0.142, C.tinta, 12);
    }, {
        toca: "Llamar por el citófono", dura: 1.26,
        mueve: (p, f) => {
            presion = encaje(f * 4) - encaje((f - 0.35) * 3.2);
            luz = sin(PI * f) * (0.5 - 0.5 * cos(10 * PI * f));
            p.mueve(0.017 * sin(f * 86) * sin(f * PI), 0, -0.016 * presion);
        },
    });
    k.pieza("pulsador", () => {
        k.tubo([0.214, -0.296, 0.334], [0.214, -0.296, 0.438], 0.111, laton, 12);
        disco(k, 0.227, 0.079, 0.357, 0.054, emite(C.menta, 0.18), 9);
    }, { mueve: p => p.mueve(-0.043 * presion, 0, -0.043 * presion).enciende(luz) });
}

function buzon(k: Kit) {
    const boca: V3 = k.pos([0, 1.96, 0.712]);
    let fase = 0;
    const eje = k.pos([0, 0, 0]);
    k.sombra(0, 0, 1.026, 1.055, 0.84);
    k.pieza("buzon", () => {
        k.cil(0, 0.127, 0, 0.796, 0.254, fierro, 16, 0.748);
        k.cil(0, 0.314, 0, 0.724, 0.124, rubi, 16, 0.641);
        k.cil(0, 1.273, 0, 0.638, 1.84, rojo, 16);
        for (const y of [0.43, 1.627, 2.114]) k.cil(0, y, 0, 0.669, 0.072, rubi, 16);
        k.cil(0, 2.229, 0, 0.747, 0.134, rubi, 16);
        k.cil(0, 2.313, 0, 0.749, 0.059, laton, 16);
        k.cil(0, 2.442, 0, 0.752, 0.236, rojo, 16, 0.55);
        k.cil(0, 2.599, 0, 0.551, 0.091, rojo, 16, 0.274);
        k.bola(0, 2.669, 0, 0.136, 0.142, 0.136, laton, 8, 4);
        k.caja(0, 1.865, 0.59, 1.093, 0.466, 0.24, rubi, 0.052);
        k.paño(0, 1.849, 0.719, 0.986, 0.233, C.negro);
        k.caja(0, 1.094, 0.539, 0.867, 0.882, 0.239, rubi, 0.04);
        k.paño(0, 1.099, 0.669, 0.787, 0.788, marfil);
        k.rotulo("Buzón", 0, 0.916, 0.686, 0.712, 0.182, rubi);
        k.paño(0, 1.263, 0.686, 0.482, 0.307, C.rojo);
        k.cara([[-0.247, 1.413, 0.69], [0.247, 1.413, 0.69], [0, 1.217, 0.69]], C.crema);
        k.cara([[-0.219, 1.413, 0.699], [0.219, 1.413, 0.699], [0, 1.257, 0.699]], C.rojo);
    }, {
        toca: "Echar una carta al buzón", dura: 2.191,
        mueve: (p, f) => {
            fase = f;
            p.gira("y", 0.019 * sin(30 * f) * sin(PI * f), eje);
        },
    });
    k.pieza("tapa", () => {
        k.caja(0, 1.855, 0.753, 0.975, 0.216, 0.057, laton, 0.023);
        k.caja(0, 1.787, 0.793, 0.726, 0.038, 0.054, rubi);
    }, { mueve: p => {
        const abre = encaje(fase * 3.2) - encaje((fase - 0.757) / 0.243);
        p.gira("y", -a, boca).gira("x", -2.123 * abre, boca).gira("y", a, boca);
    } });
    // El sobre se aplana antes de tocar la ranura y desaparece dentro del cuerpo.
    const sobre = k.pos([0, 1.849, 0.12]);
    k.pieza("carta", () => k.sinSombra(() => {
        k.caja(0, 1.849, 0.12, 0.866, 0.549, 0.026, emite(0xfff2cd, 0.951));
        k.cara([[-0.43, 2.113, 0.142], [0.43, 2.113, 0.142], [0, 1.755, 0.142]], emite(0xc2644e, 0.771));
        k.cara([[-0.43, 2.122, 0.147], [0.43, 2.122, 0.147], [0, 1.806, 0.147]], emite(C.crema, 0.837));
        disco(k, 0, 1.81, 0.15, 0.071, C.rojo, 9);
        k.paño(0.321, 2.009, 0.153, 0.116, 0.137, emite(C.zinc, 0.827));
    }), { mueve: p => {
        if (!fase || fase >= 1) return;
        const u = suave((fase - 0.253) / 0.511), r = 1 - suave((fase - 0.272) / 0.324);
        const x = -4.872 * r, y = 2.537 * r + 0.304 * sin(PI * r), z = 3.787 * (1 - u) - 0.229 * r;
        p.escala((1 + 0.26 * r) * suave(fase * 6), sobre).gira("y", -a, sobre)
            .gira("z", 0.361 * sin(13 * fase) * r, sobre).gira("x", -1.571 + r * 1.383, sobre)
            .gira("y", a, sobre).mueve((x + z) * cos(a), y, (z - x) * cos(a));
    } });
    k.lampara(0.334, 2.196, 1.058, 2.063, 0xffbc86, 0.572, 0.152);
}

function banca(k: Kit) {
    k.sombra(0, 0, 1.863, 0.797, 0.619, 0.009, 1);
    for (const s of [-1, 1]) {
        const x = s * 1.152;
        for (const u of [-1, 1]) k.viga([x, 0, u * 0.387], [x, 0.612, u * 0.276], 0.095, 0.115, fierro);
        k.viga([x, 0.546, -0.347], [x, 1.488, -0.566], 0.085, 0.085, fierro);
        k.caja(x, 0.577, 0, 0.148, 0.097, 0.926, fierro);
        k.caja(x, 0.807, 0.341, 0.068, 0.353, 0.071, fierro);
        k.caja(x, 0.995, -0.026, 0.094, 0.093, 0.821, fierro);
    }
    for (let i = 0; i < 4; i++) {
        k.caja(0, 0.667, -0.326 + i * 0.207, 2.796, 0.092, 0.178, i % 2 ? C.madera : C.maderaClara, 0.017);
        if (i !== 3) k.caja(0, 0.905 + i * 0.226, -0.346 - i * 0.048, 2.797, 0.178, 0.099, i % 2 ? C.madera : C.maderaClara, 0.015);
    }
}

function cartera(k: Kit) {
    const uniforme = 0x256499, azul = 0x183453, piel = 0xd79769;
    for (const s of [-1, 1]) {
        const pie: V3 = [s * 0.192, 0.116, s * 0.228];
        k.tubo([s * 0.139, 1.106, 0], pie, 0.133, azul, 7, 0.088);
        k.caja(pie[0], 0.099, pie[2] + 0.041, 0.203, 0.187, 0.387, C.negro, 0.051);
    }
    k.cil(0, 1.395, 0, 0.294, 0.859, uniforme, 9, 0.276);
    k.cil(0, 1.575, 0, 0.296, 0.11, C.oro, 9);
    k.cil(0, 1.887, 0, 0.133, 0.181, piel, 7);
    k.bola(0, 2.074, 0, 0.228, 0.266, 0.221, piel, 9, 5);
    k.bola(0, 2.099, -0.084, 0.247, 0.237, 0.228, nogal, 8, 4);
    k.bola(0, 1.886, -0.265, 0.142, 0.221, 0.172, nogal, 6, 4);
    k.cil(0, 2.284, 0, 0.267, 0.208, uniforme, 10, 0.219);
    k.cil(0, 2.249, 0.193, 0.259, 0.059, azul, 10);
    k.cil(0, 2.245, 0, 0.269, 0.058, C.oro, 10);
    for (const s of [-1, 1]) {
        const codo: V3 = s < 0 ? [0.381, 1.362, 0.054] : [-0.367, 1.586, 0.239];
        const mano: V3 = s < 0 ? [0.437, 1.174, 0.317] : [-0.664, 1.924, 0.619];
        k.tubo([-s * 0.21, 1.734, 0], codo, 0.116, uniforme, 7, 0.098);
        k.tubo(codo, mano, 0.1, uniforme, 7, 0.071);
        k.bola(...mano, 0.098, 0.121, 0.091, piel, 7, 3);
    }
    k.viga([0.166, 1.841, -0.193], [-0.316, 1.073, -0.284], 0.06, 0.103, nogal);
    k.caja(-0.345, 0.969, -0.071, 0.312, 0.504, 0.695, C.cobre, 0.061);
    k.caja(-0.487, 1.11, -0.071, 0.106, 0.296, 0.693, roble, 0.035);
    k.caja(-0.548, 1.033, -0.071, 0.036, 0.144, 0.111, laton);
    k.sombra(0, 0, 0.632, 0.525, 0.814);
}

export function puerta(k: Kit) {
    calle(k, 5.93, 4.866);
    edificio(k);
    azotea(k);
    remates(k);
    k.girar(3.591, 0, -3.589, 1.296, () => bicicleta(k));
    k.lampara(3.476, 2.742, -2.941, 3.101, C.menta, 0.667, 0.308);
    k.lampara(-4.168, 2.149, 3.022, 2.751, C.miel, 0.656, 0.123);
    k.girar(centro, 0, centro, a, () => {
        acceso(k);
        k.girar(0, 0.326, 0, 0, () => marquesina(k));
        k.girar(-2.08, 2.213, 0.031, 0, () => citofono(k));
        k.girar(-2.532, 0, 1.169, PI, () => cartera(k));
        k.girar(2.517, 0, 3.439, 0, () => buzon(k));
    });
    k.girar(-3.951, 0, 2.824, 0.046, () => banca(k));
    cardenales(k, -2.071, 0, 3.654, 0.452);
    cardenales(k, 2.043, 0, -0.943, 0.457, 0xf2bc49);
}

function bicicleta(k: Kit) {
    const metal = 0xbcd4d3, bici = 0x059d97;
    const unir = (p: V3, q: V3, r: number, c: Pintura) => k.tubo(p, q, r, c, 7);
    const pedal: V3 = [0.141, 0.586, 0], sillin: V3 = [0.442, 1.524, 0], horquilla: V3 = [-0.921, 1.414, 0];
    for (const s of [-1, 1]) {
        const x = s * 1.109;
        k.sombra(x, 0, 0.511, 0.233, 0.918);
        for (let j = 0; j < 24; j++) {
            const p = (i: number, r: number, z: number): V3 => [x + r * cos(i * PI / 12), 0.718 + r * sin(i * PI / 12), z];
            k.cara([p(j, 0.718, -0.071), p(j + 1, 0.718, -0.071), p(j + 1, 0.718, 0.071), p(j, 0.718, 0.071)], C.negro);
            k.cara([p(j, 0.614, -0.071), p(j + 1, 0.614, -0.071), p(j + 1, 0.614, 0.071), p(j, 0.614, 0.071)], metal);
            k.tubo([x, 0.718, j % 2 ? 0.094 : -0.094], p(j, 0.617, 0), 0.009, metal, 3, 0.009, false);
            if (j > 0 && j < 10) {
                k.cara([p(j, 0.771, -0.103), p(j + 1, 0.771, -0.103), p(j + 1, 0.771, 0.103), p(j, 0.771, 0.103)], bici);
                k.cara([p(j, 0.771, 0.103), p(j + 1, 0.771, 0.103), p(j + 1, 0.727, 0.103), p(j, 0.727, 0.103)], verde);
            }
        }
        for (const z of [-0.071, 0.071]) {
            aro(k, x, 0.718, z, 0.718, 0.087, C.negro, 24);
            aro(k, x, 0.718, z, 0.631, 0.029, metal, 24);
        }
        unir([x, 0.718, -0.188], [x, 0.718, 0.188], 0.093, C.hierro);
        unir([-1.109, 0.718, s * 0.128], [-0.822, 1.657, s * 0.103], 0.047, bici);
        unir([1.109, 0.718, s * 0.131], sillin, 0.038, bici);
        unir([1.109, 0.718, s * 0.131], pedal, 0.039, bici);
    }
    unir(pedal, sillin, 0.073, bici);
    unir(pedal, horquilla, 0.081, bici);
    unir([-0.81, 1.601, 0], [0.397, 1.373, 0], 0.061, bici);
    unir([-0.897, 1.395, 0], [-0.751, 1.929, 0], 0.062, metal);
    unir([-0.775, 1.889, 0], [-0.939, 2.011, 0], 0.054, metal);
    unir([-0.939, 2.011, -0.451], [-0.939, 2.011, 0.451], 0.039, metal);
    for (const s of [-1, 1]) unir([-0.939, 2.011, s * 0.442], [-0.694, 2.024, s * 0.514], 0.069, nogal);
    k.cable([-0.901, 1.99, 0.38], [-0.992, 1.112, 0.181], 0.302, 0.017, C.tinta, 7);
    unir([0.421, 1.421, 0], [0.536, 1.691, 0], 0.052, metal);
    k.bola(0.49, 1.736, 0, 0.361, 0.092, 0.209, nogal, 8, 4);
    for (const y of [0.424, 0.764]) unir([0.141, y, 0.153], [1.109, y * 0.48 + 0.429, 0.153], 0.018, C.tinta);
    aro(k, 0.141, 0.586, 0.166, 0.21, 0.059, C.hierro, 14);
    unir([0.141, 0.586, 0.171], [-0.068, 0.358, 0.193], 0.042, metal);
    k.caja(-0.073, 0.341, 0.287, 0.197, 0.061, 0.239, C.negro);
    unir([0.513, 0.641, 0], [0.717, 0.023, 0.439], 0.029, fierro);
    k.caja(1.248, 1.564, 0, 1.092, 0.074, 0.437, fierro);
    k.caja(1.249, 1.219, 0.326, 0.987, 0.803, 0.386, roble, 0.072);
    k.caja(1.249, 1.466, 0.394, 1.049, 0.411, 0.354, 0xce7b37, 0.077);
    for (const x of [0.939, 1.537]) {
        k.caja(x, 1.334, 0.567, 0.086, 0.591, 0.039, nogal);
        k.caja(x, 1.243, 0.593, 0.119, 0.101, 0.034, laton);
    }
    for (const x of [1.069, 1.447]) k.caja(x, 1.695, 0.286, 0.404, 0.235, 0.063, C.crema);
    const fulcro = k.pos([-0.933, 2.061, 0.251]);
    k.pieza("timbre", () => {
        k.cil(-0.933, 2.067, 0.251, 0.174, 0.119, fierro, 10);
        k.bola(-0.933, 2.146, 0.251, 0.227, 0.181, 0.227, laton, 10, 5);
        k.cil(-0.933, 2.309, 0.251, 0.041, 0.051, nogal, 7);
        unir([-0.929, 2.102, 0.251], [-0.682, 2.099, 0.368], 0.033, fierro);
        k.bola(-0.668, 2.113, 0.379, 0.074, 0.08, 0.074, C.tinta, 6, 3);
    }, { toca: "Hacer sonar la campanilla", dura: 0.95, mueve: (p, f) => {
        const onda = sin(f * PI) * Math.exp(-1.35 * f);
        p.gira("x", 0.91 * onda * sin(39 * f), fulcro).gira("z", onda * cos(52 * f), fulcro).enciende(onda);
    } });
}

function guia(k: Kit, x: number, y: number, h: number, z: number, ancho: number) {
    let p: V3 = [x, y, z];
    k.viga([x, y, z - 0.41], [x, y, z], 0.033, 0.031, C.hoja);
    const n = Math.round(h * 6);
    for (let i = 1; i <= n; i++) {
        const u = x + 0.149 * sin(0.861 * i + x);
        const q: V3 = [u, y - h * i / n, z + 0.084 * cos(i * 0.61)];
        k.tubo(p, q, 0.029, 0x4c5c33, 4, 0.029, false);
        for (const s of [-1, 1]) {
            const r = (0.62 + 0.7 * k.azar()) * ancho * (1.19 - 0.521 * i / n);
            const c = [0x397447, 0x699a40, 0x406c30, 0x93ac44][Math.floor(k.azar() * 4)];
            const punta: V3 = [u + s * r, q[1] - 0.784 * r, q[2] + 0.104];
            const medio: V3 = [u + s * r * 0.46, q[1] - 0.185 * r, q[2] + 0.141];
            k.cara([q, [u + s * 0.732 * r, q[1] + 0.334 * r, q[2]], punta, medio], c);
            k.cara([q, medio, punta, [u + s * 0.171 * r, q[1] - r * 0.86, q[2] + 0.082]], c);
        }
        p = q;
    }
}

function azotea(k: Kit) {
    k.girar(-4.268, 5.741, -4.115, 0, () => {
        k.caja(0, 0.526, 0, 1.757, 1.052, 1.731, C.cemento, 0.065);
        k.caja(0, 1.082, 0, 1.92, 0.136, 1.899, C.piedra, 0.035);
        for (let j = 0; j < 7; j++) k.caja(0, 0.224 + j * 0.101, 0.891, 1.347, 0.069, 0.055, C.hierro);
        for (const x of [-0.438, 0.356]) {
            k.cil(x, 1.527, 0.096, 0.153, 0.753, C.zincClaro, 9);
            k.cil(x, 1.913, 0.096, 0.231, 0.178, C.hierro, 9, 0.142);
        }
    });
    for (const z of [-0.3, 0.661]) {
        k.caja(-4.343, 5.962, z, 1.971, 0.442, 0.849, C.tronco);
        for (let i = 0; i < 4; i++) k.bola(-5.07 + i * 0.511, 6.235, z, 0.441, 0.416 + k.azar() * 0.319, 0.393, [C.hoja, C.hojaClara, 0x32643f][i % 3], 7, 4, 0.346);
    }
    k.girar(centro, 0, centro, a, () => {
        guia(k, 2.796, 5.83, 3.864, 0.263, 0.378);
        guia(k, 2.104, 5.722, 1.277, 0.288, 0.273);
        guia(k, -2.972, 5.733, 2.834, 0.264, 0.296);
    });
    k.girar(esquina, 0, quiebre, PI / 2, () => {
        guia(k, 0.267, 5.747, 4.569, 0.292, 0.312);
        guia(k, 1.093, 5.731, 1.849, 0.309, 0.298);
        guia(k, 1.931, 5.791, 1.352, 0.31, 0.334);
    });
    guia(k, -5.387, 5.793, 1.201, esquina + 0.291, 0.288);
    guia(k, -4.535, 5.813, 1.171, esquina + 0.309, 0.309);
    for (const [x, z, ang] of [[-4.678, esquina, 0], [esquina, -3.733, PI / 2]]) {
        k.girar(x, 5.819, z, ang, () => {
            for (let j = 0; j < 9; j++) {
                const y = 0.095 + 0.071 * sin(2.17 * j);
                k.bola(j * 0.194 - 0.711, y, 0.064, 0.261, 0.206, 0.347, j % 3 ? C.hoja : C.hojaClara, 6, 3, 0.284);
                if (j % 2) k.bola(j * 0.194 - 0.711, y + 0.136, 0.157, 0.103, 0.124, 0.118, 0xff7567, 6, 3);
            }
        });
    }
    k.girar(esquina, 0, -4.855, PI / 2, () => {
        k.caja(0, 4.272, 0.193, 0.184, 0.57, 0.214, fierro);
        k.viga([0, 4.522, 0.226], [0, 4.522, 0.967], 0.078, 0.081, fierro);
        k.viga([0, 4.061, 0.212], [0, 4.518, 0.824], 0.056, 0.064, fierro);
        k.cil(0, 4.368, 0.946, 0.052, 0.344, fierro, 6);
        k.cil(0, 4.184, 0.946, 0.373, 0.212, verde, 12, 0.102);
        k.bola(0, 3.932, 0.946, 0.237, 0.251, 0.237, foco(C.menta, 0.717), 8, 5);
        k.brillo(0, 3.921, 0.961, 1.53, C.menta, 0.413);
        k.charco(0, 1.028, 1.353, 1.387, C.menta, 0.256);
    });
}

function remates(k: Kit) {
    k.girar(-0.516, 5.739, -3.494, 0, () => {
        k.caja(0, 0.133, 0, 2.864, 0.266, 1.882, fierro);
        for (const s of [-1, 1]) {
            k.cara([[1.42 * s, 0.259, -0.919], [1.42 * s, 0.259, 0.919], [1.42 * s, 0.78, 0]], C.hierro);
            for (let i = 0; i < 5; i++) {
                const x = -1.395 + i * 0.558;
                k.cara([[x, 0.771, 0], [x + 0.557, 0.771, 0], [x + 0.557, 0.261, s * 0.919], [x, 0.261, s * 0.919]], vidrio);
            }
            for (let i = 0; i <= 5; i++) k.viga([-1.395 + i * 0.558, 0.791, 0], [-1.395 + i * 0.558, 0.276, s * 0.927], 0.065, 0.06, C.zincClaro);
        }
        k.caja(0, 0.814, 0, 2.91, 0.104, 0.115, C.zincClaro);
    });
    k.girar(centro, 0, centro, a, () => {
        k.caja(2.444, 5.927, -0.174, 1.322, 0.293, 0.45, C.tronco);
        for (let i = 0; i < 7; i++) {
            const x = 1.929 + i * 0.189;
            k.bola(x, 6.088, -0.176, 0.266, 0.236, 0.292, i % 2 ? C.hoja : C.hojaClara, 6, 3, 0.515);
            k.bola(x, 6.232 + 0.163 * sin(i), -0.111, 0.12, 0.131, 0.131, i % 2 ? C.rojo : 0xf68e8e, 6, 3);
        }
        for (const s of [-1, 1]) {
            const x = s * 1.47;
            k.viga([x, 2.839, 0.034], [x, 2.839, 0.426], 0.088, 0.091, fierro);
            k.cil(x, 2.992, 0.409, 0.166, 0.432, foco(0xffdf91, 0.576), 6);
            for (const y of [2.791, 3.215]) k.cil(x, y, 0.41, 0.213, 0.078, fierro, 6);
            k.cil(x, 3.323, 0.41, 0.215, 0.167, fierro, 6, 0.051);
            k.brillo(x, 3, 0.561, 0.893, C.miel, 0.386);
        }
        // Franja de baldosas hidráulicas que une la solera con el acceso.
        for (let j = 0; j < 6; j++) for (let i = -2; i <= 2; i++) {
            const x = 0.583 * i, z = 2.756 + j * 0.579, r = 0.286;
            k.plano([[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]], 0.011, 0xd1b998);
            k.plano([[x, z - r], [x + r, z], [x, z + r], [x - r, z]], 0.014, Math.abs(i) === 2 ? 0x447775 : 0xeedabe);
            if (Math.abs(i) === 2) k.plano([[x, z - 0.136], [x + 0.136, z], [x, z + 0.136], [x - 0.136, z]], 0.018, C.losa);
        }
    });
    for (const s of [-1, 1]) {
        const x = -4.268 + s * 0.872;
        for (const z of [-3.253, -4.977]) k.caja(x, 6.298, z, 0.084, 1.018, 0.084, C.losa);
    }
    k.girar(-4.001, 0.753, 2.914, 0.341, () => {
        k.caja(0, 0, 0, 0.772, 0.085, 0.419, papel(C.piedra));
        k.caja(0, 0.054, 0, 0.04, 0.034, 0.438, C.tronco);
        for (const x of [-0.188, 0.182]) {
            k.caja(x, 0.049, 0.107, 0.242, 0.013, 0.065, C.tinta);
            k.caja(x, 0.049, -0.036, 0.238, 0.014, 0.016, C.hierro);
        }
    });
}
