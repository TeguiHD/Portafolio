/**
 * Todos los eclipses de sol y de luna de 2027 a 2075: cuáles se ven desde un lugar, a qué hora, cuánto se tapa y por dónde pasa la sombra.
 *
 * Es el método de los elementos de Bessel: cada eclipse cabe en unos pocos polinomios (eclipses.json) y con ellos cada punto de la Tierra se
 * resuelve aquí, sin pedir nada. Los arma scripts/eclipse/elementos.py con las efemérides DE440 del JPL, con los radios del Sol y de la Luna y el tamaño de la sombra de la Tierra
 * que usa la NASA en sus catálogos. La Luna se toma lisa y el suelo al nivel del mar.
 *
 * Las horas van en milisegundos del reloj (UTC), sin segundos intercalares nuevos. Cuánto habrá girado la Tierra a esa hora es una predicción (`dt`):
 * hacia 2075 puede correr la franja unos 8 km al este o al oeste. Con `girada` se ve cuánto cambia un lugar.
 */
import datos from "./datos/eclipses.json" with { type: "json" };

const RAD = Math.PI / 180, HORA = 3_600_000, GIRO = 15.0410686 / 3600;
/** Lo que el reloj va detrás del tiempo de las efemérides: 32,184 s más los 37 segundos intercalares que hay desde 2017. */
const RELOJ = 69_184;
/** El achatamiento de la Tierra, su radio en el ecuador en km, y el radio de la Luna en radios de la Tierra. */
const F = 1 - 1 / 298.257223563, E2 = 1 - F * F, RT = 6378.137, KL = 0.2725076;
/** Alto del centro del Sol cuando su borde de arriba asoma: 34 minutos de refracción y 16 de radio. Para la Luna el radio se suma aparte. */
const ASOMA = -34 / 60, RADIO_SOL = 16 / 60;

type Poli = readonly number[];
interface Comun { /** El día del máximo en UTC, «2027-02-06»: no se repite. */ clave: string; /** El instante del máximo para la Tierra entera. */ maximo: number; /** Delta T usado, en segundos. */ dt: number; x: Poli; y: Poli; d: Poli; m: Poli; p: Poli; u: Poli }
export interface DeSol extends Comun { de: "sol"; tipo: "total" | "anular" | "híbrido" | "parcial"; f: Poli }
export interface DeLuna extends Comun { de: "luna"; tipo: "total" | "parcial" | "penumbral"; r: Poli }
export type Eclipse = DeSol | DeLuna;
export interface Lugar { la: number; lo: number }
export type Punto = readonly [la: number, lo: number];

/** Cómo se ve el Sol en un instante. `luna`, `dx` y `dy` van en radios del Sol, con el punto más alto del cielo arriba y la derecha a la derecha. */
export interface VistaSol { /** Parte del disco tapada, de 0 a 1. */ tapado: number; /** Parte del diámetro tapada. */ magnitud: number; luna: number; dx: number; dy: number; /** Grados sobre el horizonte, con la refracción. */ altura: number; /** Grados desde el norte, hacia el este. */ azimut: number }
/** Cómo se ve la Luna. `umbra`, `penumbra`, `dx` y `dy` (el centro de la sombra) van en radios de la Luna. `tapado` y `magnitud` son de la umbra. */
export interface VistaLuna { tapado: number; magnitud: number; penumbral: number; umbra: number; penumbra: number; dx: number; dy: number; altura: number; azimut: number }
interface Visto {
    /** Primer y último contacto, y el máximo, aunque el astro esté bajo el horizonte. */ empieza: number; maximo: number; termina: number;
    /** Cuando el astro sale o se pone a mitad del eclipse. Si están los dos y `pone` va antes, hay un rato sin verlo en medio. */ sale: number | null; pone: number | null;
    /** El instante en que se ve más, con el astro sobre el horizonte. */ mejor: number;
}
export interface SolVisto extends Visto { de: "sol"; /** Lo mejor que se ve desde ahí. */ clase: "total" | "anular" | "parcial"; /** Segundo y tercer contacto, si algo de eso se ve. */ centro: { desde: number; hasta: number } | null; vista: VistaSol }
export interface Fase { fase: "penumbral" | "parcial" | "total"; desde: number; hasta: number; ve: "entera" | "parte" | "nada" }
export interface LunaVista extends Visto { de: "luna"; clase: "total" | "parcial" | "penumbral"; fases: Fase[]; vista: VistaLuna }

