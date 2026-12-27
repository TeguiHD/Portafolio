import { C, emite, foco, interior, turno, ventana, vidrio, type Kit, type Pintura, type V3 } from "../kit";
import { calle, cardenales, cos, disco, encaje, fiesta, PI, sin, suave } from "./local";

const fierro = 0x233942, pino = 0x0b625d, piedra = 0x736c68, ocre = 0xffb535;
const esmalte = turno(emite(C.crema, 0.2), emite(C.crema, 0.63));
const alto = 4.36, llegada = -0.88, pendiente = 0.65;
const cota = (x: number) => alto - 0.23 - (x - llegada) * pendiente;

function terraza(k: Kit) {
    k.caja(-3.599, 2.15, -1.872, 5.438, 4.3, 8.51, piedra);
    // Las baldosas van dibujadas sobre una losa del mismo tono: sueltas, por las juntas asomaba lo de abajo y titilaba al girar.
    k.caja(-3.5975, 4.293, -1.8865, 5.406, 0.126, 8.488, 0xcdbca0);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 8; j++) {
        const x = -6.3 + i * 0.901, z = -6.13 + j * 1.061;
        k.plano([[x, z], [x + 0.901, z], [x + 0.901, z + 1.061], [x, z + 1.061]], alto, [0xd9c5a5, 0xc6b69d, 0xd2c0a6][(i + j) % 3]);
    }
    k.caja(-3.637, 4.243, 2.389, 5.594, 0.232, 0.243, C.piedra);
    k.caja(-0.899, 4.243, -0.459, 0.151, 0.232, 3.37, C.piedra);
    function reja(l: number) {
        for (const h of [0.182, 0.789, 1]) k.caja(0, h, 0, l, 0.075, 0.093, h === 1 ? 0x425054 : fierro);
        const n = Math.round(l / 0.29);
        for (let i = 0; i <= n; i++) {
            const x = l * (i / n - 0.5);
            if (i % 5 && i !== n) k.caja(x, 0.536, 0, 0.042, 0.924, 0.042, fierro);
            else {
                k.caja(x, 0.535, 0, 0.097, 1.07, 0.097, fierro);
                k.cil(x, 1.109, 0, 0.083, 0.105, C.cobre, 6);
                k.caja(x, 0.108, 0, 0.166, 0.216, 0.166, piedra);
            }
        }
    }
    k.girar(-3.624, alto, 2.331, 0, () => reja(5.32));
    k.girar(-6.211, alto, -1.862, PI / 2, () => reja(8.314));
    k.girar(-0.968, alto, -0.604, PI / 2, () => reja(2.893));
    for (let j = 0; j < 8; j++) {
        k.caja(-6.017 + j * 0.69, 4.051, 2.462, 0.196, 0.362, 0.199, 0x9b8b77);
    }
    k.girar(-3.72, alto, -0.838, 0, () => k.farola(-2.105, 0.115, 2.953, -0.2));
    cardenales(k, -1.602, alto, 0.426, 0.304);
    cardenales(k, -5.702, alto, 1.721, 0.33);
    k.caja(-3.628, alto + 0.491, 2.404, 3.949, 0.768, 0.089, C.crema, 0.036);
    k.paño(-3.628, alto + 0.491, 2.457, 3.846, 0.687, 0x225483);
    k.rotulo("Valparaíso", -3.628, alto + 0.49, 2.473, 3.538, 0.452, esmalte);
    k.lampara(-3.213, alto + 0.407, 1.011, 2.34, 0xffdb94, 0.58, 0.13);
}

