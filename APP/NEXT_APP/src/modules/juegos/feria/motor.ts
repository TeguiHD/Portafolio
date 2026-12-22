import { azarCon } from "../comun/azar";

/**
 * La Feria: la fruta cae en un cajón y dos iguales se hacen una más grande. Lo propio de este juego son los caseros: cada
 * uno pide frutas que ya están en el cajón, y entregarlas da puntos y hace espacio. Hay que elegir entre vender o seguir juntando.
 * Física de discos por posiciones, sin DOM y con azar de semilla: la misma jugada da siempre el mismo cajón (pruebas y «el del día»).
 */
export const FRUTAS = [
    { nombre: "uva", plural: "uvas", r: 3.8 }, { nombre: "frutilla", plural: "frutillas", r: 5.1 }, { nombre: "ciruela", plural: "ciruelas", r: 6.4 },
    { nombre: "limón", plural: "limones", r: 7.9 }, { nombre: "naranja", plural: "naranjas", r: 9.7 }, { nombre: "manzana", plural: "manzanas", r: 11.5 },
    { nombre: "durazno", plural: "duraznos", r: 13.8 }, { nombre: "chirimoya", plural: "chirimoyas", r: 16.3 }, { nombre: "melón", plural: "melones", r: 19.2 },
    { nombre: "zapallo", plural: "zapallos", r: 22.6 }, { nombre: "sandía", plural: "sandías", r: 26.6 },
] as const;
export const MAYOR = FRUTAS.length - 1;
export const ANCHO = 100, ALTO = 122, LINEA = 20, MANO = 8, PASOS = 60;
const SUB = 6, H = 1 / PASOS / SUB, G = 150, ROCE = 0.35, TOPE = 150, SE_LANZAN = [[3, 3, 3, 2, 2], [2, 2, 3, 3, 2], [1, 2, 3, 3, 3, 1], [1, 1, 2, 3, 3, 2]];

export interface Fruta { id: number; t: number; x: number; y: number; a: number; vx: number; vy: number; w: number; edad: number; fuera: number; r: number }
export interface Pedido { id: number; quien: string; pide: number[]; valor: number; quedan: number }
export type Suceso =
    | { que: "suelta"; t: number; x: number }
    | { que: "junta"; t: number; x: number; y: number; puntos: number; racha: number }
    | { que: "entrega"; de: { t: number; x: number; y: number; r: number }[]; puntos: number; quien: string }
    | { que: "pedido"; pedido: Pedido } | { que: "se-va"; quien: string } | { que: "golpe"; fuerza: number } | { que: "fin" };
export interface Estado {
    frutas: Fruta[]; ahora: number; sigue: number; mano: number; espera: number; puntos: number; racha: number; lanzadas: number; vendidos: number; mayor: number;
    pedidos: Pedido[]; fin: boolean; id: number; semilla: number; tiradas: number; azar: () => number;
}
const CASEROS = ["La señora Rosa", "Don Luis", "La Cata", "El maestro Juan", "La tía Nena", "Don Manuel", "La Javi", "El Seba", "La señora Carmen", "Don Hugo", "La profe Inés", "El Nico"];

/** Lo que vale una fruta recién formada: 1, 3, 6, 10… */
export const vale = (t: number) => ((t + 1) * (t + 2)) / 2;
function tirar(e: Estado) { e.tiradas++; return e.azar(); }
/** A medida que avanza la mañana llega fruta más grande: cada 50 tiradas cambia la mezcla. */
function sacar(e: Estado) { const m = SE_LANZAN[Math.min(SE_LANZAN.length - 1, Math.floor(e.lanzadas / 50))]!; let x = tirar(e) * m.reduce((a, b) => a + b); for (let i = 0; i < m.length; i++) if ((x -= m[i]!) < 0) return i; return 0; }
function pedir(e: Estado): Pedido {
    const hasta = Math.min(8, 4 + Math.floor(e.vendidos / 3)), cuantas = 1 + (tirar(e) < 0.55 ? 1 : 0) + (tirar(e) < 0.3 && e.vendidos > 4 ? 1 : 0);
    const pide = Array.from({ length: cuantas }, () => 2 + Math.floor(tirar(e) * (hasta - 1))).sort((a, b) => b - a), otros = CASEROS.filter((c) => !e.pedidos.some((p) => p.quien === c));
    const uvas = pide.reduce((n, t) => n + 2 ** t, 0), quien = otros[Math.floor(tirar(e) * otros.length)]!;
    return { id: ++e.id, quien, pide, valor: pide.reduce((n, t) => n + vale(t) * 3, 0) + 10 * cuantas, quedan: Math.ceil(9 + (uvas / 6) * 1.8) };
}
export function nueva(semilla: number): Estado {
    const e: Estado = { frutas: [], ahora: 0, sigue: 0, mano: ANCHO / 2, espera: 0, puntos: 0, racha: 0, lanzadas: 0, vendidos: 0, mayor: 0, pedidos: [], fin: false, id: 0, semilla, tiradas: 0, azar: azarCon(semilla) };
    e.ahora = sacar(e); e.sigue = sacar(e); for (let i = 0; i < 2; i++) e.pedidos.push(pedir(e));
    return e;
}
/** Lo que se guarda para seguir otro día; el azar vuelve al mismo punto avanzando las tiradas ya hechas. */
export const guardable = (e: Estado) => { const { azar: _, ...resto } = e; return { ...resto, frutas: e.frutas.map((f) => ({ ...f, x: +f.x.toFixed(3), y: +f.y.toFixed(3), a: +f.a.toFixed(3), vx: 0, vy: 0, w: 0 })) }; };
export function reponer(g: ReturnType<typeof guardable>): Estado { const azar = azarCon(g.semilla); for (let i = 0; i < g.tiradas; i++) azar(); return { ...g, azar }; }

