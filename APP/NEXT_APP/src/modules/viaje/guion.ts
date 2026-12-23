import type { V3 } from "@/modules/barrio/kit";
import type { Tema } from "@/modules/esquina/protocolo";
import type { Camara } from "./camara";
import { PASO, PORTON } from "./maquetas/lugares";

/**
 * El guion de la historia: para cada punto del recorrido, dónde está la cámara, qué hora es y en qué va cada cosa. No sabe de
 * WebGL ni del DOM, y no guarda nada: subir por la página la cuenta al revés.
 *
 * `s` avanza de paso en paso: vale 0 cuando el primer texto está al centro de la pantalla, 1 en el segundo… y 5 en el último.
 * Antes de 0 la escena todavía viene entrando por abajo.
 */
export type NombreLugar = "cuadra" | "floreria" | "casa" | "reparto" | "ferreteria" | "kiosko" | "puerta" | "plaza" | "mirador";
export const PASOS = 6;
/** Los lugares del mapa del final y la sección de la portada a la que llevan. */
export const MAPA: { lugar: NombreLugar; seccion: string; nombre: string; alto: number }[] = [
    { lugar: "floreria", seccion: "proyectos", nombre: "Proyectos", alto: 7.6 },
    { lugar: "ferreteria", seccion: "herramientas", nombre: "Herramientas", alto: 6.6 },
    { lugar: "mirador", seccion: "indice", nombre: "Índice web", alto: 10.4 },
    { lugar: "kiosko", seccion: "blog", nombre: "Noticias", alto: 7.6 },
    { lugar: "plaza", seccion: "juegos", nombre: "Juegos", alto: 6.4 },
    { lugar: "puerta", seccion: "contacto", nombre: "Contacto", alto: 7.4 },
];
export const SITIOS: Record<Exclude<NombreLugar, "reparto">, V3> = {
    cuadra: [0, 0, 0], floreria: [0, 0, 0], casa: [PASO, 0, 0], puerta: [-PASO, 0, 0], ferreteria: [0, 0, -PASO], kiosko: [-PASO, 0, -PASO], plaza: [PASO, 0, -PASO], mirador: [0, 0, -2 * PASO],
};
/** El orden en que se levantan al final. */
const ORDEN: NombreLugar[] = ["ferreteria", "puerta", "plaza", "kiosko", "mirador"];

const tope = (v: number) => Math.max(0, Math.min(1, v));
const suave = (t: number) => t * t * (3 - 2 * t);
/** De 0 a 1 entre `a` y `b`, con partida y llegada suaves. */
export const tramo = (s: number, a: number, b: number) => suave(tope((s - a) / (b - a)));

type Clave = readonly [s: number, ojo: V3, mira: V3, fov: number];
const P = PASO;
const CLAVES: Clave[] = [
    [-1, [30, 27, 33], [2, 0, -1], 34],
    [-0.3, [20, 15, 25], [0.6, 1.4, 0], 34],
    [0.12, [5.6, 4.6, 16.4], [-0.7, 2.7, 1], 35],
    [0.3, [4.4, 3.6, 14.6], [-0.7, 2.6, 1], 35],
    [0.58, [19, 6.4, 14], [8, 2.4, 1], 37],
    [0.84, [P + 12.6, 3.7, 0.8], [P + 0.7, 2.25, -2.1], 37],
    [1.22, [P + 11, 3.1, -1], [P + 0.9, 2.3, -2.35], 37],
    [1.52, [P + 5, 3.4, 13], [P - 3, 2.2, 3], 40],
    [1.76, [10.6, 1.5, 12.4], [4.4, 2.3, 3], 42],
    [2, [9.4, 2.7, 1.8], [1, 1.75, -1.8], 38],
    [2.24, [7, 2.75, -0.9], [1, 1.7, -2], 38],
    [2.54, [6.4, 3.8, 14.6], [-0.6, 2.7, 1], 37],
    [2.74, [6.6, 3.4, 12.4], [-0.4, 2.5, 0.6], 37],
    [2.96, [7.6, 2.9, 1.7], [0.9, 1.9, -0.7], 37],
    [3.24, [6.7, 2.7, 0.7], [0.8, 1.85, -0.7], 37],
    [3.56, [7.6, 2.5, 14.8], [2.4, 1.9, 5], 38],
    [3.84, [9.6, 2.1, 13.8], [6.8, 1.8, 5.2], 40],
    [4.06, [P + 0.4, 2.5, 13], [P - 2.6, 1.85, 4.2], 36],
    [4.3, [P + 1.8, 2.7, 11.8], [P - 2.5, 1.8, 3.9], 35],
    [4.6, [P + 10.6, 17.4, 23.5], [4, 1, -2.4], 35],
    [4.97, [34, 40, 26.5], [1.4, 0, -10.5], 35],
    [5.4, [32.6, 41, 28], [1.4, 0, -10.5], 35],
];