function telescopio(k: Kit) {
    const x = -3.69, z = 1.062, h = alto + 2.13;
    k.sombra(x, z, 1.119, 1.055, 0.81, alto + 0.009);
    k.cil(x, alto + 0.102, z, 0.746, 0.204, C.hierro, 14, 0.659);
    k.cil(x, alto + 0.286, z, 0.352, 0.242, ocre, 10, 0.285);
    k.cil(x, alto + 0.983, z, 0.197, 1.27, pino, 10, 0.156);
    for (const y of [0.475, 1.47]) k.cil(x, alto + y, z, 0.237, 0.091, C.cobre);
    k.pieza("telescopio", () => k.girar(x, h, z, -0.573, () => {
        k.caja(0, -0.573, 0, 1.094, 0.192, 0.418, ocre, 0.035);
        for (const s of [-1, 1]) {
            k.caja(s * 0.463, -0.229, 0, 0.169, 0.769, 0.364, ocre, 0.078);
            k.tubo([s * 0.331, 0, 0], [s * 0.589, 0, 0], 0.139, C.hierro, 10);
        }
        k.caja(0.549, -0.43, -0.081, 0.23, 0.49, 0.52, pino, 0.043);
        k.girar(0.674, -0.375, -0.084, PI / 2, () => {
            k.paño(0, 0.031, 0, 0.343, 0.114, C.zincClaro);
            k.paño(0, 0.031, 0.009, 0.212, 0.047, C.negro);
            k.rotulo("100", 0, -0.136, 0.014, 0.249, 0.092, esmalte);
        });
        const a = 0.169;
        k.local([0, 0, 0], [1, 0, 0], [0, cos(a), -sin(a)], [0, sin(a), cos(a)], () => {
            const lente = (ini: number, fin: number, r: number, color: Pintura, r2 = r) =>
                k.tubo([0, 0, ini], [0, 0, fin], r, color, 14, r2, 2);
            lente(-0.99, 0.64, 0.221, 0x3b606c, 0.408);
            lente(-0.85, -0.659, 0.279, C.oro);
            lente(0.4, 0.98, 0.406, ocre, 0.51);
            lente(0.943, 1.119, 0.542, C.hierro);
            lente(1.118, 1.135, 0.452, vidrio);
            lente(1.135, 1.14, 0.311, 0x16323e);
            disco(k, -0.145, 0.177, 1.154, 0.089, C.menta);
            k.tubo([0, 0, -0.947], [0, 0, -1.248], 0.18, C.negro, 12);
        });
    }), {
        toca: "Buscar barcos con el telescopio", dura: 2.76,
        mueve: (p, f) => p.gira("y", 0.94 * (encaje(f * 3) - 1.61 * encaje((f - 0.34) * 3) + 0.61 * encaje((f - 0.67) / 0.33)), [x, h, z]),
    });
}

function antena(k: Kit) {
    let pulso = 0;
    const base = k.pos([0, 0, 0]);
    const pie = (i: number, h: number): V3 => [(0.456 - h * 0.082) * cos(2 * PI * i / 3), h, (0.456 - h * 0.082) * sin(2 * PI * i / 3)];
    k.cil(0, 0.176, 0, 0.664, 0.352, C.cemento, 8);
    k.pieza("antena", () => {
        for (let j = 0; j < 6; j++) {
            const y = j * 0.71, c = j % 2 ? C.rojo : C.piedra;
            for (let i = 0; i < 3; i++) {
                k.tubo(pie(i, y), pie(i, y + 0.71), 0.051, c, 5, 0.046, false);
                k.tubo(pie(i, y), pie(i + 1, y + 0.71), 0.03, C.zincClaro, 4, 0.03, false);
                k.tubo(pie(i, y), pie(i + 1, y), 0.029, c, 4, 0.029, false);
            }
        }
        k.cil(0, 4.655, 0, 0.079, 1.057, C.hierro, 8);
        for (const y of [2.4, 3.79, 4.114]) k.caja(0, y, 0, y < 3 ? 1.616 : 1.201, 0.071, 0.098, C.hierro);
        for (const s of [-1, 1]) k.caja(s * 0.717, 2.641, 0, 0.202, 0.88, 0.201, C.piedra, 0.038);
    }, {
        toca: "Encender las balizas de la antena", dura: 2.18,
        mueve: (p, f) => {
            pulso = sin(PI * f) * (0.54 - 0.46 * cos(10 * PI * f));
            p.enciende(pulso * 0.37);
        },
    });
    for (const [x, h] of [[0, 5.24], [-0.717, 3.129], [0.717, 3.129]]) {
        const radio = h > 4 ? 0.155 : 0.105;
        const baliza: V3 = [base[0] + x, base[1] + h, base[2]];
        k.pieza("baliza" + x, () => k.bola(x, h, 0, radio, radio, radio, emite(0xff3a21, 0.51), 7, 4), {
            mueve: (p, _f, t) => p.escala(1 + pulso * 0.75, baliza).enciende(0.27 * (1 + sin(t * 2.3)) + pulso),
        });
        k.brillo(x, h, 0, 0.824, 0xff3722, 0.47);
    }
}

