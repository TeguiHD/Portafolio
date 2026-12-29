/**
 * La mesa a gusto de cada persona: el paño, la madera, el taco y las bolas. Son solo colores y dibujos: la física no cambia.
 * Se guarda en el equipo. Por enlace, cada quien ve la suya.
 */
type Lineal = readonly [number, number, number];
export interface Pano { id: string; nombre: string; /** Sin color: el de la temporada del sitio. */ color: string | null }
/** Los colores de la madera, el taco y los rombos van en luz lineal, como los usa el sombreador. */
export interface Madera { id: string; nombre: string; veta: readonly [Lineal, Lineal]; brillo: number; rombo: Lineal; muestra: readonly [string, string] }
/** `dibujo`: 0 mango con hilo, 1 puntas de otra madera, 2 fibra de carbono, 3 cinta en espiral. */
export interface Taco { id: string; nombre: string; vara: readonly [Lineal, Lineal]; mango: readonly [Lineal, Lineal]; anillo: Lineal; dibujo: 0 | 1 | 2 | 3; muestra: readonly [vara: string, mango: string, anillo: string] }
/** `tonos`: la blanca, del 1 al 7 y la 8. `fondo`: lo que rodea la franja de las rayadas. `estilo`: 0 lisas, 1 con vetas, 2 encendidas. */
export interface Bolas { id: string; nombre: string; tonos: readonly string[]; fondo: string; estilo: 0 | 1 | 2 }

export const PANOS: readonly Pano[] = [
    { id: "temporada", nombre: "El de la temporada", color: null },
    { id: "verde", nombre: "Verde de siempre", color: "#1c7a55" },
    { id: "azul", nombre: "Azul de torneo", color: "#1f66b0" },
    { id: "burdeo", nombre: "Burdeo", color: "#7a1c30" },
    { id: "grafito", nombre: "Grafito", color: "#434a55" },
    { id: "morado", nombre: "Morado", color: "#54358c" },
    { id: "arena", nombre: "Arena", color: "#a07c4c" },
];
export const MADERAS: readonly Madera[] = [
    { id: "nogal", nombre: "Nogal", veta: [[0.05, 0.017, 0.008], [0.125, 0.046, 0.019]], brillo: 0.5, rombo: [0.78, 0.74, 0.64], muestra: ["#3f2417", "#633c26"] },
    { id: "roble", nombre: "Roble", veta: [[0.19, 0.105, 0.044], [0.33, 0.2, 0.092]], brillo: 0.4, rombo: [0.04, 0.03, 0.025], muestra: ["#8a6440", "#b28a5c"] },
    { id: "caoba", nombre: "Caoba", veta: [[0.078, 0.011, 0.007], [0.18, 0.03, 0.016]], brillo: 0.6, rombo: [0.78, 0.74, 0.64], muestra: ["#4f1915", "#762c21"] },
    { id: "negra", nombre: "Negro piano", veta: [[0.006, 0.006, 0.007], [0.012, 0.012, 0.014]], brillo: 1, rombo: [0.78, 0.74, 0.64], muestra: ["#121316", "#26282d"] },
    { id: "blanca", nombre: "Blanco laca", veta: [[0.5, 0.49, 0.46], [0.56, 0.55, 0.52]], brillo: 0.7, rombo: [0.03, 0.03, 0.035], muestra: ["#d5d2c9", "#eeebe3"] },
];
const ARCE = [[0.62, 0.4, 0.2], [0.72, 0.5, 0.27]] as const;
export const TACOS: readonly Taco[] = [
    { id: "arce", nombre: "Arce con hilo negro", vara: ARCE, mango: [[0.02, 0.02, 0.02], [0.05, 0.05, 0.05]], anillo: [0.85, 0.52, 0.1], dibujo: 0, muestra: ["#d3aa7c", "#1d1d1f", "#dba23c"] },
    { id: "puntas", nombre: "Puntas de palo rosa", vara: ARCE, mango: [[0.1, 0.014, 0.012], [0.2, 0.035, 0.024]], anillo: [0.8, 0.78, 0.7], dibujo: 1, muestra: ["#d3aa7c", "#6d2521", "#e6e2d6"] },
    { id: "carbono", nombre: "Fibra de carbono", vara: [[0.018, 0.019, 0.022], [0.034, 0.036, 0.042]], mango: [[0.01, 0.011, 0.013], [0.05, 0.054, 0.062]], anillo: [0.02, 0.36, 0.72], dibujo: 2, muestra: ["#2b2d33", "#15161a", "#2f9fdc"] },
    { id: "copihue", nombre: "Copihue", vara: [[0.74, 0.7, 0.62], [0.82, 0.79, 0.72]], mango: [[0.5, 0.012, 0.05], [0.62, 0.02, 0.07]], anillo: [0.05, 0.22, 0.09], dibujo: 3, muestra: ["#e8e3d8", "#c22048", "#3f8250"] },
];
export const BOLAS: readonly Bolas[] = [
    { id: "clasicas", nombre: "Las de siempre", tonos: ["#f3efe2", "#f0b50c", "#1c4db0", "#cf2430", "#57308c", "#ee6c1c", "#12804e", "#7c1f26", "#17181d"], fondo: "#f3efe2", estilo: 0 },
    { id: "tele", nombre: "Como en la tele", tonos: ["#f6f4ec", "#f0b80e", "#1f63d6", "#dc2230", "#ee7bb0", "#f3761d", "#109a5c", "#a9713c", "#17181d"], fondo: "#f6f4ec", estilo: 0 },
    { id: "marmol", nombre: "Mármol", tonos: ["#efece4", "#d9a520", "#2a57a8", "#b32a35", "#6a4a98", "#d9702f", "#2b7d58", "#7d3138", "#1c1d22"], fondo: "#efece4", estilo: 1 },
    { id: "neon", nombre: "Encendidas, sobre negro", tonos: ["#f6f6f2", "#ffd60a", "#1c56ff", "#ff1f3d", "#8a34ff", "#ff7a00", "#00c45a", "#ff5fb0", "#0c0d10"], fondo: "#17181d", estilo: 2 },
];

