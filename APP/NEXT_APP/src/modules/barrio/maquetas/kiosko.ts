import { C, asfalto, foco, interior, papel, vereda, vidrio, type Kit, type Pose, type V3 } from "../kit";
import { estrella, fiesta, impulso, jardin, lados, suelo, suave, vecino } from "./calle";

const { sin, cos, PI } = Math;
const verde = 0x147055, borde = 0x0a403d, junco = 0x339270, laton = 0xe5ac56, lacre = 0xb52f28;
const tonos = [0xf34a34, 0xffbe37, 0x278abb, 0x99b340, 0xf37c93, 0x294675];
const giro = PI / 4, frente = giro - .153;

function esquina(k: Kit) {
    const calle: [number, number][] = [[-5.8, -5.8], [5.8, -5.8], [5.8, 4.15], [4.15, 5.8], [-5.8, 5.8]];
    k.tablero(calle, -.17, asfalto);
    const p: [number, number][] = [[-5.8, -5.8], [4.3, -5.8], [4.3, 2.91], [4.18, 3.45], [3.45, 4.18], [2.91, 4.3], [-5.8, 4.3]];
    k.borde(p, -.17, 0, C.cemento);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
        const paso = 1.08;
        suelo(k, -5.26 + i * paso, -5.26 + j * paso, paso, paso, 0, vereda);
    }
    k.plano([[2.84, 2.84], [4.3, 2.84], ...p.slice(2, 6), [2.84, 4.3]], 0, vereda);
    for (const s of lados) {
        k.girar(0, 0, 0, s < 0 ? 0 : PI / 2, () => {
            suelo(k, 1.44 * s, 3.57, 8.72, 1.46, 0, vereda);
            for (let i = 0; i < 10; i++) k.caja((5.365 - i * .87) * s, -.068, 4.25, .861, .194, .151, i < 7 ? C.piedra : C.oro);
            for (let i = 0; i < 3; i++) suelo(k, (5.05 - i * 2.4) * s, 5.41, 1.12, .061, -.165, C.crema);
            k.caja(s, -.16, 4.555, .66, .022, .32, C.tinta);
            for (let i = -4; i <= 4; i++) k.caja(s + i * .069, -.144, 4.555, .032, .022, .29, C.hierro);
        });
    }
    for (let i = 2; i < 5; i++) k.viga([p[i][0], -.069, p[i][1]], [p[i + 1][0], -.069, p[i + 1][1]], .15, .19, C.oro);
    for (let i = 0; i < 5; i++) suelo(k, 5.135, 1.86 + i * .394, 1.28, .2, -.162, C.crema);
    for (let i = 0; i < 23; i++) {
        const x = -5.15 + 3.861 * k.azar(), z = 3.944 + .823 * k.azar();
        k.girar(x, z > 4.34 ? -.163 : .008, z, i * 1.58, () => {
            k.cara([[-.095, 0, 0], [.013, .022, -.052], [.092, .015, 0], [.013, .021, .05]], i % 3 ? 0xb78438 : C.oro);
        });
    }
    k.cil(2.03, -.163, 5.04, .36, .014, C.tinta, 16);
    k.cil(2.03, -.155, 5.04, .314, .013, C.hierro, 16);
    for (let i = -2; i <= 2; i++) suelo(k, 2.03 + i * .084, 5.04, .025, .45 - .055 * Math.abs(i), -.145, C.tinta);
}

