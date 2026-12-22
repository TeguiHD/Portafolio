import { C, emite, foco, papel, turno, type Kit } from "../kit";
import { aro, calle, cos, disco, encaje, estrella, fiesta, PI, sin, suave } from "./local";

const nogal = 0x613528, canto = 0x824527, bronce = 0xd49b4c, verde = 0x10645e;
const marfil = turno(emite(C.crema, 0.36), emite(C.crema, 0.78));
const rubros = [
    ["imagenes", "imágenes", 0x248a83], ["generacion", "generación", 0x5266b8],
    ["conversion", "conversión", 0xe38628], ["chile", "Chile", 0xc4393a],
    ["productividad", "productividad", 0x378bc3], ["seguridad", "seguridad", 0x819737], ["redes", "redes", 0x944d92], ["documentos", "documentos", 0xb5633a],
] as const;

function insignia(k: Kit, id: string) {
    const trazo = (x: number, y: number, u: number, v: number, w = 0.07) =>
        k.viga([x, y, 0.051], [u, v, 0.051], 0.046, w, marfil);
    switch (id) {
        case "imagenes":
            k.caja(0, 0, 0, 1.06, 0.73, 0.07, marfil);
            k.paño(0, 0, 0.04, 0.92, 0.59, 0x17536b);
            disco(k, 0.21, 0.13, 0.054, 0.103, foco(0xffce48));
            k.cara([[-0.46, -0.28, 0.05], [-0.11, 0.19, 0.05], [0.24, -0.28, 0.05]], marfil);
            k.cara([[0, -0.28, 0.06], [0.25, 0, 0.06], [0.46, -0.28, 0.06]], C.menta);
            break;
        case "generacion":
            k.caja(0, 0, 0, 0.86, 0.86, 0.064, marfil);
            ["111010111", "101000101", "111010111", "000110000", "101101101", "000011010", "111001100", "101010011", "111011101"].forEach((fila, i) => {
                for (let j = 0; j < 9; j++) if (fila[j] === "1") k.paño((j - 4) * 0.079, (4 - i) * 0.079, 0.04, 0.081, 0.081, C.negro);
            });
            break;
        case "conversion":
            for (const s of [-1, 1]) {
                k.caja(-s * 0.09, s * 0.18, 0.03, 0.82, 0.15, 0.072, marfil);
                k.cara([[s * 0.23, -s * 0.018, 0.068], [s * 0.57, s * 0.18, 0.068], [s * 0.23, s * 0.39, 0.068]], marfil);
            }
            break;
        case "chile":
            k.caja(0, 0, 0, 1.14, 0.79, 0.068, marfil);
            k.paño(0, -0.17, 0.04, 1.04, 0.35, emite(0xe42833, 0.48));
            k.paño(-0.345, 0.18, 0.04, 0.35, 0.36, 0x13449e);
            estrella(k, -0.345, 0.18, 0.05, 0.158, emite(C.blanco));
            break;
        case "productividad":
            k.tubo([0, 0, 0], [0, 0, 0.052], 0.433, marfil, 20);
            disco(k, 0, 0, 0.057, 0.351, 0x123d5b, 20);
            trazo(0, 0, 0, 0.28);
            trazo(0, 0, 0.22, -0.11);
            disco(k, 0, 0, 0.09, 0.067, C.oro);
            break;
        case "seguridad":
            aro(k, 0, 0.132, 0.03, 0.291, 0.098, marfil, 16);
            k.caja(0, -0.148, 0.06, 0.76, 0.51, 0.1, marfil, 0.044);
            disco(k, 0, -0.106, 0.119, 0.091, C.tinta);
            k.paño(0, -0.201, 0.117, 0.085, 0.18, C.tinta);
            break;
        case "documentos":
            k.caja(-0.12, 0.05, 0, 0.66, 0.84, 0.06, marfil);
            k.caja(0.14, -0.05, 0.05, 0.66, 0.84, 0.06, emite(C.crema, 0.5));
            for (const [y, w] of [[0.2, 0.44], [0.04, 0.44], [-0.12, 0.44], [-0.28, 0.26]] as const) k.paño(0.14 - (0.44 - w) / 2, y, 0.085, w, 0.07, 0x7a3a1c);
            break;
        case "redes":
            for (const [x, y] of [[-0.38, 0], [0.34, 0.27], [0.34, -0.27]]) {
                if (x > 0) trazo(-0.38, 0, x, y, 0.108);
                k.tubo([x, y, 0.04], [x, y, 0.095], 0.169, marfil, 12);
                disco(k, x, y, 0.102, 0.074, 0x61305e);
            }
    }
}

