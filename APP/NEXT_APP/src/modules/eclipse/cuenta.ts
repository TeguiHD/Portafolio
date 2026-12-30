/**
 * El eclipse de Sol del 6 de febrero de 2027 visto desde un punto cualquiera: a qué hora empieza, cuánto se tapa y hacia dónde mirar.
 *
 * Es el método de los elementos de Bessel: la sombra de la Luna se describe con unos pocos polinomios y con ellos cada lugar se resuelve
 * en el navegador, sin pedir nada. Los elementos salen de las efemérides DE440 del JPL (scripts/eclipse/elementos.py), con los radios del
 * Sol y de la Luna que usa la NASA en sus tablas. La Luna se toma lisa: por sus montes, el anillo puede partir unos segundos antes o después.
 */
const RAD = Math.PI / 180, HORA = 3_600_000;
const E = {
    x: [0.11168074, 0.46649597, -3.332e-5, -5.27e-6], y: [-0.27329576, 0.20318555, 1.0268e-4, -2.46e-6], d: [-15.54795268, 0.01238292, 3.59e-6],
    mu: [56.20440396, 15.00050921, 2.73e-6], l1: [0.57195254, -6.507e-5, -1.006e-5], l2: [0.02566659, -6.475e-5, -1.001e-5], tanF1: 0.0047427, tanF2: 0.004719,
};
/** Las 16:00 del tiempo de las efemérides, en hora del reloj: 69,184 segundos antes. */
const T0 = Date.UTC(2027, 1, 6, 16) - 69_184;
const poli = (c: number[], t: number) => c.reduceRight((s, k) => s * t + k, 0);

export interface Lugar { la: number; lo: number }
/** Cómo se ve en un instante. `luna`, `dx` y `dy` van en radios del Sol, con el punto más alto del cielo arriba y la derecha a la derecha. */
export interface Vista { /** Parte del disco tapada, de 0 a 1. */ tapado: number; /** Parte del diámetro tapada. */ magnitud: number; luna: number; dx: number; dy: number; /** Grados sobre el horizonte, con la refracción. */ altura: number; /** Grados desde el norte, hacia el este. */ azimut: number }
export interface Eclipse { empieza: number; maximo: number; termina: number; anillo: { desde: number; hasta: number } | null; /** Cuando sale o se pone el Sol a mitad del eclipse, si pasa. */ sale: number | null; pone: number | null; vista: Vista }

interface Sombra { u: number; v: number; m: number; L1: number; L2: number; H: number; d: number }
function sombra(p: { s: number; c: number; lo: number }, t: number): Sombra {
    const d = poli(E.d, t) * RAD, H = (poli(E.mu, t) + p.lo) * RAD, sd = Math.sin(d), cd = Math.cos(d), z = p.s * sd + p.c * Math.cos(H) * cd;
    const u = poli(E.x, t) - p.c * Math.sin(H), v = poli(E.y, t) - (p.s * cd - p.c * Math.cos(H) * sd);
    return { u, v, m: Math.hypot(u, v), L1: poli(E.l1, t) - z * E.tanF1, L2: poli(E.l2, t) - z * E.tanF2, H, d };
}
/** El punto en la Tierra, que es más ancha en el ecuador que de polo a polo. */
function punto({ la, lo }: Lugar) { const f = 1 - 1 / 298.257223563, u = Math.atan(f * Math.tan(la * RAD)); return { s: f * Math.sin(u), c: Math.cos(u), lo, la: la * RAD }; }