const tapas = ["Chile", "GOL", "Sur", "Barrio", "Arte", "Mar"];
function portada(k: Kit, i: number) {
    const cabecera = [lacre, 0x163368, 0x047365, 0x174379, 0xd94134, 0x1787a8][i];
    const tinta = papel(0x182535), blanco = papel(0xfff6dc);
    k.caja(0, 0, 0, .946, 1.312, .021, papel(i === 4 ? 0xffdeb3 : 0xfff8e5));
    k.paño(0, .484, .014, .89, .255, papel(cabecera));
    k.rotulo(tapas[i], 0, .489, .018, .812, .164, blanco);
    function columnas(x: number, y: number, w: number, n: number, filas: number) {
        for (let j = 0; j < n; j++) for (let l = 0; l < filas; l++) {
            const d = w / n - .021, q = d * (l === filas - 1 ? .6 : 1 - .11 * k.azar());
            k.paño(x + j * w / n + q * .5, y - l * .043, i === 5 ? .03 : .017, q, l ? .022 : .033, l ? papel(0x665f5a) : tinta);
        }
    }
    const foto = (x: number, y: number, w: number, h: number) => {
        k.girar(x, y, .016, 0, () => {
            k.paño(0, 0, 0, w, h, papel([0x579cbc, 0x246f54, 0xf3b440, 0xffa95d, 0x245479, 0x62bfd0][i]));
            const punto = (a: number, b: number): V3 => [w * a, h * b, .005];
            if (i === 1 || i === 4) {
                k.cara([punto(-.415, -.5), punto(-.185, .022), punto(.185, .022), punto(.415, -.5)], papel(i === 1 ? C.rojo : 0xfbbf25));
                k.bola(0, h * .151, .011, w * .158, h * .232, .008, papel(0xf4b47d), 6, 2);
                k.paño(0, h * .311, .021, .27 * w, h * .095, tinta);
                if (i === 1) k.rotulo("7", 0, -h * .241, .019, .17, .13, blanco);
            } else if (i === 3) {
                for (let j = 0; j < 5; j++) {
                    const alto = h * (.45 + .35 * (j % 2));
                    k.paño((j - 2) * w * .18, (alto - h) * .5, .004, w * .173, alto, papel(tonos[j]));
                    k.paño((j - 2) * w * .18, alto - h * .65, .007, .066, .077, blanco);
                }
            } else if (i === 5) {
                k.paño(0, -h * .33, .002, w, h * .34, papel(0x1664aa));
                k.cara([punto(-.014, -.13), punto(.246, .406), punto(.246, -.13)], blanco);
                k.cara([punto(.28, -.13), punto(.28, .295), punto(.438, -.13)], papel(C.oro));
                k.paño(w * .198, -h * .2, .007, w * .526, .051, papel(lacre));
            } else {
                k.bola(.245 * w, .215 * h, .003, .053, .055, .002, papel(i ? lacre : C.oro), 7, 2);
                k.cara([punto(-.5, -.48), punto(-.11, .351), punto(.5, -.48)], papel(i ? 0x38595e : 0x334b77));
                k.cara([[-.229 * w, .104 * h, .009], [-.11 * w, .351 * h, .009], [.052 * w, .131 * h, .009]], blanco);
                k.paño(0, -.404 * h, .011, w, h * .193, papel(i ? 0x068978 : 0xcb4938));
            }
        });
    };
    k.sinSombra(() => {
        switch (i) {
            case 0: columnas(-.426, .283, .9, 1, 2); foto(0, -.046, .858, .457); columnas(-.429, -.341, .88, 3, 7); break;
            case 1: foto(-.114, .023, .626, .59); columnas(.235, .291, .224, 1, 14); k.rotulo("Final", 0, -.408, .016, .75, .159, tinta); columnas(-.426, -.545, .88, 2, 2); break;
            case 2: foto(0, .039, .85, .531); k.paño(0, -.292, .019, .854, .076, papel(cabecera)); k.paño(-.089, -.292, .022, .612, .021, blanco); columnas(-.423, -.39, .88, 2, 6); break;
            case 3: k.rotulo("Plaza", 0, .208, .017, .81, .156, tinta); columnas(-.426, .05, .9, 3, 3); foto(0, -.341, .86, .492); break;
            case 4: columnas(-.431, .273, .281, 1, 15); foto(.157, -.008, .543, .62); k.paño(0, -.421, .013, .853, .094, papel(lacre)); k.paño(.074, -.421, .017, .611, .034, blanco); columnas(-.42, -.522, .87, 3, 3); break;
            case 5: foto(0, -.122, .859, .834); k.paño(-.214, -.1, .027, .395, .294, blanco); columnas(-.39, -.006, .371, 1, 6); columnas(-.424, -.593, .889, 2, 1);
        }
    });
}

