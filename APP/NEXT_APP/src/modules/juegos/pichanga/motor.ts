/**
 * Pichanga: la física y las reglas, sin dibujo ni red. Avanza de a un paso (60 por segundo) y solo usa + − × ÷ y √, que
 * dan exactamente lo mismo en todos los navegadores: así quien juega a distancia puede adelantar su propia jugada y casi
 * nunca hay que corregirla.
 */
export const PASOS = 60;
export const ANCHO = 900, ALTO = 500, ESQUINA = 56;
/** El arco: de ARCO[0] a ARCO[1] en la altura, con FONDO de red por detrás de la línea. */
export const ARCO: readonly [number, number] = [172, 328];
export const FONDO = 42;
export const R_JUGADOR = 17, R_BALON = 10;
/** Hasta dónde se alcanza el balón, contado desde que se tocan. */
export const ALCANCE = 9;
export const GOLES_GANA = 5, DURACION = 120 * PASOS;
export const CARGA_LLENA = 34;
export const ESPERA_PIQUE = 150, DURA_PIQUE = 9;
export const AUTO = { largo: 176, ancho: 74, carriles: [104, 396] as const, aviso: 130, rapidez: 7 };

export type Equipo = 0 | 1;
export interface Cuerpo { x: number; y: number; vx: number; vy: number }
export interface Jugador extends Cuerpo {
    /** Hacia dónde mira (vector unitario). */
    mx: number; my: number;
    /** Pasos que lleva cargando el tiro; 0 si no carga. */
    carga: number;
    /** Pasos que faltan para poder picar de nuevo. */
    pique: number;
}
export type Fase = "saque" | "juego" | "gol" | "fin";
export interface Estado {
    /** Pasos desde que empezó el partido. */
    t: number;
    fase: Fase;
    /** Pasos que faltan para salir de «saque» o «gol». */
    espera: number;
    /** Pasos que quedan de partido. */
    reloj: number;
    /** El tiempo se acabó empatado: el que hace el gol gana. */
    oro: boolean;
    goles: [number, number];
    balon: Cuerpo;
    /** 0 y 2 atacan hacia la derecha; 1 y 3, hacia la izquierda. */
    jugadores: Jugador[];
    /** El colectivo: null, o el paso en que se avisó, su carril y hacia dónde va. */
    auto: { desde: number; carril: 0 | 1; dir: 1 | -1; x: number } | null;
    proximoAuto: number;
    /** Quién tocó el balón al último, y antes que él. */
    toco: number; antes: number;
    azar: number;
}
/** Lo que pide un jugador en un paso: palanca de −100 a 100 por eje, si aprieta patear y si pica. */
export interface Entrada { x: number; y: number; patea: boolean; pica: boolean }
export const QUIETO: Entrada = { x: 0, y: 0, patea: false, pica: false };

/** Lo que pasó en un paso, para el sonido y el dibujo. */
export type Suceso =
    | { que: "patada"; quien: number; fuerza: number; x: number; y: number }
    | { que: "rebote"; fuerza: number; x: number; y: number }
    | { que: "pique"; quien: number }
    | { que: "gol"; equipo: Equipo; quien: number; propio: boolean }
    | { que: "aviso" } | { que: "saque" } | { que: "oro" }
    | { que: "fin"; gana: Equipo };

export const equipoDe = (i: number): Equipo => (i % 2) as Equipo;
const largo = (x: number, y: number) => Math.sqrt(x * x + y * y);
const entre = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