const SOL = { T: "total", A: "anular", H: "híbrido", P: "parcial" } as const, LUNA = { T: "total", P: "parcial", N: "penumbral" } as const;
const comun = (e: { t: number }) => { const maximo = e.t * 1000 - RELOJ; return { maximo, clave: new Date(maximo).toISOString().slice(0, 10) }; };
export const ECLIPSES: readonly Eclipse[] = [
    ...datos.sol.map((e): DeSol => ({ ...e, ...comun(e), de: "sol", tipo: SOL[e.k as keyof typeof SOL] })),
    ...datos.luna.map((e): DeLuna => ({ ...e, ...comun(e), de: "luna", tipo: LUNA[e.k as keyof typeof LUNA] })),
].sort((a, b) => a.maximo - b.maximo);

const poli = (c: Poli, t: number) => { let s = 0; for (let i = c.length - 1; i >= 0; i--) s = s * t + c[i]!; return s; };
const deriva = (c: Poli, t: number) => { let s = 0; for (let i = c.length - 1; i > 0; i--) s = s * t + i * c[i]!; return s; };
const horas = (e: Eclipse, ms: number) => (ms - e.maximo) / HORA, reloj = (e: Eclipse, t: number) => e.maximo + t * HORA;
/** El mismo eclipse si la Tierra girara con otro delta T. */
export const girada = <T extends Eclipse>(e: T, dt: number): T => ({ ...e, dt, m: [e.m[0]! - (dt - e.dt) * GIRO, ...e.m.slice(1)] });
/** Dónde `f` cambia de signo entre `a` y `b`, a la milésima de segundo. */
function cruce(f: (t: number) => number, a: number, b: number): number { const s = f(a) > 0; for (let i = 0; i < 32; i++) { const m = (a + b) / 2; if (f(m) > 0 === s) a = m; else b = m; } return (a + b) / 2; }

/** El punto en la Tierra, que es más ancha en el ecuador que de polo a polo. */
interface Suelo { s: number; c: number; lo: number; la: number }
function suelo({ la, lo }: Lugar): Suelo { const u = Math.atan(F * Math.tan(la * RAD)); return { s: F * Math.sin(u), c: Math.cos(u), lo, la: la * RAD }; }

/** Parte de un disco de radio 1 tapada por otro de radio `r` con el centro a `s`. */
export function tapa(s: number, r: number): number {
    if (s >= 1 + r) return 0;
    if (s <= Math.abs(1 - r)) return Math.min(1, r * r);
    const a = Math.acos((s * s + 1 - r * r) / (2 * s)), b = Math.acos((s * s + r * r - 1) / (2 * s * r));
    return (a - Math.sin(2 * a) / 2 + r * r * (b - Math.sin(2 * b) / 2)) / Math.PI;
}

interface Sombra { u: number; v: number; m: number; L1: number; L2: number; H: number; d: number }
function sombra(e: DeSol, p: Suelo, t: number): Sombra {
    const d = poli(e.d, t) * RAD, H = (poli(e.m, t) + p.lo) * RAD, sd = Math.sin(d), cd = Math.cos(d), ch = Math.cos(H), z = p.s * sd + p.c * ch * cd;
    const u = poli(e.x, t) - p.c * Math.sin(H), v = poli(e.y, t) - (p.s * cd - p.c * ch * sd);
    return { u, v, m: Math.sqrt(u * u + v * v), L1: poli(e.p, t) - z * e.f[0]!, L2: poli(e.u, t) - z * e.f[1]!, H, d };
}
/** Hacia dónde queda el astro desde ese punto: ángulo horario y declinación, y a qué altura de su centro asoma el borde. La Luna está tan cerca que cada lugar la ve corrida. */
function astro(e: Eclipse, p: Suelo, t: number): { H: number; d: number; asoma: number } {
    const d = poli(e.d, t) * RAD, H = (poli(e.m, t) + p.lo) * RAD; if (e.de === "sol") return { H, d, asoma: ASOMA - RADIO_SOL };
    const r = poli(e.r, t), a = r * Math.cos(d) * Math.cos(H) - p.c, b = r * Math.cos(d) * Math.sin(H), c = r * Math.sin(d) - p.s, q = Math.hypot(a, b);
    return { H: Math.atan2(b, a), d: Math.atan2(c, q), asoma: ASOMA - KL / Math.hypot(q, c) / RAD };
}
const alto = (p: Suelo, H: number, d: number) => Math.asin(Math.sin(p.la) * Math.sin(d) + Math.cos(p.la) * Math.cos(d) * Math.cos(H)) / RAD;
const sobre = (e: Eclipse, p: Suelo, t: number) => { const { H, d, asoma } = astro(e, p, t); return alto(p, H, d) - asoma; };
/** Altura con refracción, azimut, y dónde cae en el cielo de ese lugar algo que está `este` y `norte` del astro. */
function cielo(p: Suelo, H: number, d: number, este: number, norte: number) {
    const g = alto(p, H, d), refraccion = g > -1 ? 1.02 / Math.tan((g + 10.3 / (g + 5.11)) * RAD) / 60 : 0;
    // Del norte del cielo al punto más alto: el ángulo con que se ladea el disco en ese lugar y a esa hora.
    const giro = Math.atan2(Math.sin(H), Math.tan(p.la) * Math.cos(d) - Math.sin(d) * Math.cos(H)), donde = Math.atan2(este, norte) - giro, lejos = Math.hypot(este, norte);
    return { dx: -Math.sin(donde) * lejos, dy: -Math.cos(donde) * lejos, altura: g + Math.max(0, refraccion), azimut: (Math.atan2(-Math.cos(d) * Math.sin(H), Math.sin(d) * Math.cos(p.la) - Math.cos(d) * Math.cos(H) * Math.sin(p.la)) / RAD + 360) % 360 };
}
function mirarSol(e: DeSol, p: Suelo, t: number): VistaSol {
    const { u, v, m, L1, L2, H, d } = sombra(e, p, t), sol = (L1 + L2) / 2, luna = (L1 - L2) / 2 / sol;
    return { tapado: tapa(m / sol, luna), magnitud: Math.max(0, m < Math.abs(L2) ? luna : (L1 - m) / (L1 + L2)), luna, ...cielo(p, H, d, u / sol, v / sol) };
}
function mirarLuna(e: DeLuna, p: Suelo, t: number): VistaLuna {
    const x = poli(e.x, t), y = poli(e.y, t), m = Math.hypot(x, y), umbra = poli(e.u, t), penumbra = poli(e.p, t), { H, d } = astro(e, p, t);
    return { tapado: tapa(m, umbra), magnitud: Math.max(0, (umbra + 1 - m) / 2), penumbral: Math.max(0, (penumbra + 1 - m) / 2), umbra, penumbra, ...cielo(p, H, d, -x, -y) };
}
export function vistaEn(e: DeSol, l: Lugar, ms: number): VistaSol;
export function vistaEn(e: DeLuna, l: Lugar, ms: number): VistaLuna;
export function vistaEn(e: Eclipse, l: Lugar, ms: number): VistaSol | VistaLuna { return e.de === "sol" ? mirarSol(e, suelo(l), horas(e, ms)) : mirarLuna(e, suelo(l), horas(e, ms)); }

