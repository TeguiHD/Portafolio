/**
 * Guerra de agua: tres contra tres en un pasaje con el grifo abierto. El motor avanza de a un paso (60 por segundo), no sabe de
 * pantallas ni de red y con las mismas entradas da siempre lo mismo. Metros: x a lo largo del pasaje, y a lo ancho.
 */
export const PASOS = 60, MX = 8.5, MY = 4.9, R = 0.34, TOTAL = 6, DURA = 120 * PASOS;
export const RANGO = 5.4, ALCANCE = 7, REVIENTA = 1.3, BALDE = 1.4, GRIFO = 1.3, LLAVE = 1.15, FUERA = 3 * PASOS, MAX_GLOBOS = 2, GLOBO_CADA = 5 * PASOS, ENTRADA = 3 * PASOS;
export type Equipo = 0 | 1;
export const equipoDe = (i: number): Equipo => (i % 2 ? 1 : 0);
/** Lo que aprieta una persona. Todo de −100 a 100. La mira es hacia dónde y qué tan lejos (100 = ALCANCE); en 0,0 apunta sola. */
export interface Entrada { x: number; y: number; mx: number; my: number; riega: boolean; lanza: boolean }
export const QUIETO: Entrada = { x: 0, y: 0, mx: 0, my: 0, riega: false, lanza: false };
export interface Jugador {
    x: number; y: number; vx: number; vy: number; mira: number;
    /** De 0 a 100: con 100 se va a secar. */ mojado: number; /** De 0 a 100. */ agua: number; globos: number; carga: number;
    /** Pasos que le quedan secándose; al volver, un rato sin que nadie lo moje. */ fuera: number; inmune: number;
    /** Pasos desde la última vez que lo mojaron. */ seco: number; chorro: number; /** Si el botón del globo ya venía apretado. */ aprieta: boolean; suma: number; por: number;
}
export interface Globo { de: number; x: number; y: number; hx: number; hy: number; t: number; dura: number }
export type Fase = "saque" | "juego" | "fin";
export interface Estado {
    t: number; fase: Fase; espera: number; reloj: number; oro: boolean; puntos: [number, number]; azar: number; jugadores: Jugador[]; globos: Globo[];
    /** El balde de la vecina: dónde va a caer y cuántos pasos faltan. */ balde: { x: number; y: number; en: number } | null; proximo: number;
}
export type Suceso = { que: "lanza" | "seco"; quien: number } | { que: "revienta" | "aviso" | "balde"; x: number; y: number } | { que: "remojon"; quien: number; por: number } | { que: "empieza" | "oro" } | { que: "fin"; gana: Equipo };

/** Lo que tapa: autos, jardineras, bancas (rectángulos) y árboles, tambores y el grifo (círculos). Igual para los dos lados. */
export interface Caja { x: number; y: number; w: number; h: number; que: "auto" | "jardinera" | "banca" }
export interface Rueda { x: number; y: number; r: number; que: "arbol" | "tambor" | "grifo" }
const doble = <T extends { x: number; y: number }>(l: T[]): T[] => l.flatMap((o) => (o.x || o.y ? [o, { ...o, x: -o.x, y: -o.y }] : [o]));
export const CAJAS: readonly Caja[] = doble<Caja>([{ x: -3.5, y: 2.45, w: 3.3, h: 1.45, que: "auto" }, { x: -5.5, y: -1.1, w: 0.55, h: 2, que: "jardinera" }, { x: 0.2, y: -3.6, w: 1.8, h: 0.5, que: "banca" }]);
export const RUEDAS: readonly Rueda[] = [{ x: 0, y: 0, r: 0.28, que: "grifo" }, ...doble<Rueda>([{ x: -3.1, y: -2.9, r: 0.3, que: "arbol" }, { x: -2, y: -0.7, r: 0.4, que: "tambor" }])];
/** La casa de cada quien, donde se seca; y la llave del equipo, donde se recarga sin mojarse. */
export const casa = (i: number): [number, number] => { const s = equipoDe(i) ? 1 : -1; return [s * 8, s * ((i >> 1) - 1) * 2.1]; };
export const llave = (e: Equipo): [number, number] => [e ? 7.7 : -7.7, 0];

