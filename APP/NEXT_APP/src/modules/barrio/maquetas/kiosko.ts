import { C, TIPO, asfalto, emite, foco, interior, papel, turno, vereda, type Kit } from "../kit";

/** El kiosko de diarios: la parada del blog. Borrador para probar el kit. */
export function kiosko(k: Kit) {
    k.tablero([[-5, -4.6], [4.6, -4.6], [4.6, 5.2], [-5, 5.2]], -0.17, asfalto);
    k.borde([[-5, -4.6], [3.2, -4.6], [3.2, 3.2], [-5, 3.2]], -0.17, 0, 0x918f8e);
    k.plano([[-5, -4.6], [3.2, -4.6], [3.2, 3.2], [-5, 3.2]], 0, vereda);
    k.girar(-1, 0, -0.8, 0, () => {
        k.sombra(0, 0, 2.6, 2.1, 0.8, 0.01, 1);
        k.caja(0, 0.45, 0, 4, 0.9, 2.8, C.pino, 0.06);
        k.caja(0, 1.6, -0.2, 3.7, 1.5, 2.3, interior);
        for (const x of [-1.95, 1.95]) for (const z of [-1.35, 1.35]) k.caja(x, 1.6, z, 0.12, 1.6, 0.12, C.tinta);
        k.caja(0, 2.55, 0, 4.3, 0.34, 3.1, 0x114e4c, 0.05);
        k.rotulo("Kiosko", 0, 2.55, 1.56, 2.2, 0.3, turno(emite(C.crema, 0.5), emite(C.crema, 0.95)));
        k.cara([[-2.3, 2.75, 1.7], [2.3, 2.75, 1.7], [2.1, 3.3, 0], [-2.1, 3.3, 0]], C.teja);
        k.cara([[-2.3, 2.75, -1.7], [2.3, 2.75, -1.7], [2.1, 3.3, 0], [-2.1, 3.3, 0]], C.teja);
        for (const s of [-1, 1]) k.cara([[s * 2.3, 2.75, 1.7], [s * 2.3, 2.75, -1.7], [s * 2.1, 3.3, 0]], C.tejaClara);
        for (let i = 0; i < 5; i++) k.pieza(`diario:${i}`, () => { k.paño(-1.5 + i * 0.75, 1.9, 1.45, 0.56, 0.78, papel(0xfff5e0)); k.paño(-1.5 + i * 0.75, 2.12, 1.46, 0.46, 0.14, C.tinta); k.paño(-1.5 + i * 0.75, 1.82, 1.46, 0.46, 0.34, [C.rojo, C.azul, C.oro, C.pino, C.teja][i]); }, {
            toca: "Leer esta noticia", mueve: (p, f, t) => p.gira("x", 0.05 * Math.sin(t * 1.6 + i) + 0.5 * Math.sin(Math.PI * f), [0, 2.3, 0.65]),
        });
    });
    k.persona(1.6, 1.9, 2.6, { ropa: C.azul, brazos: [0.9, 0.9] });
    k.arbol(-3.6, 1.6, 2.7, 1.05);
    k.farola(2.4, 2.3, 3.2, Math.PI);
    k.lampara(-1, 1.8, 1.2, 2.6, C.miel, 0.8);
    k.brillo(-1, 1.7, 0.9, 2.2, C.miel, 0.22);
    k.bola(3.9, 0.1, 4.2, 0.2, 0.2, 0.2, foco(C.oro));
    k.caja(0.2, -0.1, 4.4, 1.4, 0.02, 0.12, emite(C.crema, 0, TIPO.pintura));
}