/** Si el astro sale o se pone entre `a` y `b`. Entre un paso por el meridiano y el siguiente solo sube o solo baja, así que basta mirar las puntas. */
function horizonte(e: Eclipse, p: Suelo, a: number, b: number): { sale: number | null; pone: number | null; nunca: boolean } {
    const f = (t: number) => sobre(e, p, t), h0 = poli(e.m, a) + p.lo, h1 = poli(e.m, b) + p.lo, t = [a]; let sale: number | null = null, pone: number | null = null;
    for (let g = Math.ceil(h0 / 180) * 180; g < h1; g += 180) t.push(a + ((g - h0) / (h1 - h0)) * (b - a));
    t.push(b); const s = t.map((k) => f(k) > 0);
    for (let i = 1; i < t.length; i++) if (s[i] !== s[i - 1]) { const c = cruce(f, t[i - 1]!, t[i]!); if (s[i]) sale = c; else pone = c; }
    return { sale, pone, nunca: !s.some(Boolean) };
}
/** El eclipse entero en un lugar, o null si ahí no se ve: porque la sombra no llega o porque el astro está bajo el horizonte. */
export function enLugar(e: DeSol, l: Lugar): SolVisto | null;
export function enLugar(e: DeLuna, l: Lugar): LunaVista | null;
export function enLugar(e: Eclipse, l: Lugar): SolVisto | LunaVista | null;
export function enLugar(e: Eclipse, l: Lugar): SolVisto | LunaVista | null { return e.de === "sol" ? solEn(e, suelo(l)) : lunaEn(e, suelo(l)); }