function cajon(k: Kit, i: number) {
    const [id, nombre, color] = rubros[i];
    k.pieza("cajon:" + id, () => {
        k.caja(0, -0.56, -0.73, 1.51, 0.09, 1.4, nogal);
        for (const s of [-1, 1]) k.caja(s * 0.731, -0.18, -0.75, 0.07, 0.82, 1.36, C.maderaClara);
        k.caja(0, -0.18, -1.4, 1.47, 0.82, 0.06, canto);
        // Muestrarios y sobres de distintos tamaños asoman al sacar el cajón.
        for (let j = 0; j < 4; j++) {
            const h = 0.72 + k.azar() * 0.5;
            k.caja(-0.35, -0.51 + h / 2, -0.32 - 0.28 * j, 0.61, h, 0.21, emite([C.crema, color, C.oro, C.piedra][j], 0.32));
        }
        for (const z of [-0.47, -1.03]) {
            k.cil(0.34, 0.02, z, 0.264, 1.07, C.cobre, 8);
            k.cil(0.34, 0.57, z, 0.269, 0.07, emite(color, 0.38), 8);
            k.cil(0.34, 0.61, z, 0.11, 0.01, marfil, 8);
        }
        k.caja(0, 0, 0, 1.635, 1.412, 0.163, C.maderaClara, 0.034);
        k.caja(0, 0, 0.095, 1.507, 1.294, 0.051, turno(emite(color, 0.13), emite(color, 0.27)), 0.025);
        k.girar(0, 0.146, 0.128, 0, () => insignia(k, id));
        for (const s of [-1, 1]) k.caja(s * 0.307, -0.451, 0.199, 0.085, 0.136, 0.166, bronce);
        k.caja(0, -0.45, 0.28, 0.72, 0.082, 0.083, 0xffc767, 0.023);
    }, { toca: "Abrir o cerrar el cajón de " + nombre, modo: "alterna", dura: 0.75, mueve: (p, f) => p.mueve(0, 0, 1.29 * encaje(f)) });
}

