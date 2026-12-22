import { asfalto, C, foco, papel, vereda, type Kit, type Pintura, type V3 } from "../kit";

export const { PI, sin, cos } = Math;
export const suave = (f: number) => {
    const t = Math.max(0, Math.min(1, f));
    return t * t * (3 - 2 * t);
};
export function encaje(f: number, exceso = 0.04) {
    return (1 + exceso) * suave(f / 0.77) - exceso * suave((f - 0.77) / 0.23);
}

export function disco(k: Kit, x: number, y: number, z: number, r: number, c: Pintura, n = 12) {
    k.cara(Array.from({ length: n }, (_, i) => {
        const a = i * 2 * PI / n;
        return [x + r * cos(a), y + r * sin(a), z] as V3;
    }), c, [0, 0, 1]);
}

export function aro(k: Kit, x: number, y: number, z: number, r: number, ancho: number, c: Pintura, n = 20) {
    const punto = (i: number, radio: number): V3 => [x + radio * cos(i * 2 * PI / n), y + radio * sin(i * 2 * PI / n), z];
    for (let i = 0; i < n; i++) k.cara([punto(i, r), punto(i + 1, r), punto(i + 1, r - ancho), punto(i, r - ancho)], c, [0, 0, 1]);
}

export function estrella(k: Kit, x: number, y: number, z: number, r: number, c: Pintura) {
    const punta = (a: number, d: number): V3 => [x + d * sin(a), y + d * cos(a), z];
    for (let i = 0; i < 5; i++) {
        const a = 2 * PI * i / 5;
        k.cara([[x, y, z + r * 0.32], punta(a - PI / 5, r * 0.46), punta(a, r)], c);
        k.cara([[x, y, z + r * 0.32], punta(a, r), punta(a + PI / 5, r * 0.46)], c);
    }
}

// El origen va al medio de la cornisa, justo por delante del borde.
export function fiesta(k: Kit, ancho: number) {
    const a: V3 = [-ancho / 2, 0, 0], b: V3 = [ancho / 2, 0, 0];
    switch (k.temporada) {
        case "navidad":
            k.guirnalda(a, b, 0.24, 0.44, [C.menta, 0xff5449, 0xffcd52]);
            estrella(k, 0, 0.23, 0, 0.41, foco(0xffda46, 0.8));
            k.brillo(0, 0.24, 0.09, 0.88, C.oro, 0.45);
            break;
        case "fiestas-patrias":
            k.guirnalda(a, b, 0.25, 0.44, [C.rojo, C.blanco, C.azul], "banderines");
            for (const s of [-1, 1]) {
                k.viga([s * ancho / 2, 0, 0], [s * (ancho / 2 - 1), 0.26, 0], 0.05, 0.05, C.tronco);
                for (let i = 0; i < 7; i++) k.bola(s * (ancho / 2 - i * 0.16), 0.05 + i * 0.041, 0, 0.22, 0.15, 0.19, i % 2 ? C.hoja : C.hojaClara, 5, 2, 0.45);
            }
            break;
        case "anio-nuevo":
            k.guirnalda(a, b, 0.17, 0.54, [C.oro, C.crema]);
            for (const s of [-1, 0, 1]) estrella(k, s * 0.58, s ? 0.09 : 0.31, 0, s ? 0.24 : 0.39, foco(C.oro, 0.75));
            break;
        case "pascua":
        case "san-valentin":
        case "halloween": {
            const hilo = k.cable(a, b, 0.22);
            for (let i = 1; i < 6; i++) {
                const [x, y] = hilo(i / 6);
                if (k.temporada === "pascua") {
                    k.bola(x, y - 0.21, 0, 0.16, 0.24, 0.16, papel([C.menta, 0xf594ab, C.oro][i % 3]), 7, 4);
                    k.cil(x, y - 0.25, 0, 0.16, 0.06, C.crema, 8);
                } else if (k.temporada === "san-valentin") {
                    for (const s of [-1, 1]) {
                        const c = papel(i % 2 ? 0xf33356 : 0xff93ae);
                        disco(k, x + s * 0.12, y - 0.12, 0, 0.14, c);
                        k.cara([[x, y - 0.13, 0], [x + s * 0.25, y - 0.17, 0], [x, y - 0.44, 0]], c);
                    }
                } else {
                    k.bola(x, y - 0.21, 0, 0.23, 0.19, 0.2, foco(C.ocre), 8, 4);
                    for (const s of [-1, 1]) k.cara([[x + s * 0.08, y - 0.11, 0.19], [x + s * 0.13, y - 0.22, 0.19], [x + s * 0.02, y - 0.22, 0.19]], C.negro);
                    k.paño(x, y - 0.29, 0.18, 0.14, 0.035, C.negro);
                }
            }
        }
    }
}

export function calle(k: Kit, lado: number, acera: number) {
    const contorno = (l: number): [number, number][] => [[-lado, -lado], [l, -lado], [l, l - 1.15], [l - 1.15, l], [-lado, l]];
    k.tablero(contorno(lado), -0.17, asfalto);
    k.borde(contorno(acera), -0.17, 0, C.cemento);
    k.plano(contorno(acera), 0, vereda);
    k.viga([acera + 0.01, -0.08, acera - 1.15], [acera - 1.15, -0.08, acera + 0.01], 0.09, 0.16, C.oro);
    for (let s = 0; s < 2; s++) k.girar(0, 0, 0, s * PI / 2, () => {
        for (let i = 0; i < 4; i++) k.caja((1 - 2 * s) * (i * 2.75 - lado + 1.1), -0.165, lado - 0.52, 1.32, 0.009, 0.073, C.piedra);
        k.caja(0, -0.16, acera + 0.23, 0.78, 0.02, 0.4, C.hierro);
        for (let i = -3; i <= 3; i++) k.caja(i * 0.094, -0.145, acera + 0.23, 0.052, 0.01, 0.29, C.negro);
        k.caja((1 - 2 * s) * (acera - 1.71), -0.08, acera, 1.13, 0.16, 0.08, C.oro);
    });
}

export function cardenales(k: Kit, x: number, y: number, z: number, r: number, flor = 0xf43e4b) {
    k.sombra(x, z, r * 1.5, r * 1.5, 0.62, y + 0.009);
    k.cil(x, y + r * 0.6, z, r * 0.68, r * 1.2, C.teja, 9, r);
    k.cil(x, y + r * 1.17, z, r * 1.07, r * 0.25, C.tejaClara, 9);
    k.cil(x, y + r * 1.3, z, r * 0.9, 0.02, C.tronco, 9);
    for (let i = 0; i < 8; i++) {
        const u = x + cos(i * 2.4) * 0.68 * r, v = z + sin(i * 2.4) * 0.68 * r;
        k.bola(u, y + r * (1.6 + k.azar() * 0.45), v, r * 0.59, r * 0.54, r * 0.59, [0x247156, C.hoja, C.hojaClara][i % 3], 6, 3, 0.37);
        if (i % 2 === 0) {
            const h = y + r * (2.43 + k.azar() * 0.72);
            k.tubo([u, y + r * 1.42, v], [u, h, v], 0.016, C.hoja, 3, 0.016, false);
            k.bola(u, h, v, r * 0.41, r * 0.38, r * 0.4, i ? flor : 0xff8579, 6, 3, 0.5);
        }
    }
}