function solEn(e: DeSol, p: Suelo): SolVisto | null {
    let t = 0, menor = Infinity;
    for (let k = -3.2; k <= 3.2; k += 0.1) { const { m } = sombra(e, p, k); if (m < menor) { menor = m; t = k; } }
    if (menor > 0.75) return null;
    // El máximo es cuando hay más diámetro tapado, no cuando pasa más cerca el eje: el Sol sigue subiendo o bajando y eso lo corre unos segundos.
    const grado = (k: number) => { const s = sombra(e, p, k); return (s.L1 - s.m) / (s.L1 + s.L2); }, tm = cruce((k) => grado(k + 1e-3) - grado(k - 1e-3), t - 0.2, t + 0.2), en = sombra(e, p, tm);
    if (en.m >= en.L1) return null;
    const borde = (k: number) => { const s = sombra(e, p, k); return s.m - s.L1; }, dentro = (k: number) => { const s = sombra(e, p, k); return s.m - Math.abs(s.L2); };
    const a = cruce(borde, tm - 2.5, tm), b = cruce(borde, tm, tm + 2.5), { sale, pone, nunca } = horizonte(e, p, a, b); if (nunca) return null;
    const mejor = sobre(e, p, tm) > 0 ? tm : [sale, pone].reduce<number>((x, k) => (k !== null && (Number.isNaN(x) || grado(k) > grado(x)) ? k : x), NaN);
    const s = sombra(e, p, mejor), clase = s.m >= Math.abs(s.L2) ? "parcial" : s.L2 < 0 ? "total" : "anular", ms = (k: number | null) => (k === null ? null : reloj(e, k));
    return {
        de: "sol", clase, empieza: reloj(e, a), maximo: reloj(e, tm), termina: reloj(e, b), sale: ms(sale), pone: ms(pone), mejor: reloj(e, mejor), vista: mirarSol(e, p, mejor),
        centro: clase === "parcial" ? null : { desde: reloj(e, cruce(dentro, tm - 0.2, tm)), hasta: reloj(e, cruce(dentro, tm, tm + 0.2)) },
    };
}

/** Las fases de un eclipse de luna: son a la misma hora en toda la Tierra. */
function fasesDe(e: DeLuna): { fase: Fase["fase"]; desde: number; hasta: number }[] {
    const m = (t: number) => Math.hypot(poli(e.x, t), poli(e.y, t)), sale: { fase: Fase["fase"]; desde: number; hasta: number }[] = [];
    for (const [fase, f] of [["penumbral", (t: number) => m(t) - poli(e.p, t) - 1], ["parcial", (t: number) => m(t) - poli(e.u, t) - 1], ["total", (t: number) => m(t) - poli(e.u, t) + 1]] as const)
        if (f(0) < 0) sale.push({ fase, desde: cruce(f, -3.4, 0), hasta: cruce(f, 0, 3.4) });
    return sale;
}
function lunaEn(e: DeLuna, p: Suelo): LunaVista | null {
    const f = fasesDe(e), a = f[0]!.desde, b = f[0]!.hasta, { sale, pone, nunca } = horizonte(e, p, a, b); if (nunca) return null;
    const cerca = (t: number) => -Math.hypot(poli(e.x, t), poli(e.y, t)), mejor = sobre(e, p, 0) > 0 ? 0 : [sale, pone].reduce<number>((x, k) => (k !== null && (Number.isNaN(x) || cerca(k) > cerca(x)) ? k : x), NaN);
    const parte = (d: number, h: number) => [sale, pone].some((k) => k !== null && k > d && k < h), ms = (k: number | null) => (k === null ? null : reloj(e, k));
    const fases = f.map(({ fase, desde, hasta }): Fase => ({ fase, desde: reloj(e, desde), hasta: reloj(e, hasta), ve: parte(desde, hasta) ? "parte" : sobre(e, p, (desde + hasta) / 2) > 0 ? "entera" : "nada" }));
    return { de: "luna", clase: fases.filter((x) => x.ve !== "nada").pop()!.fase, empieza: reloj(e, a), maximo: e.maximo, termina: reloj(e, b), sale: ms(sale), pone: ms(pone), mejor: reloj(e, mejor), fases, vista: mirarLuna(e, p, mejor) };
}

export interface Proximo { eclipse: Eclipse; visto: SolVisto | LunaVista }
/** Los próximos `cuantos` que se ven desde ahí, contando uno que ya partió y no termina. Con `sirve` se dejan fuera, por ejemplo, los penumbrales, que casi no se notan. */
export function proximos(l: Lugar, desde: number, cuantos: number, sirve: (x: Proximo) => boolean = () => true): Proximo[] {
    const sale: Proximo[] = [];
    for (const eclipse of ECLIPSES) {
        if (sale.length >= cuantos) break; if (eclipse.maximo < desde - 4 * HORA) continue;
        const visto = enLugar(eclipse, l); if (!visto) continue;
        const { sale: s, pone, termina } = visto, fin = pone !== null && (s === null || s < pone) ? pone : termina;
        if (fin > desde && sirve({ eclipse, visto })) sale.push({ eclipse, visto });
    }
    return sale;
}

/* ───────── La sombra en el mapa ───────── */

