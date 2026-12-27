import { C, emite, foco, interior, papel, turno, ventana, vidrio, type Kit, type V3 } from "@/modules/barrio/kit";
import { vecino } from "@/modules/barrio/maquetas/calle";
import { calle, cardenales, disco, fiesta, suave } from "@/modules/barrio/maquetas/local";
import { ALTO, X0, Z0, Z1, ancho, casco, cx, cz, pantalla } from "./casco";
import { PAPELES } from "./lugares";

const { sin, cos, PI, max, min } = Math;
const nogal = 0x5a3524, roble = 0x9c5a34, petroleo = 0x1d5f6b, ladrillo = 0xb9593d, muro = 0xf4e6cc, tinta = 0x1c2c3c, celeste = 0x43c7e8;
const marfil = turno(emite(C.crema, 0.25), emite(C.crema, 0.85));
/** El escritorio largo: a la izquierda la pila, al medio el lector y a la derecha la bandeja de lo que decide una persona. */
const MX = 1.1, MY = 1.14, PILA: V3 = [MX, MY + 0.02, 0.55], LECTOR: V3 = [MX, MY + 0.17, -1.05], BANDEJA: V3 = [MX + 0.05, MY + 0.12, -3.05];
/** La planilla que se va llenando. */
const PLANILLA: V3 = [-0.75, 2.62, -1.5], W = 3.3, H = 1.95, fila = (i: number) => 0.47 - i * 0.245;

/** Una oficina a las siete y media: las boletas en papel pasan solas a la planilla, menos la que no se puede leer. */
export function oficina(k: Kit) {
    calle(k, 5.93, 4.9); k.mirar(0.62, -0.3);
    const y = casco(k, { piso: (i, j) => [0xc48c5a, 0xb97f4d, 0xcd9763][(i * 2 + j) % 3], junta: nogal, atras: muro, lado: 0x7fb3ab, canto: ladrillo, techo: 0x9a7a62, viga: nogal });
    k.lampara(-0.4, 3.2, -1.6, 4.6, 0xffe2ad, 0.9, 0.3);
    k.lampara(LECTOR[0] + 0.3, 1.9, LECTOR[2], 1.8, celeste, 0.8, 0.5); // el lector, mientras lee
    k.lampara(-1.4, 2.4, 3.5, 3.3, C.miel, 0.6, 0);
    muros(k); escritorio(k); papeles(k); planilla(k); frente(k); azotea(k, y);
}

function muros(k: Kit) {
    // Atrás, los archivadores de siempre.
    k.girar(X0 + 0.26, 0, cz, PI / 2, () => {
        for (const h of [0.12, 0.98, 1.84, 2.7]) k.caja(0, h, 0.3, 6, 0.07, 0.58, roble);
        for (const x of [-3, -1, 1, 3]) k.caja(x, 1.42, 0.28, 0.08, 2.7, 0.56, nogal);
        for (let j = 0; j < 3; j++) for (let i = 0; i < 24; i++) { if ((i * 7 + j * 5) % 11 === 0) continue; const alto = 0.6 + 0.07 * ((i * 3 + j) % 3), x = -2.84 + i * 0.247; k.caja(x, 0.16 + j * 0.86 + alto / 2, 0.32, 0.2, alto, 0.46, [0x24707a, C.ocre, 0xc4513a, 0x3b5877, 0x7b9b52][(i * 2 + j * 3 + (i % 5)) % 5], 0.015); k.paño(x, 0.16 + j * 0.86 + alto * 0.62, 0.556, 0.13, 0.2, C.crema); }
    });
    // La ventana por donde entra la mañana, un calendario y una planta.
    k.girar(0, 0, Z0 + 0.24, 0, () => {
        k.caja(-2.7, 2.25, 0.03, 2.1, 1.75, 0.1, C.crema, 0.03); k.paño(-2.7, 2.25, 0.09, 1.86, 1.52, turno(emite(0xfff1cf, 0.9), emite(0x28405e, 0.35))); k.caja(-2.7, 2.25, 0.11, 0.07, 1.55, 0.05, C.crema); k.caja(-2.7, 2.35, 0.11, 1.9, 0.07, 0.05, C.crema);
        k.caja(1.7, 2.5, 0.04, 0.8, 0.95, 0.05, C.blanco, 0.015); k.paño(1.7, 2.86, 0.07, 0.8, 0.22, C.rojo); for (let i = 0; i < 20; i++) k.paño(1.42 + (i % 5) * 0.14, 2.62 - Math.floor(i / 5) * 0.15, 0.07, 0.08, 0.08, i < 13 ? 0xb7c0c6 : 0xe3e7e9);
    });
    cardenales(k, -3.9, 0.1, 1.2, 0.42, 0xf59bd0);
    // Dos lámparas que cuelgan sobre el escritorio.
    for (const z of [0.85, -3.3]) { k.sinSombra(() => k.tubo([MX, ALTO - 0.1, z], [MX, 3.35, z], 0.02, C.negro, 4)); k.cil(MX, 3.26, z, 0.36, 0.2, petroleo, 14, 0.09); k.bola(MX, 3.13, z, 0.11, 0.11, 0.11, foco(0xffdf9b, 0.7), 8, 5); k.brillo(MX, 3.13, z, 0.9, C.miel, 0.3, false); }
}