function rieles(k: Kit) {
    for (const z of [-5.931, -4.046, -2.181]) {
        for (let i = 0; i < 6; i++) {
            const x = -0.664 + i, h = cota(x) - 0.207;
            k.caja(x, h / 2, z, 0.188, h, 0.181, fierro);
            k.caja(x, 0.177, z, 0.327, 0.354, 0.333, C.cemento);
            k.viga([x, h - 0.029, z], [x + 1, 0.135, z], 0.08, 0.081, C.hierro);
        }
        k.viga([llegada, cota(llegada) - 0.217, z], [5.291, cota(5.291) - 0.217, z], 0.164, 0.217, C.hierro);
    }
    for (let i = 0; i < 20; i++) {
        const x = -0.791 + i * 0.309;
        k.caja(x, cota(x) - 0.137, -4.058, 0.181, 0.12, 3.949, i % 2 ? C.tronco : 0x80543a);
    }
    for (const z of [-4.989, -3.103]) {
        for (const d of [-0.615, 0.615]) k.viga([llegada, cota(llegada), z + d], [5.21, cota(5.21), z + d], 0.084, 0.119, C.zincClaro);
        k.tubo([llegada, cota(llegada), z], [5.21, cota(5.21), z], 0.036, C.negro, 5);
        k.caja(5.28, 0.194, z, 0.184, 0.388, 1.615, C.oro);
    }
}

function carro(k: Kit, numero: string, color: number) {
    for (const s of [-1, 1]) {
        for (const u of [-0.501, 0.501]) k.tubo([u, 0.229 - u * pendiente, 0.564 * s], [u, 0.229 - u * pendiente, 0.694 * s], 0.14, C.negro, 8);
        k.cara([[-0.754, 0.764, 0.598 * s], [0.754, 0.764, 0.598 * s], [0.754, -0.201, 0.598 * s]], fierro);
        k.viga([-0.754, 0.756, 0.612 * s], [0.754, -0.176, 0.612 * s], 0.103, 0.124, C.hierro);
    }
    k.caja(0.672, 0.304, 0, 0.108, 0.821, 1.194, C.hierro);
    k.caja(0.75, 0.355, 0, 0.08, 0.338, 1.381, C.negro);
    for (const s of [-1, 1]) k.tubo([0.794, 0.382, s * 0.478], [0.856, 0.382, s * 0.478], 0.092, foco(C.crema, 0.75), 7);
    k.caja(0, 0.756, 0, 1.65, 0.138, 1.721, C.negro);
    k.caja(0, 1.084, 0, 1.584, 0.528, 1.664, color, 0.034);
    k.caja(0, 1.681, 0, 1.554, 0.715, 1.631, ventana);
    for (const h of [1.342, 2.039]) k.caja(0, h, 0, 1.631, 0.073, 1.692, C.crema);
    for (let i = 0; i < 4; i++) k.girar(0, 0, 0, i * PI / 2, () => {
        const z = i % 2 ? 0.796 : 0.829;
        for (const x of [-0.736, -0.25, 0.25, 0.736]) k.caja(x, 1.68, z, 0.082, 0.676, 0.079, C.piedra);
        if (i < 2) {
            k.rotulo(numero, 0, 1.065, z + 0.031, 0.376, 0.235, esmalte);
            for (const s of [-1, 1]) k.paño(s * 0.484, 1.069, z + 0.03, 0.512, 0.037, C.crema);
        }
    });
    k.caja(0, 2.128, 0, 1.778, 0.166, 1.826, fierro, 0.064);
    for (const z of [-0.52, 0, 0.52]) k.caja(0, 2.219, z, 1.48, 0.04, 0.041, C.hierro);
}