const largo = (x: number, y: number) => Math.sqrt(x * x + y * y), entre = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
function sorteo(e: Estado): number { e.azar = (Math.imul(e.azar, 1664525) + 1013904223) >>> 0; return e.azar / 4294967296; }
/** Hasta dónde llega una línea antes de topar con algo, como mucho `max`. */
export function despeja(x: number, y: number, dx: number, dy: number, max: number): number {
    let d = max;
    for (const c of CAJAS) {
        let a = 0, b = d; const lados: [number, number, number, number][] = [[x, dx, c.x - c.w / 2, c.x + c.w / 2], [y, dy, c.y - c.h / 2, c.y + c.h / 2]];
        for (const [o, v, lo, hi] of lados) { if (Math.abs(v) < 1e-9) { if (o < lo || o > hi) { a = 1; b = 0; } continue; } const p = (lo - o) / v, q = (hi - o) / v; a = Math.max(a, Math.min(p, q)); b = Math.min(b, Math.max(p, q)); }
        if (a <= b) d = Math.min(d, a);
    }
    for (const c of RUEDAS) { const ox = c.x - x, oy = c.y - y, p = ox * dx + oy * dy, l = ox * ox + oy * oy - p * p; if (p > 0 && l < c.r * c.r) d = Math.min(d, Math.max(0, p - Math.sqrt(c.r * c.r - l))); }
    return d;
}
export const seVen = (a: { x: number; y: number }, b: { x: number; y: number }): boolean => { const dx = b.x - a.x, dy = b.y - a.y, l = largo(dx, dy); return l < 1e-6 || despeja(a.x, a.y, dx / l, dy / l, l) >= l - 1e-6; };
export const vivo = (j: Jugador) => j.fuera === 0;
/** El rival más cercano a la vista; si ninguno se ve y `aunque`, el más cercano igual. */
export function blanco(e: Estado, i: number, max: number, aunque = false): number {
    const yo = e.jugadores[i]!; let mejor = -1, d = Infinity;
    e.jugadores.forEach((r, k) => { if (equipoDe(k) === equipoDe(i) || !vivo(r)) return; const l = largo(r.x - yo.x, r.y - yo.y); if (l > max) return; const n = l + (seVen(yo, r) ? 0 : aunque ? 20 : Infinity); if (n < d) { d = n; mejor = k; } });
    return mejor;
}
/** Hasta dónde llega ahora el chorro de alguien, y a quién le da (−1, a nadie). */
export function chorroDe(e: Estado, i: number): { largo: number; da: number } {
    const j = e.jugadores[i]!, dx = Math.cos(j.mira), dy = Math.sin(j.mira); let l = despeja(j.x, j.y, dx, dy, j.chorro), da = -1;
    e.jugadores.forEach((r, k) => { if (equipoDe(k) === equipoDe(i) || !vivo(r)) return; const ox = r.x - j.x, oy = r.y - j.y, p = ox * dx + oy * dy; if (p <= 0 || p - R > l || Math.abs(ox * dy - oy * dx) > R + 0.17) return; l = Math.max(0.2, p - R * 0.6); da = k; });
    return { largo: l, da };
}

