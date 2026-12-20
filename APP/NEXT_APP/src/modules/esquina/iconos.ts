import type { Dibujo } from "@/modules/materia/figuras";

/**
 * La figura que forman las partículas al tocar cada local: la tienda, el sistema de la oficina y la herramienta del taller.
 * Se dibujan en una caja de 360; lo rojo sale en el color de acento.
 */
const enCaja = (dibujar: (trazo: (d: string, grosor: number, acento?: boolean) => void) => void): Dibujo => (g, S) => {
    g.scale(S / 360, S / 360);
    dibujar((d, grosor, acento) => { g.strokeStyle = acento ? "#f00" : "#fff"; g.lineWidth = grosor; g.stroke(new Path2D(d)); });
};

const tienda = enCaja((trazo) => {
    trazo("M65 179V297H295V179 M148 296V209H212V296 M40 130L72 65H288L320 130Z", 16);
    trazo("M40 131V143a35 35 0 0 0 70 0V131v12a35 35 0 0 0 70 0V131v12a35 35 0 0 0 70 0V131v12a35 35 0 0 0 70 0V131 M110 130L126 66 M180 130V65 M250 130L234 66", 15, true);
    trazo("M103 213v31 M257 213v31", 18, true);
});

const sistema = enCaja((trazo) => {
    trazo("M66 62H294A24 24 0 0 1 318 86V274A24 24 0 0 1 294 298H66A24 24 0 0 1 42 274V86A24 24 0 0 1 66 62Z M128 62V298", 16);
    trazo("M80 112h10 M80 154h10 M80 196h10", 18, true);
    trazo("M172 248V206 M272 248V172", 26);
    trazo("M222 248V132", 26, true);
});

const herramienta = enCaja((trazo) => {
    trazo("M193 132 A87 87 0 0 1 300 36 L242 94 254 131 291 143 343 91 A87 87 0 0 1 241 196 L114 322 A46 46 0 0 1 49 257 Z", 17);
    trazo("M81 290h1", 26, true);
    trazo("M117 251L203 165", 13, true);
});

export const ICONOS: Dibujo[] = [tienda, sistema, herramienta];