function ascensor(k: Kit) {
    rieles(k);
    const x = 4.226, u = 0.113, d = x - u;
    let viaje = 0;
    k.pieza("ascensor", () => k.girar(x, cota(x), -4.989, 0, () => carro(k, "1", C.rojo)), {
        toca: "Subir o bajar el ascensor", modo: "alterna", dura: 2.52,
        mueve: (p, f) => {
            viaje = d * encaje(f, 0.011);
            p.mueve(-viaje, viaje * pendiente, 0);
        },
    });
    // El segundo coche comparte el cable con el primero, a contramarcha.
    k.pieza("contrapeso", () => k.girar(u, cota(u), -3.103, 0, () => carro(k, "2", 0x168f9a)), {
        mueve: p => p.mueve(viaje, -viaje * pendiente, 0),
    });
}

function techo(k: Kit, w: number, l: number, h: number, color: number) {
    const n = Math.ceil(l / 0.37);
    for (const s of [-1, 1]) {
        k.cara([[-w / 2, 0, s * l / 2], [0, h, s * l / 2], [w / 2, 0, s * l / 2]], color, [0, 0, s]);
        for (let i = 0; i < n; i++) {
            const z = l * (i / n - 0.5), d = l / n;
            k.cara([[0, h, z], [s * w / 2, 0, z], [s * w / 2, 0, z + d], [0, h, z + d]], color);
            k.viga([0, h, z], [s * w / 2, 0, z], 0.034, 0.046, color);
        }
        k.caja(s * w / 2, 0, 0, 0.08, 0.133, l, C.piedra);
    }
    k.caja(0, h, 0, 0.132, 0.116, l + 0.084, color);
}

function estacion(k: Kit) {
    k.caja(0, 1.068, -0.054, 3.988, 2.136, 2.861, 0xd45c33);
    for (let j = 0; j < 9; j++) k.caja(0, 0.121 + j * 0.224, 0, 4.018, 0.209, 2.826, j % 2 ? C.tejaClara : 0xd65a37);
    for (const s of [-1, 1]) {
        const x = s * 0.941;
        k.caja(x, 0.925, 1.428, 1.649, 1.846, 0.097, 0x172833);
        k.paño(x, 1.284, 1.483, 1.524, 0.798, interior);
        for (const d of [-0.802, 0, 0.802]) k.caja(x + d, 0.93, 1.505, 0.087, 1.86, 0.11, C.piedra);
        k.girar(2.018 * s, 1.216, 0, s * PI / 2, () => {
            k.caja(0, 0, 0, 1.949, 1.295, 0.076, C.piedra);
            for (const x of [-0.465, 0.465]) k.paño(x, 0, 0.052, 0.782, 1.069, ventana);
            k.caja(0, 0.12, 0.06, 1.87, 0.052, 0.066, C.crema);
            k.caja(0, -0.619, 0.09, 2.058, 0.111, 0.216, C.crema);
        });
    }
    k.caja(0, 2.165, 1.53, 4.121, 0.699, 0.24, pino, 0.039);
    k.rotulo("Ascensor", 0, 2.166, 1.675, 3.462, 0.433, esmalte);
    k.girar(0, 2.555, 0, 0, () => techo(k, 4.467, 3.385, 0.808, 0x336582));
    k.paño(0, 2.858, 1.704, 1.324, 0.492, C.tinta);
    k.rotulo("809", 0, 2.879, 1.714, 1.095, 0.367, foco(C.oro, 0.88));
    k.girar(-2.313, 2.604, 0, -PI / 2, () => fiesta(k, 3.312));
    k.lampara(1.876, 1.432, 1.664, 2.779, C.miel, 0.668, 0.18);
}

