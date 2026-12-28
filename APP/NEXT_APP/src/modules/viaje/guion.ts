import type { V3 } from "@/modules/barrio/kit";
import type { Tema } from "@/modules/esquina/protocolo";
import type { Camara } from "./camara";
import { EQUIPOS, PAPELES, PASO, bajada } from "./maquetas/lugares";

/**
 * El guion de la historia: para cada punto del recorrido, dónde está la cámara, qué hora es y en qué va cada cosa. No sabe de
 * WebGL ni del DOM, y no guarda nada: subir por la página la cuenta al revés. Tres escenas corren además con su propio reloj
 * (ver Actos): el pedido, la falla y la lectura se ven completos aunque la página esté quieta.
 *
 * `s` avanza de paso en paso: vale 0 cuando el primer texto está al centro de la pantalla, 1 en el segundo… y 5 en el último.
 * Antes de 0 la escena todavía viene entrando por abajo.
 */
export type NombreLugar = "cuadra" | "floreria" | "casa" | "sala" | "oficina" | "ferreteria" | "puerta" | "mirador";
export const PASOS = 6;
/** Los lugares del mapa del final: el tipo de trabajo y la página que lo muestra. */
export const MAPA: { lugar: NombreLugar; destino: string; nombre: string; alto: number }[] = [
    { lugar: "sala", destino: "/servicios/sistemas-internos", nombre: "Sistemas internos", alto: 7.4 },
    { lugar: "oficina", destino: "/servicios/inteligencia-artificial", nombre: "Inteligencia artificial", alto: 7.2 },
    { lugar: "floreria", destino: "/servicios/tienda-online", nombre: "Tiendas", alto: 7.6 },
    { lugar: "ferreteria", destino: "/servicios/herramientas-web", nombre: "Herramientas", alto: 7.8 },
    { lugar: "mirador", destino: "/indice-web-chilena", nombre: "Estudios", alto: 10.4 },
    { lugar: "puerta", destino: "#contacto", nombre: "Contacto", alto: 7.4 },
];
export const SITIOS: Record<NombreLugar, V3> = {
    cuadra: [0, 0, 0], floreria: [0, 0, 0], casa: [PASO, 0, 0], puerta: [-PASO, 0, 0], oficina: [0, 0, -PASO], sala: [PASO, 0, -PASO], ferreteria: [-PASO, 0, -PASO], mirador: [0, 0, -2 * PASO],
};
/** El orden en que se levantan al final. */
const ORDEN: NombreLugar[] = ["ferreteria", "puerta", "mirador"];

const tope = (v: number) => Math.max(0, Math.min(1, v));
const suave = (t: number) => t * t * (3 - 2 * t);
/** De 0 a 1 entre `a` y `b`, con partida y llegada suaves. */
export const tramo = (s: number, a: number, b: number) => suave(tope((s - a) / (b - a)));
const parejo = (t: number, a: number, b: number) => tope((t - a) / (b - a));

/** Segundos que lleva cada escena con reloj. */
export interface Actos { pedido: number; falla: number; lectura: number }
export type Acto = keyof Actos;
/** En qué parte de la página corre cada una y cuánto dura. Más allá de `hasta` se apura para terminar. */
export const ACTOS: Record<Acto, { desde: number; hasta: number; dura: number }> = {
    pedido: { desde: 1.98, hasta: 2.46, dura: 8 }, falla: { desde: 2.9, hasta: 3.34, dura: 8 }, lectura: { desde: 3.94, hasta: 4.42, dura: 8 },
};
/** Todo hecho: lo que muestran las láminas y a lo que se llega bajando rápido. */
export const TERMINADOS: Actos = { pedido: 99, falla: 99, lectura: 99 };
/** El equipo que falla si nadie elige otro: el de los pagos. */
export const EQUIPO = 1;
/** Los relojes después de `dt` segundos con la página en `s`. Antes de su parte vuelven a cero; después, terminan a paso rápido. */
export function correrActos(a: Actos, s: number, dt: number): Actos {
    const uno = (k: Acto) => { const { desde, hasta, dura } = ACTOS[k]; return s < desde ? 0 : Math.min(dura, a[k] + dt * (s > hasta ? 6 : 1)); };
    return { pedido: uno("pedido"), falla: uno("falla"), lectura: uno("lectura") };
}
/** La impresora avanza una línea, se detiene y sigue con la otra. */
const porLineas = (f: number, n: number) => { const x = f * n, i = Math.floor(x); return Math.min(1, (i + suave(tope((x - i) / 0.55))) / n); };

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
    [2, [7.4, 2.6, 0.6], [1, 1.8, -2.1], 37],
    [2.24, [5.9, 2.5, -1.1], [1, 1.86, -2.25], 37],
    [2.44, [9, 4.4, -2.6], [P - 5.4, 2.6, -P + 3], 41],
    [2.66, [P + 1.6, 5.2, -4.6], [P - 0.6, 2.4, -P], 40],
    [2.86, [P + 7.4, 3.3, -P + 2.2], [P + 0.4, 2.05, -P - 1.2], 38],
    [3.06, [P + 7, 2.85, -P + 0.9], [P + 0.5, 1.98, -P - 1.5], 37],
    [3.26, [P + 6.7, 2.8, -P + 0.5], [P + 0.5, 1.98, -P - 1.5], 37],
    [3.46, [P + 5.4, 7.4, -P + 7.2], [P - 5, 3, -P + 0.6], 40],
    [3.68, [11.4, 8.2, -P + 8.2], [1.6, 2.4, -P], 40],
    [3.9, [7.7, 3.3, -P + 2], [0.4, 2.05, -P - 1.3], 38],
    [4.1, [7.1, 2.85, -P + 0.9], [0.5, 2, -P - 1.45], 37],
    [4.28, [6.9, 2.8, -P + 0.6], [0.5, 2, -P - 1.45], 37],
    [4.61, [P + 5.6, 20, 8.6], [2, 1, -P], 35],
    [5, [34, 40, 26.5], [1.4, 0, -10.5], 35],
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
const lejania = (s: number, aspecto: number) => 2 ** (angostura(aspecto) * 0.3) * (1 + tramo(s, 4.3, 5) * angostura(aspecto) * 0.13);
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
    if (s < 4.2) return 1 - tramo(s, 3.36, 3.86);
    return noche * tramo(s, 4.42, 4.82);
}