function cajonera(k: Kit) {
    k.caja(-0.9, 3.17, -5.47, 9.52, 6.34, 0.32, nogal);
    for (const x of [-5.38, -3.1, -1.38, 0.34, 2.06, 3.78]) k.caja(x, 2.91, -4.61, 0.115, 5.82, 1.53, canto);
    for (const y of [0.15, 1.56, 3.06, 4.56, 5.81]) k.caja(-0.8, y, -4.61, 9.32, 0.099, 1.56, nogal);
    function chico(x: number, y: number, w: number, h: number) {
        const madera = [0xac6135, 0xb46b3e, 0xc27b48, 0xbd7440, 0x9d552e];
        k.caja(x, y, -3.91, w - 0.042, h - 0.045, 0.16, madera[Math.floor(k.azar() * madera.length)]);
        k.paño(x, y, -3.824, w * 0.46, 0.235, nogal);
        k.paño(x, y + 0.053, -3.814, w * 0.36, 0.082, C.losa);
        k.caja(x, y - 0.057, -3.769, w * 0.359, 0.078, 0.12, bronce);
    }
    for (let i = 0; i < 4; i++) {
        const x = -2.24 + i * 1.72;
        k.girar(x, 3.81, -3.79, 0, () => cajon(k, i));
        k.girar(x, 2.31, -3.79, 0, () => cajon(k, i + 4));
        for (const s of [-1, 1]) for (const y of [0.53, 1.18, 4.89, 5.47])
            chico(x + s * 0.415, y, 0.83, y > 4 ? 0.58 : 0.665);
    }
    for (let j = 0; j < 8; j++) for (const x of [-4.77, -3.7]) chico(x, 0.53 + j * 0.7, 1.06, 0.699);
    for (let i = 0; i < 12; i++) k.caja(-5.27 + 0.8 * i, 6.952, -4.62, 0.786, 0.057, 1.96, i % 3 === 0 ? 0x834933 : 0x76402f);
    k.caja(-0.87, 6.33, -4.59, 9.51, 1.04, 1.75, verde, 0.05);
    for (const y of [5.82, 6.87]) {
        k.caja(-0.87, y, -4.62, 9.69, 0.133, 2, nogal);
        k.caja(-0.87, y, -3.61, 9.64, 0.055, 0.045, bronce);
    }
    k.rotulo("Ferretería", -0.63, 6.315, -3.69, 6.85, 0.739, marfil);
    for (const x of [-4.64, 3.28]) {
        disco(k, x, 6.32, -3.694, 0.277, C.oro, 6);
        disco(k, x, 6.32, -3.67, 0.119, verde);
    }
    if (k.temporada) {
        for (const x of [-5.55, 3.81]) k.caja(x, 7.14, -3.622, 0.066, 0.63, 0.095, bronce);
        k.girar(-0.87, 7.433, -3.55, 0, () => fiesta(k, 9.36));
    }
    k.tubo([-5.21, 5.716, -3.37], [3.8, 5.716, -3.37], 0.06, C.zincClaro);
    for (const x of [-5.2, -0.4, 3.77]) k.caja(x, 5.714, -3.59, 0.118, 0.16, 0.524, bronce);
    k.pieza("escalera", () => {
        for (const x of [-4.71, -3.72]) {
            k.viga([x, 0.19, -1.84], [x, 5.69, -3.29], 0.131, 0.148, 0xe8a550);
            k.tubo([x - 0.094, 0.166, -1.84], [x + 0.094, 0.166, -1.84], 0.166, C.negro);
            k.tubo([x - 0.084, 5.74, -3.354], [x + 0.084, 5.74, -3.354], 0.134, C.hierro);
            for (const y of [0.31, 5.57]) k.caja(x, y, -1.79 - y * 0.264, 0.175, 0.24, 0.19, C.hierro);
        }
        for (let j = 0; j < 12; j++) {
            const y = 0.52 + j * 0.437;
            k.caja(-4.215, y, -1.79 - y * 0.264, 1.02, 0.09, 0.187, C.maderaClara);
        }
    }, { toca: "Correr la escalera", dura: 2.9, mueve: (p, f) => p.mueve(5.87 * (encaje(f * 2, 0.016) - encaje(f * 2 - 1, 0.016)), 0, 0) });
}