function ala(k: Kit, s: number) {
    k.girar(2.166 * s, 0, 0, -s * .32, () => {
        const x = 1.648 * s;
        k.sombra(x, 0, 2.04, .48, .66, .012, 1);
        k.caja(x, 1.437, -.025, 3.31, 2.687, .145, verde, .039);
        k.caja(x, 1.484, .061, 3.132, 2.39, .05, borde);
        for (const a of [.051, 1.129, 2.186, 3.245]) {
            k.caja(s * a, 1.415, .078, .079, 2.617, .133, junco);
            for (const y of [.33, 2.55]) k.cil(s * a, y, .114, .057, .194, laton, 6);
        }
        for (const y of [.21, .632, 1.054, 2.694]) {
            k.caja(x, y, .18, 3.316, .103, .283, verde);
            k.caja(x, y + .024, .329, 3.327, .033, .017, laton);
        }
        for (let j = 0; j < 2; j++) for (let i = 0; i < 10; i++) {
            const dx = s * (.263 + i * .309), h = .436 + k.azar() * .063, dy = .243 + j * .419 + h * .5;
            k.caja(dx, dy, .154, .276, h, .081, papel(tonos[(i + 3 * j) % 6]));
            k.sinSombra(() => {
                k.paño(dx, dy + .113, .199, .222, .053, papel(C.crema));
                k.paño(dx - .043, dy + .016, .199, .127, .097, papel(tonos[(i * 3 + j) % 6]));
                k.paño(dx + .068, dy - .015, .199, .069, .146, papel(C.oro));
            });
        }
        for (let j = 0; j < 3; j++) {
            const u = s * (.577 + j * 1.068), i = s < 0 ? 2 - j : 3 + j;
            const pivote = k.pos([u, 2.55, .231]);
            for (const a of lados) k.caja(u + .277 * a, 2.623, .236, .079, .275, .097, C.maderaClara);
            k.girar(u, 1.911, .223, 0, () => k.pieza("diario:" + i, () => portada(k, i), {
                toca: `Abrir el diario «${tapas[i]}»`, dura: 1.72, modo: "golpe",
                mueve(p, f, t) {
                    const m = impulso(f), a = .033 * sin(t * 1.71 + i * 1.331) + .014 * sin(2.95 * t + i);
                    p.gira("y", -frente + s * .32, pivote).gira("x", a - .31 * m, pivote)
                        .gira("y", frente - s * .32 * (1 - m), pivote).escala(1 + .52 * m, pivote)
                        .mueve((1.65 - s * .354) * m, 1.47 * m, (1.65 + s * .354) * m);
                }
            }));
        }
        k.cil(s * 3.184, .116, 0, .079, .232, C.hierro);
        k.caja(x, 2.89, .04, 3.42, .292, .282, borde, .025);
        for (let i = 0; i < 11; i++) {
            const u = s * (.103 + i * .309), w = .155, c = i % 2 ? 0xffe7b1 : lacre;
            k.cara([[u - w, 3.046, -.069], [u + w, 3.046, -.069], [u + w, 2.965, .488], [u - w, 2.965, .488]], c);
            k.cara([[u - w, 2.965, .488], [u + w, 2.965, .488], [u + w, 2.931, .488], [u + .082, 2.862, .488], [u - .082, 2.862, .488], [u - w, 2.931, .488]], c);
        }
        k.tubo([0, 2.799, .381], [s * 3.32, 2.799, .381], .023, foco(C.miel), 6);
        k.lampara(x, 2.339, .618, 1.92, 0xffbe70, .57, .24);
        k.charco(x, .53, 2.32, 1.16, C.miel, .27);
    });
}