function casa(k: Kit, w: number, l: number, h: number, color: number, cubierta: number, tocable = false) {
    k.caja(0, h / 2, 0, w, h, l, color);
    for (let i = 0; i < 2; i++) k.girar(0, 0, 0, i * PI / 2, () => {
        const ancho = i ? l : w, z = (i ? w : l) / 2;
        const n = Math.round(ancho / 0.143);
        for (let j = 1; j < n; j++) {
            const x = (j / n - 0.5) * ancho;
            k.cara([[x - 0.038, 0, z], [x, 0, z + 0.035], [x, h, z + 0.035], [x - 0.038, h, z]], color);
            k.cara([[x + 0.038, 0, z], [x, 0, z + 0.035], [x, h, z + 0.035], [x + 0.038, h, z]], color);
        }
        for (const s of [-1, 1]) k.caja(s * (ancho / 2 - 0.041), h / 2, z, 0.108, h, 0.117, C.piedra);
        k.caja(0, 0.112, z, ancho, 0.224, 0.129, C.tronco);
        function vanos() {
            for (const s of [-1, 1]) {
                const x = ancho * s * 0.222, y = h * 0.584;
                if (s === -1 && !i && !tocable) {
                    k.caja(x, h * 0.392, z + 0.054, 0.864, h * 0.784, 0.082, pino);
                    k.paño(x, h * 0.61, z + 0.105, 0.65, h * 0.225, vidrio);
                    disco(k, x + 0.317, 0.853, z + 0.123, 0.046, C.oro, 7);
                } else {
                    const a = ancho * 0.333, b = Math.min(1.317, h * 0.45);
                    k.caja(x, y, z + 0.065, a, b, 0.109, C.piedra);
                    k.paño(x, y, z + 0.131, a - 0.13, b - 0.124, tocable || s < 0 ? vidrio : ventana);
                    k.caja(x, y + 0.112, z + 0.153, a, 0.063, 0.064, C.crema);
                    k.caja(x, y, z + 0.148, 0.052, b, 0.049, C.piedra);
                    k.caja(x, y - b * 0.5, z + 0.106, a + 0.119, 0.095, 0.21, C.crema);
                }
            }
        }
        if (tocable) {
            for (const s of [-1, 1]) k.paño(s * ancho * 0.222, h * 0.584, z + 0.126, ancho * 0.333 - 0.13, h * 0.45 - 0.124, foco(0xffb94b, 0.84));
            k.pieza("ventana", vanos, {
                toca: "Prender o apagar la luz de la casa", modo: "alterna", dura: 0.51,
                mueve: (p, f) => {
                    const t = suave(f * 2);
                    p.mueve(-0.009 * t, 0, -0.009 * t).enciende(t * (0.32 + 0.059 * cos(f * PI * 6)));
                },
            });
        } else vanos();
    });
    k.girar(0, h, 0, 0, () => techo(k, w + 0.283, l + 0.299, 0.453, cubierta));
}

function escalera(k: Kit) {
    const paso = 0.276, n = 21;
    for (let i = 0; i < n; i++) {
        const x = llegada + (i + 0.5) * paso, h = alto * (1 - (i + 1) / (n + 1));
        k.caja(x, h / 2 - 0.02, 1.817, paso, h - 0.04, 1.834, 0x827670);
        k.caja(x + 0.027, h - 0.038, 1.817, paso + 0.018, 0.076, 1.916, C.losa);
        k.caja(x + paso / 2, h - 0.137, 1.817, 0.022, 0.117, 1.683, [C.teja, C.oro, C.menta, C.zinc][i % 4]);
        if (i % 4 === 0) k.caja(x, h + 0.352, 2.581, 0.081, 0.748, 0.081, fierro);
    }
    for (let j = 0; j < 4; j++) {
        const x = 0.362 + 1.104 * j, y = 4.113 - 0.793 * j;
        k.caja(x, y, 2.586, 0.134, 0.132, 0.133, C.hierro);
        k.bola(x, y + 0.086, 2.586, 0.069, 0.062, 0.069, foco(C.miel), 6, 3);
        k.brillo(x, y + 0.085, 2.586, 0.56, C.miel, 0.38);
    }
    k.viga([llegada, 4.985, 2.581], [4.916, 0.824, 2.581], 0.091, 0.094, fierro);
}