function tablero(k: Kit) {
    k.caja(0, 2.42, -0.16, 7.6, 4.84, 0.32, 0x1b4947);
    for (let i = 0; i < 5; i++) k.caja(-3 + i * 1.5, 3.031, 0.03, 1.485, 3.37, 0.103, 0x246564);
    for (let j = 0; j < 13; j++) for (let i = 0; i < 31; i++)
        k.paño((i - 15) * 0.234, 1.6 + j * 0.239, 0.088, 0.046, 0.046, C.negro);
    for (const x of [-3.77, 3.77]) k.caja(x, 2.46, 0, 0.157, 4.91, 0.38, canto);
    for (const y of [1.3, 4.83]) k.caja(0, y, -0.03, 7.81, 0.165, 0.61, nogal, 0.032);
    for (let i = 0; i < 15; i++) k.caja(-3.5 + i * 0.5, 0.605, 0.037, 0.478, 1.21, 0.12, canto);
    const acero = 0xbed3d4;
    function utiles(sombra: boolean) {
        const z = sombra ? 0.107 : 0.314, c = (m: number) => sombra ? 0x112f38 : m;
        const palo = (x: number, y: number, u: number, v: number, d: number, tono: number) =>
            k.viga([x, y, z], [u, v, z], sombra ? 0.016 : 0.105, d, c(tono));
        // Serrucho con mango calado y dientes de acero.
        k.cara([[-2.83, 4.14, z], [-2.27, 4.14, z], [-2.58, 2.07, z], [-2.83, 2.07, z]], c(acero));
        if (!sombra) for (let i = 0; i < 16; i++) {
            const x = -2.29 - i * 0.0186, y = 4.08 - i * 0.124;
            k.cara([[x, y, z], [x + 0.11, y - 0.069, z], [x, y - 0.102, z]], acero);
        }
        for (const y of [4.375, 4.043]) palo(-2.96, y, -2.08, y, 0.147, C.ocre);
        for (const x of [-2.886, -2.15]) palo(x, 4.03, x, 4.38, 0.148, C.ocre);
        for (const x of [-1.49, -0.79]) {
            const y = x < -1 ? 2.42 : 2.85;
            palo(x, y, x, 4.05, 0.15, acero);
            aro(k, x, y, z + 0.01, 0.202, 0.102, c(acero), 12);
            for (const s of [-1, 1]) {
                palo(x, 3.99, x + s * 0.176, 4.19, 0.139, acero);
                palo(x + s * 0.176, 4.17, x + s * 0.176, 4.392, 0.139, acero);
            }
        }
        for (const s of [-1, 1]) {
            palo(0.184, 3.713, 0.184 + s * 0.216, 4.04, 0.152, acero);
            palo(0.184 + s * 0.216, 4.04, 0.184 + s * 0.099, 4.391, 0.145, acero);
            palo(0.184, 3.728, 0.184 + s * 0.28, 2.694, 0.174, C.rojo);
        }
        disco(k, 0.184, 3.713, z + (sombra ? 0 : 0.075), 0.144, c(acero));
        for (const x of [0.99, 1.41, 1.83]) {
            palo(x, 3.36, x, 4.24, 0.065, acero);
            palo(x, 2.74, x, 3.43, 0.21, x === 1.41 ? C.rojo : C.oro);
        }
        function martillo() {
            palo(2.85, 2.198, 2.85, 4.039, 0.159, C.maderaClara);
            palo(2.85, 2.026, 2.85, 2.947, 0.193, C.ocre);
            palo(2.27, 4.02, 3.284, 4.02, 0.311, C.hierro);
            palo(3.25, 4.02, 3.49, 4.02, 0.384, acero);
        }
        const pivote = k.pos([2.85, 2.28, z]);
        if (sombra) martillo();
        else k.pieza("martillo", martillo, {
            toca: "Dar un martillazo", dura: 0.97,
            mueve: (p, f) => {
                const golpe = suave((f - 0.28) / 0.17) - encaje((f - 0.46) / 0.54);
                p.gira("x", -0.12 * sin(PI * suave(f / 0.45)) + 0.171 * golpe, pivote);
            },
        });
    }
    k.girar(-0.11, -0.105, 0, 0, () => utiles(true));
    for (const x of [-2.56, -1.49, -0.79, 0.184, 0.99, 1.41, 1.83, 2.85]) k.caja(x, 3.85, 0.205, 0.088, 0.088, 0.32, bronce);
    // El martillo pivota en la empuñadura y golpea el tope junto al tablero.
    k.caja(3.641, 3.727, 0.222, 0.147, 0.469, 0.462, nogal);
    k.tubo([3.422, 3.76, 0.312], [3.541, 3.76, 0.312], 0.079, acero, 6);
    utiles(false);
    for (const x of [-1.86, 1.87]) {
        k.caja(x, 4.86, 0.414, 1.393, 0.18, 0.52, C.tinta);
        k.caja(x, 4.756, 0.435, 1.24, 0.075, 0.424, foco(C.crema, 0.73));
        k.lampara(x, 3.87, 0.854, 2.57, 0xffdb9c, 0.66, 0.33);
        k.brillo(x, 4.71, 0.698, 0.851, C.miel, 0.18);
    }
}

function ventilador(k: Kit) {
    const centro = k.pos([0, 0, 0.31]);
    k.cil(0, -0.68, 0, 0.062, 0.68, C.hierro, 6);
    k.cil(0, -1.043, 0, 0.314, 0.09, C.tinta);
    k.tubo([0, 0, -0.16], [0, 0, 0.367], 0.225, verde, 10);
    k.pieza("aspas", () => {
        for (let i = 0; i < 4; i++) {
            const a = i * PI / 2;
            k.local([0, 0, 0.31], [cos(a), sin(a), 0], [-sin(a), cos(a), 0], [0, 0, 1], () =>
                k.cara([[0, 0, 0], [0.59, -0.19, 0], [0.744, 0.042, 0], [0.62, 0.27, 0], [0.184, 0.134, 0]], C.menta));
        }
    }, { mueve: (p, _f, t) => p.gira("x", t * 3.8, centro) });
    for (const r of [0.85, 0.46, 0.64]) aro(k, 0, 0, 0.41, r, r > 0.8 ? 0.056 : 0.02, C.tinta, 24);
    for (let j = 0; j < 12; j++) k.tubo([0, 0, 0.45], [0.83 * cos(j * PI / 6), 0.83 * sin(j * PI / 6), 0.41], 0.013, C.hierro, 3, 0.013, false);
    k.tubo([0, 0, 0.289], [0, 0, 0.49], 0.162, bronce, 9);
}