const nace = (i: number): Jugador => { const [x, y] = casa(i); return { x, y, vx: 0, vy: 0, mira: equipoDe(i) ? Math.PI : 0, mojado: 0, agua: 100, globos: 1, carga: 0, fuera: 0, inmune: 0, seco: 999, chorro: 0, aprieta: false, suma: 0, por: -1 }; };
export const nuevoPartido = (azar: number): Estado => ({ t: 0, fase: "saque", espera: ENTRADA, reloj: DURA, oro: false, puntos: [0, 0], azar: azar >>> 0, jugadores: Array.from({ length: TOTAL }, (_, i) => nace(i)), globos: [], balde: null, proximo: 11 * PASOS });
export const copiar = (e: Estado): Estado => ({ ...e, puntos: [...e.puntos], jugadores: e.jugadores.map((j) => ({ ...j })), globos: e.globos.map((g) => ({ ...g })), balde: e.balde && { ...e.balde } });
export const reloj = (e: Pick<Estado, "reloj">) => { const s = Math.ceil(e.reloj / PASOS); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

function moja(e: Estado, k: number, cuanto: number, por: number, sale: Suceso[]) {
    const j = e.jugadores[k]!; if (!vivo(j) || j.inmune || e.fase !== "juego") return;
    j.mojado = Math.min(100, j.mojado + cuanto); j.seco = 0; if (por >= 0) j.por = por; if (j.mojado < 100) return;
    j.fuera = FUERA; j.chorro = 0; j.vx = j.vy = 0; const gana: Equipo = equipoDe(k) ? 0 : 1, quien = j.por; e.puntos[gana]++; if (quien >= 0) e.jugadores[quien]!.suma++; j.por = -1;
    sale.push({ que: "remojon", quien: k, por: quien }); if (e.oro) { e.fase = "fin"; sale.push({ que: "fin", gana }); }
}
/** Saca a quien se metió dentro de algo, por el lado más corto. */
function topar(j: Jugador) {
    for (const c of CAJAS) {
        const px = entre(j.x, c.x - c.w / 2, c.x + c.w / 2), py = entre(j.y, c.y - c.h / 2, c.y + c.h / 2), dx = j.x - px, dy = j.y - py, l = largo(dx, dy); if (l >= R) continue;
        if (l > 1e-6) { j.x = px + (dx / l) * R; j.y = py + (dy / l) * R; continue; }
        const ax = c.w / 2 + R - Math.abs(j.x - c.x), ay = c.h / 2 + R - Math.abs(j.y - c.y); if (ax < ay) j.x += j.x < c.x ? -ax : ax; else j.y += j.y < c.y ? -ay : ay;
    }
    for (const c of RUEDAS) { const dx = j.x - c.x, dy = j.y - c.y, l = largo(dx, dy), m = R + c.r; if (l < m) { const k = l > 1e-6 ? m / l : 0; j.x = k ? c.x + dx * k : c.x + m; j.y = c.y + dy * k; } }
    j.x = entre(j.x, -MX + R, MX - R); j.y = entre(j.y, -MY + R, MY - R);
}

export function paso(e: Estado, entradas: readonly Entrada[]): Suceso[] {
    const sale: Suceso[] = []; e.t++; if (e.fase === "fin") return sale;
    if (e.fase === "saque") { if (--e.espera <= 0) { e.fase = "juego"; sale.push({ que: "empieza" }); } return sale; }
    for (let i = 0; i < TOTAL; i++) {
        const j = e.jugadores[i]!, n = entradas[i] ?? QUIETO;
        if (j.fuera) { if (--j.fuera === 0) { const suma = j.suma; Object.assign(j, nace(i), { inmune: 80, suma }); sale.push({ que: "seco", quien: i }); } j.aprieta = n.lanza; continue; }
        if (j.inmune) j.inmune--;
        // Correr: regando se va más lento, y empapado un poco también.
        const l = Math.max(100, largo(n.x, n.y)), v = (n.riega && j.agua > 0 ? 0.042 : 0.064) * (1 - j.mojado * 0.0014);
        j.vx += ((n.x / l) * v - j.vx) * 0.24; j.vy += ((n.y / l) * v - j.vy) * 0.24; j.x += j.vx; j.y += j.vy; topar(j);
        // Apuntar: donde diga la persona; si no dice, al rival más cercano a la vista, o hacia donde corre.
        const lejos = largo(n.mx, n.my); let quiere = j.mira, solo = -1;
        if (lejos > 6) quiere = Math.atan2(n.my, n.mx); else if ((solo = blanco(e, i, RANGO + 1.2)) >= 0) { const r = e.jugadores[solo]!; quiere = Math.atan2(r.y + r.vy * 8 - j.y, r.x + r.vx * 8 - j.x); } else if (largo(n.x, n.y) > 20) quiere = Math.atan2(n.y, n.x);
        let d = quiere - j.mira; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; j.mira += entre(d, -0.3, 0.3); if (j.mira > Math.PI) j.mira -= 2 * Math.PI; else if (j.mira < -Math.PI) j.mira += 2 * Math.PI;
        // El agua: en la llave del equipo se carga tranquilo; en el grifo, el doble de rápido, pero salpica.
        const [lx, ly] = llave(equipoDe(i)), enLlave = largo(j.x - lx, j.y - ly) < LLAVE, enGrifo = largo(j.x, j.y) < GRIFO, riega = n.riega && j.agua > 0;
        if (riega) { j.agua = Math.max(0, j.agua - 0.52); j.chorro = Math.min(RANGO, j.chorro + 0.3); } else { j.chorro = 0; j.agua = Math.min(100, j.agua + 0.05); }
        if (enGrifo) { j.agua = Math.min(100, j.agua + 1.7); if (j.mojado < 50 && !j.inmune) j.mojado += 0.12; } else if (enLlave) j.agua = Math.min(100, j.agua + 0.85);
        if (j.globos < MAX_GLOBOS && (j.carga += enLlave || enGrifo ? 3 : 1) >= GLOBO_CADA) { j.carga = 0; j.globos++; }
        j.seco++; if (j.seco > 2.5 * PASOS && !enGrifo) j.mojado = Math.max(0, j.mojado - 0.22);
        if (n.lanza && !j.aprieta && j.globos > 0 && e.globos.length < 8) {
            let hx = j.x + Math.cos(j.mira) * 4, hy = j.y + Math.sin(j.mira) * 4;
            if (lejos > 6) { const k = entre((lejos / 100) * ALCANCE, 1.2, ALCANCE) / lejos; hx = j.x + n.mx * k; hy = j.y + n.my * k; }
            else { const b = blanco(e, i, ALCANCE + 0.6, true); if (b >= 0) { const r = e.jugadores[b]!; hx = r.x + r.vx * 40; hy = r.y + r.vy * 40; } }
            hx = entre(hx, -MX + 0.2, MX - 0.2); hy = entre(hy, -MY + 0.2, MY - 0.2);
            j.globos--; e.globos.push({ de: i, x: j.x, y: j.y, hx, hy, t: 0, dura: Math.round(20 + largo(hx - j.x, hy - j.y) * 5) }); sale.push({ que: "lanza", quien: i });
        }
        j.aprieta = n.lanza;
    }
    // Nadie se para encima de otro.
    for (let a = 0; a < TOTAL; a++) for (let b = a + 1; b < TOTAL; b++) { const p = e.jugadores[a]!, q = e.jugadores[b]!; if (!vivo(p) || !vivo(q)) continue; const dx = q.x - p.x, dy = q.y - p.y, l = largo(dx, dy); if (l < 2 * R && l > 1e-6) { const k = (2 * R - l) / 2 / l; p.x -= dx * k; p.y -= dy * k; q.x += dx * k; q.y += dy * k; topar(p); topar(q); } }
    for (let i = 0; i < TOTAL; i++) { const j = e.jugadores[i]!; if (!j.chorro || !vivo(j)) continue; const c = chorroDe(e, i); if (c.da < 0) continue; const r = e.jugadores[c.da]!; if (!r.inmune) { r.vx += Math.cos(j.mira) * 0.006; r.vy += Math.sin(j.mira) * 0.006; } moja(e, c.da, 0.74 * (1 - 0.4 * (c.largo / RANGO)), i, sale); }
    for (const g of e.globos) {
        if (++g.t < g.dura) continue; sale.push({ que: "revienta", x: g.hx, y: g.hy });
        e.jugadores.forEach((r, k) => { if (equipoDe(k) === equipoDe(g.de) || !vivo(r)) return; const dx = r.x - g.hx, dy = r.y - g.hy, l = largo(dx, dy); if (l > REVIENTA) return; if (l > 1e-6 && !r.inmune) { r.vx += (dx / l) * 0.07; r.vy += (dy / l) * 0.07; } moja(e, k, 48 - 24 * (l / REVIENTA), g.de, sale); });
    }
    e.globos = e.globos.filter((g) => g.t < g.dura);
    // La vecina tira el balde donde se junta la gente: avisa con la sombra y moja a cualquiera.
    if (e.balde) { if (--e.balde.en <= 0) { const { x, y } = e.balde; e.balde = null; sale.push({ que: "balde", x, y }); e.jugadores.forEach((r, k) => { if (largo(r.x - x, r.y - y) < BALDE) moja(e, k, 46, -1, sale); }); } }
    else if (--e.proximo <= 0) { const k = Math.floor(sorteo(e) * TOTAL), r = e.jugadores[k]!, hay = vivo(r); e.balde = { x: entre((hay ? r.x : 0) + (sorteo(e) - 0.5) * 2.4, -6, 6), y: entre((hay ? r.y : -2) + (sorteo(e) - 0.5) * 1.6, -MY + 0.8, 1.6), en: 95 }; e.proximo = Math.round((13 + sorteo(e) * 8) * PASOS); sale.push({ que: "aviso", x: e.balde.x, y: e.balde.y }); }
    const [a, b] = e.puntos; if ((e.fase as Fase) === "fin") return sale;
    if (!e.oro && --e.reloj <= 0) { e.reloj = 0; if (a !== b) { e.fase = "fin"; sale.push({ que: "fin", gana: a > b ? 0 : 1 }); } else { e.oro = true; sale.push({ que: "oro" }); } }
    return sale;
}
