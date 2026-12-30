/**
 * Los nudos del manual, como cuerdas en el espacio: x a la derecha, y hacia arriba, z hacia quien mira. La punta avanza siempre por la misma cuerda:
 * por eso ningún paso la hace pasar a través de sí misma. Salen de las figuras 2-10, 2-14, 2-18 y 2-19 del manual del Guardacostas de EE. UU. y de las
 * A-6 a A-8 del ATP 3-50.21; el tensor, de los pasos de AMC y Scout Life. El rizo, el ocho, los cotes, la vuelta de braza y la margarita, de las 2-11, 2-16,
 * 2-20 y 2-22 del primero, y A-3, A-4, A-13 y A-16 del segundo. Qué hebra va arriba en cada cruce lo vigila manual-nudos-logica.spec.
 */
export type Punto = readonly [x: number, y: number, z: number];
export interface Cuerda { ancho: number }
export interface PasoNudo {
    /** Por dónde va cada cuerda. */ cuerdas: readonly (readonly Punto[])[];
    /** Hasta qué punto de cada cuerda se ve. */ hasta: readonly number[];
    /** El trozo que se mueve en este paso: cuerda, desde y hasta. */ mueve: readonly [cuerda: number, desde: number, hasta: number];
    /** Antes de seguir, la punta se devuelve hasta aquí: quedó derecha en el paso anterior y ahora dobla. */ vuelve?: number;
}
export interface Nudo {
    /** Izquierda, abajo, ancho y alto de lo que se ve. */ caja: readonly [number, number, number, number]; cuerdas: readonly Cuerda[]; pasos: readonly PasoNudo[];
    /** Un palo parado, de radio 1, en el eje. */ palo?: true; /** Un palo visto desde su punta. */ redondo?: { x: number; y: number; r: number };
    /** Las cuerdas que muestran su punta. */ puntas: readonly number[];
    /** Cuántos píxeles mide cada unidad, y el grosor del contorno en unidades: el trazo se ve igual en todos. */ px: number; linea: number;
}

/** El largo baja derecho y se abre de a poco: los puntos que después serán el ojo todavía no doblan. */
const suelta: Punto[] = [[-1, 5.7, 0], [-1, 4.7, 0], ...Array.from({ length: 11 }, (_, i): Punto => [-1 - 0.6 * (i / 10) ** 1.7, 3.6 - 0.3 * i, 0]), [-2, -1.2, 0], [-1.6, -3, 0], [-0.2, -3.9, 0], [1.3, -3, 0], [1.8, -1.2, 0], [1.5, 0.1, 0], [1.3, 0.9, 0]];
const conOjo: Punto[] = [
    [-1, 5.7, 0], [-1, 4.7, 0], [-1, 3.6, 0], [-0.98, 2.7, 0], [-0.85, 1.75, -0.3], [-0.35, 0.95, 0], [0.5, 0.72, 0.3], [1.2, 1.3, 0.1], [1, 2.25, 0], [0.25, 2.62, -0.25], [-0.6, 2.5, 0.1], [-1.2, 1.9, 0.35],
    [-1.6, 0.6, 0], [-2, -1.2, 0], [-1.6, -3, 0], [-0.2, -3.9, 0], [1.3, -3, 0], [1.8, -1.2, 0], [1.4, 0, -0.2], [0.95, 0.85, -0.4], [0.6, 1.7, 0], [0.35, 2.65, 0.4],
    [0.05, 3.55, 0.1], [-0.4, 4.25, -0.2], [-1.05, 4.45, -0.4], [-1.75, 4.05, -0.1], [-1.7, 3.35, 0.2], [-1.05, 3.02, 0.45], [-0.38, 2.5, 0.45], [0.02, 1.7, 0.05], [0.28, 0.8, -0.4], [0.36, -0.2, -0.1], [0.36, -1, 0],
];
/** La misma cuerda con el nudo apretado: todo lo que está sobre el lazo se junta hacia su centro. */
const apretado: Punto[] = conOjo.map(([x, y, z], i) => { const k = i < 3 || (i > 12 && i < 18) ? 0 : 1, f = k ? 0.6 : 1; return [-0.25 + (x + 0.25) * f, i > 12 && i < 18 ? y : 1.9 + (y - 1.9) * f, z]; });