function gato(k: Kit) {
    const miel = 0xe6872b;
    let estira = 0;
    const cadera = k.pos([-0.38, 0.371, 0]);
    k.pieza("gato", () => {
        k.bola(0, 0.376, 0, 0.618, 0.293, 0.31, miel, 8, 5);
        k.bola(0.451, 0.447, 0.063, 0.234, 0.301, 0.271, C.crema, 7, 4);
        k.bola(0.557, 0.714, 0.077, 0.32, 0.279, 0.291, miel, 8, 5);
        for (const s of [-1, 1]) {
            k.tubo([0.557 + s * 0.179, 0.835, 0.09], [0.557 + s * 0.202, 1.107, 0.091], 0.146, miel, 4, 0);
            disco(k, 0.573 + s * 0.104, 0.738, 0.348, 0.033, C.negro, 7);
            k.bola(0.565 + s * 0.058, 0.637, 0.327, 0.096, 0.071, 0.067, C.piedra, 5, 3);
            k.bola(0.438, 0.158, s * 0.14, 0.158, 0.181, 0.099, C.crema, 6, 3);
        }
        disco(k, 0.563, 0.685, 0.4, 0.039, C.tronco, 5);
    }, {
        toca: "Despertar al gato", dura: 2.18,
        mueve: (p, f) => {
            estira = encaje(f / 0.46) - encaje((f - 0.49) / 0.51);
            p.gira("z", -0.12 * estira, cadera).mueve(0.236 * estira, 0.099 * estira, 0);
        },
    });
    k.sombra(0, 0, 0.827, 0.371, 0.719, 0.008);
    k.bola(-0.362, 0.299, 0, 0.308, 0.303, 0.274, miel, 7, 4);
    k.pieza("cola", () => {
        const puntos: V3[] = [[-0.484, 0.352, 0], [-0.812, 0.461, 0], [-0.987, 0.859, 0], [-1.128, 0.971, 0], [-1.288, 0.851, 0]];
        for (let i = 1; i < puntos.length; i++) k.tubo(puntos[i - 1], puntos[i], 0.077, i === 4 ? C.crema : miel, 6);
    }, { mueve: (p, _f, t) => p.gira("z", 0.059 * sin(2 * t) + 0.442 * estira, cadera).gira("x", sin(7 * estira) * 0.658, cadera) });
}

export function mirador(k: Kit) {
    calle(k, 6.719, 5.479);
    terraza(k);
    telescopio(k);
    k.girar(-5.264, alto, -3.822, 0, () => antena(k));
    k.girar(-2.53, alto, -4.041, PI / 2, () => estacion(k));
    ascensor(k);
    escalera(k);
    k.girar(-4.957, 0, 3.636, 0, () => casa(k, 2.65, 2.443, 3.251, 0xe25f48, 0x375979));
    k.girar(-2.168, 0, 3.523, 0, () => casa(k, 2.531, 2.18, 2.845, 0x259eab, 0xac4936, true));
    k.girar(0.492, 0, 3.981, 0, () => casa(k, 2.493, 2.076, 2.267, 0xf2ae38, 0x285563));
    k.caja(0.537, 0.638, -0.628, 2.817, 1.276, 2.85, piedra);
    k.girar(0.537, 1.276, -0.628, 0, () => casa(k, 2.62, 2.61, 2.578, 0x4479b1, C.teja));
    k.girar(3.422, 0, -0.783, 0, () => casa(k, 2.657, 2.41, 2.352, 0xed7958, 0x497c86));
    k.caja(3.513, 0.47, 3.99, 3.037, 0.94, 0.614, 0x154c70);
    for (let i = 0; i < 16; i++) {
        const x = 1.996 + 0.19 * i;
        const ola = (u: number): V3 => [1.996 + 0.19 * u, 0.377 + 0.112 * sin(u * PI / 4), 4.306];
        k.cara([ola(i), ola(i + 1), [x + 0.19, 0, 4.306], [x, 0, 4.306]], i % 2 ? 0x148da1 : 0x188399);
    }
    disco(k, 4.569, 0.643, 4.32, 0.179, C.oro);
    for (const x of [2.719, 3.713]) {
        k.cara([[x, 0.751, 4.319], [x, 0.422, 4.319], [x - 0.274, 0.422, 4.319]], C.crema);
        k.cara([[x + 0.04, 0.664, 4.319], [x + 0.04, 0.422, 4.319], [x + 0.201, 0.422, 4.319]], C.rojo);
        k.cara([[x - 0.4, 0.371, 4.322], [x + 0.337, 0.371, 4.322], [x + 0.177, 0.21, 4.322], [x - 0.24, 0.21, 4.322]], C.crema);
    }
    barrio(k);
    k.caja(3.513, 0.991, 3.99, 3.191, 0.14, 0.698, C.losa);
    k.girar(3.829, 1.066, 3.99, 0.233, () => gato(k));
    cardenales(k, 2.326, 1.066, 3.99, 0.254);
}