/** Lo que hace falta para pasar del plano de la sombra al suelo en un instante, con la Tierra achatada. */
interface Plano { x: number; y: number; r1: number; r2: number; s1: number; c1: number; sc: number; cc: number; mu: number; p: number; u: number; f1: number; f2: number }
function plano(e: DeSol, t: number): Plano {
    const d = poli(e.d, t) * RAD, sd = Math.sin(d), cd = Math.cos(d), r1 = Math.sqrt(1 - E2 * cd * cd), r2 = Math.sqrt(1 - E2 * sd * sd), s1 = sd / r1, c1 = (F * cd) / r1, s2 = (F * sd) / r2, c2 = cd / r2;
    return { x: poli(e.x, t), y: poli(e.y, t), r1, r2, s1, c1, sc: s1 * c2 - c1 * s2, cc: c1 * c2 + s1 * s2, mu: poli(e.m, t), p: poli(e.p, t), u: poli(e.u, t), f1: e.f[0]!, f2: e.f[1]! };
}
/** Un punto del plano, con `h` = y achatada. `q` dice si cae dentro de la Tierra; fuera, `z` es la del borde. */
interface Cae { x: number; h: number; q: number; z: number }
function cae(g: Plano, x: number, y: number): Cae { const h = y / g.r1, q = 1 - x * x - h * h; return { x, h, q, z: g.r2 * (Math.sqrt(Math.max(0, q)) * g.cc - h * g.sc) }; }
function aSuelo(g: Plano, { x, h, q }: Cae): Punto {
    const z = Math.sqrt(Math.max(0, q)), a = h * g.c1 + z * g.s1, b = z * g.c1 - h * g.s1;
    return [Math.atan2(a, F * Math.hypot(x, b)) / RAD, vuelta(Math.atan2(x, b) / RAD - g.mu)];
}
const vuelta = (lo: number) => ((((lo + 180) % 360) + 360) % 360) - 180;
/** Un contorno de la sombra: su radio según la altura `z` del suelo sobre el plano. */
type Radio = (z: number) => number;
/** El punto del contorno que queda hacia `Q` desde el eje (0 es el norte, y crece al este). */
function orilla(g: Plano, radio: Radio, Q: number): Cae { const s = Math.sin(Q), c = Math.cos(Q); let k = cae(g, g.x, g.y); for (let i = 0; i < 6; i++) { const r = radio(k.z); k = cae(g, g.x + r * s, g.y + r * c); } return k; }
const LADO = Math.PI, enElBorde = (th: number): Cae => ({ x: Math.sin(th), h: Math.cos(th), q: 0, z: 0 });
const cerca = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Los puntos de una curva, más seguidos donde el mapa la estira. */
function traza(f: (k: number) => Punto, a: number, b: number, n: number, paso: number): Punto[] {
    const sale: Punto[] = [], entre = (ka: number, pa: Punto, kb: number, pb: Punto, hondo: number) => {
        if (hondo && Math.max(Math.abs(pb[0] - pa[0]), Math.abs(vuelta(pb[1] - pa[1]))) > paso) { const k = (ka + kb) / 2, m = f(k); entre(ka, pa, k, m, hondo - 1); entre(k, m, kb, pb, hondo - 1); } else sale.push(pb);
    };
    let k0 = a, p0 = f(a); sale.push(p0);
    for (let i = 1; i <= n; i++) { const k = a + ((b - a) * i) / n, p = f(k); entre(k0, p0, k, p, 6); k0 = k; p0 = p; }
    return sale;
}
/** Lo que cubre la sombra hasta `radio`, sobre la parte de la Tierra donde es de día: un pedazo del contorno y, si se sale, el borde entre el día y la noche. */
function mancha(g: Plano, radio: Radio, n: number, paso: number): Punto[] | null {
    const Q0 = Math.atan2(-g.x, -g.y), dentro = (k: number) => orilla(g, radio, Q0 + k).q, punto = (k: number) => aSuelo(g, orilla(g, radio, Q0 + k));
    if (dentro(0) <= 0) return null;
    if (dentro(LADO) > 0) return traza(punto, -LADO, LADO, n, paso).slice(1);
    const a = cruce(dentro, 0, LADO), b = cruce(dentro, 0, -LADO), th = Math.atan2(g.x, g.y / g.r1), angulo = (k: number) => { const o = orilla(g, radio, Q0 + k); return cerca(Math.atan2(o.x, o.h) - th); };
    return [...traza(punto, b, a, n, paso), ...traza((k) => aSuelo(g, enElBorde(th + k)), angulo(a), angulo(b), n >> 1, paso).slice(1, -1)];
}
/** El polo que queda dentro de lo que cubre `radio`, si hay uno. */
function polo(g: Plano, radio: Radio): 1 | -1 | 0 { for (const s of [1, -1] as const) { const h = s * g.c1, z = s * g.s1; if (z < 0) continue; const k: Cae = { x: 0, h, q: z * z, z: g.r2 * (z * g.cc - h * g.sc) }; if (Math.hypot(g.x, g.y - h * g.r1) <= radio(k.z)) return s; } return 0; }