function meson(k: Kit) {
    k.sombra(0, 0, 2.94, 0.89, 0.72, 0.016, 1);
    k.caja(0, 0.58, 0, 5.27, 1.16, 1.13, nogal);
    for (let i = 0; i < 17; i++) k.caja((i - 8) * 0.302, 0.638, 0.58, 0.287, 0.98, 0.083, [canto, C.madera, 0xb16b3b][i % 3]);
    for (const s of [-1, 1]) {
        k.caja(2.579 * s, 0.68, 0, 0.2, 1.138, 1.326, canto, 0.031);
        for (const y of [0.211, 1.125]) k.caja(2.58 * s, y, 0.646, 0.221, 0.153, 0.071, bronce);
    }
    k.caja(0, 0.125, 0, 5.376, 0.21, 1.342, nogal);
    for (let j = -1; j <= 1; j++) k.caja(0, 1.242, j * 0.49, 5.66, 0.176, 0.491, [0xba7949, 0xcd8f56, 0xc48145][j + 1], 0.026);
    for (let i = 0; i < 53; i++) {
        const x = (k.azar() - 0.5) * 5.22, z = k.azar() * 1.392 - 0.696;
        k.plano([[x - 0.17, z], [x + 0.18, z + 0.02], [x, z + 0.031]], 1.334, i % 3 ? 0x995935 : 0xf4bd77);
    }
    k.caja(0, 0.687, 0.66, 3.647, 0.761, 0.082, verde, 0.04);
    k.rotulo("Llaves", 0.443, 0.671, 0.712, 2.163, 0.437, marfil);
    aro(k, -1.301, 0.699, 0.723, 0.228, 0.094, C.oro, 12);
    k.paño(-0.822, 0.698, 0.732, 0.681, 0.104, C.oro);
    for (const x of [-0.551, -0.757]) k.paño(x, 0.606, 0.734, 0.091, 0.19, C.oro);
    k.girar(-1.665, 1.33, 0, 0.31, () => {
        k.caja(0, 0.08, 0, 1.106, 0.156, 0.813, 0xb62f25, 0.056);
        k.caja(0, 0.393, 0, 0.73, 0.58, 0.588, C.rojo, 0.085);
        k.tubo([0, 0.48, 0.196], [0, 0.48, 0.425], 0.402, C.tinta, 20);
        disco(k, 0, 0.48, 0.434, 0.349, marfil, 20);
        for (let i = -5; i <= 5; i++) disco(k, sin(i * 0.41) * 0.276, 0.48 + cos(i * 0.41) * 0.276, 0.439, 0.024, C.hierro, 5);
        k.viga([0, 0.48, 0.461], [-0.12, 0.731, 0.461], 0.02, 0.052, C.rojo);
        disco(k, 0, 0.48, 0.491, 0.055, C.tinta);
        k.pieza("balanza", () => {
            k.cil(0, 0.816, 0, 0.111, 0.538, bronce);
            k.cil(0, 1.112, 0, 0.39, 0.129, C.zincClaro, 14, 0.601);
            k.cil(0, 1.18, 0, 0.55, 0.015, C.hierro, 14);
            for (let i = 0; i < 6; i++) {
                const x = 0.259 * cos(i * PI / 3), z = 0.263 * sin(i * PI / 3);
                k.cil(x, 1.251, z, 0.108, 0.14, bronce, 6);
                k.cil(x, 1.325, z, 0.058, 0.01, nogal, 6);
            }
        }, { toca: "Pesar las tuercas", dura: 1.3, mueve: (p, f) => p.mueve(0, -0.186 * sin(f * PI) * cos(5 * PI * f - 0.9) * (1 - f * 0.7), 0) });
    });
    k.girar(1.729, 1.33, 0, -0.115, () => {
        k.caja(0, 0.136, 0, 1.216, 0.27, 0.977, verde, 0.049);
        k.caja(0, 0.14, 0.5, 1.076, 0.175, 0.039, C.hierro);
        k.caja(0, 0.149, 0.551, 0.31, 0.061, 0.098, bronce);
        k.caja(0, 0.508, -0.111, 1.075, 0.581, 0.706, 0xc9bc95, 0.078);
        k.caja(0, 0.396, 0.32, 1.059, 0.232, 0.291, 0xbaa883);
        k.caja(0, 0.936, -0.233, 0.951, 0.363, 0.344, verde, 0.05);
        k.paño(0, 0.953, -0.055, 0.819, 0.247, C.negro);
        k.rotulo("1.990", 0, 0.96, -0.04, 0.699, 0.157, foco(C.menta, 0.85));
        for (let j = 0; j < 2; j++) for (let i = 0; i < 6; i++) k.cil((i - 2.5) * 0.154, 0.313 + 0.119 * j, 0.394 - j * 0.119, 0.06, 0.131 + j * 0.173, i === 5 ? C.rojo : C.tinta, 6);
    });
    k.girar(0.15, 1.343, 0.06, -0.32, () => {
        k.caja(0, 0, 0, 1.13, 0.029, 0.657, papel(C.piedra));
        for (let j = -2; j <= 2; j++) k.caja(-0.24, 0.016, 0.11 * j, 0.399, 0.004, 0.011, C.zinc);
        k.caja(0.397, 0.045, 0, 0.064, 0.06, 0.634, C.ocre);
    });
}