function techo(k: Kit) {
    k.caja(0, 2.973, -1.57, 4.814, .28, 3.721, borde, .06);
    k.caja(0, 3.112, -1.57, 4.89, .092, 3.769, laton, .022);
    k.caja(0, 3.187, -1.57, 4.98, .12, 3.835, verde, .028);
    for (let j = 0; j < 4; j++) k.girar(0, 3.24, -1.57, j * PI / 2, () => {
        const a = j % 2 ? 1.91 : 2.49, b = j % 2 ? 2.49 : 1.91, n = j % 2 ? 12 : 16;
        const punto = (i: number, h: number): V3 => [(2 * i / n - 1) * (a - 1.464 * h), h * .738, b - 1.464 * h];
        for (let i = 0; i < n; i++) {
            k.cara([punto(i, 0), punto(i + 1, 0), punto(i + 1, 1), punto(i, 1)], i % 3 ? verde : 0x196a55);
            k.viga(punto(i, 0), punto(i, 1), i ? .026 : .074, i ? .04 : .087, i ? junco : borde);
        }
    });
    k.caja(0, 3.996, -1.57, 2.144, .133, 1.021, borde, .039);
    for (let i = 0; i < 3; i++) k.caja(0, 4.091 + i * .104, -1.57, 1.81, .061, .873, junco);
    k.caja(0, 4.174, -1.57, 1.666, .306, .75, C.tinta);
    k.caja(0, 4.387, -1.57, 2.084, .156, 1.065, verde, .055);
    for (const s of lados) {
        k.caja(s * 1.501, 3.635, .043, .122, 1.046, .137, borde);
        k.cil(s * 1.95, 3.644, .132, .11, .776, verde);
        k.bola(s * 1.95, 4.084, .132, .136, .136, .136, laton);
    }
    k.caja(0, 3.945, .122, 3.923, 1.058, .205, laton, .092);
    k.caja(0, 3.945, .185, 3.828, .974, .192, lacre, .076);
    k.pieza("letrero", () => {
        k.paño(0, 3.95, .286, 3.69, .844, 0xa62221);
        k.rotulo("Noticias", 0, 3.958, .298, 3.39, .577, papel(0xffedbb));
        for (const s of lados) for (let i = -1; i <= 1; i++) k.bola(s * 1.769, 3.953 + i * .265, .306, .043, .043, .045, foco(C.miel), 6, 3);
    }, {
        toca: "Encender o apagar Noticias", modo: "alterna", dura: .67,
        mueve(p, f) { p.enciende(suave(f * 2.3) * (1 - .41 * Math.exp(-11 * (f - .46) ** 2) * sin(PI * f * 4) ** 2)); }
    });
}

