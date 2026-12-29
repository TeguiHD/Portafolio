/**
 * ¿Este punto está dentro del área que SENAPRED pide evacuar por tsunami? Se calcula en el equipo, con el plano de la comuna: la ubicación
 * no viaja. Los planos se arman con scripts/emergencia/planos.py. No calcula caminos ni dice que un lugar no tenga peligro.
 */
export type PuntoOficial = [la: number, lo: number, comuna: string, nombre: string | null];
export type ComunaConPlano = [codigo: string, nombre: string, sur: number, oeste: number, norte: number, este: number, puntos: number];
export interface Indice { edicion: string; comunas: ComunaConPlano[]; puntos: PuntoOficial[] }
export interface Plano { c: string; n: string; anillos: string[]; /** Las vías de evacuación oficiales. No declaran hacia qué lado se sube. */ vias: string[] }
/** Puntos seguidos: latitud, longitud, latitud… */
export type Anillo = Float64Array;

/** El instructivo de SENAPRED pide dejar una franja de «a lo menos 100 o 200» metros: a menos de eso del borde se trata como adentro. */
export const FRANJA_M = 200;

/** Texto con diferencias (el formato de líneas de Google) a coordenadas. */
export function abreAnillo(s: string): Anillo {
    const r: number[] = []; let i = 0, la = 0, lo = 0;
    const lee = () => { let v = 0, salto = 0, b: number; do { b = s.charCodeAt(i++) - 63; v |= (b & 31) << salto; salto += 5; } while (b >= 32); return v & 1 ? ~(v >> 1) : v >> 1; };
    while (i < s.length) { la += lee(); lo += lee(); r.push(la / 1e5, lo / 1e5); }
    return Float64Array.from(r);
}

/** Regla par-impar sobre todos los anillos juntos: un hueco es otro anillo. */
export function adentro(anillos: readonly Anillo[], la: number, lo: number): boolean {
    let si = false;
    for (const a of anillos) for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) {
        const y = a[i]!, v = a[j]!;
        if (y > la !== v > la && lo < ((a[j + 1]! - a[i + 1]!) * (la - y)) / (v - y) + a[i + 1]!) si = !si;
    }
    return si;
}

const RAD = Math.PI / 180;
/** Metros por grado de latitud y de longitud en el elipsoide. Con una Tierra redonda, dos puntos casi a la misma distancia cambian de orden. */
const laM = (la: number) => 111_132.92 - 559.82 * Math.cos(2 * la * RAD);
const loM = (la: number) => 111_412.84 * Math.cos(la * RAD) - 93.5 * Math.cos(3 * la * RAD);

/** Metros hasta el borde más cercano. Plano local: a estas distancias la curva de la Tierra no se nota. */
export function alBorde(anillos: readonly Anillo[], la: number, lo: number): number {
    const kx = loM(la), ky = laM(la); let m = Infinity;
    for (const a of anillos) for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) {
        const ax = (a[j + 1]! - lo) * kx, ay = (a[j]! - la) * ky, dx = (a[i + 1]! - lo) * kx - ax, dy = (a[i]! - la) * ky - ay, l = dx * dx + dy * dy;
        const t = l ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l)) : 0, d = (ax + t * dx) ** 2 + (ay + t * dy) ** 2;
        if (d < m) m = d;
    }
    return Math.sqrt(m);
}

export const metros = (a: number, b: number, c: number, d: number): number => { const m = (a + c) / 2; return Math.hypot((c - a) * laM(m), (d - b) * loM(m)); };
const RUMBOS = ["norte", "noreste", "este", "sureste", "sur", "suroeste", "oeste", "noroeste"] as const;
export type Rumbo = (typeof RUMBOS)[number];
export const rumbo = (a: number, b: number, c: number, d: number): Rumbo => RUMBOS[Math.round(((Math.atan2((d - b) * Math.cos(((a + c) / 2) * RAD), c - a) / RAD + 360) % 360) / 45) % 8]!;

/** Las comunas cuyo plano puede tocar el círculo donde está la persona. Pueden ser dos: el límite entre comunas no detiene al mar. */
export function planosCerca(i: Indice, la: number, lo: number, radio: number): string[] {
    const y = radio / laM(la), x = radio / loM(la);
    return i.comunas.filter(([, , s, o, n, e]) => s !== null && la >= s - y && la <= n + y && lo >= o - x && lo <= e + x).map(([c]) => c);
}

export type Zona = { e: "adentro" | "borde"; m: number } | { e: "afuera"; m: number } | { e: "sin-plano" };
/** `radio`: el error de la ubicación. Si el círculo toca la franja, cuenta como borde. Sin ningún plano a menos de 5 km no se dice «afuera». */
export function zonaDe(anillos: readonly Anillo[], la: number, lo: number, radio = 0): Zona {
    if (!anillos.length) return { e: "sin-plano" };
    const m = alBorde(anillos, la, lo);
    return adentro(anillos, la, lo) ? { e: "adentro", m } : m <= FRANJA_M + radio ? { e: "borde", m } : m > LEJOS_M ? { e: "sin-plano" } : { e: "afuera", m };
}
export const LEJOS_M = 5000;

export interface Cerca { la: number; lo: number; nombre: string | null; m: number; hacia: Rumbo }
/** Los puntos de encuentro oficiales más cercanos en línea recta, de todo el país: el más próximo puede ser de la comuna vecina. */
export const puntosCerca = (i: Indice, la: number, lo: number, cuantos = 3): Cerca[] =>
    i.puntos.map(([a, b, , nombre]) => ({ la: a, lo: b, nombre, m: metros(la, lo, a, b), hacia: rumbo(la, lo, a, b) })).sort((p, q) => p.m - q.m).slice(0, cuantos);

/** Hacia arriba y redondo: «640 m», «1,4 km». */
export const diceDistancia = (m: number): string => (m < 950 ? `${Math.max(10, Math.ceil(m / 10) * 10)} m` : `${(Math.ceil(m / 100) / 10).toLocaleString("es-CL")} km`);
