/**
 * Dónde están el sol y las estrellas del sur a una hora y en un lugar, sin red ni tablas. Azimut desde el norte hacia el este; todo en grados.
 * El sol es la fórmula corta del Astronomical Almanac (0,01° hasta 2050). norte-logica.spec la compara con la de NOAA.
 */
const R = Math.PI / 180, sen = (g: number) => Math.sin(g * R), cos = (g: number) => Math.cos(g * R);
export interface Lugar { la: number; lo: number }
export interface EnElCielo { az: number; alt: number }
export const vuelta = (g: number) => ((g % 360) + 360) % 360;
/** De −180 a 180. */
export const gira = (g: number) => vuelta(g + 180) - 180;
const dias = (ms: number) => ms / 86_400_000 + 2_440_587.5 - 2_451_545;

function desdeAqui(ar: number, dec: number, { la, lo }: Lugar, d: number): EnElCielo {
    const h = 280.46061837 + 360.98564736629 * d + lo - ar;
    return { alt: Math.asin(sen(la) * sen(dec) + cos(la) * cos(dec) * cos(h)) / R, az: vuelta(Math.atan2(-cos(dec) * sen(h), sen(dec) * cos(la) - cos(dec) * cos(h) * sen(la)) / R) };
}
export function sol(ms: number, p: Lugar): EnElCielo {
    const d = dias(ms), g = 357.529 + 0.98560028 * d, l = 280.459 + 0.98564736 * d + 1.915 * sen(g) + 0.02 * sen(2 * g), e = 23.439 - 0.00000036 * d;
    return desdeAqui(Math.atan2(cos(e) * sen(l), cos(l)) / R, Math.asin(sen(e) * sen(l)) / R, p, d);
}

/** Ascensión recta y declinación en 2000, y qué tan brillante es (menos es más). Catálogo Hipparcos, comparadas una a una con la copia de d3-celestial (BSD). */
export const ESTRELLAS = {
    acrux: [186.6496, -63.0991, 0.8], mimosa: [191.9303, -59.6888, 1.3], gacrux: [187.7915, -57.1132, 1.6], imai: [183.7863, -58.7489, 2.8], ginan: [185.34, -60.4011, 3.6],
    rigil: [219.9021, -60.834, 0], hadar: [210.9559, -60.373, 0.6],
    avior: [125.6285, -59.5095, 1.9], aspidiske: [139.2725, -59.2752, 2.2], markeb: [140.5284, -55.0107, 2.5], alsephina: [131.1759, -54.7088, 2],
    canopus: [95.988, -52.6957, -0.6], achernar: [24.4285, -57.2368, 0.5],
} as const satisfies Record<string, readonly [number, number, number]>;
export type Estrella = keyof typeof ESTRELLAS;
/** El eje de la Tierra se corre unos 50 segundos de arco al año: en 27 años, un cuarto de grado. */
export function estrella(cual: Estrella, ms: number, p: Lugar): EnElCielo {
    const [ar, dec] = ESTRELLAS[cual], d = dias(ms), a = d / 365.25;
    return desdeAqui(ar + (a * (46.12 + 20.04 * sen(ar) * Math.tan(dec * R))) / 3600, dec + (a * 20.04 * cos(ar)) / 3600, p, d);
}

export type V = [number, number, number];
/** x hacia el este, y hacia el norte, z hacia arriba. */
export const hacia = ({ az, alt }: EnElCielo): V => [cos(alt) * sen(az), cos(alt) * cos(az), sen(alt)];
export const desde = ([x, y, z]: V): EnElCielo => ({ az: vuelta(Math.atan2(x, y) / R), alt: Math.asin(Math.max(-1, Math.min(1, z))) / R });
export const angulo = (a: EnElCielo, b: EnElCielo) => { const p = hacia(a), q = hacia(b); return Math.acos(Math.max(-1, Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2]))) / R; };
/** Sigue la línea que va de `a` a `b`, `veces` esa misma distancia más allá de `b`. */
export function alarga(a: EnElCielo, b: EnElCielo, veces: number): EnElCielo {
    const w = angulo(a, b) * R, t = 1 + veces, p = hacia(a), q = hacia(b), u = Math.sin((1 - t) * w) / Math.sin(w), v = Math.sin(t * w) / Math.sin(w);
    return desde([0, 1, 2].map((i) => u * p[i]! + v * q[i]!) as V);
}
/** «Cuatro veces y media»: con eso se llega al punto alrededor del cual gira el cielo del sur. */
export const VECES = 4.5;
export const surPorLaCruz = (ms: number, p: Lugar) => alarga(estrella("gacrux", ms, p), estrella("acrux", ms, p), VECES);

