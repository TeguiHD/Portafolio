import { C, foco, papel, type Kit, type Pintura, type V3 } from "../kit";

const { sin, cos, PI } = Math;
export const lados = [-1, 1] as const;

export function suave(t: number) {
    const u = Math.max(0, Math.min(1, t));
    return u * u * (3 - 2 * u);
}

export function impulso(f: number) {
    return suave(f / .34) - suave((f - .53) / .4) + .065 * sin(5 * PI * f) * sin(PI * f);
}

export function suelo(k: Kit, x: number, z: number, w: number, l: number, y: number, c: Pintura) {
    k.plano([[x - w / 2, z - l / 2], [x + w / 2, z - l / 2], [x + w / 2, z + l / 2], [x - w / 2, z + l / 2]], y, c);
}

export function estrella(k: Kit, x: number, y: number, z: number, r: number, c: Pintura) {
    const punta = (i: number): V3 => {
        const a = PI * i / 5, d = i % 2 ? .44 * r : r;
        return [x + sin(a) * d, y + cos(a) * d, z];
    };
    for (let i = 0; i < 10; i++) k.cara([punta(i), punta(i + 1), [x, y, z + r * .16]], c);
}

export function jardin(k: Kit, x: number, z: number, r: number, y = 0) {
    k.sombra(x, z, r * 1.45, r, .57, y + .009);
    for (let i = 0; i < 5; i++) {
        const a = i * 2.4, d = (.24 + .48 * k.azar()) * r;
        k.bola(x + d * cos(a), y + r * .28, z + d * sin(a) * .65, r * .49, r * (.41 + .18 * k.azar()), r * .48,
            [0x27684d, 0x438747, 0x8ba638, 0x508934, 0x94b641][i], 6, 3, .26);
    }
    for (let i = 0; i < 7; i++) {
        const a = i * 2.4;
        k.bola(x + r * .64 * cos(a), y + r * (.66 + k.azar() * .26), z + r * .36 * sin(a), .065, .074, .065,
            papel([C.ocre, 0xff6845, C.crema][i % 3]), 4, 2);
    }
}

interface Figura {
    ropa: number; pelo: number; piel?: number; pantalon?: number; gorro?: number; sentada?: boolean;
    manos: [V3, V3]; pies?: [V3, V3]; corta?: boolean;
}

// Las manos y los pies son destinos locales para poder agarrar los objetos de cada escena.
export function vecino(k: Kit, { ropa, pelo, piel = 0xd99768, pantalon = C.tinta, gorro, sentada, manos, pies, corta }: Figura) {
    const h = sentada ? .5 : .79;
    k.sombra(0, 0, .52, .41, .66, .01);
    for (const s of lados) {
        const i = s === -1 ? 0 : 1;
        const [x, y, z] = pies?.[i] ?? [.135 * s, .11, sentada ? .41 : .02 * s];
        const rodilla: V3 = [x, sentada ? h - .02 : .44 + y * .33, sentada ? .39 : z * .45 + .055];
        k.tubo([s * .104, h + .005, 0], rodilla, .102, pantalon, 6, .087);
        k.tubo(rodilla, [x, y, z], .079, corta ? piel : pantalon, 6, .064, false);
        if (corta) k.cil(x, y + .086, z, .075, .19, C.crema, 6);
        k.caja(x, y - .037, z + .05, .163, .113, .299, C.negro);
        k.caja(x, y - .091, z + .05, .17, .038, .31, C.piedra);
        const m = manos[i], codo: V3 = [s * .294, Math.max(h + .294, m[1] - .25), m[2] * .43];
        k.tubo([s * .167, h + .54, 0], codo, .094, ropa, 6, .077);
        k.tubo(codo, m, .074, corta ? piel : ropa, 6, .055, false);
        k.bola(...m, .084, .087, .082, piel, 6, 3);
    }
    k.tubo([0, h - .052, 0], [0, h + .53, 0], .201, ropa, 8, .237);
    k.cil(0, h + .601, 0, .094, .177, piel, 7);
    k.cil(0, h + .549, 0, .144, .049, C.crema, 7);
    k.bola(0, h + .811, .018, .214, .236, .207, piel, 8, 5);
    k.bola(0, h + .895, -.04, .231, .191, .221, pelo, 8, 4);
    for (const s of lados) {
        k.bola(.081 * s, h + .819, .207, .018, .028, .018, C.negro, 4, 2);
        k.bola(s * .199, h + .785, .024, .044, .062, .04, piel, 5, 2);
    }
    k.bola(0, h + .77, .218, .041, .035, .04, piel, 5, 2);
    if (gorro) {
        k.bola(0, h + .986, -.006, .258, .166, .25, gorro, 8, 3);
        k.bola(0, h + .947, .18, .214, .028, .194, gorro, 8, 2);
        k.cil(0, h + 1.149, 0, .04, .038, C.crema, 6);
    }
}