/** Hermite entre claves, con pendientes que no se pasan de largo. */
function interpolar(s: number, leer: (c: Clave) => number): number {
    if (s <= CLAVES[0][0]) return leer(CLAVES[0]);
    const n = CLAVES.length - 1;
    if (s >= CLAVES[n][0]) return leer(CLAVES[n]);
    let i = 0; while (s > CLAVES[i + 1][0]) i++;
    const pend = (j: number) => {
        if (j === 0 || j === n) return 0;
        const a = (leer(CLAVES[j]) - leer(CLAVES[j - 1])) / (CLAVES[j][0] - CLAVES[j - 1][0]), b = (leer(CLAVES[j + 1]) - leer(CLAVES[j])) / (CLAVES[j + 1][0] - CLAVES[j][0]);
        return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
    };
    const h = CLAVES[i + 1][0] - CLAVES[i][0], t = (s - CLAVES[i][0]) / h, u = t * t, v = u * t, a = leer(CLAVES[i]), b = leer(CLAVES[i + 1]);
    return (2 * v - 3 * u + 1) * a + (v - 2 * u + t) * h * pend(i) + (-2 * v + 3 * u) * b + (v - u) * h * pend(i + 1);
}

/** Cuánto se aleja la cámara en pantallas angostas. El final es un mapa ancho: hay que irse más lejos para que quepan los nombres. */
const angostura = (aspecto: number) => Math.max(0, Math.log2(1.35 / aspecto));
const lejania = (s: number, aspecto: number) => 2 ** (angostura(aspecto) * 0.3) * (1 + tramo(s, 4.35, 4.97) * angostura(aspecto) * 0.13);
/** La cámara para un lienzo de esa proporción. En vertical se aleja y se abre, y la escena sube: el texto va abajo. */
export function camara(s: number, aspecto: number): Camara {
    const eje = (k: 1 | 2, i: 0 | 1 | 2) => interpolar(s, (c) => c[k][i]);
    const mira: V3 = [eje(2, 0), eje(2, 1), eje(2, 2)], ojo: V3 = [eje(1, 0), eje(1, 1), eje(1, 2)], fov = interpolar(s, (c) => c[3]);
    const lejos = lejania(s, aspecto), abre = 2 ** (angostura(aspecto) * 0.42);
    return {
        ojo: [0, 1, 2].map((i) => mira[i] + (ojo[i] - mira[i]) * lejos) as unknown as V3, mira,
        fov: Math.min(64, (Math.atan(Math.tan((fov * Math.PI) / 360) * abre) * 360) / Math.PI),
        corre: aspecto > 1.2 ? [0.15 * tope((aspecto - 1.2) / 0.12) * (1 + 0.3 * tramo(s, 4.4, 4.9)), -0.045 * tramo(s, 4.4, 4.9)] : [0, 0.13],
    };
}

/** La hora: 1 de noche, 0 de día. Parte y termina en la del tema de la página, para que el cielo empalme con ella. */
export function hora(s: number, tema: Tema): number {
    const noche = tema === "oscuro" ? 1 : 0;
    if (s < 1) return noche + (1 - noche) * tramo(s, -0.62, -0.12);
    if (s < 3.5) return 1 - tramo(s, 2.44, 2.78);
    return noche * tramo(s, 4.42, 4.82);
}