/** Los instantes en que el sol cruza `alt`, buscados entre `a` y `b`. */
function cruza(a: number, b: number, p: Lugar, alt: number): number {
    const s = sol(a, p).alt > alt; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (sol(m, p).alt > alt === s) a = m; else b = m; } return (a + b) / 2;
}
/** El mediodía del sol del día al que pertenece ese instante: cuando está más alto. */
export function mediodia(ms: number, { lo }: Lugar): number {
    const dia = 86_400_000, medio = Math.round((ms + (lo / 360) * dia) / dia - 0.5) * dia + dia / 2 - (lo / 360) * dia, d = dias(medio), g = 357.529 + 0.98560028 * d, q = 280.459 + 0.98564736 * d, l = q + 1.915 * sen(g) + 0.02 * sen(2 * g);
    return medio - (gira(q - Math.atan2(cos(23.439) * sen(l), cos(l)) / R) / 360) * dia;
}
/** Desde cuándo y hasta cuándo el sol está sobre `alt` ese día. Sin nada si no llega, como en un invierno polar. */
export function sobre(ms: number, p: Lugar, alt: number): [number, number] | null {
    const m = mediodia(ms, p), h = 43_200_000; return sol(m, p).alt <= alt ? null : [cruza(m - h, m, p, alt), cruza(m, m + h, p, alt)];
}

/** La punta de la sombra de un palo de un metro. Null con el sol bajo el horizonte. */
export function sombra(ms: number, p: Lugar): [number, number] | null {
    const s = sol(ms, p); if (s.alt < 1) return null; const l = 1 / Math.tan(s.alt * R); return [-l * sen(s.az), -l * cos(s.az)];
}
/** Con la primera piedra a la izquierda y la segunda a la derecha, hacia dónde se queda mirando: 0 sería el norte exacto. */
export const mirando = (uno: readonly [number, number], dos: readonly [number, number]) => gira(Math.atan2(dos[0] - uno[0], dos[1] - uno[1]) / R - 90);
/** Cuánto se desvía esa línea si una piedra queda corrida un centímetro. */
export const porUnCentimetro = (uno: readonly [number, number], dos: readonly [number, number]) => Math.atan(0.01 / Math.hypot(dos[0] - uno[0], dos[1] - uno[1])) / R;

/** Las capitales de cada región y dos lugares apartados. Con un grado de error en el lugar, el norte se corre menos de un grado casi todo el día. */
export const LUGARES: readonly (readonly [string, number, number])[] = [["Arica", -18.48, -70.33], ["Iquique", -20.22, -70.15], ["Antofagasta", -23.65, -70.4], ["Copiapó", -27.37, -70.33], ["La Serena", -29.9, -71.25], ["Valparaíso", -33.05, -71.62], ["Santiago", -33.45, -70.66], ["Rancagua", -34.17, -70.74], ["Talca", -35.43, -71.66], ["Chillán", -36.61, -72.1], ["Concepción", -36.83, -73.05], ["Temuco", -38.74, -72.6], ["Valdivia", -39.81, -73.24], ["Puerto Montt", -41.47, -72.94], ["Coyhaique", -45.57, -72.07], ["Punta Arenas", -53.16, -70.92], ["Puerto Williams", -54.93, -67.61], ["Rapa Nui", -27.15, -109.43]];