function local(k: Kit) {
    k.caja(0, .068, -1.5, 4.35, .136, 3.1, borde);
    k.sombra(0, -1.45, 2.91, 2.55, .85, .014, 1);
    k.caja(0, 1.48, -3.044, 4.328, 2.794, .111, verde);
    for (const s of lados) {
        k.girar(2.084 * s, 0, -1.54, s * PI / 2, () => {
            k.caja(0, 1.484, 0, 3.1, 2.766, .126, verde);
            k.caja(0, 1.961, .07, 2.69, 1.292, .061, vidrio);
            for (let i = -4; i <= 4; i++) k.caja(i * .35, 1.429, .106, .046, 2.747, .059, borde);
            for (const y of [.284, 1.129, 1.955, 2.695]) k.caja(0, y, .106, 3.081, .086, .083, junco);
        });
        k.caja(2.06 * s, 1.431, -.019, .201, 2.866, .254, borde, .02);
        k.caja(2.06 * s, 1.538, .119, .091, 2.536, .044, junco);
        k.caja(1.694 * s, 1.892, -.439, .537, 1.76, .073, interior);
        for (let i = 0; i < 5; i++) k.caja(1.69 * s, 1.242 + i * .315, -.333, .602, .046, .313, borde);
        for (let i = 0; i < 4; i++) for (const j of lados) {
            const x = 1.699 * s + j * .134, y = 1.397 + i * .315;
            k.caja(x, y, -.319, .239, .268, .169, tonos[(i + (s + j + 2)) % 6]);
            k.paño(x, y + .025, -.229, .155, .069, papel(C.crema));
        }
    }
    k.caja(0, 1.901, -1.443, 3.686, 1.94, .149, interior);
    for (let j = 0; j < 4; j++) {
        const y = 1.228 + j * .419;
        k.caja(0, y, -1.225, 3.635, .068, .408, C.madera);
        for (let i = 0; i < 17; i++) {
            const h = .16 + .211 * k.azar();
            k.caja(-1.652 + i * .205, y + .032 + h * .5, -1.177, .178, h, .162, tonos[(i + 3 * j) % 6]);
        }
    }
    k.caja(0, 2.773, -.046, 3.8, .135, .188, laton);
    k.caja(0, 2.69, -.046, 3.668, .061, .118, foco(0xffde88, .78));
    k.lampara(-.067, 2.078, .264, 2.29, 0xffce89, .869, .51);
    k.brillo(-.098, 2.317, .182, 2.25, C.miel, .147);
    k.charco(0, .886, 2.635, 2.195, C.miel, .37);
    k.girar(-.218, .136, -.307, .17, () => {
        vecino(k, { ropa: 0x5c91a1, pelo: 0x4d362d, gorro: 0xac3624, manos: [[-.324, 1.29, .341], [.275, 1.088, .348]] });
        k.caja(0, 1.025, .184, .34, .47, .068, borde);
        k.bola(0, 1.507, .218, .098, .041, .034, 0x51332b, 6, 3);
        k.cil(-.264, 1.369, .465, .119, .231, papel(C.crema));
        k.cil(-.264, 1.49, .465, .093, .012, 0x452920);
        k.cil(-.264, 1.313, .465, .12, .049, 0x336a89);
        k.caja(-.397, 1.39, .428, .073, .106, .047, C.crema);
    });
    k.caja(0, .518, .018, 4.039, 1.013, .726, verde, .034);
    for (let j = -4; j <= 4; j++) {
        k.caja(.431 * j, .544, .397, .39, .828, .042, borde);
        k.caja(.431 * j, .557, .428, .345, .758, .032, verde);
    }
    k.caja(0, .103, .415, 4.045, .108, .104, borde);
    k.caja(0, .906, .461, 4.11, .071, .033, laton);
    k.caja(0, 1.066, .148, 4.265, .146, .933, C.maderaClara, .035);
    k.caja(0, 1.056, .622, 4.188, .049, .023, C.crema);
    k.caja(0, .541, .482, 2.025, .625, .113, laton, .051);
    k.caja(0, .541, .513, 1.966, .571, .12, borde, .041);
    k.rotulo("Dulces", 0, .537, .576, 1.69, .328, papel(C.crema));
    for (const s of lados) estrella(k, s * 1.492, .54, .458, .213, laton);
    for (const s of lados) {
        const x = s * 1.44;
        k.caja(x, 1.177, .374, .944, .068, .452, verde);
        for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) {
            const u = x + (i - 2) * .168, y = 1.306 + j * .112, z = .475 - j * .214;
            k.caja(u, y, z, .143, .208 + j * .217, .088, papel(tonos[(i + 2 * j + (s + 1)) % 6]));
            k.paño(u, y + .034, z + .046, .104, .045, papel(C.crema));
        }
        k.caja(x, 1.245, .604, .976, .129, .048, lacre);
    }
    for (let i = 0; i < 2; i++) {
        const x = -.842 + i * .312;
        k.cil(x, 1.34, .392, .145, .405, vidrio, 8);
        k.cil(x, 1.547, .392, .15, .049, laton, 8);
        for (let j = 0; j < 3; j++) for (let l = 0; l < 3; l++) {
            const a = (j - 1) * .856 + .096 * (l % 2);
            k.bola(x + .117 * sin(a), 1.209 + l * .116, .392 + .117 * cos(a), .067, .06, .057, papel(tonos[(j + l * 2 + i) % 6]), 5, 2);
        }
    }
    const pivote = k.pos([.644, 1.154, .411]);
    k.cil(.644, 1.187, .411, .238, .096, C.negro, 12);
    k.pieza("campanilla", () => {
        k.cil(.644, 1.25, .411, .202, .082, laton, 12);
        k.bola(.644, 1.293, .411, .218, .173, .218, papel(0xffbe34), 10, 5);
        k.cil(.644, 1.451, .411, .032, .134, C.hierro, 6);
        k.cil(.644, 1.52, .411, .081, .042, laton, 8);
    }, {
        toca: "Tocar la campanilla", modo: "golpe", dura: .83, mueve(p, f) {
            const golpe = sin(PI * suave(f * 3.1));
            p.mueve(0, -.072 * golpe, 0).gira("z", .28 * sin(38 * f) * sin(PI * f) * (1 - f), pivote);
        }
    });
}