export interface Tramo { arma: number; lugar: V3; luces?: number[]; prende?: number; f: Record<string, number> }
export type Escena = Partial<Record<NombreLugar, Tramo>>;
/** En qué va cada lugar y cada pieza. Lo que no se nombra está en reposo. */
export function escena(s: number, ramo: number): Escena {
    const cierre = tramo(s, 0, 0.2) * (1 - tramo(s, 2.52, 2.74)), adentro = 1 - 0.86 * tramo(s, 0.08, 0.24) * (1 - tramo(s, 2.5, 2.7));
    const pedido = tramo(s, 1.96, 2.05), avance = 9.48 * tramo(s, 3.42, 4.1) + 0.3, ido = tramo(s, 3.36, 3.4) > 0.5, llega = tramo(s, 4.18, 4.32), catalogo = tramo(s, 0.72, 0.95) * (1 - tramo(s, 1.36, 1.5));
    const deRamo = (nombre: string, f: number) => Object.fromEntries([0, 1, 2].map((t) => [`${nombre}:${t}`, t === ramo ? f : 0]));
    const fuera: Escena = {
        cuadra: { arma: 1, lugar: SITIOS.cuadra, f: {} },
        floreria: {
            arma: tope((s + 0.82) / 0.66), lugar: SITIOS.floreria, luces: [adentro, adentro, 1, 1, pedido], prende: 0.25 + 0.75 * adentro,
            f: { cortina: cierre, cartel: tramo(s, 0.02, 0.14) * (1 - tramo(s, 2.6, 2.72)), pedido, listo: tramo(s, 2.08, 2.17), etiqueta: tramo(s, 2.12, 2.26), florista: +(s > 2.56), horario: tramo(s, 2.3, 2.78), minutero: tramo(s, 2.3, 2.78), ...deRamo("ramo", ido ? 0 : tramo(s, 2.8, 3.02)) },
        },
        casa: {
            // Mientras se mira dentro del local, la cámara está parada donde va la casa: no se dibuja.
            arma: s > 1.9 && s < 3.3 ? 0 : tope((s - 0.3) / 0.42), lugar: SITIOS.casa, luces: [1, catalogo > 0 || s < 1.6 ? 1 : 0, 1, catalogo],
            f: {
                catalogo, ...Object.fromEntries([0, 1, 2].flatMap((t) => [[`opcion:${t}`, catalogo + (t === ramo && catalogo === 1 ? 1 : 0)], [`marca:${t}`, t === ramo ? catalogo : 0]])),
                "quien-pide": tramo(s, 2.5, 2.6), telefono: tramo(s, 2.5, 2.6), puerta: tramo(s, 3.92, 4.04), porton: tramo(s, 4, 4.12), vecina: tramo(s, 3.98, 4.2), ...deRamo("ramo", llega),
            },
        },
        reparto: {
            arma: s > 2.56 ? 1 : 0, lugar: [avance, -0.2, 6.45],
            f: { ...deRamo("ramo", ido && llega === 0 ? 1 : 0), ...Object.fromEntries(["rueda:0", "rueda:1", "pierna:0", "pierna:1", "pedal:0", "pedal:1"].map((k) => [k, avance])) },
        },
    };
    ORDEN.forEach((n, i) => { fuera[n] = { arma: tope((s - 4.4 - i * 0.05) / 0.34), lugar: SITIOS[n as keyof typeof SITIOS], f: {} }; });
    return fuera;
}

/** El hilo de luz del pedido, del teléfono a la tableta del local; y los pétalos al entregar. */
export function hilos(s: number): { curva: readonly [V3, V3, V3, V3]; punta: number; cola: number; ancho: number }[] {
    const c: V3 = [PASO + PORTON[0], 1.6, PORTON[2]];
    return [
        { curva: [[PASO + 3.3, 2.5, -2.9], [PASO + 9, 6.6, 10], [6.5, 0.6, 11.5], [1.6, 1.75, -2.2]], punta: tramo(s, 1.26, 1.97), cola: tramo(s, 1.52, 2.12), ancho: 0.95 },
        { curva: [c, [c[0] - 2.4, c[1] + 2.6, c[2] + 1], [c[0] + 2.6, c[1] + 3.4, c[2] + 0.6], [c[0] + 0.6, c[1] + 6.2, c[2] - 1]], punta: tramo(s, 4.28, 4.5), cola: tramo(s, 4.36, 4.7), ancho: 1.7 },
    ];
}
/** Qué tan lejos se ve: cerca en las calles, todo el barrio al final. */
export const niebla = (s: number, aspecto: number): [number, number] => { const k = tramo(s, 4.35, 4.85), e = 1 - tramo(s, -0.6, 0.1), l = lejania(s, aspecto); return [(30 + 34 * k + 14 * e) * l, (58 + 40 * k + 14 * e) * l]; };

/** La hora del relojito, como texto. Entre un paso y otro los minutos corren; de noche a la mañana, las horas. */
export function reloj(s: number): string {
    const horas: [number, number][] = [[0, 20 * 60], [0.9, 22 * 60 + 47], [2.36, 22 * 60 + 49], [2.8, 32 * 60], [3.4, 32 * 60 + 20], [4.2, 34 * 60 + 30], [5, 34 * 60 + 30]];
    const i = Math.max(1, horas.findIndex(([x]) => x >= s)), [a, b] = s >= 5 ? [horas[5], horas[6]] : [horas[i - 1], horas[i]];
    const m = Math.round(a[1] + (b[1] - a[1]) * tope((s - a[0]) / (b[0] - a[0]))) % 1440;
    return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}