export const apuntar = (e: Estado, x: number) => { const r = FRUTAS[e.ahora]!.r; e.mano = Math.min(ANCHO - r - 0.2, Math.max(r + 0.2, x)); };
export function soltar(e: Estado): Suceso[] {
    if (e.fin || e.espera > 0) return [];
    apuntar(e, e.mano);
    const t = e.ahora, sale: Suceso[] = [{ que: "suelta", t, x: e.mano }];
    e.frutas.push({ id: ++e.id, t, x: e.mano, y: MANO, a: 0, vx: 0, vy: 20, w: 0, edad: 0, fuera: 0, r: FRUTAS[t]!.r });
    e.ahora = e.sigue; e.sigue = sacar(e); e.espera = 0.5; e.racha = 0; e.lanzadas++; apuntar(e, e.mano);
    e.pedidos.forEach((p, i) => {
        if (--p.quedan > 0) return;
        sale.push({ que: "se-va", quien: p.quien }); const n = (e.pedidos[i] = pedir(e)); sale.push({ que: "pedido", pedido: n });
    });
    return sale;
}
/** Las frutas que se llevaría ese casero (las de más arriba, que son las que estorban), o null si falta alguna. */
export function reunir(e: Estado, i: number): Fruta[] | null {
    const p = e.pedidos[i]; if (!p) return null;
    const libres = e.frutas.filter((f) => f.edad > 0.25).sort((a, b) => a.y - b.y), lleva: Fruta[] = [];
    for (const t of p.pide) { const k = libres.findIndex((f) => f.t === t); if (k < 0) return null; lleva.push(...libres.splice(k, 1)); }
    return lleva;
}
export function entregar(e: Estado, i: number): Suceso[] {
    const lleva = e.fin ? null : reunir(e, i), p = e.pedidos[i]; if (!lleva || !p) return [];
    e.frutas = e.frutas.filter((f) => !lleva.includes(f)); e.puntos += p.valor; e.vendidos++;
    const n = (e.pedidos[i] = pedir(e));
    return [{ que: "entrega", de: lleva.map(({ t, x, y, r }) => ({ t, x, y, r })), puntos: p.valor, quien: p.quien }, { que: "pedido", pedido: n }];
}

function choque(a: Fruta, b: Fruta, pa: { x: number; y: number; a: number }, pb: { x: number; y: number; a: number }) {
    let nx = b.x - a.x, ny = b.y - a.y; const suma = a.r + b.r, d2 = nx * nx + ny * ny;
    if (d2 >= suma * suma) return false;
    const d = Math.sqrt(d2) || 1e-4; if (d2 === 0) { nx = 1e-4; ny = 0; } nx /= d; ny /= d;
    const wa = 1 / (a.r * a.r), wb = 1 / (b.r * b.r), w = wa + wb, c = suma - d;
    a.x -= nx * c * (wa / w); a.y -= ny * c * (wa / w); b.x += nx * c * (wb / w); b.y += ny * c * (wb / w);
    // El roce, con el giro de cada una: lo que resbaló en este paso, hasta donde alcanza la presión.
    const tx = -ny, ty = nx, s = (a.x - pa.x) * tx + (a.y - pa.y) * ty + (a.a - pa.a) * a.r - ((b.x - pb.x) * tx + (b.y - pb.y) * ty - (b.a - pb.a) * b.r);
    const q = Math.max(-ROCE * c, Math.min(ROCE * c, s / 3));
    a.x -= tx * q * (wa / w); a.y -= ty * q * (wa / w); b.x += tx * q * (wb / w); b.y += ty * q * (wb / w);
    a.a -= (2 * q * (wa / w)) / a.r; b.a -= (2 * q * (wb / w)) / b.r;
    return true;
}
function pared(f: Fruta, p: { x: number; y: number; a: number }): boolean {
    let toca = false;
    // El roce contra una pared: s es lo que resbaló el punto de apoyo; `lado`, hacia dónde lo corrige el giro.
    const roza = (c: number, s: number, lado: 1 | -1) => { toca = true; const q = Math.max(-ROCE * c, Math.min(ROCE * c, s / 3)); f.a += (lado * 2 * q) / f.r; return q; };
    if (f.y > ALTO - f.r) { const c = f.y - ALTO + f.r; f.y = ALTO - f.r; f.x -= roza(c, f.x - p.x - (f.a - p.a) * f.r, 1); }
    if (f.x < f.r) { const c = f.r - f.x; f.x = f.r; f.y -= roza(c, f.y - p.y - (f.a - p.a) * f.r, 1); }
    if (f.x > ANCHO - f.r) { const c = f.x - ANCHO + f.r; f.x = ANCHO - f.r; f.y -= roza(c, f.y - p.y + (f.a - p.a) * f.r, -1); }
    return toca;
}