function lector(k: Kit) {
    k.girar(2.024, 0, 2.861, -.984, () => {
        vecino(k, { ropa: 0xdb582b, pantalon: 0x254868, pelo: 0x372625, manos: [[-.345, 1.123, .354], [.345, 1.123, .354]] });
        k.bola(0, 1.664, -.192, .138, .149, .139, 0x422922, 7, 4);
        k.caja(0, 1.079, -.21, .347, .445, .174, 0x245f63, .05);
        for (const s of lados) {
            k.viga([s * .14, 1.326, -.2], [s * .157, 1.239, .164], .064, .041, 0x235153);
            k.girar(0, 1.166, .589, s * .495, () => {
                k.local([0, 0, 0], [1, 0, 0], [0, .894, .448], [0, -.448, .894], () => {
                    k.caja(.221 * s, 0, 0, .442, .584, .014, papel(C.crema));
                    k.sinSombra(() => {
                        k.paño(s * .219, .193, .011, .369, .095, papel(s < 0 ? C.rojo : C.tinta));
                        k.paño(s * .301, .006, .011, .152, .187, papel(s < 0 ? C.zinc : verde));
                        for (let i = 0; i < 8; i++) k.paño(s * (i < 5 ? .123 : .22), .079 - .046 * i, .011, i < 5 ? .151 : .36, .019, papel(C.hierro));
                    });
                });
            });
        }
    });
}

function atado(k: Kit) {
    k.girar(-2.136, 0, 1.789, -.32, () => {
        k.sombra(0, 0, .77, .574, .77, .011, 1);
        for (let i = 0; i < 9; i++) k.caja(0, .026 + i * .052, 0, .787 + k.azar() * .026, .052, .619, i % 2 ? C.piedra : 0xb3a998);
        suelo(k, -.183, .028, .347, .248, .474, C.zinc);
        suelo(k, 0, -.217, .75, .104, .475, lacre);
        for (let i = 0; i < 6; i++) suelo(k, .2, -.106 + i * .053, .33, .023, .475, C.tinta);
        for (const s of lados) k.caja(s * .224, .25, 0, .038, .482, .645, C.madera);
        k.caja(0, .25, .062, .837, .493, .037, C.madera);
    });
}

function hielera(k: Kit) {
    k.girar(3.171, 0, 1.724, -.348, () => {
        k.sombra(0, 0, .986, .762, .77, .01, 1);
        k.caja(0, .407, 0, 1.358, .814, .854, lacre, .066);
        for (const s of lados) {
            k.caja(s * .696, .543, 0, .066, .072, .385, C.piedra);
            k.caja(s * .722, .489, 0, .044, .103, .048, C.hierro);
        }
        k.caja(0, .806, 0, 1.41, .122, .895, C.piedra, .028);
        k.caja(0, .872, 0, 1.305, .041, .787, 0x86c6dd);
        k.viga([-.66, .858, -.408], [-.66, 1.329, -.934], .071, .066, C.piedra);
        k.local([0, .872, -.414], [1, 0, 0], [0, .738, .675], [0, -.675, .738], () => {
            k.caja(0, 0, -.39, 1.372, .104, .78, lacre, .029);
            k.caja(0, .054, -.39, 1.264, .035, .642, C.piedra);
        });
        k.rotulo("Frías", 0, .42, .436, 1.114, .35, papel(C.crema));
        for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) {
            const x = (i - 2) * .239, z = -.172 + j * .339, alto = .954 + k.azar() * .064;
            k.cil(x, alto, z, .092, .218, j ? 0x228564 : 0x663828, 6);
            k.cil(x, alto + .139, z, .092, .126, j ? 0x228564 : 0x663828, 6, .041);
            k.cil(x, alto + .221, z, .049, .051, i % 2 ? C.oro : C.rojo, 6);
            k.cil(x, alto - .015, z, .094, .092, papel(i % 2 ? C.oro : C.rojo), 6);
            k.bola(x + .092, .92, z + .082, .093, .075, .089, papel(0xb8efff), 5, 2);
        }
    });
}