/** Alrededor del palo: `v` es el ángulo desde el frente; 90 es a la derecha y 180, atrás. */
const giro = (v: number, y: number, r = 1.2): Punto => [r * Math.sin((v * Math.PI) / 180), y, r * Math.cos((v * Math.PI) / 180)];
const ballestrinque: Punto[] = [
    [-4.6, 1.55, 1], [-3, 1.2, 1.1], [-2.1, 0.92, 1.15], [-1.25, 0.62, 1.15], giro(-28, 0.3), giro(8, -0.02), giro(45, -0.38), giro(88, -0.8), giro(135, -1.08), giro(180, -1.18), giro(225, -1.12), giro(272, -0.86),
    giro(315, -0.42, 1.3), giro(350, 0, 1.62), giro(385, 0.38, 1.66), giro(410, 0.7, 1.4), giro(448, 1.12), giro(495, 1.42), giro(540, 1.52), giro(585, 1.46), giro(632, 1.22),
    giro(678, 0.88), giro(712, 0.58), giro(742, 0.34), [1.3, 0.1, 1.1], [2, -0.08, 1.15], [2.8, -0.2, 1.1],
];
/** La primera vuelta termina con la punta afuera, todavía sin pasar por detrás. */
const unaVuelta: Punto[] = [...ballestrinque.slice(0, 14), [1.25, 0.86, 1.25], [1.9, 1.22, 1.1], [2.6, 1.56, 1]];
const gruesa: Punto[] = [[0.8, 3.9, 0], [0.8, 2.2, 0], [0.84, 1, 0], [0.86, -0.1, 0], [0.62, -1.1, 0], [0, -1.55, 0], [-0.62, -1.1, 0], [-0.86, -0.1, 0], [-0.84, 1, 0], [-0.8, 2.1, 0], [-0.8, 2.75, 0]];
const delgada: Punto[] = [
    [-2.1, -3.7, -0.2], [-1.55, -2.9, -0.3], [-1, -2.2, -0.45], [-0.45, -1.4, -0.5], [-0.08, -0.5, 0.4], [0.3, 0.55, 0.62], [0.86, 1.62, 0.62], [1.35, 2.12, 0.1], [0.95, 2.36, -0.45], [0, 2.24, -0.5], [-1, 2, -0.4],
    [-1.45, 1.62, 0.1], [-0.86, 1.32, 0.5], [-0.1, 1.12, 0.3], [0.56, 0.95, 0.16], [1, 0.78, 0.45], [1.45, 0.42, 0.1], [0.95, 0.1, -0.42], [0, 0.04, -0.5], [-1, -0.08, -0.4],
    [-1.45, -0.4, 0.1], [-0.86, -0.62, 0.5], [-0.36, -0.68, 0.1], [0, -0.68, -0.25], [0.45, -0.66, 0.3], [1, -0.76, 0.5], [1.6, -1, 0.4], [2.1, -1.3, 0.3],
];
const sencilla: Punto[] = [...delgada.slice(0, 15), [1.02, 0.74, 0.45], [1.6, 0.5, 0.4], [2.15, 0.26, 0.3]];
const tensor: Punto[] = [
    [-5.4, 0, 0], [-2.6, 0, 0], [-1.4, 0, 0], [-0.2, 0, 0], [1, 0, 0], [2.2, 0, 0], [3.4, 0.02, 0], [4.2, -0.18, 0], [4.42, -0.8, 0], [3.8, -1.34, 0], [2.4, -1.55, 0], [0.8, -1.5, 0],
    [0.08, -0.85, -0.1], [0.12, 0, -0.42], [0.42, 0.5, 0], [0.72, 0, 0.42], [0.92, -0.42, 0], [1.12, 0, -0.42], [1.42, 0.5, 0], [1.72, 0, 0.42], [1.6, -0.6, 0.35], [0.95, -0.86, 0.35], [0.1, -0.88, 0.36],
    [-0.8, -0.78, 0.1], [-1.35, -0.4, -0.2], [-1.35, 0.05, -0.42], [-1, 0.5, 0], [-0.68, 0.05, 0.42], [-0.55, -0.5, 0], [-0.5, -0.95, -0.4], [-0.48, -1.5, -0.1], [-0.48, -2.05, 0],
];