/** Un cuadro (1/60 s). Devuelve lo que pasó, para dibujarlo y que suene. */
export function paso(e: Estado): Suceso[] {
    const sale: Suceso[] = []; if (e.fin) return sale;
    e.espera = Math.max(0, e.espera - 1 / PASOS);
    let golpe = 0;
    for (let s = 0; s < SUB; s++) {
        const F = e.frutas, antes = F.map((f) => ({ x: f.x, y: f.y, a: f.a, vy: f.vy }));
        for (const f of F) { f.vy += G * H; f.x += f.vx * H; f.y += f.vy * H; f.a += f.w * H; const R = FRUTAS[f.t]!.r; if (f.r < R) f.r = Math.min(R, f.r + R * H * 3.2); }
        const juntar: [Fruta, Fruta][] = [], usadas = new Set<Fruta>(), toca = new Set<Fruta>();
        for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) {
            const a = F[i]!, b = F[j]!; if (Math.abs(a.x - b.x) > a.r + b.r || Math.abs(a.y - b.y) > a.r + b.r) continue;
            if (!choque(a, b, antes[i]!, antes[j]!)) continue;
            toca.add(a).add(b); if (a.t === b.t && !usadas.has(a) && !usadas.has(b)) { juntar.push([a, b]); usadas.add(a); usadas.add(b); }
        }
        F.forEach((f, i) => {
            const p = antes[i]!, apoyada = pared(f, p) || toca.has(f);
            f.vx = (f.x - p.x) / H; f.vy = (f.y - p.y) / H; f.w = ((f.a - p.a) / H) * (apoyada ? 0.994 : 1);
            const v = Math.hypot(f.vx, f.vy), k = v > TOPE ? TOPE / v : !apoyada ? 1 : v < 9 ? 0.94 : 0.9992; f.vx *= k; f.vy *= k; // apoyada y casi quieta, se duerme
            if (p.vy > 45 && f.vy < p.vy * 0.5) golpe = Math.max(golpe, (p.vy / TOPE) * Math.min(1, f.r / 10));
        });
        for (const [a, b] of juntar) {
            e.frutas = e.frutas.filter((f) => f !== a && f !== b);
            const t = a.t + 1, x = (a.x + b.x) / 2, y = (a.y + b.y) / 2; e.racha++;
            const puntos = (a.t === MAYOR ? 200 : vale(t)) * Math.min(5, e.racha); e.puntos += puntos;
            if (t <= MAYOR) { e.frutas.push({ id: ++e.id, t, x, y, a: a.a, vx: (a.vx + b.vx) / 2, vy: (a.vy + b.vy) / 2, w: 0, edad: 0.3, fuera: 0, r: FRUTAS[a.t]!.r * 1.05 }); e.mayor = Math.max(e.mayor, t); }
            sale.push({ que: "junta", t: Math.min(t, MAYOR), x, y, puntos, racha: e.racha });
        }
    }
    for (const f of e.frutas) {
        f.edad += 1 / PASOS; f.fuera = f.edad > 1 && f.y - f.r < LINEA ? f.fuera + 1 / PASOS : 0;
        if (f.fuera > 2.4) { e.fin = true; sale.push({ que: "fin" }); break; }
    }
    if (golpe > 0.3) sale.push({ que: "golpe", fuerza: golpe });
    return sale;
}
/** Qué tan cerca está de rebalsar (0 a 1): enciende la línea. */
export const apuro = (e: Estado) => e.frutas.reduce((m, f) => Math.max(m, f.fuera / 2.4), 0);

/** Dónde la soltaría alguien sin apuro: sobre una igual que se vea desde arriba; si no, donde haya más espacio. Para la muestra y las pruebas. */
export function sugerir(e: Estado): number {
    let mejor = ANCHO / 2, puntaje = -Infinity; const R = FRUTAS[e.ahora]!.r;
    for (let x = R; x <= ANCHO - R; x += 2) {
        let suelo = ALTO, sobre: Fruta | null = null;
        for (const f of e.frutas) { const dx = Math.abs(f.x - x), s = f.r + R; if (dx >= s) continue; const y = f.y - Math.sqrt(s * s - dx * dx); if (y < suelo) { suelo = y; sobre = f; } }
        const p = suelo + (sobre?.t === e.ahora ? 60 : sobre && sobre.t < e.ahora ? -14 : 0) - Math.abs(x - ANCHO / 2) * 0.02; if (p > puntaje) { puntaje = p; mejor = x; }
    }
    return mejor;
}