function escritorio(k: Kit) {
    const z = -1.35, largo = 4.9;
    k.sombra(MX, z, 0.9, 2.7, 0.6, 0.115, 1);
    k.caja(MX, MY - 0.05, z, 1.24, 0.1, largo, C.maderaClara, 0.03); k.caja(MX - 0.42, 0.62, z, 0.08, 0.9, largo - 0.5, roble);
    for (const s of [-1, 1]) { k.caja(MX, 0.6, z + s * (largo / 2 - 0.42), 1, 0.98, 0.7, petroleo, 0.03); k.girar(MX + 0.5, 0.6, z + s * (largo / 2 - 0.42), PI / 2, () => { for (let i = 0; i < 3; i++) { k.caja(0, 0.3 - i * 0.3, 0.02, 0.6, 0.25, 0.05, 0x27737f, 0.02); k.caja(0, 0.3 - i * 0.3, 0.06, 0.2, 0.03, 0.03, C.oro); } }); }
    // El lector: una cama de vidrio con un arco de luz que la recorre.
    const [lx, ly, lz] = LECTOR;
    k.pieza("lector", () => {
        k.caja(lx, MY + 0.07, lz, 1.02, 0.14, 1.2, 0x2a3a49, 0.04); k.caja(lx, MY + 0.142, lz, 0.84, 0.02, 0.98, emite(0xd9f3f8, 0.3));
        k.girar(lx + 0.512, MY + 0.07, lz, PI / 2, () => { k.paño(0, 0, 0.002, 0.5, 0.05, emite(celeste, 0.8)); });
    }, { toca: "Leer los papeles de nuevo" });
    k.pieza("luz", () => k.sinSombra(() => { for (const s of [-1, 1]) k.caja(lx + s * 0.5, ly + 0.2, lz - 0.52, 0.06, 0.46, 0.09, 0xe6edef, 0.02); k.caja(lx, ly + 0.44, lz - 0.52, 1.08, 0.08, 0.12, 0xe6edef, 0.02); k.caja(lx, ly + 0.39, lz - 0.52, 0.92, 0.03, 0.06, emite(celeste, 1)); k.cara([[lx - 0.42, ly + 0.02, lz - 0.55], [lx + 0.42, ly + 0.02, lz - 0.55], [lx + 0.42, ly + 0.02, lz - 0.47], [lx - 0.42, ly + 0.02, lz - 0.47]], emite(0xc9f6ff, 1), [0, 1, 0]); }), {
        mueve: (p, f) => p.mueve(0, 0, 1.04 * suave(f)) });
    // La bandeja con su cartel.
    const [bx, , bz] = BANDEJA;
    k.caja(bx, MY + 0.03, bz, 0.8, 0.05, 0.98, 0xd6562f, 0.02); for (const s of [-1, 1]) { k.caja(bx, MY + 0.09, bz + s * 0.48, 0.8, 0.14, 0.04, 0xd6562f, 0.01); } k.caja(bx - 0.39, MY + 0.09, bz, 0.04, 0.14, 0.98, 0xd6562f, 0.01);
    k.girar(bx + 0.42, MY + 0.1, bz, PI / 2, () => { k.caja(0, 0, 0, 0.98, 0.2, 0.04, C.crema, 0.01); k.rotulo("Por revisar", 0, 0, 0.024, 0.84, 0.13, 0xa83a18); });
    // Quien llega en la mañana y decide lo que falta.
    k.pieza("persona", () => k.girar(-0.05, 0.36, -3.55, PI / 2 - 0.2, () => {
        vecino(k, { ropa: 0xe0a13a, pelo: 0x2b1d18, piel: 0xc98a62, pantalon: 0x33485c, manos: [[-0.3, 0.98, 0.5], [0.24, 1.2, 0.44]] });
        k.cil(0.24, 1.28, 0.52, 0.085, 0.18, C.blanco, 10); k.cil(0.24, 1.372, 0.52, 0.072, 0.01, 0x4a2b1a, 10); k.bola(0, 1.5, -0.16, 0.2, 0.26, 0.17, 0x2b1d18, 8, 5);
    }), { mueve: (p, f, t) => p.mueve(0, t ? 0.016 * sin(t * 2.2) : 0, 0).escala(max(0.001, suave(f)), [-0.02, 0.1, -3.5]) });
}