/** Cuatro cruces, uno por arriba y el otro por abajo: el ocho del ATP (A-4) y del Guardacostas (2-22). */
const ocho: Punto[] = [
    [-5.4, 0, 0], [-4.2, 0, 0], [-3.1, 0.02, 0.1], [-2.2, 0.05, 0.32], [-1, 0.12, 0.05], [0, 0.35, -0.32], [1, 0.85, 0], [1.9, 0.95, 0.15], [2.55, 0.5, 0.33], [2.7, 0, 0.36], [2.45, -0.7, 0.1], [1.7, -1.1, -0.15], [0.86, -0.5, -0.33],
    [0.02, 0.36, 0.34], [-0.9, 1, 0.15], [-1.7, 1.15, 0], [-2.3, 0.6, -0.25], [-2.4, 0, -0.36], [-2.1, -0.7, -0.1], [-1.4, -1.05, 0], [-0.3, -0.92, 0.15], [0.84, -0.52, 0.34], [1.7, -0.2, 0], [2.7, -0.04, -0.34], [3.8, 0, 0], [5, 0, 0],
];
/** Medio nudo y otro medio nudo al revés. La cuerda derecha es la izquierda en un espejo que además cambia adelante por atrás. */
const rizo: Punto[] = [
    [-5.2, 0.55, 0], [-4, 0.52, 0], [-2.9, 0.48, 0], [-1.9, 0.46, -0.3], [-0.95, 0.44, 0.05], [0, 0.84, 0.34], [0.95, 1.24, 0.05], [1.6, 0.98, -0.22], [1.88, 0.46, -0.35], [1.98, 0, -0.3], [1.88, -0.46, -0.35], [1.6, -0.98, -0.22],
    [0.95, -1.24, 0.05], [0, -0.84, 0.34], [-0.95, -0.44, 0.05], [-1.9, -0.46, -0.32], [-2.9, -0.52, 0], [-3.8, -0.62, 0],
];
const rizoB = rizo.map(([x, y, z]): Punto => [-x, y, -z]);
/** Dos vueltas al palo, que cargan con la fuerza, y dos cotes en el largo, alejándose del palo. */
const cotes: Punto[] = [
    [-6.2, 0.95, 1.1], [-5, 0.94, 1.1], [-3.8, 0.92, 1.1], [-2.6, 0.88, 1.1], [-1.5, 0.72, 1.14], giro(-28, 0.46), giro(8, 0.26), giro(45, 0.05), giro(88, -0.14), giro(135, -0.24), giro(180, -0.3), giro(225, -0.35), giro(272, -0.44), giro(315, -0.55), giro(360, -0.68), giro(405, -0.8), giro(448, -0.9), giro(495, -0.99), giro(540, -1.05), giro(585, -1.08), giro(630, -1.04),
    [-1.75, -0.8, 0.75], [-2.3, -0.32, 0.8], [-2.62, 0.3, 1], [-2.78, 0.95, 1.5], [-2.62, 1.38, 1.15], [-2.26, 1.32, 0.78], [-2.1, 0.86, 0.72], [-2.14, 0.32, 1.12], [-2.5, 0.04, 1.48], [-3.1, 0, 1.15], [-3.66, 0.3, 0.98], [-3.98, 0.95, 1.5], [-3.82, 1.38, 1.15], [-3.46, 1.32, 0.78], [-3.3, 0.86, 0.72], [-3.3, 0.32, 1.12], [-3.62, 0.04, 1.48], [-4.4, -0.24, 1.25], [-5.2, -0.5, 1.1],
];
/** El trozo de la propia cuerda en que se enrolla la punta: cruza el frente del tronco de izquierda a derecha. */
const propia = [giro(262, -0.4), giro(284, -0.36, 1.28), giro(304, -0.28, 1.34), giro(324, -0.16, 1.38), giro(344, 0.02, 1.42)];
const braza: Punto[] = [
    [0.3, 4.6, 1.15], [0.34, 3.4, 1.15], [0.42, 2.3, 1.18], [0.55, 1.3, 1.22], [0.82, 0.45, 1.16], giro(62, 0.05), giro(95, -0.18), giro(135, -0.34), giro(180, -0.42), giro(225, -0.43), ...propia,
    [-0.02, 0.34, 1.6], [0.36, 0.7, 1.78], [0.78, 1.02, 1.6], [0.98, 1.42, 1.1], [0.62, 1.72, 0.82], [0.1, 1.5, 0.95],
    // Dos vueltas y media sobre sí misma.
    ...Array.from({ length: 19 }, (_, i): Punto => { const u = i / 18, f = ((20 + 860 * u) * Math.PI) / 180, x = -0.2 - 0.95 * u, y = 0.2 - 0.52 * u, z = 1.42 - 0.62 * u * u; return [x - 0.16 * Math.cos(f), y + 0.36 * Math.cos(f), z + 0.34 * Math.sin(f)]; }),
    [-1.7, -1, 0.7], [-1.95, -1.5, 0.7],
];
/** La cuerda doblada en tres y un cote en cada punta. La mitad derecha es la izquierda dada vuelta. */
const media: Punto[] = [
    [-6.6, 0.9, 0], [-5.5, 0.9, 0], [-4.4, 0.88, -0.15], [-3.3, 0.76, -0.3], [-2.7, 0.45, 0], [-2.3, -0.1, 0.44], [-2.26, -0.78, 0.42], [-2.62, -1.25, 0], [-3.02, -0.95, -0.42], [-3.16, -0.3, -0.44], [-3.16, 0.3, -0.15], [-3.02, 0.88, 0.34], [-2.45, 1.15, 0.25],
    [-1.4, 0.8, 0], [-0.3, 0.62, 0], [1, 0.58, 0], [2.4, 0.54, 0], [3.7, 0.5, 0], [4.3, 0.26, 0], [3.7, 0.04, 0], [2.4, 0, 0], [0, 0, 0],
];
const lisa: Punto[] = media.map((p, i) => (i > 1 && i < 14 ? [-5.5 + (i - 1) * 0.4, 0.9 - (i - 1) * 0.02, 0] : p));
const vuelta = (m: readonly Punto[]) => m.slice(0, -1).reverse().map(([x, y, z]): Punto => [-x, -y, z]);