function quiltro(k: Kit) {
    k.girar(-.553, 0, 3.568, 1.075, () => {
        const pelo = 0xad5e2e, mancha = 0x503225;
        k.sombra(0, 0, .67, 1.233, .8);
        k.bola(0, .247, -.153, .304, .245, .601, pelo, 9, 5);
        k.bola(.012, .342, -.22, .269, .18, .396, mancha, 8, 4);
        for (const s of lados) {
            k.bola(s * .213, .17, -.346, .156, .152, .279, pelo, 7, 4);
            k.bola(s * .164, .095, .43, .096, .105, .423, pelo, 6, 4);
            k.bola(s * .161, .096, .795, .103, .096, .134, C.crema, 6, 3);
        }
        const cuello = k.pos([0, .326, .229]), cola = k.pos([0, .216, -.608]);
        let meneo = 0;
        k.pieza("perro", () => {
            k.bola(0, .367, .438, .258, .239, .273, pelo, 9, 5);
            k.bola(0, .295, .683, .153, .107, .177, C.crema, 7, 4);
            k.bola(0, .345, .823, .087, .055, .06, C.negro);
            for (const s of lados) {
                k.bola(.114 * s, .408, .651, .041, .051, .038, C.negro, 6, 3);
                k.bola(.214 * s, .411, .431, .094, .188, .143, mancha, 6, 4);
            }
        }, {
            toca: "Despertar al quiltro", modo: "golpe", dura: 2.29, mueve(p, f) {
                const m = impulso(f);
                meneo = .67 * m * sin(f * PI * 10);
                p.gira("y", -giro - 1.075, cuello).gira("x", -.716 * m, cuello).gira("y", giro + 1.075 - .37 * m, cuello);
            }
        });
        k.pieza("cola", () => {
            k.tubo([0, .216, -.608], [-.144, .183, -.998], .087, pelo, 7, .073);
            k.tubo([-.144, .183, -.998], [-.354, .241, -1.162], .073, C.crema, 7, .03);
        }, { mueve(p) { p.gira("y", meneo, cola); } });
    });
}

function bici(k: Kit) {
    k.girar(-3.764, 0, .883, .207, () => {
        const color = 0xe54429;
        k.sombra(0, 0, 1.451, .434, .7);
        for (const s of lados) k.cil(s * .465, .398, -.17, .041, .796, C.hierro, 7);
        k.tubo([-.463, .784, -.17], [.463, .784, -.17], .042, C.hierro, 7);
        k.tubo([-.247, .79, -.17], [-.247, .79, -.022], .043, C.hierro, 6);
        for (const s of lados) k.viga([-.268, .398, s * .058], [-.734, .463 + s * .077, s * .049], .018, .013, C.negro);
        const eje: V3 = [.719, .46, 0], pedal: V3 = [-.129, .403, 0];
        const rueda = (x: number) => {
            for (let i = 0; i < 24; i++) {
                const pt = (j: number, r: number): V3 => [x + r * cos(j * PI / 12), .46 + r * sin(j * PI / 12), 0];
                k.tubo(pt(i, .421), pt(i + 1, .421), .043, C.negro, 6, .043, false);
                k.tubo(pt(i, .378), pt(i + 1, .378), .015, C.zincClaro, 4, .015, false);
                if (!(i % 2)) k.tubo([x, .46, 0], pt(i, .38), .008, C.zincClaro, 3, .008, false);
            }
            k.tubo([x, .46, -.093], [x, .46, .093], .056, C.hierro, 7);
            k.caja(x + .156, .68, 0, .061, .119, .025, C.ocre);
        };
        rueda(-.719);
        const A = k.pos(eje), B = k.pos(pedal);
        const girarRueda = (p: Pose, a: number, o: V3) => p.gira("y", -giro - .207, o).gira("z", a, o).gira("y", giro + .207, o);
        // El eje de la rueda y el del pedal comparten el impulso, con distinta desmultiplicación.
        let angulo = 0;
        k.pieza("bicicleta", () => rueda(eje[0]), {
            toca: "Hacer girar la rueda", modo: "golpe", dura: 2.06, mueve(p, f) {
                angulo = -2 * PI * (1 - (1 - suave(f)) ** 2);
                girarRueda(p, angulo * 3, A);
            }
        });
        k.pieza("pedales", () => {
            for (const s of lados) {
                k.viga([pedal[0], pedal[1], s * .092], [-.129 + s * .159, .403 + s * .13, s * .092], .038, .034, C.zincClaro);
                k.caja(-.129 + s * .159, .403 + s * .13, s * .15, .123, .052, .157, C.negro);
            }
        }, { mueve(p) { girarRueda(p, angulo, B); } });
        const asiento: V3 = [-.322, 1.067, 0], frente: V3 = [.48, 1.06, 0], atras: V3 = [-.719, .46, 0];
        for (const [a, b] of [[eje, frente], [pedal, frente], [pedal, asiento], [atras, asiento], [atras, pedal], [[-.261, .861, 0], [.464, .961, 0]]] as const)
            k.tubo(a, b, .035, color, 6);
        k.tubo([-.129, .403, -.068], [-.129, .403, .081], .14, C.hierro, 10);
        k.tubo(asiento, [-.348, 1.206, 0], .033, C.zincClaro, 6);
        k.bola(-.346, 1.23, 0, .205, .064, .134, C.negro, 7, 4);
        k.tubo(frente, [.449, 1.288, 0], .038, C.zincClaro, 6);
        for (const s of lados) {
            k.tubo([.449, 1.288, 0], [.393, 1.368, s * .291], .03, C.zincClaro, 6);
            k.tubo([.393, 1.368, s * .291], [.244, 1.338, s * .301], .041, C.negro, 6);
        }
        k.viga([.469, 1.162, 0], [.792, 1.162, 0], .078, .062, C.hierro);
        k.caja(.777, 1.128, 0, .413, .343, .492, C.maderaClara);
        for (let i = 0; i < 3; i++) k.caja(.777, 1.026 + i * .119, 0, .428, .024, .516, C.tronco);
        k.caja(.777, 1.302, 0, .338, .019, .418, C.madera);
    });
}