export function fiesta(k: Kit, a: V3, b: V3, d: number, detalle: V3) {
    if (!k.temporada) return;
    const [x, y, z] = detalle;
    switch (k.temporada) {
        case "fiestas-patrias":
            k.guirnalda(a, b, d, .46, [C.rojo, C.blanco, 0x1859bb], "banderines");
            for (const s of lados) {
                k.viga([x, y, z], [x + s * .64, y + .27, z], .053, .043, C.tronco);
                for (let i = 0; i < 7; i++) k.bola(x + s * (.08 + i * .094), y + .12 + i * .043, z, .116, .16, .1, i % 2 ? C.hoja : C.hojaClara, 5, 2);
            }
            k.bola(x, y + .18, z + .12, .195, .2, .042, papel(C.rojo), 8, 2);
            estrella(k, x, y + .18, z + .166, .145, papel(C.blanco));
            break;
        case "navidad":
            k.guirnalda(a, b, d, .48, [C.menta, 0xff4740, C.oro]);
            estrella(k, x, y + .3, z, .38, foco(0xffcf41, .85));
            k.brillo(x, y + .33, z, .74, C.oro, .31);
            break;
        case "anio-nuevo":
            k.guirnalda(a, b, d, .56, [C.crema, C.oro]);
            for (let i = -1; i <= 1; i++) estrella(k, x + .38 * i, y + (i ? .17 : .34), z, i ? .18 : .33, foco(i ? C.crema : C.oro));
            break;
        case "pascua":
            k.guirnalda(a, b, d, .54, [0xf6a9bf, 0x8eddda, C.oro], "banderines");
            for (let i = -1; i <= 1; i++) {
                k.bola(x + i * .29, y + .227, z, .162, .245, .155, papel([0xf68e9f, 0x62c3b9, C.oro][i + 1]), 7, 4);
                k.cil(x + i * .29, y + .21, z, .161, .048, C.crema, 8);
            }
            break;
        case "san-valentin":
            k.guirnalda(a, b, d, .6, [0xf35867, 0xffb5ba], "banderines");
            for (const s of lados) {
                k.cara([[x, y, z], [x + s * .33, y + .34, z], [x, y + .34, z]], papel(0xe02148));
                k.bola(x + s * .155, y + .343, z, .18, .19, .083, papel(0xe02148), 7, 3);
            }
            break;
        case "halloween":
            k.guirnalda(a, b, d, .63, [C.ocre, 0x9f5ad7], "banderines");
            k.bola(x, y + .25, z, .35, .265, .25, 0xe36713, 10, 5);
            k.cil(x, y + .54, z, .051, .11, C.hoja, 6);
            for (const s of lados) k.cara([[x + s * .18, y + .25, z + .23], [x + s * .095, y + .366, z + .23], [x + s * .04, y + .25, z + .25]], foco(C.oro));
            k.paño(x, y + .15, z + .235, .21, .045, foco(C.oro));
    }
}
