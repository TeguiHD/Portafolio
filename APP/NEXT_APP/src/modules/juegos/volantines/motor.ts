/**
 * Volantines: comisión con un solo botón. Un volantín sin tensión da vueltas sobre sí mismo; al recoger, sale disparado
 * hacia donde apunta su nariz. Cuando dos hilos se cruzan se lijan: corta el que está recogiendo, y un hilo es más débil
 * mientras más cerca de su volantín lo toquen. Sin DOM y a paso fijo: con la misma semilla y las mismas entradas, sale lo
 * mismo.
 */
export const PASOS = 60;
const DT = 1 / PASOS;
export const VUELTA = 4.4, VEL_TIRA = 50, VEL_SUELTA = 12, SUELO = 13;
/** Cuánto se gasta por segundo un hilo quieto al que lo cruza otro que recoge, en la mitad de su largo. */
const LIJA = 1.7, SANA = 0.16, R_PILLAR = 9;
export const VIDAS = 3, META_DUO = 5;

export interface Cerebro { objetivo: number; espera: number; animo: number }
export interface Volantin {
    id: number;
    /** 0 y 1: las personas. De 2 en adelante, los rivales. */
    bando: number;
    x: number; y: number; vx: number; vy: number;
    /** Hacia dónde apunta la nariz, en radianes (0: derecha; π/2: arriba). */
    ang: number;
    tira: boolean;
    /** Desde dónde se eleva, en el suelo. */
    ancla: number;
    /** Lo que queda del hilo, de 1 a 0. */
    hilo: number;
    pinta: number;
    /** Segundos en que todavía no se le puede cortar: recién encumbrado. */
    nuevo: number;
    maña: number;
    cerebro: Cerebro;
}
export interface Suelto { x: number; y: number; ang: number; pinta: number; t: number; de: number }
export interface Cruce { x: number; y: number; a: number; b: number; fuerza: number }
export type ModoVuelo = "solo" | "duo";
export interface Estado {
    ancho: number; alto: number; modo: ModoVuelo; azar: () => number;
    t: number; ola: number; puntos: number; vidas: number; cortes: [number, number]; racha: number; ultimo: number;
    /** Empuje del viento hacia el lado, en unidades por segundo (negativo: hacia la izquierda). */
    viento: number; soplo: number;
    volantines: Volantin[]; sueltos: Suelto[]; cruces: Cruce[];
    /** Segundos para que lleguen los siguientes rivales, o para que la persona vuelva a encumbrar. */
    pausa: number; vuelve: [number, number];
    fin: boolean; serie: number;
}
export type Suceso =
    | { que: "ola"; n: number } | { que: "corte"; de: number; a: number; x: number; y: number; pinta: number; puntos: number; racha: number }
    | { que: "pillado"; x: number; y: number; puntos: number } | { que: "roce"; x: number; y: number } | { que: "tiron"; de: number } | { que: "repuesto" } | { que: "fin"; gana: number };

const PI2 = Math.PI * 2;
/** La diferencia entre dos ángulos, de −π a π. */
export const giroEntre = (a: number, b: number) => { const d = (b - a) % PI2; return d > Math.PI ? d - PI2 : d < -Math.PI ? d + PI2 : d; };
const entre = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

export function nuevoVuelo(modo: ModoVuelo, ancho: number, alto: number, azar: () => number): Estado {
    const e: Estado = {
        ancho, alto, modo, azar, t: 0, ola: 0, puntos: 0, vidas: VIDAS, cortes: [0, 0], racha: 0, ultimo: -99, viento: 0, soplo: 0,
        volantines: [], sueltos: [], cruces: [], pausa: 1.4, vuelve: [0, 0], fin: false, serie: 0,
    };
    encumbrar(e, 0);
    if (modo === "duo") encumbrar(e, 1);
    return e;
}

function poner(e: Estado, bando: number, ancla: number, pinta: number, maña: number): Volantin {
    const v: Volantin = {
        id: ++e.serie, bando, ancla, pinta, maña, x: ancla + (e.azar() - 0.5) * 8, y: SUELO + 4, vx: 0, vy: 0, ang: Math.PI / 2, tira: false, hilo: 1, nuevo: 1.6,
        cerebro: { objetivo: 0, espera: 0.6 + e.azar(), animo: e.azar() },
    };
    e.volantines.push(v);
    return v;
}
const encumbrar = (e: Estado, bando: 0 | 1) => poner(e, bando, e.modo === "duo" ? e.ancho * (bando ? 0.72 : 0.28) : e.ancho * 0.5, bando, 1);