/** Las boletas: de la pila al lector y de ahí a la planilla. La borrosa termina en la bandeja. */
function papeles(k: Kit) {
    const w = 0.56, l = 0.78, n = PAPELES.length;
    for (let i = 0; i < 4; i++) k.caja(PILA[0] + 0.01 * (i % 2), PILA[1] - 0.012 + i * 0.004, PILA[2], w + 0.03, 0.01, l + 0.02, C.piedra);
    for (let i = 0; i < n; i++) {
        const [x, y, z]: V3 = [PILA[0] + 0.05 * sin(i * 2.7), PILA[1] + (n - i) * 0.022, PILA[2] + 0.03 * cos(i * 3.1)], c: V3 = [x, y, z], mala = PAPELES[i] === null, hoja = papel([0xfffdf4, 0xfff6dc, 0xf4fbff][i % 3]);
        // La hoja va acostada, con el encabezado hacia el fondo (−X): desde el costado abierto se lee derecha.
        const raya = (u: number, v: number, a: number, h: number, t: number) => k.plano([[x - v - h / 2, z - u + a / 2], [x - v + h / 2, z - u + a / 2], [x - v + h / 2, z - u - a / 2], [x - v - h / 2, z - u - a / 2]], y + 0.006, t);
        k.pieza(`hoja:${i}`, () => k.sinSombra(() => {
            k.caja(x, y, z, l, 0.008, w, hoja); raya(0, 0.28, 0.4, 0.075, [petroleo, 0xb3432b, 0x3b5877][i % 3]);
            for (let j = 0; j < 4; j++) raya(mala ? 0.04 * sin(j * 4) : -0.06, 0.13 - j * 0.085, mala ? 0.42 : 0.3 - 0.04 * (j % 2), mala ? 0.05 : 0.026, mala ? 0xc9c0ae : 0x8b98a5);
            if (mala) { const m: [number, number][] = Array.from({ length: 12 }, (_, q) => { const a = q * PI / 6, r = 0.15 + 0.035 * sin(q * 2.3); return [x + cos(a) * r + 0.05, z + sin(a) * r]; }); k.plano(m, y + 0.009, 0xa8764a); }
            else raya(0.12, -0.27, 0.24, 0.06, tinta);
        }), {
            /** `f`: de 0 a 1, de la pila al lector; de 1 a 2, a la planilla (o a la bandeja). */
            mueve: (p, f, t) => {
                const a = suave(min(1, f)), b = suave(max(0, f - 1)), fin: V3 = mala ? BANDEJA : [PLANILLA[0] + 0.1, PLANILLA[1] + fila(i), PLANILLA[2]];
                const en = [0, 1, 2].map((q) => c[q]! + (LECTOR[q]! + (q === 1 ? 0.012 : 0) - c[q]!) * a + (fin[q]! - LECTOR[q]!) * b);
                if (f <= 0) return;
                if (!mala) p.escala(max(0.001, f >= 2 ? 0 : 1 - 0.72 * b), c).gira("z", -(PI / 2) * suave(b * 1.6), c); else if (t && b === 1) p.gira("y", 0.02 * sin(t), c);
                p.mueve(en[0]! - x, en[1]! - y + 0.42 * sin(min(1, f) * PI) * (f < 1 ? 1 : 0) + (mala ? 0.7 : 0.3) * sin(b * PI), en[2]! - z);
            } });
    }
}