/** Deja un contorno listo para un mapa plano de -180 a 180: si da la vuelta al polo lo cierra por el borde del mapa, y si pasa el antimeridiano lo parte. */
function aMapa(l: readonly Punto[], elPolo: () => 1 | -1 | 0): Punto[][] {
    if (l.length < 3) return [];
    let lo = l[0]![1]; const a: [number, number][] = l.map(([la, x]) => { lo += vuelta(x - lo); return [la, lo]; }), fin = lo + vuelta(l[0]![1] - lo);
    if (Math.abs(fin - a[0]![1]) > 180) { const s = elPolo() || (a.reduce((k, x) => k + x[0], 0) > 0 ? 1 : -1); a.push([a[0]![0], fin], [90 * s, fin], [90 * s, a[0]![1]]); }
    const los = a.map((x) => x[1]), min = Math.min(...los), max = Math.max(...los), sale: Punto[][] = [];
    for (let k = Math.floor((min + 180) / 360); k <= Math.floor((max + 180) / 360); k++) {
        let r = a.map(([la, x]): Punto => [la, x - 360 * k]);
        for (const s of [1, -1]) { const q: Punto[] = []; r.forEach((p, i) => { const o = r[(i || r.length) - 1]!, da = 180 + s * o[1], db = 180 + s * p[1]; if (da < 0 !== db < 0) q.push([o[0] + ((p[0] - o[0]) * da) / (da - db), -180 * s]); if (db >= 0) q.push(p); }); r = q; }
        if (r.length > 2) sale.push(r);
    }
    return sale;
}
/** Parte una línea donde cruza el antimeridiano. */
function enLineas(l: readonly Punto[]): Punto[][] {
    const sale: Punto[][] = []; let va: Punto[] = [];
    l.forEach((p, i) => {
        const o = l[i - 1];
        if (o && Math.abs(p[1] - o[1]) > 180) { const s = o[1] > 0 ? 1 : -1, largo = 360 - Math.abs(p[1] - o[1]), la = o[0] + ((p[0] - o[0]) * (180 - Math.abs(o[1]))) / (largo || 1); va.push([la, 180 * s]); sale.push(va); va = [[la, -180 * s]]; }
        va.push(p);
    });
    return va.length > 1 ? [...sale, va] : sale;
}

/** A qué distancia del centro del Sol, en radios suyos, una luna de radio `r` tapa la parte `v`. */
const aCuanto = (v: number, r: number) => { let a = Math.abs(1 - r), b = 1 + r; for (let i = 0; i < 32; i++) { const m = (a + b) / 2; if (tapa(m, r) > v) a = m; else b = m; } return a; };
/** El radio en el plano donde se tapa la parte `v` del Sol. Cambia casi derecho con la altura del suelo: bastan dos puntos. */
function radioDe(g: Plano, v: number): Radio {
    const en = (z: number) => { const L1 = g.p - z * g.f1, L2 = g.u - z * g.f2; return v ? (aCuanto(v, (L1 - L2) / (L1 + L2)) * (L1 + L2)) / 2 : L1; }, a = en(0), b = en(1) - a;
    return (z) => a + b * z;
}
const radioUmbra = (g: Plano): Radio => (z) => Math.abs(g.u - z * g.f2);

export interface EnElMapa {
    /** Dónde cae el eje de la sombra, si toca la Tierra. */ centro: Lugar | null;
    /** Lo que hay en el centro: sombra entera (total) o anillo. */ clase: "total" | "anular" | null;
    /** La sombra entera o la del anillo, en uno o más pedazos cerrados. */ umbra: Punto[][];
    /** Donde se tapa al menos el 0, 25, 50 y 75 % del Sol. */ penumbra: { tapado: number; trozos: Punto[][] }[];
}
export const NIVELES = [0, 25, 50, 75] as const;
/** La sombra sobre la Tierra en un instante, en pedazos listos para un mapa plano de -180 a 180. Donde es de noche no se dibuja. Null si no toca la Tierra. */
export function sombraEn(e: DeSol, ms: number, niveles: readonly number[] = NIVELES): EnElMapa | null {
    const t = horas(e, ms); if (Math.abs(t) > 3.4) return null;
    const g = plano(e, t), radio = radioUmbra(g), eje = cae(g, g.x, g.y), pedazos = (r: Radio, n: number, paso: number) => { const l = mancha(g, r, n, paso); return l ? aMapa(l, () => polo(g, r)) : []; };
    const penumbra = niveles.map((tapado) => ({ tapado, trozos: pedazos(radioDe(g, tapado / 100), 96, 5) })), umbra = pedazos(radio, 48, 1); if (!umbra.length && !penumbra.some((x) => x.trozos.length)) return null;
    const c = eje.q > 0 ? aSuelo(g, eje) : null;
    return { centro: c && { la: c[0], lo: c[1] }, clase: umbra.length ? (g.u - eje.z * g.f2 < 0 ? "total" : "anular") : null, umbra, penumbra };
}
/** Desde dónde se ve la Luna en un instante: el punto donde está justo arriba y la mitad de la Tierra que la tiene sobre el horizonte. */
export function lunaSobre(e: DeLuna, ms: number): { cenit: Lugar; trozos: Punto[][] } {
    const t = horas(e, ms), d = poli(e.d, t), lo = vuelta(-poli(e.m, t)), r = poli(e.r, t), lejos = (90 - (Math.asin(1 / r) - KL / r) / RAD - ASOMA) * RAD, sd = Math.sin(d * RAD), cd = Math.cos(d * RAD), sl = Math.sin(lejos), cl = Math.cos(lejos);
    const punto = (k: number): Punto => { const s = sd * cl + cd * sl * Math.cos(k); return [Math.asin(s) / RAD, vuelta(lo + Math.atan2(Math.sin(k) * sl * cd, cl - sd * s) / RAD)]; };
    return { cenit: { la: d, lo }, trozos: aMapa(traza(punto, -LADO, LADO, 120, 5).slice(1), () => (d > 0 ? 1 : -1)) };
}