/** Los rivales de una ola: uno más cada dos olas (hasta cinco) y cada vez con más maña. */
export const rivalesDe = (ola: number) => Math.min(5, 1 + Math.floor((ola - 1) / 2));
export const mañaDe = (ola: number) => Math.min(1, 0.04 + ola * 0.075);
/** Cada mil puntos, un volantín de repuesto. */
export const REPUESTO = 1000, MAX_VIDAS = 5;

/** Dónde se cruzan dos hilos, y a qué altura de cada uno (0: la mano; 1: el volantín). */
export function cruzan(a: Volantin, b: Volantin): { x: number; y: number; ta: number; tb: number } | null {
    const rx = a.x - a.ancla, ry = a.y, sx = b.x - b.ancla, sy = b.y, den = rx * sy - ry * sx;
    if (Math.abs(den) < 1e-6) return null;
    const qx = b.ancla - a.ancla, ta = (qx * sy) / den, tb = (qx * ry) / den;
    return ta > 0.06 && ta < 1 && tb > 0.06 && tb < 1 ? { x: a.ancla + rx * ta, y: ry * ta, ta, tb } : null;
}

const rivales = (e: Estado, a: Volantin, b: Volantin) => e.modo === "duo" ? a.bando !== b.bando : a.bando === 0 || b.bando === 0;

function volar(e: Estado, v: Volantin, tira: boolean) {
    v.tira = tira; v.nuevo = Math.max(0, v.nuevo - DT);
    // Recién encumbrado sube solo un momento, para que nadie parta pegado al suelo.
    const subiendo = v.y < SUELO + 12 && v.nuevo > 0.9, empuja = tira || subiendo;
    if (!empuja) v.ang = (v.ang - VUELTA * DT) % PI2;
    const rapidez = empuja ? VEL_TIRA * (v.bando < 2 ? 1 : 0.78 + 0.2 * v.maña) : VEL_SUELTA, sopla = (e.viento + e.soplo) * (empuja ? 0.35 : 1);
    // Suelto, el viento lo sostiene a media altura y su hilo lo tira un poco hacia la mano: quieto no termina en una esquina.
    const qx = Math.cos(v.ang) * rapidez + sopla + (empuja ? 0 : (v.ancla - v.x) * 0.07), qy = Math.sin(v.ang) * rapidez + (empuja ? 0 : (e.alto * 0.46 - v.y) * 0.09), ease = 1 - Math.exp(-(empuja ? 11 : 7) * DT);
    v.vx += (qx - v.vx) * ease; v.vy += (qy - v.vy) * ease;
    v.x += v.vx * DT; v.y += v.vy * DT;
    // En los bordes la nariz rebota: el volantín nunca se pierde de vista.
    const m = 5;
    if (v.x < m || v.x > e.ancho - m) { v.x = entre(v.x, m, e.ancho - m); if (Math.cos(v.ang) * (v.x - e.ancho / 2) > 0) v.ang = Math.PI - v.ang; v.vx = 0; }
    if (v.y < SUELO || v.y > e.alto - m) { v.y = entre(v.y, SUELO, e.alto - m); if ((Math.sin(v.ang) > 0) === (v.y > e.alto / 2)) v.ang = -v.ang; v.vy = 0; }
}