export type IdNudo = "as-de-guia" | "ballestrinque" | "cotes" | "escota" | "rizo" | "tensor" | "braza" | "ocho" | "margarita";
export const NUDOS: Record<IdNudo, Nudo> = {
    "as-de-guia": {
        caja: [-2.3, -4.3, 5.1, 9.9], px: 23, linea: 0.059, cuerdas: [{ ancho: 0.42 }], puntas: [0], redondo: { x: -0.1, y: -2.6, r: 0.9 },
        pasos: [
            { cuerdas: [suelta], hasta: [19], mueve: [0, 11.5, 19] }, { cuerdas: [conOjo], hasta: [17.8], mueve: [0, 3, 11.6] }, { cuerdas: [conOjo], hasta: [22.2], mueve: [0, 17.8, 22.2] },
            { cuerdas: [conOjo], hasta: [32], mueve: [0, 22.2, 32] }, { cuerdas: [apretado], hasta: [32], mueve: [0, 0, 0] },
        ],
    },
    ballestrinque: { caja: [-3, -2, 6, 4], px: 38, linea: 0.036, cuerdas: [{ ancho: 0.36 }], puntas: [0], palo: true, pasos: [{ cuerdas: [unaVuelta], hasta: [16], mueve: [0, 4, 16] }, { cuerdas: [ballestrinque], hasta: [26], mueve: [0, 13, 26], vuelve: 13 }] },
    cotes: {
        caja: [-5.7, -1.75, 7.3, 3.6], px: 38, linea: 0.036, cuerdas: [{ ancho: 0.36 }], puntas: [0], palo: true,
        pasos: [{ cuerdas: [cotes], hasta: [22], mueve: [0, 4, 22] }, { cuerdas: [cotes], hasta: [30.4], mueve: [0, 22, 30.4] }, { cuerdas: [cotes], hasta: [39], mueve: [0, 30.4, 39] }],
    },
    escota: {
        caja: [-2, -2.9, 4.4, 6.1], px: 31, linea: 0.044, cuerdas: [{ ancho: 0.5 }, { ancho: 0.3 }], puntas: [0, 1],
        pasos: [{ cuerdas: [gruesa, delgada], hasta: [10, 6.4], mueve: [1, 0, 6.4] }, { cuerdas: [gruesa, sencilla], hasta: [10, 17], mueve: [1, 6.4, 17] }, { cuerdas: [gruesa, delgada], hasta: [10, 27], mueve: [1, 14, 27], vuelve: 14 }],
    },
    rizo: {
        caja: [-4.2, -1.6, 8.4, 3.2], px: 34, linea: 0.04, cuerdas: [{ ancho: 0.4 }, { ancho: 0.4 }], puntas: [0, 1],
        pasos: [{ cuerdas: [rizo, rizoB], hasta: [9.8, 9.8], mueve: [0, 3, 9.8] }, { cuerdas: [rizo, rizoB], hasta: [17, 17], mueve: [0, 9.8, 17] }],
    },
    tensor: {
        caja: [-3.4, -2.35, 8.3, 3.15], px: 34, linea: 0.04, cuerdas: [{ ancho: 0.32 }], puntas: [0], redondo: { x: 3.78, y: -0.68, r: 0.4 },
        pasos: [{ cuerdas: [tensor], hasta: [11.4], mueve: [0, 6, 11.4] }, { cuerdas: [tensor], hasta: [21.4], mueve: [0, 11.4, 21.4] }, { cuerdas: [tensor], hasta: [31], mueve: [0, 21.4, 31] }],
    },
    braza: {
        caja: [-2.6, -2.2, 5.2, 5.6], px: 38, linea: 0.036, cuerdas: [{ ancho: 0.32 }], puntas: [0], palo: true,
        pasos: [{ cuerdas: [braza], hasta: [20], mueve: [0, 5, 20] }, { cuerdas: [braza], hasta: [braza.length - 1], mueve: [0, 20, braza.length - 1] }],
    },
    ocho: {
        caja: [-4.4, -1.6, 8.8, 3.2], px: 34, linea: 0.04, cuerdas: [{ ancho: 0.42 }], puntas: [0],
        pasos: [{ cuerdas: [ocho], hasta: [15.4], mueve: [0, 6, 15.4] }, { cuerdas: [ocho], hasta: [19.6], mueve: [0, 15.4, 19.6] }, { cuerdas: [ocho], hasta: [24.4], mueve: [0, 19.6, 24.4] }],
    },
    margarita: {
        caja: [-5.8, -1.7, 11.6, 3.4], px: 27, linea: 0.05, cuerdas: [{ ancho: 0.36 }], puntas: [],
        pasos: [
            { cuerdas: [[...lisa, ...vuelta(lisa)]], hasta: [42], mueve: [0, 20, 22] },
            { cuerdas: [[...media, ...vuelta(lisa)]], hasta: [42], mueve: [0, 3, 13] }, { cuerdas: [[...media, ...vuelta(media)]], hasta: [42], mueve: [0, 29, 39] },
        ],
    },
};