export interface Paso { ms: number; la: number; lo: number; /** Ancho de la franja ahí, en km. */ ancho: number; /** Cuánto dura, en ms. */ dura: number; /** Alto del Sol en grados. */ altura: number; clase: "total" | "anular" }
export interface Ruta { /** La línea central, de oeste a este del recorrido. */ pasos: Paso[]; /** Las tres líneas, ya partidas en el antimeridiano. Un borde que cae fuera de la Tierra va vacío. */ centro: Punto[][]; norte: Punto[][]; sur: Punto[][]; /** La franja cerrada, para pintarla. */ franja: Punto[][] }
/** El borde de la franja en `t`: el punto de la orilla de la sombra que pasa rozando el suelo, ni entra ni sale. `lado` 1 es la izquierda del recorrido (el norte), -1 la derecha. Con `raso`, como si el Sol estuviera justo en el horizonte. */
function rozando(e: DeSol, t: number, lado: 1 | -1, raso = false): { g: Plano; k: Cae } {
    const g = plano(e, t); if (raso) g.cc = 0;
    const radio = radioUmbra(g), d = poli(e.d, t) * RAD, sd = Math.sin(d), cd = Math.cos(d), mu = deriva(e.m, t) * RAD, dd = deriva(e.d, t) * RAD, dx = deriva(e.x, t), dy = deriva(e.y, t), du = deriva(e.u, t);
    /** Lo rápido que la orilla deja atrás al suelo hacia `Q`: positivo si el suelo está entrando a la sombra. */
    const f = (Q: number) => { const k = orilla(g, radio, Q), y = k.h * g.r1, a = dx - mu * (k.z * cd - y * sd), b = dy - (mu * k.x * sd - k.z * dd); return Math.sin(Q) * a + Math.cos(Q) * b + Math.sign(g.u - k.z * g.f2) * (du - g.f2 * (y * dd - mu * k.x * cd)); };
    // Hacia adelante del recorrido siempre entra y hacia atrás siempre sale: el roce está en medio.
    const z = cae(g, g.x, g.y).z, adelante = Math.atan2(dx - mu * (z * cd - g.y * sd), dy - mu * g.x * sd);
    return { g, k: orilla(g, radio, cruce(f, adelante, adelante - lado * LADO)) };
}
/** Desde y hasta cuándo `f` es positiva entre `ini` y `fin`, si lo es por un rato. */
function rato(f: (t: number) => number, ini = -3.2, fin = 3.2, n = 384): [number, number] | null {
    const s = (fin - ini) / n; let a = NaN, b = NaN; for (let i = 0; i <= n; i++) { const t = ini + i * s; if (f(t) > 0) { if (Number.isNaN(a)) a = t; b = t; } }
    return Number.isNaN(a) ? null : [a > ini ? cruce(f, a - s, a) : a, b < fin - s / 2 ? cruce(f, b, b + s) : b];
}
/** `n` instantes, más seguidos en las puntas, donde la sombra corre más rápido. */
const instantes = ([a, b]: [number, number], n: number) => Array.from({ length: n + 1 }, (_, i) => (a + b) / 2 - ((b - a) / 2) * Math.cos((Math.PI * i) / n) * (1 - 1e-9));
/** Un punto de la línea central: dónde cae el eje de la sombra a las `t` horas del máximo, qué ancho tiene ahí la franja y cuánto dura. */
function paso(e: DeSol, t: number): Paso | null {
    const g = plano(e, t), k = cae(g, g.x, g.y); if (k.q <= 0) return null;
    const [la, lo] = aSuelo(g, k), p = suelo({ la, lo }), d = poli(e.d, t) * RAD, sd = Math.sin(d), y = k.h * g.r1, L2 = g.u - k.z * g.f2, mu = deriva(e.m, t) * RAD;
    const a = deriva(e.x, t) - mu * (k.z * Math.cos(d) - y * sd), b = deriva(e.y, t) - mu * k.x * sd + k.z * deriva(e.d, t) * RAD, corre = (k.x * a + y * b) / Math.hypot(a, b), dentro = (q: number) => { const s = sombra(e, p, q); return s.m - Math.abs(s.L2); };
    return { ms: reloj(e, t), la, lo, ancho: (2 * RT * Math.abs(L2)) / Math.hypot(k.z, corre), dura: (cruce(dentro, t, t + 0.2) - cruce(dentro, t, t - 0.2)) * HORA, altura: alto(p, (g.mu + lo) * RAD, d), clase: L2 < 0 ? "total" : "anular" };
}
/** El centro de la franja en un instante, o null si a esa hora el eje no toca la Tierra. */
export const pasoEn = (e: DeSol, ms: number): Paso | null => paso(e, horas(e, ms));
/** Por dónde pasa la franja de sombra entera o de anillo. Null en los parciales. */
export function ruta(e: DeSol, n = 160): Ruta | null {
    if (e.tipo === "parcial") return null;
    const toca = rato((t) => { const g = plano(e, t); return orilla(g, radioUmbra(g), Math.atan2(-g.x, -g.y)).q; }); if (!toca) return null;
    const va = rato((t) => { const g = plano(e, t); return cae(g, g.x, g.y).q; }), pasos = va ? instantes(va, n).flatMap((t) => paso(e, t) ?? []) : [];
    // Cerca de la salida y la puesta del Sol el borde dobla tan rápido que una misma hora le toca a dos puntos: la punta se busca aparte.
    const borde = (lado: 1 | -1): Punto[] => {
        const en = (raso: boolean) => (t: number) => { const { g, k } = rozando(e, t, lado, raso); return aSuelo(g, k); }, hay = (raso: boolean) => rato((t) => rozando(e, t, lado, raso).k.q, ...toca, 80), punta = hay(true), r = hay(false);
        return punta ? [en(true)(punta[0]), ...(r ? instantes(r, n).map(en(false)) : []), en(true)(punta[1])] : [];
    };
    // Si un borde se sale de la Tierra, la franja se cierra por donde el Sol está saliendo o poniéndose.
    const alba = (t: number): Punto => { const g = plano(e, t); return aSuelo(g, enElBorde(Math.atan2(g.x, g.y / g.r1))); }, norte = borde(1), sur = borde(-1), suple = (l: Punto[]) => (l.length ? l : instantes(toca, n).map(alba));
    return { pasos, centro: enLineas(pasos.map((p): Punto => [p.la, p.lo])), norte: enLineas(norte), sur: enLineas(sur), franja: aMapa([alba(toca[0]), ...suple(norte), alba(toca[1]), ...suple(sur).reverse()], () => 0) };
}