/** ¿Recoge este rival? Busca pasar su hilo por encima del hilo de alguien, cerca de su volantín; si lo están cortando, arranca. */
export function piensa(e: Estado, v: Volantin): boolean {
    const c = v.cerebro;
    if (v.nuevo > 1) return true;
    c.espera -= DT;
    const cruce = e.cruces.find((z) => z.a === v.id || z.b === v.id), otro = cruce && e.volantines.find((o) => o.id === (cruce.a === v.id ? cruce.b : cruce.a));
    let blanco = e.volantines.find((o) => o.id === c.objetivo && rivales(e, o, v));
    if (!blanco) { blanco = e.volantines.find((o) => rivales(e, o, v)); c.objetivo = blanco?.id ?? 0; }
    if (c.espera <= 0) { // Cada tanto cambia de ánimo: a veces solo da vueltas, más mientras menos maña tiene.
        c.animo = e.azar(); c.espera = c.animo < 0.55 - 0.45 * v.maña ? 0.7 + e.azar() * 0.9 : 0.35 + e.azar() * 0.7;
    }
    const distraido = c.animo < 0.55 - 0.45 * v.maña;
    let mx = e.ancho * (0.25 + 0.5 * c.animo), my = e.alto * 0.62;
    if (otro && v.hilo < 0.45 * v.maña + 0.1 && otro.tira) { mx = v.ancla; my = e.alto * 0.45; } // Se descruza bajando hacia su mano.
    else if (otro && !distraido) { // Ya cruzado: sigue recogiendo mientras no se descruce ni choque con el borde.
        const x = v.x + Math.cos(v.ang) * 13, y = v.y + Math.sin(v.ang) * 13;
        return x > 6 && x < e.ancho - 6 && y > SUELO + 2 && y < e.alto - 6 && cruzan({ ...v, x, y }, otro) !== null;
    } else if (blanco && !distraido) {
        const lx = blanco.x - blanco.ancla, l = Math.hypot(lx, blanco.y) || 1, lado = Math.sign((v.x - blanco.ancla) * blanco.y - v.y * lx) || 1;
        const px = blanco.ancla + lx * 0.8, py = blanco.y * 0.8; // Cruzar al otro lado, por la parte alta de su hilo.
        mx = px - lado * (blanco.y / l) * 30; my = py + lado * (lx / l) * 30 + 4;
    } else if (distraido) return false;
    mx = entre(mx, 9, e.ancho - 9); my = entre(my, SUELO + 14, e.alto - 8);
    const falta = Math.abs(giroEntre(v.ang, Math.atan2(my - v.y, mx - v.x))), cerca = Math.hypot(mx - v.x, my - v.y) < 7;
    return !cerca && falta < (v.tira ? 0.95 : 0.55 - 0.3 * v.maña);
}

function sumar(e: Estado, puntos: number, sucesos: Suceso[]) {
    const antes = Math.floor(e.puntos / REPUESTO);
    e.puntos += puntos;
    if (Math.floor(e.puntos / REPUESTO) > antes && e.vidas < MAX_VIDAS) { e.vidas++; sucesos.push({ que: "repuesto" }); }
}

function cortar(e: Estado, v: Volantin, de: number, x: number, y: number, sucesos: Suceso[]) {
    e.volantines.splice(e.volantines.indexOf(v), 1);
    e.sueltos.push({ x: v.x, y: v.y, ang: v.ang, pinta: v.pinta, t: 0, de: v.bando });
    let puntos = 0;
    if (e.modo === "duo") { const gana = v.bando === 0 ? 1 : 0; e.cortes[gana]++; e.vuelve[v.bando as 0 | 1] = 1.5; }
    else if (v.bando === 0) { e.vidas--; e.racha = 0; e.vuelve[0] = 1.5; }
    else { e.racha = e.t - e.ultimo < 6 ? e.racha + 1 : 1; e.ultimo = e.t; puntos = 100 * Math.min(5, e.racha); sumar(e, puntos, sucesos); e.cortes[0]++; }
    sucesos.push({ que: "corte", de, a: v.bando, x, y, pinta: v.pinta, puntos, racha: e.racha });
}