/** Parte del disco del Sol tapada por otro de radio `r` con el centro a `s` (en radios del Sol). */
export function tapa(s: number, r: number): number {
    if (s >= 1 + r) return 0;
    if (s <= Math.abs(1 - r)) return Math.min(1, r * r);
    const a = Math.acos((s * s + 1 - r * r) / (2 * s)), b = Math.acos((s * s + r * r - 1) / (2 * s * r));
    return (a - Math.sin(2 * a) / 2 + r * r * (b - Math.sin(2 * b) / 2)) / Math.PI;
}
function mirar(p: ReturnType<typeof punto>, t: number): Vista {
    const { u, v, m, L1, L2, H, d } = sombra(p, t), sol = (L1 + L2) / 2, luna = (L1 - L2) / 2 / sol, lejos = m / sol;
    const sa = Math.sin(p.la) * Math.sin(d) + Math.cos(p.la) * Math.cos(d) * Math.cos(H), alto = Math.asin(sa);
    const azimut = (Math.atan2(-Math.cos(d) * Math.sin(H), Math.sin(d) * Math.cos(p.la) - Math.cos(d) * Math.cos(H) * Math.sin(p.la)) / RAD + 360) % 360;
    // Del norte del cielo al punto más alto: el ángulo con que se ladea el disco en ese lugar y a esa hora.
    const giro = Math.atan2(Math.sin(H), Math.tan(p.la) * Math.cos(d) - Math.sin(d) * Math.cos(H)), donde = Math.atan2(u, v) - giro, g = alto / RAD;
    const refraccion = g > -1 ? 1.02 / Math.tan((g + 10.3 / (g + 5.11)) * RAD) / 60 : 0;
    return { tapado: tapa(lejos, luna), magnitud: Math.max(0, (L1 - m) / (L1 + L2)), luna, dx: -Math.sin(donde) * lejos, dy: -Math.cos(donde) * lejos, altura: g + Math.max(0, refraccion), azimut };
}
/** Dónde `f` cambia de signo entre `a` y `b`, a la milésima de segundo. */
function cruce(f: (t: number) => number, a: number, b: number): number { const s = Math.sign(f(a)); for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (Math.sign(f(m)) === s) a = m; else b = m; } return (a + b) / 2; }

export const vistaEn = (l: Lugar, ms: number): Vista => mirar(punto(l), (ms - T0) / HORA);
/** El eclipse entero en un lugar, o null si ahí no se ve: porque la sombra no llega o porque el Sol está bajo el horizonte. */
export function eclipse(l: Lugar): Eclipse | null {
    const p = punto(l); let t = 0, mejor = Infinity;
    for (let k = -3; k <= 3; k += 0.05) { const { m } = sombra(p, k); if (m < mejor) { mejor = m; t = k; } }
    // El máximo es cuando hay más diámetro tapado, no cuando pasa más cerca el eje: el Sol sigue subiendo y eso lo corre unos segundos.
    const grado = (k: number) => { const s = sombra(p, k); return (s.L1 - s.m) / (s.L1 + s.L2); }, tm = cruce((k) => grado(k + 1e-3) - grado(k - 1e-3), t - 0.1, t + 0.1), en = sombra(p, tm);
    if (en.m >= en.L1) return null;
    const borde = (k: number) => { const s = sombra(p, k); return s.m - s.L1; }, dentro = (k: number) => { const s = sombra(p, k); return s.m - Math.abs(s.L2); }, sol = (k: number) => mirar(p, k).altura + 0.27;
    const a = cruce(borde, tm - 2.5, tm), b = cruce(borde, tm, tm + 2.5), reloj = (k: number) => T0 + k * HORA;
    const alba = sol(a) < 0, ocaso = sol(b) < 0; if (alba && ocaso && sol(tm) < 0) return null;
    const sale = alba ? cruce(sol, a, b) : null, pone = ocaso ? cruce(sol, a, b) : null, visto = Math.max(sale ?? -9, Math.min(pone ?? 9, tm));
    return {
        empieza: reloj(a), maximo: reloj(visto), termina: reloj(b), sale: sale === null ? null : reloj(sale), pone: pone === null ? null : reloj(pone), vista: mirar(p, visto),
        anillo: en.m < Math.abs(en.L2) ? { desde: reloj(cruce(dentro, tm - 0.2, tm)), hasta: reloj(cruce(dentro, tm, tm + 0.2)) } : null,
    };
}

/** Los montes de la Luna corren el borde de la franja hasta 3 km (lo dice la NASA junto a su tabla): a esa distancia nadie puede asegurar el anillo. */
const BORDE = 3 / 111.2;
/** `true` si a 3 km de ahí, hacia el norte o hacia el sur, el anillo deja de verse o empieza a verse. */
export function enElBorde({ la, lo }: Lugar): boolean { const hay = (x: number) => !!eclipse({ la: x, lo })?.anillo, aqui = hay(la); return hay(la + BORDE) !== aqui || hay(la - BORDE) !== aqui; }

/** Kilómetros entre dos puntos por el círculo máximo. */
export function km(a: Lugar, b: Lugar): number { const s = Math.sin(((b.la - a.la) * RAD) / 2) ** 2 + Math.cos(a.la * RAD) * Math.cos(b.la * RAD) * Math.sin(((b.lo - a.lo) * RAD) / 2) ** 2; return 12742 * Math.asin(Math.min(1, Math.sqrt(s))); }