export interface Tramo { arma: number; lugar: V3; luces?: number[]; prende?: number; f: Record<string, number> }
export type Escena = Partial<Record<NombreLugar, Tramo>>;
const porCada = <T>(lista: readonly T[], f: (i: number) => Record<string, number>): Record<string, number> => Object.assign({}, ...lista.map((_, i) => f(i)));
/** En qué va cada lugar y cada pieza. Lo que no se nombra está en reposo. `equipo` es el que falla en la sala. */
export function escena(s: number, ramo: number, actos: Actos = TERMINADOS, equipo = EQUIPO): Escena {
    const [tp, tf, tl] = (["pedido", "falla", "lectura"] as const).map((k) => (s < ACTOS[k].desde ? 0 : actos[k]));
    const dia = tramo(s, 4.4, 4.7), cierre = tramo(s, 0, 0.2) * (1 - dia), adentro = 1 - 0.86 * tramo(s, 0.08, 0.24) * (1 - dia);
    const pedido = tramo(tp, 0, 0.5), catalogo = tramo(s, 0.72, 0.95) * (1 - tramo(s, 1.36, 1.5));
    const queda = [0.78, 0.7, 0.86][ramo]!, barra = queda - (queda - 0.2) * tramo(tp, 5.2, 5.9), pocas = +(tp > 5.75);
    const caido = tramo(tf, 0.7, 1.05) * (1 - tramo(tf, 4.1, 4.75)), sinLuz = tf > 0.7 && tf < 4.9, ahora = (id: string, si: boolean) => ({ [id]: +si });
    const fuera: Escena = {
        cuadra: { arma: 1, lugar: SITIOS.cuadra, f: {} },
        floreria: {
            arma: tope((s + 0.82) / 0.66), lugar: SITIOS.floreria, luces: [adentro, adentro, 1, 1, pedido], prende: 0.25 + 0.75 * adentro,
            f: { cortina: cierre, cartel: tramo(s, 0.02, 0.14) * (1 - dia),
                // El pago se revisa, queda aprobado, y sale la boleta: una línea, una pausa, otra línea. Luego salta a su pinza.
                pedido, espera: tramo(tp, 0.55, 0.75) * (1 - tramo(tp, 1.75, 1.95)), listo: parejo(tp, 1.95, 2.4),
                ...Object.fromEntries(["ticket", `ticket:${ramo}`].map((k) => [k, porLineas(parejo(tp, 2.4, 4), 9) + parejo(tp, 4.1, 4.8)])), sello: parejo(tp, 4.85, 5.15),
                // El ramo sale de la bodega; como quedan pocos, parte el aviso al proveedor.
                ...porCada([0, 1, 2], (t) => ({ [`barra:${t}`]: t === ramo ? (pocas ? 0 : barra) : [0.78, 0.7, 0.86][t]!, [`poca:${t}`]: t === ramo && pocas ? barra : 0 })), aviso: parejo(tp, 6.1, 7.9),
                florista: +(dia > 0.5), horario: dia, minutero: dia,
            },
        },
        casa: {
            // Mientras se mira dentro del local, la cámara está parada donde va la casa; vuelve con el mapa.
            arma: s > 1.9 ? tope((s - 4.42) / 0.3) : tope((s - 0.3) / 0.42), lugar: SITIOS.casa, luces: [1, catalogo > 0 || s < 1.6 ? 1 : 0, 1, catalogo],
            f: { catalogo, ...porCada([0, 1, 2], (t) => ({ [`opcion:${t}`]: catalogo + (t === ramo && catalogo === 1 ? 1 : 0), [`marca:${t}`]: t === ramo ? catalogo : 0 })), "quien-pide": +(s > 2.5), telefono: +(s > 2.5) },
        },
        sala: {
            // Lo mismo: en un teléfono, la cámara de la oficina se para donde va la sala.
            arma: s > 3.76 ? tope((s - 4.42) / 0.3) : tope((s - 2.16) / 0.3), lugar: SITIOS.sala, luces: [sinLuz ? 0.5 : 1, sinLuz ? 0 : 1, sinLuz ? 1 : 0],
            f: {
                // Un equipo deja de responder; el vigilante corre hasta él, lo reinicia y sigue apagado; vuelve con la versión de ayer.
                ...porCada(EQUIPOS, (i) => ({ [`equipo:${i}`]: i === equipo ? caido : 0, [`verde:${i}`]: i === equipo && sinLuz ? 0 : 1, [`roja:${i}`]: i === equipo && sinLuz ? Math.max(0.01, caido) : 0 })),
                ...Object.fromEntries(["carro", "cuerda", "ojo"].map((k) => [k, parejo(tf, 1.7, 2.9) * (1 - parejo(tf, 6.4, 7.6)) + bajada(equipo) * tramo(tf, 2.9, 3.9) * (1 - tramo(tf, 5.4, 6.4))])),
                ...ahora("pulso", !sinLuz), ...ahora("punto", !sinLuz), ...ahora("plano", sinLuz), "nota:0": parejo(tf, 1.2, 1.4), "nota:1": parejo(tf, 3.6, 3.8), "nota:2": parejo(tf, 4.9, 5.1),
            },
        },
        oficina: {
            arma: tope((s - 2.16) / 0.34), lugar: SITIOS.oficina, luces: [1, tl > 0.3 && tl < 7.2 ? 1 : 0],
            f: {
                persona: tramo(s, 3.6, 3.8), ...porCada(PAPELES, (i) => { const t = tl - 0.3 - i * 1.05; return { [`hoja:${i}`]: parejo(t, 0, 0.62) + parejo(t, 1.12, 1.85), [`fila:${i}`]: parejo(t, 1.6, 1.95) }; }),
                // La luz va y vuelve sobre cada hoja mientras está en el lector.
                luz: (() => { const i = Math.floor((tl - 0.3) / 1.05), t = tl - 0.3 - i * 1.05; return i < 0 || i >= PAPELES.length ? 0 : i % 2 ? 1 - parejo(t, 0.62, 1.05) : parejo(t, 0.62, 1.05); })(),
            },
        },
    };
    ORDEN.forEach((n, i) => { fuera[n] = { arma: tope((s - 4.42 - i * 0.05) / 0.34), lugar: SITIOS[n], f: {} }; });
    return fuera;
}