export function ferreteria(k: Kit) {
    calle(k, 5.85, 4.56);
    k.caja(-0.857, -0.077, -0.86, 9.615, 0.163, 9.59, nogal);
    for (let i = 0; i < 14; i++) for (let j = 0; j < 14; j++) {
        const x = -5.617 + i * 0.68, z = -5.617 + j * 0.68;
        k.plano([[x, z], [x + 0.668, z], [x + 0.668, z + 0.668], [x, z + 0.668]], 0.009, (i + j) % 2 ? 0xdab78b : 0xbd9266);
    }
    cajonera(k);
    k.local([-5.315, 0, -0.01], [0, 0, 1], [0, 1, 0], [1, 0, 0], () => tablero(k));
    k.girar(-5.04, 6.003, 2.637, PI / 2, () => ventilador(k));
    k.girar(0.126, 0.01, 1.865, 0.18, () => meson(k));
    k.persona(0, 0.43, 0.5, { escala: 1.38, ropa: 0x337c8c, brazos: [0.37, 0.85] });
    k.girar(0, 0, 0.43, 0.5, () => {
        k.cil(0, 1.01, 0, 0.294, 0.558, 0x37798b, 9, 0.231);
        k.caja(0, 1.327, 0.232, 0.338, 0.642, 0.075, C.maderaClara, 0.026);
        k.caja(0, 1.198, 0.28, 0.23, 0.165, 0.028, C.madera);
        k.caja(0.085, 1.335, 0.276, 0.038, 0.182, 0.035, C.oro);
        for (const s of [-1, 1]) k.viga([s * 0.158, 1.765, 0.112], [s * 0.113, 1.542, 0.221], 0.058, 0.078, C.crema);
        k.bola(0, 2.235, -0.021, 0.226, 0.151, 0.216, C.rojo, 8, 3);
        k.cil(0, 2.214, 0.142, 0.19, 0.038, C.rojo);
        k.bola(0, 2.116, 0.19, 0.041, 0.041, 0.046, 0xd9a07a, 6, 3);
        for (const s of [-1, 1]) disco(k, s * 0.082, 2.145, 0.186, 0.025, C.negro, 6);
        k.bola(0, 2.044, 0.176, 0.109, 0.044, 0.044, nogal, 6, 3);
    });
    mercaderia(k);
    for (const x of [-1.89, 2.038]) k.lampara(x, 3.508, -2.97, 3.21, 0xffdb96, 0.751, 0.169);
    k.lampara(-0.17, 2.59, 1.757, 3.2, 0xffcf8a, 0.72, 0.12);
    k.lampara(3.08, 1.36, 1.74, 2.33, C.menta, 0.47, 0.21);
}