/** Un paso de 1/60 de segundo. `entradas`: si cada persona está recogiendo hilo. */
export function paso(e: Estado, entradas: readonly boolean[]): Suceso[] {
    const sucesos: Suceso[] = [];
    if (e.fin) return sucesos;
    e.t += DT; e.soplo = Math.sin(e.t * 0.7) * 2 + Math.sin(e.t * 1.9 + 1) * 1.2;
    for (const v of [...e.volantines]) {
        const tira = v.bando < 2 ? !!entradas[v.bando] : piensa(e, v);
        if (tira && !v.tira && v.bando < 2) sucesos.push({ que: "tiron", de: v.bando });
        volar(e, v, tira);
    }
    // Los hilos: cada par de bandos contrarios que se cruza se lija.
    const antes = e.cruces; e.cruces = [];
    const tocados = new Set<number>(), gasto = new Map<number, { daño: number; de: number; x: number; y: number }>();
    for (let i = 0; i < e.volantines.length; i++) for (let k = i + 1; k < e.volantines.length; k++) {
        const a = e.volantines[i]!, b = e.volantines[k]!;
        if (!rivales(e, a, b) || a.nuevo > 0 || b.nuevo > 0) continue;
        const c = cruzan(a, b); if (!c) continue;
        tocados.add(a.id); tocados.add(b.id);
        const fa = a.tira ? 1 : 0.1, fb = b.tira ? 1 : 0.1, lija = (contra: number, propia: number, altura: number) => LIJA * DT * contra * (contra > propia ? 1 : 0.4) * (0.45 + 1.1 * altura);
        for (const [v, daño, otro] of [[a, lija(fb, fa, c.ta), b], [b, lija(fa, fb, c.tb), a]] as const) {
            const g = gasto.get(v.id); if (g) g.daño += daño; else gasto.set(v.id, { daño, de: otro.bando, x: c.x, y: c.y });
        }
        e.cruces.push({ x: c.x, y: c.y, a: a.id, b: b.id, fuerza: Math.max(fa, fb) });
        if (!antes.some((z) => z.a === a.id && z.b === b.id)) sucesos.push({ que: "roce", x: c.x, y: c.y });
    }
    // El hilo que se corta es el más gastado; los dos a la vez, no: el que cortó se salva con lo último.
    const caidos = [...e.volantines].filter((v) => { const g = gasto.get(v.id); v.hilo = g ? v.hilo - g.daño : Math.min(1, v.hilo + (tocados.has(v.id) ? 0 : SANA * DT)); return v.hilo <= 0; }).sort((a, b) => a.hilo - b.hilo);
    for (const v of caidos) {
        const g = gasto.get(v.id)!;
        if (caidos.length > 1 && v !== caidos[0] && rivales(e, v, caidos[0]!)) { v.hilo = 0.12; continue; }
        cortar(e, v, g.de, g.x, g.y, sucesos);
    }
    // Los cortados caen con el viento; en solitario, el que los pilla se los queda.
    const yo = e.volantines.find((v) => v.bando === 0);
    e.sueltos = e.sueltos.filter((s) => {
        s.t += DT; s.x += (e.viento * 1.4 + e.soplo + Math.sin(s.t * 2.6) * 9) * DT; s.y -= (6 + Math.min(5, s.t * 2)) * DT; s.ang += Math.sin(s.t * 3.1) * 2.4 * DT;
        if (e.modo === "solo" && s.de !== 0 && s.t > 0.35 && yo && Math.hypot(yo.x - s.x, yo.y - s.y) < R_PILLAR) { sumar(e, 50, sucesos); sucesos.push({ que: "pillado", x: s.x, y: s.y, puntos: 50 }); return false; }
        return s.y > 4 && s.x > -12 && s.x < e.ancho + 12;
    });
    // Quién vuelve, quién llega y cuándo termina.
    if (e.modo === "duo") {
        if (Math.max(...e.cortes) >= META_DUO) { e.fin = true; sucesos.push({ que: "fin", gana: e.cortes[0] > e.cortes[1] ? 0 : 1 }); return sucesos; }
        for (const b of [0, 1] as const) if (e.vuelve[b] > 0 && (e.vuelve[b] -= DT) <= 0) { encumbrar(e, b); e.viento = (e.azar() - 0.5) * 9; }
        return sucesos;
    }
    if (e.vidas <= 0) { if ((e.vuelve[0] -= DT) <= 0.4) { e.fin = true; sucesos.push({ que: "fin", gana: 1 }); } return sucesos; }
    if (e.vuelve[0] > 0 && (e.vuelve[0] -= DT) <= 0) encumbrar(e, 0);
    if (!e.volantines.some((v) => v.bando >= 2) && (e.pausa -= DT) <= 0) {
        e.ola++; e.pausa = 1.6; e.viento = (e.azar() - 0.5) * Math.min(14, 4 + e.ola);
        const n = rivalesDe(e.ola), corrido = e.azar();
        for (let i = 0; i < n; i++) { // Repartidos a los dos lados, sin caer encima de quien juega.
            const lado = (i + (corrido > 0.5 ? 1 : 0)) % 2, sitio = 0.08 + 0.26 * ((Math.floor(i / 2) + 0.5) / Math.ceil(n / 2));
            poner(e, 2 + i, e.ancho * (lado ? 1 - sitio : sitio), 2 + Math.floor(e.azar() * 6), mañaDe(e.ola) * (0.75 + 0.25 * e.azar()));
        }
        sucesos.push({ que: "ola", n: e.ola });
    }
    return sucesos;
}