/** La lectura de papeles de la oficina, para mostrarla fuera de la historia: cuánto dura y en qué va cada pieza a los `t` segundos. */
export const LEIDA = ACTOS.lectura.dura;
export const leyendo = (t: number): Record<string, number> => escena(4.1, 0, { ...TERMINADOS, lectura: t }).oficina!.f;

/** El hilo de luz del pedido, del teléfono a la tableta del local. */
export function hilos(s: number, actos: Actos = TERMINADOS): { curva: readonly [V3, V3, V3, V3]; punta: number; cola: number; ancho: number }[] {
    // Termina de llegar con el reloj del pedido: quien se queda quieto ahí no lo ve detenido sobre la pantalla.
    const va = tramo(s, 1.52, 2.12), llega = s < ACTOS.pedido.desde ? 0 : tramo(actos.pedido, 0, 0.7);
    return [{ curva: [[PASO + 3.3, 2.5, -2.9], [PASO + 9, 6.6, 10], [6.5, 0.6, 11.5], [1.6, 1.75, -2.2]], punta: tramo(s, 1.26, 1.97), cola: va + (1 - va) * llega, ancho: 0.95 }];
}
/** Qué tan lejos se ve: cerca en las calles, todo el barrio al final. */
export const niebla = (s: number, aspecto: number): [number, number] => { const k = tramo(s, 4.35, 4.85), e = 1 - tramo(s, -0.6, 0.1), l = lejania(s, aspecto); return [(30 + 34 * k + 14 * e) * l, (58 + 40 * k + 14 * e) * l]; };

/** La hora del relojito, como texto. Entre un paso y otro los minutos corren; de noche a la mañana, las horas. */
export function reloj(s: number): string {
    const horas: [number, number][] = [[0, 20 * 60], [0.9, 22 * 60 + 47], [2.36, 22 * 60 + 49], [2.98, 27 * 60 + 12], [3.3, 27 * 60 + 13], [3.96, 31 * 60 + 30], [4.36, 31 * 60 + 31], [5, 33 * 60]];
    const i = Math.max(1, horas.findIndex(([x]) => x >= s)), [a, b] = s >= 5 ? [horas.at(-2)!, horas.at(-1)!] : [horas[i - 1], horas[i]];
    const m = Math.round(a[1] + (b[1] - a[1]) * tope((s - a[0]) / (b[0] - a[0]))) % 1440;
    return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}