function tendido(k: Kit) {
    const postes: V3[] = [[-5.116, 4.958, -1.477], [-.76, 4.734, -5.32]];
    for (const [x, h, z] of postes) {
        k.cil(x, h / 2, z, .102, h, C.tronco, 7, .079);
        k.caja(x, h - .13, z, .134, .141, 1.074, C.madera);
        k.cil(x, h - .695, z, .114, .161, C.hierro, 6);
        for (const s of lados) k.cil(x, h - .014, z + s * .404, .064, .179, C.zincClaro, 6);
    }
    for (const s of lados) k.cable([-5.116, 5.038, -1.477 + s * .404], [-.76, 4.814, -5.32 + s * .404], .542, .018);
    k.cable([-5.116, 4.288, -1.477], [-.76, 4.049, -5.32], .336, .022);
    k.girar(3.713, 0, -4.683, .409, () => {
        k.caja(-.47, 2.817, 0, 1.384, .417, .069, C.piedra);
        k.paño(-.47, 2.817, .038, 1.333, .37, 0x1b4667);
        k.rotulo("Plaza", -.537, 2.818, .043, .814, .212, papel(C.blanco));
        k.cara([[.122, 2.81, .044], [-.022, 2.908, .044], [-.022, 2.716, .044]], papel(C.blanco));
    });
}

export function kiosko(k: Kit) {
    esquina(k);
    tendido(k);
    k.arbol(-4.933, .989, 3.841, 1.35, [0x38764b, 0x699337, 0x99ab39]);
    jardin(k, -5.03, 2.782, .729);
    k.tubo([-4.872, 1.87, .989], [-4.837, 3.3, .993], .125, C.tronco, 7, .085);
    jardin(k, 1.988, -4.914, .786);
    k.arbol(.049, -5.01, 3.119, 1.382, [0x275c47, 0x498743, 0x68923c]);
    k.tubo([.088, 1.613, -5.01], [.15, 2.39, -5.01], .14, C.tronco, 7, .1);
    k.farola(3.669, -4.774, 3.762, PI);
    k.farola(-5.193, 3.641, 3.259, 0, C.miel);
    k.lampara(1.948, 1.314, 2.555, 2.578, 0xffca82, .715, .103);
    k.lampara(3.319, 1.746, 1.333, 1.894, 0xffd999, .458, .126);
    k.charco(2.584, .622, 2.424, 1.773, C.miel, .115);
    k.lampara(-1.814, 1.723, 3.411, 1.973, 0x91ebeb, .44, .095);
    k.girar(0, 0, 0, giro, () => {
        k.girar(0, 0, -1.088, frente - giro, () => {
            local(k);
            for (const s of lados) ala(k, s);
            techo(k);
            fiesta(k, [-2.19, 3.04, .343], [2.19, 3.04, .343], .242, [0, 4.477, .136]);
        });
        lector(k);
        hielera(k);
        atado(k);
        quiltro(k);
        bici(k);
    });
}