function sortear(e: Estado): number {
    e.azar = (e.azar + 0x6d2b79f5) >>> 0;
    let t = e.azar;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const LUGARES: readonly [number, number][] = [[300, 250], [600, 250], [150, 250], [750, 250]];
function acomodar(e: Estado, saca: Equipo | null) {
    e.balon = { x: ANCHO / 2, y: ALTO / 2, vx: 0, vy: 0 };
    e.jugadores = LUGARES.map(([x, y], i) => ({ x: saca !== null && i === saca ? ANCHO / 2 + (saca ? 44 : -44) : x, y, vx: 0, vy: 0, mx: equipoDe(i) ? -1 : 1, my: 0, carga: 0, pique: 0 }));
    e.auto = null; e.proximoAuto = Math.max(e.proximoAuto, e.t + 8 * PASOS); e.toco = -1; e.antes = -1;
}
export function nuevoPartido(semilla: number): Estado {
    const e: Estado = { t: 0, fase: "saque", espera: 60, reloj: DURACION, oro: false, goles: [0, 0], balon: { x: 0, y: 0, vx: 0, vy: 0 }, jugadores: [], auto: null, proximoAuto: 0, toco: -1, antes: -1, azar: semilla >>> 0 };
    acomodar(e, null);
    e.proximoAuto = Math.round((14 + sortear(e) * 10) * PASOS);
    return e;
}
export const copiar = (e: Estado): Estado => ({ ...e, goles: [e.goles[0], e.goles[1]], balon: { ...e.balon }, jugadores: e.jugadores.map((j) => ({ ...j })), auto: e.auto && { ...e.auto } });

/** Separa dos círculos y reparte el choque según su peso (1 / masa). */
function chocar(a: Cuerpo, ra: number, pa: number, b: Cuerpo, rb: number, pb: number, rebote: number): number {
    const dx = b.x - a.x, dy = b.y - a.y, d = largo(dx, dy), min = ra + rb;
    if (d >= min) return 0;
    const nx = d > 0.001 ? dx / d : 1, ny = d > 0.001 ? dy / d : 0, falta = min - d, suma = pa + pb;
    a.x -= (nx * falta * pa) / suma; a.y -= (ny * falta * pa) / suma; b.x += (nx * falta * pb) / suma; b.y += (ny * falta * pb) / suma;
    const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    if (v >= 0) return 0;
    const k = (-(1 + rebote) * v) / suma;
    a.vx -= nx * k * pa; a.vy -= ny * k * pa; b.vx += nx * k * pb; b.vy += ny * k * pb;
    return -v;
}

/** Los bordes de la cancha para un círculo de radio r. El arco está abierto: adentro mandan los postes y la red. */
function bordes(c: Cuerpo, r: number, rebote: number): number {
    let golpe = 0;
    const pared = (nx: number, ny: number, falta: number) => {
        c.x += nx * falta; c.y += ny * falta;
        const v = c.vx * nx + c.vy * ny;
        if (v < 0) { golpe = Math.max(golpe, -v); c.vx -= (1 + rebote) * v * nx; c.vy -= (1 + rebote) * v * ny; }
    };
    if (c.y < r) pared(0, 1, r - c.y);
    if (c.y > ALTO - r) pared(0, -1, c.y - ALTO + r);
    const dentro = c.x < 0 || c.x > ANCHO;
    if (dentro) {
        if (c.y < ARCO[0] + r) pared(0, 1, ARCO[0] + r - c.y);
        if (c.y > ARCO[1] - r) pared(0, -1, c.y - ARCO[1] + r);
        if (c.x < r - FONDO) pared(1, 0, r - FONDO - c.x);
        if (c.x > ANCHO + FONDO - r) pared(-1, 0, c.x - ANCHO - FONDO + r);
        return golpe;
    }
    for (const x of [0, ANCHO]) for (const y of ARCO) { // Los cuatro postes.
        const dx = c.x - x, dy = c.y - y, d = largo(dx, dy);
        if (d < r && d > 0.001) pared(dx / d, dy / d, r - d);
    }
    if (c.y <= ARCO[0] || c.y >= ARCO[1]) {
        if (c.x < r) pared(1, 0, r - c.x);
        if (c.x > ANCHO - r) pared(-1, 0, c.x - ANCHO + r);
    }
    // Las esquinas van cortadas en diagonal: el balón nunca queda atrapado.
    const S = Math.SQRT1_2;
    for (const sx of [1, -1]) for (const sy of [1, -1]) {
        const x = sx > 0 ? c.x : ANCHO - c.x, y = sy > 0 ? c.y : ALTO - c.y, d = (x + y - ESQUINA) * S;
        if (d < r) pared(sx * S, sy * S, r - d);
    }
    return golpe;
}

/** El colectivo empuja hacia el lado más cercano, sin hacer daño. Devuelve si tocó. */
function apartar(c: Cuerpo, r: number, a: NonNullable<Estado["auto"]>): boolean {
    const cy = AUTO.carriles[a.carril], mx = AUTO.largo / 2 + r, my = AUTO.ancho / 2 + r, dx = c.x - a.x, dy = c.y - cy;
    if (Math.abs(dx) >= mx || Math.abs(dy) >= my) return false;
    const fx = mx - Math.abs(dx), fy = my - Math.abs(dy);
    if (fy <= fx) { const s = dy < 0 ? -1 : 1; c.y += s * Math.min(fy, 9); c.vy = s * Math.max(Math.abs(c.vy), 3.2); c.vx += a.dir * 0.4; }
    else { const s = dx < 0 ? -1 : 1; c.x += s * fx; c.vx = s === a.dir ? a.dir * (AUTO.rapidez + 0.6) : c.vx * -0.5; }
    return true;
}

const ACELERA = 0.215, ROCE = 0.945, ROCE_BALON = 0.988, CARGANDO = 0.72;

/** Avanza un paso. Cambia `e` en el lugar y devuelve lo que pasó. */
export function paso(e: Estado, entradas: readonly Entrada[]): Suceso[] {
    const s: Suceso[] = [];
    if (e.fase === "fin") return s;
    e.t++;
    if (e.espera > 0 && --e.espera === 0) {
        if (e.fase === "gol") {
            if (e.oro || Math.max(...e.goles) >= GOLES_GANA) { e.fase = "fin"; s.push({ que: "fin", gana: e.goles[0] > e.goles[1] ? 0 : 1 }); return s; }
            // Saca el equipo que recibió el gol: el que está del lado donde quedó el balón.
            acomodar(e, e.balon.x < ANCHO / 2 ? 0 : 1); e.fase = "saque"; e.espera = 45;
        } else { e.fase = "juego"; s.push({ que: "saque" }); }
    }
    if (e.fase === "saque") return s;
    if (e.fase === "juego" && !e.oro && --e.reloj <= 0) {
        if (e.goles[0] === e.goles[1]) { e.oro = true; s.push({ que: "oro" }); }
        else { e.fase = "fin"; s.push({ que: "fin", gana: e.goles[0] > e.goles[1] ? 0 : 1 }); return s; }
    }

    const b = e.balon;
    // El orden se alterna: si dos llegan juntos al balón, no gana siempre el mismo.
    for (const i of e.t % 2 ? [0, 1, 2, 3] : [3, 2, 1, 0]) {
        const j = e.jugadores[i], q = entradas[i] ?? QUIETO;
        let x = entre(q.x, -100, 100) / 100, y = entre(q.y, -100, 100) / 100;
        const l = largo(x, y);
        if (l > 1) { x /= l; y /= l; }
        if (l > 0.12) { const n = largo(x, y); j.mx = x / n; j.my = y / n; }
        const k = ACELERA * (j.carga ? CARGANDO : 1);
        j.vx += x * k; j.vy += y * k;
        if (j.pique > 0) j.pique--;
        else if (q.pica && l > 0.12) { j.pique = ESPERA_PIQUE; s.push({ que: "pique", quien: i }); }
        if (j.pique > ESPERA_PIQUE - DURA_PIQUE) { j.vx += j.mx * 0.62; j.vy += j.my * 0.62; }

        const dx = b.x - j.x, dy = b.y - j.y, d = largo(dx, dy), cerca = d < R_JUGADOR + R_BALON + ALCANCE;
        if (q.patea) { if (j.carga < CARGA_LLENA) j.carga++; }
        else if (j.carga) {
            if (cerca && e.fase === "juego") {
                const f = 6.1 + 5.2 * (j.carga / CARGA_LLENA), nx = d > 0.001 ? dx / d : j.mx, ny = d > 0.001 ? dy / d : j.my;
                // Sale hacia donde se mira más que hacia donde está el balón: se siente intención, no billar.
                let ax = j.mx * 0.72 + nx * 0.28, ay = j.my * 0.72 + ny * 0.28; const n = largo(ax, ay) || 1; ax /= n; ay /= n;
                b.vx = ax * f + j.vx * 0.35; b.vy = ay * f + j.vy * 0.35;
                j.vx -= ax * 0.5; j.vy -= ay * 0.5;
                if (e.toco !== i) { e.antes = e.toco; e.toco = i; }
                s.push({ que: "patada", quien: i, fuerza: j.carga / CARGA_LLENA, x: b.x, y: b.y });
            }
            j.carga = 0;
        }
        // Conducir: con el balón al pie, lo acompaña un poco por delante. Otro jugador encima lo suelta.
        if (cerca && !s.some((z) => z.que === "patada" && z.quien === i)) {
            const px = j.x + j.mx * (R_JUGADOR + R_BALON), py = j.y + j.my * (R_JUGADOR + R_BALON);
            b.vx += (px - b.x) * 0.026 + (j.vx - b.vx) * 0.075; b.vy += (py - b.y) * 0.026 + (j.vy - b.vy) * 0.075;
        }
    }

    for (const j of e.jugadores) { j.vx *= ROCE; j.vy *= ROCE; j.x += j.vx; j.y += j.vy; }
    b.vx *= ROCE_BALON; b.vy *= ROCE_BALON; b.x += b.vx; b.y += b.vy;

    if (e.fase === "juego" || e.auto) {
        if (e.auto) {
            const a = e.auto, va = e.t - a.desde;
            if (va > AUTO.aviso) {
                a.x += a.dir * AUTO.rapidez;
                if (a.dir > 0 ? a.x > ANCHO + 260 : a.x < -260) { e.auto = null; e.proximoAuto = e.t + Math.round((22 + sortear(e) * 14) * PASOS); }
            }
        } else if (e.t >= e.proximoAuto) {
            const dir = sortear(e) < 0.5 ? 1 : -1;
            e.auto = { desde: e.t, carril: sortear(e) < 0.5 ? 0 : 1, dir, x: dir > 0 ? -260 : ANCHO + 260 };
            s.push({ que: "aviso" });
        }
    }
    if (e.auto) { for (const j of e.jugadores) apartar(j, R_JUGADOR, e.auto); if (apartar(b, R_BALON, e.auto)) s.push({ que: "rebote", fuerza: 4, x: b.x, y: b.y }); }

    for (let i = 0; i < 4; i++) for (let k = i + 1; k < 4; k++) chocar(e.jugadores[i], R_JUGADOR, 1, e.jugadores[k], R_JUGADOR, 1, 0.35);
    e.jugadores.forEach((j, i) => { if (chocar(j, R_JUGADOR, 0.45, b, R_BALON, 1.6, 0.3) > 0 && e.toco !== i) { e.antes = e.toco; e.toco = i; } });
    for (const j of e.jugadores) bordes(j, R_JUGADOR, 0.1);
    const golpe = bordes(b, R_BALON, 0.72);
    if (golpe > 1.2) s.push({ que: "rebote", fuerza: golpe, x: b.x, y: b.y });

    if (e.fase === "juego" && (b.x < -R_BALON || b.x > ANCHO + R_BALON)) {
        const equipo: Equipo = b.x > ANCHO / 2 ? 0 : 1;
        e.goles[equipo]++; e.fase = "gol"; e.espera = 130;
        s.push({ que: "gol", equipo, quien: e.toco, propio: e.toco >= 0 && equipoDe(e.toco) !== equipo });
    }
    return s;
}

/** El reloj como se lee en la cancha: 1:07. */
export const reloj = (e: Estado) => { const s = Math.max(0, Math.ceil(e.reloj / PASOS)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