/** La planilla en pantalla: una fila por boleta leída, y la que falta marcada para revisar. */
function planilla(k: Kit) {
    k.sinSombra(() => { for (const s of [-1, 1]) k.tubo([PLANILLA[0], ALTO - 0.05, PLANILLA[2] + s * 1.1], [PLANILLA[0], PLANILLA[1] + H / 2, PLANILLA[2] + s * 1.1], 0.025, C.negro, 5); });
    pantalla(k, PLANILLA, W, H, emite(0xf8f5ea, 0.9), () => {
        k.paño(0, H / 2 - 0.17, 0.006, W, 0.34, emite(petroleo, 0.95)); k.rotulo("Gastos", -1.12, H / 2 - 0.17, 0.014, 0.8, 0.2, emite(C.crema, 1));
        for (let i = 0; i < PAPELES.length; i++) k.paño(0, fila(i) - 0.122, 0.006, W - 0.2, 0.008, emite(0xcfd3cf, 0.9));
    });
    for (const [i, p] of PAPELES.entries()) {
        const c: V3 = [PLANILLA[0], PLANILLA[1] + fila(i), PLANILLA[2]];
        k.pieza(`fila:${i}`, () => k.girar(...PLANILLA, PI / 2, () => k.sinSombra(() => {
            const y = fila(i); if (!p) { k.paño(0, y, 0.008, W - 0.16, 0.2, emite(0xffd9a3, 0.95)); k.rotulo("No se lee bien", -0.62, y, 0.016, 1.5, 0.135, emite(0x9a3412, 0.7)); return; }
            const a = p[0].length * 0.125, b = p[1].length * 0.112; k.rotulo(p[0], -1.48 + a / 2, y, 0.012, a, 0.14, emite(tinta, 0.6)); k.rotulo(p[1], 1.48 - b / 2, y, 0.012, b, 0.14, emite(tinta, 0.6));
            k.viga([0.42, y, 0.014], [0.47, y - 0.05, 0.014], 0.012, 0.028, emite(0x12805c, 0.9)); k.viga([0.47, y - 0.05, 0.014], [0.58, y + 0.06, 0.014], 0.012, 0.028, emite(0x12805c, 0.9));
        })), { mueve: (q, f) => q.escala(f > 0 ? min(1, 0.3 + 0.7 * suave(f)) : 0.001, c) });
    }
}

function frente(k: Kit) {
    k.caja(cx, ALTO / 2, Z1 - 0.1, ancho, ALTO, 0.26, ladrillo);
    for (let i = 0; i < 13; i++) k.sinSombra(() => k.caja(cx, 0.6 + i * 0.27, Z1 + 0.034, ancho, 0.022, 0.02, 0xa34b32));
    k.caja(cx, 0.26, Z1 + 0.05, ancho + 0.06, 0.52, 0.14, C.cemento, 0.03);
    for (const x of [-0.95, 1.35]) { k.caja(x, 1.95, Z1 + 0.05, 2, 1.95, 0.12, C.crema, 0.03); k.paño(x, 1.95, Z1 + 0.12, 1.76, 1.7, interior); for (const s of [-1, 0, 1]) k.caja(x + s * 0.44, 1.95, Z1 + 0.14, 0.05, 1.72, 0.05, C.crema); k.caja(x, 2.2, Z1 + 0.14, 1.78, 0.05, 0.05, C.crema); k.caja(x, 0.94, Z1 + 0.18, 2.2, 0.1, 0.34, C.piedra, 0.02); for (let i = 0; i < 6; i++) k.bola(x - 0.8 + i * 0.32, 1.1, Z1 + 0.22, 0.17, 0.14, 0.14, i % 2 ? C.hoja : C.hojaClara, 6, 3, 0.35); }
    k.caja(-3.55, 1.6, Z1 + 0.04, 1.75, 3.05, 0.16, C.crema, 0.03); k.caja(-3.55, 1.52, Z1 + 0.12, 1.42, 2.8, 0.1, petroleo, 0.03); k.paño(-3.55, 2, Z1 + 0.18, 0.98, 1.6, interior); k.cil(-3.02, 1.4, Z1 + 0.24, 0.045, 0.46, C.oro, 6); k.caja(-3.55, 0.08, Z1 + 0.5, 2, 0.16, 0.8, C.piedra, 0.03);
    k.caja(cx, 3.5, Z1 + 0.1, ancho - 0.3, 0.74, 0.24, petroleo, 0.05); k.rotulo("Oficina", cx, 3.51, Z1 + 0.23, 3, 0.46, marfil);
    k.brillo(cx, 3.5, Z1 + 0.5, 2.8, C.miel, 0.18); k.charco(-1, 3.8, 3.8, 1.4, C.miel, 0.32);
    k.girar(cx, ALTO + 0.62, Z1 + 0.12, 0, () => fiesta(k, 7));
    // Una bicicleta apoyada y un banco.
    k.caja(1.4, 0.5, 3.5, 2, 0.09, 0.5, roble, 0.02); for (const s of [-1, 1]) k.caja(1.4 + s * 0.8, 0.24, 3.5, 0.1, 0.46, 0.44, 0x2a3a49, 0.02); k.sombra(1.4, 3.5, 1.1, 0.4, 0.55, 0.01, 1);
    for (const [x, z, r, c] of [[-2.2, 3.1, 0.36, 0xf43e4b], [3.8, 0.8, 0.4, 0xf2bc49], [3.8, 2.3, 0.34, 0xf59bd0]]) cardenales(k, x!, 0, z!, r!, c!);
    k.arbol(-4.1, 4.2, 2.7, 0.98); k.farola(-2.6, 4.35, 3.7, PI / 2);
}

