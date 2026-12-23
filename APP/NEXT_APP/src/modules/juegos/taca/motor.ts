/**
 * Taca-taca: la física y las reglas, sin dibujo ni red. Avanza de a un paso (60 por segundo) y solo usa + − × ÷ y √, que dan
 * exactamente lo mismo en todos los navegadores: así quien juega a distancia adelanta su propia jugada sin adivinar.
 *
 * La mesa se mide en milímetros desde el centro: x a lo largo (el equipo 0 ataca hacia +x) e y a lo ancho (+y se aleja del
 * equipo 0). El pie de cada mono cuelga de su barra: `g` es cuánto se corrió hacia adelante o atrás, y con eso sube.
 */
export const PASOS = 60;
export const MX = 600, MY = 340;
/** Medio ancho del arco. */
export const ARCO = 130;
export const R = 16;
/** El pie: medio ancho (a lo largo de la barra) y medio grueso. */
export const PIE = { ancho: 12, grueso: 8 };
/** De la barra al pie. */
export const PIERNA = 75;
/** Entre qué distancias, contadas hacia adelante desde la barra, se le puede pegar a la bola. */
export const ATRAS = -36, ADELANTE = 68;
export const GOLES_GANA = 5;
export const CARGA_LLENA = 18;

export type Equipo = 0 | 1;
export interface Barra { x: number; equipo: Equipo; /** Dónde va cada mono en la barra, con ella al centro. */ monos: readonly number[]; /** Cuánto se mueve hacia cada lado. */ corre: number }
const UNO = [0], DOS = [-122, 122], TRES = [-198, 0, 198], CINCO = [-228, -114, 0, 114, 228];
export const BARRAS: readonly Barra[] = [
    { x: -525, equipo: 0, monos: UNO, corre: 124 }, { x: -375, equipo: 0, monos: DOS, corre: 168 }, { x: -225, equipo: 1, monos: TRES, corre: 92 }, { x: -75, equipo: 0, monos: CINCO, corre: 62 },
    { x: 75, equipo: 1, monos: CINCO, corre: 62 }, { x: 225, equipo: 0, monos: TRES, corre: 92 }, { x: 375, equipo: 1, monos: DOS, corre: 168 }, { x: 525, equipo: 1, monos: UNO, corre: 124 },
];
export const ladoDe = (e: Equipo): 1 | -1 => (e ? -1 : 1);

/** 0 parados, 1 levantados (la bola pasa por debajo), 2 pegando, 3 volviendo. */
export type Modo = 0 | 1 | 2 | 3;
export interface EstadoBarra { y: number; vy: number; g: number; vg: number; modo: Modo; /** Ya tocó la bola en este golpe. */ dio: boolean }
export interface Bola { x: number; y: number; vx: number; vy: number }
export type Fase = "saque" | "juego" | "gol" | "fin";
export interface Estado {
    t: number;
    fase: Fase;
    /** Pasos que faltan para salir de «saque» o «gol». */
    espera: number;
    goles: [number, number];
    bola: Bola;
    barras: EstadoBarra[];
    /** Pasos que cada equipo lleva cargando, y qué barra tiene en la mano. */
    carga: [number, number]; mano: [number, number];
    /** Quién la tocó al último; −1 si nadie. */
    toco: Equipo | -1;
    /** Hacia quién sale el próximo saque. */
    saca: Equipo;
    /** Pasos que la bola lleva casi detenida. */
    quieta: number;
    azar: number;
}
/** Lo que pide una persona: a qué altura van sus barras (−100 a 100) y si mantiene el golpe. */
export interface Entrada { y: number; patea: boolean }
export const QUIETO: Entrada = { y: 0, patea: false };

export type Suceso =
    | { que: "saque" } | { que: "empujon" }
    | { que: "golpe"; equipo: Equipo; fuerza: number; x: number; y: number }
    | { que: "toque"; fuerza: number; x: number; y: number }
    | { que: "borde"; fuerza: number; x: number; y: number }
    | { que: "gol"; equipo: Equipo; y: number; fuerza: number }
    | { que: "fin"; gana: Equipo };