function mercaderia(k: Kit) {
    const lata = (x: number, y: number, z: number, color: number, arriba: boolean) => {
        k.cil(x, y + 0.369, z, 0.36, 0.724, C.piedra, 12);
        k.cil(x, y + 0.316, z, 0.366, 0.362, color, 12);
        for (const h of [0.044, 0.729]) k.cil(x, y + h, z, 0.38, 0.07, C.zincClaro, 12);
        k.cil(x, y + 0.773, z, 0.312, 0.018, color, 12);
        if (arriba) k.cable([x - 0.371, y + 0.601, z], [x + 0.371, y + 0.601, z], -0.39, 0.018, C.hierro, 6);
        k.sombra(x, z, 0.661, 0.61, 0.67, 0.016);
    };
    for (let i = 0; i < 3; i++) for (let j = 0; j <= i; j++)
        lata(3.355, 0.014 + j * 0.781, 0.34 - i * 0.82, [C.ocre, 0x30848b, C.rojo, C.zinc, C.menta][i + j], i === j);
    for (let i = 0; i < 3; i++) {
        const z = i * 1.19 - 0.715;
        k.girar(-4.696, 0.622, z, PI / 2, () => {
            k.sombra(0, 0, 0.884, 0.91, 0.73, -0.605);
            for (const d of [-0.417, 0.417]) k.tubo([0, 0, d - 0.047], [0, 0, d + 0.047], 0.609, C.maderaClara, 12);
            for (let j = 0; j < 8; j++) {
                const a = -0.351 + j * 0.091;
                k.tubo([0, 0, a], [0, 0, a + 0.094], 0.516, [C.tinta, C.ocre, C.rojo][i], 10, 0.48, false);
            }
            disco(k, 0, 0, 0.468, 0.26, nogal, 10);
            disco(k, 0, 0, 0.479, 0.121, C.negro, 8);
        });
    }
    k.girar(-3.956, 0, 3.055, 0.64, () => {
        k.cil(0, 0.153, 0, 0.623, 0.291, C.tinta);
        k.cil(0, 0.648, 0, 0.578, 0.794, C.hierro);
        k.cil(0, 1.063, 0, 0.634, 0.132, bronce);
        for (let i = 0; i < 8; i++) {
            const x = (i % 3 - 1) * 0.282, z = (Math.floor(i / 3) - 1) * 0.269, h = 1.637 + k.azar() * 1.317;
            k.tubo([x, 1.117, z], [x, h, z], 0.126, i % 2 ? C.cobre : C.zincClaro, 8);
            k.cil(x, h + 0.006, z, 0.09, 0.013, C.negro, 8);
        }
    });
    k.girar(-4.949, 2.228, -0.524, PI / 2, () => {
        for (const s of [-1, 1]) k.tubo([s * 0.593, 0.19, -0.31], [s * 0.593, 0.19, 0.06], 0.042, bronce, 6);
        for (let i = 0; i < 15; i++) {
            const a = PI * i / 14;
            k.girar(-0.593 * cos(a), 0.131 - 0.779 * sin(a), i % 2 ? 0.023 : 0, i % 2 ? 0.754 : 0, () =>
                aro(k, 0, 0, 0, 0.139, 0.043, C.zincClaro, 8));
        }
    });
    k.girar(3.865, 0, -4.58, PI / 2, () => {
        k.caja(0, 2.8, 0, 1.43, 4.9, 0.07, 0x995534);
        for (let j = 0; j < 5; j++) k.caja((j - 2) * 0.274, 2.8, 0.048, 0.251, 4.86, 0.052, j % 2 ? 0xb67544 : 0xaa683c);
        k.caja(0, 3.74, 0.091, 1.299, 1.455, 0.068, verde);
        k.rotulo("Clavos", 0, 4.088, 0.14, 1.122, 0.188, marfil);
        k.rotulo("al kilo", 0, 3.721, 0.14, 0.942, 0.145, marfil);
        for (const x of [-0.2, 0, 0.2]) {
            k.paño(x, 3.359, 0.14, 0.021, 0.279, marfil);
            k.paño(x, 3.479, 0.14, 0.123, 0.038, marfil);
        }
    });
    k.lampara(-4.08, 5.135, 2.88, 1.91, C.menta, 0.65, 0.48);
    k.lampara(-3.36, 2.697, 2.19, 2.68, C.menta, 0.48, 0.24);
}