function azotea(k: Kit, y: number) {
    // Un piso más, retirado, y una terraza con quitasol.
    const x0 = X0 + 0.3, x1 = 0.4, z0 = Z0 + 0.3, z1 = -0.6, h = 2.3, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    k.caja(mx, y + h / 2, mz, x1 - x0, h, z1 - z0, muro); k.caja(mx, y + h + 0.1, mz, x1 - x0 + 0.5, 0.2, z1 - z0 + 0.5, C.piedra, 0.04); k.caja(mx, y + h + 0.24, mz, x1 - x0 + 0.1, 0.1, z1 - z0 + 0.1, petroleo);
    for (const [x, luz] of [[-3.7, true], [-1.9, false], [-0.4, true]] as [number, boolean][]) k.girar(x, y + 1.25, z1, 0, () => { k.caja(0, 0, 0.02, 1.2, 1.35, 0.08, C.crema, 0.02); k.paño(0, 0, 0.07, 1, 1.15, luz ? ventana : vidrio); k.caja(0, 0, 0.09, 0.05, 1.15, 0.04, C.crema); });
    k.girar(x1, y + 1.25, -2.6, PI / 2, () => { k.caja(0, 0, 0.02, 1.9, 1.35, 0.08, C.crema, 0.02); k.paño(0, 0, 0.07, 1.7, 1.15, ventana); k.caja(0, 0, 0.09, 0.05, 1.15, 0.04, C.crema); });
    const qx = 1.6, qz = 0.7; k.cil(qx, y + 1, qz, 0.045, 2, C.blanco, 6); for (let i = 0; i < 10; i++) { const a = i * PI / 5, b = a + PI / 5; k.cara([[qx, y + 2.15, qz], [qx + cos(a) * 1.15, y + 1.72, qz + sin(a) * 1.15], [qx + cos(b) * 1.15, y + 1.72, qz + sin(b) * 1.15]], i % 2 ? C.crema : 0xd6562f); }
    k.cil(qx, y + 0.62, qz, 0.55, 0.06, C.maderaClara, 14); for (const s of [-1, 1]) k.cil(qx + s * 0.85, y + 0.25, qz, 0.24, 0.46, petroleo, 10);
    for (const [x, z, r] of [[-4.2, 1, 0.34], [-2.6, 1.2, 0.3], [2.2, -3.9, 0.36]]) cardenales(k, x, y, z, r, 0xf43e4b);
    k.girar(-2.5, y + h + 0.3, -2.9, 0.5, () => { k.tubo([0, 0, 0], [0, 0.9, 0], 0.05, C.zincClaro, 6); k.tubo([0, 0.95, 0], [0, 1.02, 0.2], 0.1, C.blanco, 14, 0.46); disco(k, 0, 1.02, 0.21, 0.05, C.oro, 8); });
}