function barrio(k: Kit) {
    const poste = (x: number, z: number, h: number): V3 => {
        k.cil(x, h / 2, z, 0.087, h, C.tronco, 7, 0.071);
        k.cil(x, 0.55, z, 0.106, 1.1, piedra, 7);
        k.caja(x, h - 0.139, z, 0.141, 0.119, 0.982, C.tronco);
        for (const s of [-1, 1]) k.cil(x, h, z + s * 0.39, 0.079, 0.213, C.hierro, 6);
        return [x, h, z];
    };
    const a = poste(-6.279, 5.055, 4.996), b = poste(1.921, 5, 3.697);
    for (const s of [-1, 1]) k.cable([a[0], a[1], a[2] + s * 0.39], [b[0], b[1], b[2] + s * 0.39], 0.477 + s * 0.117, 0.021);
    k.cable([b[0], 3.59, 4.811], [1.717, 2.367, 4.128], 0.178, 0.026, C.hierro, 7);
    k.caja(b[0], 1.573, b[2], 0.194, 0.366, 0.201, C.zincClaro);
    k.paño(b[0], 1.567, b[2] + 0.11, 0.149, 0.141, C.oro);
    k.tubo([b[0], 3.16, 5], [2.657, 3.29, 4.901], 0.048, C.hierro, 6);
    k.cil(2.65, 3.21, 4.901, 0.319, 0.205, fierro, 10, 0.073);
    k.bola(2.65, 3.017, 4.901, 0.21, 0.185, 0.21, foco(C.menta, 0.66), 8, 4);
    k.brillo(2.65, 3.015, 4.901, 1.091, C.menta, 0.36);
    k.lampara(3.427, 2.111, 4.641, 2.507, 0xffecbf, 0.926, 0.14);
    k.charco(2.956, 4.868, 1.473, 1.107, C.menta, 0.286);
    k.lampara(4.356, 1.704, -2.356, 2.819, C.miel, 0.659, 0.191);
    k.lampara(-4.47, 2.035, 5.376, 2.291, C.miel, 0.686, 0.054);
    k.lampara(0.671, 3.627, 1.135, 2.151, C.miel, 0.723, 0.143);
    for (const [x, y, z] of [[-5.68, 3.368, 3.759], [-1.971, 3.114, 2.984], [0.867, 4.129, -0.846], [2.848, 2.59, -1.322]]) {
        k.cil(x, y + 0.134, z, 0.098, 0.967, C.hierro, 7);
        k.cil(x, y + 0.578, z, 0.16, 0.121, C.zincClaro, 8, 0.081);
    }
    for (const [x, y, z] of [[-4.367, 1.143, 5.057], [-1.597, 0.934, 4.826], [1.054, 0.768, 5.171]]) {
        k.caja(x, y, z, 1.066, 0.246, 0.258, C.maderaClara);
        for (let j = -3; j <= 3; j++) {
            k.bola(x + j * 0.134, y + 0.171, z, 0.149, 0.152, 0.171, j % 2 ? C.hoja : C.hojaClara, 5, 2);
            k.bola(x + j * 0.134, y + 0.284 + k.azar() * 0.08, z + 0.031, 0.079, 0.094, 0.081, j % 2 ? C.rojo : 0xff878e, 5, 2);
        }
    }
    k.girar(-2.562, alto + 3.356, -4.041, 1.697, () => {
        for (const x of [-0.076, 0.076]) k.cil(x, 0.151, 0, 0.018, 0.226, ocre, 4);
        k.bola(0, 0.279, 0, 0.16, 0.153, 0.358, C.blanco, 7, 4);
        k.bola(0, 0.426, 0.239, 0.115, 0.138, 0.136, C.blanco, 6, 4);
        k.tubo([0, 0.419, 0.353], [0, 0.401, 0.533], 0.052, ocre, 5, 0);
        for (const s of [-1, 1]) k.bola(0.115 * s, 0.287, -0.106, 0.069, 0.116, 0.349, C.zincClaro, 6, 3);
    });
}
