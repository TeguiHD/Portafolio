import { C, type Kit, type Pintura, type V3 } from "@/modules/barrio/kit";

/** Un edificio de una planta abierto por el costado (+X), como casa de muñecas: de x = −4,9 a 2,9 y de z = −4,9 a 2. */
export const X0 = -4.9, X1 = 2.9, Z0 = -4.9, Z1 = 2, ALTO = 3.95;
export const cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2, ancho = X1 - X0, fondo = Z1 - Z0;

/** Piso de baldosas, los dos muros de atrás, los pilares del costado abierto y la losa del techo. */
export function casco(k: Kit, o: { piso: (i: number, j: number) => Pintura; junta: Pintura; atras: Pintura; lado: Pintura; canto: Pintura; techo: Pintura; viga: Pintura }) {
    k.caja(cx, 0.03, cz, ancho, 0.14, fondo, o.junta);
    const L = 0.65;
    for (let i = 0; i < ancho / L; i++) for (let j = 0; j < fondo / L; j++) {
        const x = X0 + i * L, z = Z0 + j * L, x1 = Math.min(x + L - 0.014, X1), z1 = Math.min(z + L - 0.014, Z1);
        k.plano([[x, z], [x1, z], [x1, z1], [x, z1]], 0.105, o.piso(i, j));
    }
    k.caja(X0 + 0.12, ALTO / 2, cz, 0.24, ALTO, fondo, o.atras);
    k.caja(cx, ALTO / 2, Z0 + 0.12, ancho, ALTO, 0.24, o.lado);
    k.caja(cx, ALTO + 0.13, cz, ancho + 0.1, 0.28, fondo + 0.1, C.piedra);
    for (const z of [Z0 + 0.16, Z1 - 0.16]) k.caja(X1 - 0.12, ALTO / 2, z, 0.3, ALTO, 0.32, o.canto, 0.03);
    k.caja(X1 - 0.08, ALTO - 0.14, cz, 0.24, 0.3, fondo, o.viga, 0.03);
    // Azotea con su antepecho.
    const y = ALTO + 0.27;
    k.plano([[X0, Z0], [X1, Z0], [X1, Z1], [X0, Z1]], y + 0.01, o.techo);
    for (const [a, b, w, l] of [[cx, Z0 + 0.02, ancho + 0.2, 0.22], [cx, Z1 - 0.02, ancho + 0.2, 0.22], [X0 + 0.02, cz, 0.22, fondo + 0.2], [X1 - 0.02, cz, 0.22, fondo + 0.2]]) k.caja(a, y + 0.22, b, w, 0.46, l, o.canto, 0.03);
    return y;
}

/** Una pantalla que mira al costado abierto: su marco queda hecho y `dibuja` pinta adentro, con el origen al centro. */
export function pantalla(k: Kit, o: V3, w: number, h: number, vidrio: Pintura, dibuja: () => void) {
    k.girar(...o, Math.PI / 2, () => {
        k.caja(0, 0, -0.07, w + 0.16, h + 0.16, 0.12, 0x121b26, 0.04); k.paño(0, 0, 0, w, h, vidrio);
        k.sinSombra(dibuja);
    });
}