const entre = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const acercar = (v: number, a: number, d: number) => (v < a ? Math.min(a, v + d) : Math.max(a, v - d));
function sortear(e: Estado): number {
    e.azar = (e.azar + 0x6d2b79f5) >>> 0;
    let t = e.azar;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function nuevoPartido(semilla: number): Estado {
    const e: Estado = {
        t: 0, fase: "saque", espera: 60, goles: [0, 0], bola: { x: 0, y: MY - R, vx: 0, vy: 0 }, barras: BARRAS.map(() => ({ y: 0, vy: 0, g: 0, vg: 0, modo: 0, dio: false })),
        carga: [0, 0], mano: [3, 4], toco: -1, saca: 0, quieta: 0, azar: semilla >>> 0,
    };
    e.saca = sortear(e) < 0.5 ? 0 : 1;
    return e;
}
export const copiar = (e: Estado): Estado => ({ ...e, goles: [e.goles[0], e.goles[1]], bola: { ...e.bola }, barras: e.barras.map((b) => ({ ...b })), carga: [e.carga[0], e.carga[1]], mano: [e.mano[0], e.mano[1]] });

/** La bola entra por el hoyo del costado, a media mesa, y rueda hacia quien recibió el gol. */
function sacar(e: Estado) {
    const abajo = sortear(e) < 0.5 ? 1 : -1;
    e.bola = { x: 0, y: abajo * (MY - R), vx: -ladoDe(e.saca) * (0.5 + sortear(e) * 0.5), vy: -abajo * (5.2 + sortear(e) * 2.2) };
    e.quieta = 0; e.toco = -1;
}

/** La barra que conviene tener en la mano: la que alcanza la bola, o la que la va a recibir. Cambia solo si vale la pena. */
function elegir(e: Estado, equipo: Equipo): number {
    const lado = ladoDe(equipo), x = e.bola.x + entre(e.bola.vx * 8, -170, 170);
    const costo = (i: number) => { const d = (x - BARRAS[i].x) * lado; return (d >= ATRAS ? Math.abs(d) : 40 - d * 1.5) - (i === e.mano[equipo] ? 14 : 0); };
    let mejor = e.mano[equipo];
    for (let i = 0; i < 8; i++) if (BARRAS[i].equipo === equipo && costo(i) < costo(mejor)) mejor = i;
    return mejor;
}

/** Cuánto se abre un tiro pegado con la orilla del pie. */
export const CURVA = 0.44;
/** Lo rápido que va el pie en un toque suelto; cargado, más del doble. */
const PEGA = 11;
const TROZOS = 5, ROCE = 0.991, TOPE = 40, ALTO_TOCA = 24;
/** Avanza un paso. Cambia `e` en el lugar y devuelve lo que pasó. */
export function paso(e: Estado, entradas: readonly Entrada[]): Suceso[] {
    const s: Suceso[] = [];
    if (e.fase === "fin") return s;
    e.t++;
    if (e.espera > 0 && --e.espera === 0) {
        if (e.fase === "gol") {
            if (Math.max(...e.goles) >= GOLES_GANA) { e.fase = "fin"; s.push({ que: "fin", gana: e.goles[0] > e.goles[1] ? 0 : 1 }); return s; }
            e.fase = "saque"; e.espera = 40; e.bola = { x: 0, y: MY - R, vx: 0, vy: 0 }; e.toco = -1;
        } else { e.fase = "juego"; sacar(e); s.push({ que: "saque" }); }
    }
    const b = e.bola, viva = e.fase === "juego";

    // Las manos: qué barra manda cada equipo, y qué hace con los pies.
    for (const equipo of [0, 1] as const) {
        const q = entradas[equipo] ?? QUIETO, lado = ladoDe(equipo);
        if (viva) e.mano[equipo] = elegir(e, equipo);
        const mano = e.mano[equipo], y = entre(q.y, -100, 100) / 100;
        const suelta = !q.patea && e.carga[equipo] > 0;
        BARRAS.forEach((f, i) => {
            if (f.equipo !== equipo) return;
            const o = e.barras[i], cerca = i === mano || Math.abs(f.x - BARRAS[mano].x) <= 150;
            // Con dos manos se mueven bien dos barras; las demás llegan, pero más lento.
            const quiere = entre((y * f.corre - o.y) * 0.42, cerca ? -16 : -6, cerca ? 16 : 6);
            o.vy += entre(quiere - o.vy, -4.5, 4.5);
            // Un tiro propio que viene de atrás pasa por debajo de los de adelante; un pase suave, no.
            const pasa = viva && e.toco === equipo && b.vx * lado > 13 && (f.x - b.x) * lado > 0 && (f.x - b.x) * lado < 330;
            if (i === mano && suelta) { o.modo = 2; o.vg = lado * (PEGA + 13 * (e.carga[equipo] / CARGA_LLENA)); o.dio = false; }
            else if (o.modo === 2) return;
            else if (pasa || (i === mano && q.patea)) o.modo = 1;
            else if (o.modo === 1) o.modo = 3;
            const meta = o.modo === 1 ? -lado * 71 : 0;
            if (o.modo !== 2) { o.vg = acercar(o.g, meta, o.modo === 1 ? 17 : 9) - o.g; if (o.modo === 3 && Math.abs(o.g) < 2) { o.modo = 0; o.vg = -o.g; } }
        });
        e.carga[equipo] = q.patea ? Math.min(CARGA_LLENA, e.carga[equipo] + 1) : 0;
    }

    let toque = 0, borde = 0;
    for (let k = 0; k < TROZOS; k++) {
        BARRAS.forEach((f, i) => {
            const o = e.barras[i];
            o.y += o.vy / TROZOS; if (Math.abs(o.y) > f.corre) { o.y = entre(o.y, -f.corre, f.corre); o.vy = 0; }
            o.g += o.vg / TROZOS;
            if (o.modo === 2 && Math.abs(o.g) > 60 && o.g * o.vg > 0) { o.modo = 3; o.vg = 0; }
        });
        if (!viva && e.fase !== "gol") continue;
        b.x += b.vx / TROZOS; b.y += b.vy / TROZOS;
        if (viva) BARRAS.forEach((f, i) => {
            const o = e.barras[i], dx = b.x - f.x - o.g;
            if (o.modo === 1 || o.modo === 3 || Math.abs(dx) > R + PIE.grueso || PIERNA - Math.sqrt(PIERNA * PIERNA - o.g * o.g) > ALTO_TOCA) return;
            const lado = ladoDe(f.equipo);
            // Al pegar, el pie baja por detrás de la bola: si ella ya quedó atrás, le pasa por encima.
            if (o.modo === 2 && dx * lado < -6) return;
            for (const m of f.monos) {
                const dy = b.y - o.y - m;
                if (Math.abs(dy) > R + PIE.ancho) continue;
                const ex = dx - entre(dx, -PIE.grueso, PIE.grueso), ey = dy - entre(dy, -PIE.ancho, PIE.ancho), d = Math.sqrt(ex * ex + ey * ey);
                if (d >= R) continue;
                let nx: number, ny: number, falta: number;
                if (d < 0.001) { nx = o.modo === 2 ? lado : dx < 0 ? -1 : 1; ny = 0; falta = R + PIE.grueso - dx * nx; } else { nx = ex / d; ny = ey / d; falta = R - d; }
                b.x += nx * falta; b.y += ny * falta;
                // La cara del pie es apenas curva: pegarle corrido la manda en diagonal.
                if (ey === 0) { ny = (dy / PIE.ancho) * (o.modo === 2 ? CURVA : 0.14); const l = Math.sqrt(1 + ny * ny); nx /= l; ny /= l; }
                const rx = b.vx - o.vg, ry = b.vy - o.vy, vn = rx * nx + ry * ny;
                if (vn >= 0) continue;
                const tx = -ny, ty = nx, vt = rx * tx + ry * ty, rebote = o.modo === 2 ? 0.5 : 0.28;
                b.vx = o.vg - rebote * vn * nx + vt * 0.72 * tx; b.vy = o.vy - rebote * vn * ny + vt * 0.72 * ty;
                e.toco = f.equipo;
                if (o.modo === 2 && !o.dio) { o.dio = true; s.push({ que: "golpe", equipo: f.equipo, fuerza: entre((Math.abs(o.vg) - PEGA) / 13, 0, 1), x: b.x, y: b.y }); } else toque = Math.max(toque, -vn);
            }
        });
        // Los costados y el fondo; el arco está abierto y tiene dos postes.
        if (Math.abs(b.y) > MY - R) { const n = b.y > 0 ? 1 : -1; b.y = n * (MY - R); if (b.vy * n > 0) { borde = Math.max(borde, b.vy * n); b.vy *= -0.76; b.vx *= 0.985; } }
        if (Math.abs(b.x) > MX - R) {
            const n = b.x > 0 ? 1 : -1;
            if (Math.abs(b.y) >= ARCO) { b.x = n * (MX - R); if (b.vx * n > 0) { borde = Math.max(borde, b.vx * n); b.vx *= -0.72; } }
            else if (Math.abs(b.x) < MX + R) for (const p of [-ARCO, ARCO]) {
                const dx = b.x - n * MX, dy = b.y - p, d = Math.sqrt(dx * dx + dy * dy);
                if (d >= R || d < 0.001) continue;
                const v = (b.vx * dx + b.vy * dy) / d; b.x += (dx / d) * (R - d); b.y += (dy / d) * (R - d);
                if (v < 0) { borde = Math.max(borde, -v); b.vx -= (1.7 * v * dx) / d; b.vy -= (1.7 * v * dy) / d; }
            }
            if (e.fase === "gol") { if (Math.abs(b.x) > MX + 46) { b.x = n * (MX + 46); b.vx = 0; b.vy *= 0.8; } if (Math.abs(b.x) > MX && Math.abs(b.y) > ARCO - R) { b.y = entre(b.y, R - ARCO, ARCO - R); b.vy = 0; } }
        }
    }
    if (toque > 1.4) s.push({ que: "toque", fuerza: toque, x: b.x, y: b.y });
    if (borde > 1.4) s.push({ que: "borde", fuerza: borde, x: b.x, y: b.y });
    if (!viva) return s;

    b.vx *= ROCE; b.vy *= ROCE;
    let v = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    if (v > TOPE) { b.vx *= TOPE / v; b.vy *= TOPE / v; v = TOPE; }
    // Las orillas y el fondo suben apenas, y el campo cae hacia los pies: la bola lenta siempre rueda hasta alguien.
    if (Math.abs(b.y) > MY - 60) b.vy -= (b.y > 0 ? 1 : -1) * 0.075;
    // Las esquinas del arquero tienen rampa: él no llega hasta allá.
    if (Math.abs(b.x) > MX - 52 && Math.abs(b.y) > ARCO - R) b.vx -= (b.x > 0 ? 1 : -1) * 0.08;
    if (Math.abs(b.x) > 440 && Math.abs(b.y) > ARCO) b.vy -= (b.y > 0 ? 1 : -1) * 0.075;
    if (v < 4) {
        let cae = 1e9;
        for (const f of BARRAS) { const d = f.x + ladoDe(f.equipo) * 28 - b.x; if (Math.abs(d) < Math.abs(cae)) cae = d; }
        if (Math.abs(cae) > 6) b.vx += (cae > 0 ? 1 : -1) * 0.1;
    }
    e.quieta = v < 0.9 ? e.quieta + 1 : Math.max(0, e.quieta - 2);
    if (e.quieta > 170) { e.quieta = 0; const n = b.y > 0 ? -1 : 1; b.vx = (sortear(e) - 0.5) * 9; b.vy = n * (3 + sortear(e) * 3); s.push({ que: "empujon" }); }

    if (Math.abs(b.x) > MX + R * 0.6) {
        const equipo: Equipo = b.x > 0 ? 0 : 1;
        e.goles[equipo]++; e.fase = "gol"; e.espera = 110; e.saca = equipo ? 0 : 1;
        s.push({ que: "gol", equipo, y: b.y, fuerza: v });
    }
    return s;
}