/* ───────── Lo que se dice de un lugar ───────── */

/** El del 6 de febrero de 2027, que tiene su tabla con todas las comunas. */
export const FEBRERO = ECLIPSES.find((e) => e.clave === "2027-02-06") as DeSol;
/** Kilómetros entre dos puntos por el círculo máximo. */
export function km(a: Lugar, b: Lugar): number { const s = Math.sin(((b.la - a.la) * RAD) / 2) ** 2 + Math.cos(a.la * RAD) * Math.cos(b.la * RAD) * Math.sin(((b.lo - a.lo) * RAD) / 2) ** 2; return 12742 * Math.asin(Math.min(1, Math.sqrt(s))); }
/** Lo que puede errar la hora en que la Tierra estará girada así, en segundos: el error típico de Huber que publica la NASA, contado desde 2027. */
export function dudaDelGiro(e: Eclipse): number { const n = Math.max(0, (e.maximo - Date.UTC(2027, 0, 1)) / (365.25 * 24 * HORA)); return (365.25 * n * Math.sqrt(((n * 0.058) / 3) * (1 + n / 2500))) / 1000; }
/** Los montes de la Luna corren el borde de la franja hasta 3 km. */
const BORDE = 3 / 111.2;
/** Si el lugar queda tan cerca del borde de la franja que no se puede asegurar de qué lado cae. */
export function alFilo(e: DeSol, l: Lugar): boolean {
    if (e.tipo === "parcial") return false;
    const hay = (x: DeSol, la: number) => !!enLugar(x, { la, lo: l.lo })?.centro, aqui = hay(e, l.la), duda = dudaDelGiro(e);
    return [hay(e, l.la + BORDE), hay(e, l.la - BORDE), ...(duda > 1 ? [hay(girada(e, e.dt + duda), l.la), hay(girada(e, e.dt - duda), l.la)] : [])].some((x) => x !== aqui);
}