export interface Gusto { pano: string; madera: string; taco: string; bolas: string }
export const PARTES = [
    { valor: "pano", nombre: "Paño", opciones: PANOS }, { valor: "madera", nombre: "Madera", opciones: MADERAS },
    { valor: "taco", nombre: "Taco", opciones: TACOS }, { valor: "bolas", nombre: "Bolas", opciones: BOLAS },
] as const satisfies readonly { valor: keyof Gusto; nombre: string; opciones: readonly { id: string; nombre: string }[] }[];
export type Parte = (typeof PARTES)[number]["valor"];
export const DE_FABRICA: Gusto = { pano: "temporada", madera: "nogal", taco: "arce", bolas: "clasicas" };

/** Lo guardado puede venir de otra versión o estar tocado: lo que no se reconoce vuelve a lo de fábrica, parte por parte. */
export function leerGusto(x: unknown): Gusto {
    const g = (x && typeof x === "object" ? x : {}) as Record<string, unknown>, r = { ...DE_FABRICA };
    for (const p of PARTES) if (p.opciones.some((o) => o.id === g[p.valor])) r[p.valor] = g[p.valor] as string;
    return r;
}
const de = <T extends { id: string }>(l: readonly T[], id: string): T => l.find((o) => o.id === id) ?? l[0];
export const vestir = (g: Gusto) => ({ pano: de(PANOS, g.pano), madera: de(MADERAS, g.madera), taco: de(TACOS, g.taco), bolas: de(BOLAS, g.bolas) });
export type Vestido = ReturnType<typeof vestir>;
/** Otra combinación: cada parte cambia sí o sí, para que siempre se note. */
export function alAzar(g: Gusto, azar: () => number): Gusto {
    const r = { ...g };
    for (const p of PARTES) { const otras = p.opciones.filter((o) => o.id !== g[p.valor]); r[p.valor] = otras[Math.floor(azar() * otras.length) % otras.length].id; }
    return r;
}
