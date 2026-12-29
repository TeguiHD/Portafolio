/**
 * La mesa de pool: física sin dibujo ni pantalla, en metros y segundos. Cada bola se desliza hasta que empieza a rodar, y el
 * giro que le dio el taco sigue ahí después del choque: por eso una bola «corrida» avanza y una «con retroceso» vuelve.
 *
 * Solo usa + − × ÷ y raíz cuadrada, que dan lo mismo en cualquier navegador. Así, por enlace, basta con mandar el tiro: los
 * dos equipos llegan a la misma mesa. (Math.sin y compañía no lo garantizan.)
 */
export const LARGO = 2.54, ANCHO = 1.27, R = 0.028575;
export const MX = LARGO / 2, MY = ANCHO / 2;
export const PASO = 1 / 300;
/** Lo más fuerte que pega el taco, en m/s: un saque de los buenos. */
export const V_MAX = 10.5;
const G = 9.81, ROCE = 0.2, RODADURA = 0.0105, GIRO_CAE = 12, REBOTE = 0.955, D2 = 4 * R * R;

export interface Bola { n: number; x: number; y: number; vx: number; vy: number; wx: number; wy: number; wz: number; /** 0 en la mesa; si entró, la tronera más uno. */ fuera: number }
export interface Mesa { bolas: Bola[] }
/** `lado` y `alto`: dónde pega el taco en la blanca, de −1 a 1 (derecha y arriba son positivos). `v` en metros por segundo. */
export interface Tiro { dx: number; dy: number; v: number; lado: number; alto: number }
export type Suceso = { que: "choque"; a: number; b: number; v: number } | { que: "banda"; a: number; v: number } | { que: "entra"; a: number; tronera: number };

/** Boca de las esquinas y de los medios, y dónde cae la bola. */
const C = 0.098, S = 0.074;
export interface Tronera { x: number; y: number; r: number }
export const TRONERAS: readonly Tronera[] = [
    { x: -MX - 0.026, y: MY + 0.026, r: 0.069 }, { x: 0, y: MY + 0.05, r: 0.062 }, { x: MX + 0.026, y: MY + 0.026, r: 0.069 },
    { x: -MX - 0.026, y: -MY - 0.026, r: 0.069 }, { x: 0, y: -MY - 0.05, r: 0.062 }, { x: MX + 0.026, y: -MY - 0.026, r: 0.069 },
];
/** Las bandas: el filo de goma y los labios de cada tronera, con la normal hacia adentro. */
export interface Filo { ax: number; ay: number; bx: number; by: number; nx: number; ny: number; largo: number }
export const FILOS: readonly Filo[] = (() => {
    const l: Filo[] = [], poner = (ax: number, ay: number, bx: number, by: number) => {
        const dx = bx - ax, dy = by - ay, largo = Math.sqrt(dx * dx + dy * dy); let nx = -dy / largo, ny = dx / largo;
        // Hacia adentro: hacia el centro de la mesa, o hacia el hoyo en los labios. Al revés, la bola atraviesa el labio y queda metida en la goma.
        const mx = (ax + bx) / 2, my = (ay + by) / 2, t = TRONERAS.reduce((m, q) => ((q.x - mx) ** 2 + (q.y - my) ** 2 < (m.x - mx) ** 2 + (m.y - my) ** 2 ? q : m));
        const hx = largo < 0.1 ? t.x - mx : -mx, hy = largo < 0.1 ? t.y - my : -my;
        if (nx * hx + ny * hy < 0) { nx = -nx; ny = -ny; }
        l.push({ ax, ay, bx, by, nx, ny, largo });
    };
    for (const s of [1, -1]) {
        for (const e of [1, -1]) {
            poner(e * S, s * MY, e * (MX - C), s * MY);
            poner(e * (MX - C), s * MY, e * (MX - C + 0.058), s * (MY + 0.05));
            poner(e * S, s * MY, e * (S - 0.014), s * (MY + 0.06));
        }
        poner(s * MX, -MY + C, s * MX, MY - C);
        for (const e of [1, -1]) poner(s * MX, e * (MY - C), s * (MX + 0.05), e * (MY - C + 0.058));
    }
    return l;
})();

const bola = (n: number, x: number, y: number): Bola => ({ n, x, y, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0, fuera: 0 });
export const SAQUE_X = -MX / 2, PIE_X = MX / 2;
/** La mesa armada: la 8 al centro y una lisa y una rayada en las puntas de atrás; el resto, revuelto con `azar`. */
export function armar(azar: () => number): Mesa {
    const lisas = [1, 2, 3, 4, 5, 6, 7], rayadas = [9, 10, 11, 12, 13, 14, 15];
    const saca = (l: number[]) => l.splice(Math.floor(azar() * l.length), 1)[0];
    const orden: number[] = new Array(15).fill(0); orden[4] = 8;
    const primera = azar() < 0.5; orden[10] = saca(primera ? lisas : rayadas); orden[14] = saca(primera ? rayadas : lisas);
    const resto = [...lisas, ...rayadas]; for (let i = 0; i < 15; i++) if (!orden[i]) orden[i] = saca(resto);
    const bolas = [bola(0, SAQUE_X, 0)], alto = R * Math.sqrt(3) + 0.00012;
    for (let f = 0, i = 0; f < 5; f++) for (let c = 0; c <= f; c++, i++) bolas.push(bola(orden[i], PIE_X + f * alto + azar() * 0.00005, (c - f / 2) * (2 * R + 0.00014) + azar() * 0.00005));
    return { bolas: bolas.sort((a, b) => a.n - b.n) };
}
export const copiar = (m: Mesa): Mesa => ({ bolas: m.bolas.map((b) => ({ ...b })) });

/** ¿Cabe una bola ahí, dentro de la mesa y sin tocar a otra? */
export function cabe(m: Mesa, x: number, y: number, propia = 0): boolean {
    if (!(Math.abs(x) <= MX - R && Math.abs(y) <= MY - R)) return false;
    return m.bolas.every((b) => b.n === propia || b.fuera || (b.x - x) ** 2 + (b.y - y) ** 2 > D2 * 1.002);
}
/** El lugar libre más cercano, buscando en espiral cuadrada. */
export function lugarLibre(m: Mesa, x: number, y: number, propia = 0, tope = MX - R): [number, number] {
    const a = (v: number, t: number) => Math.max(-t, Math.min(t, v)), limpio = (px: number, py: number): [number, number] => [Math.min(tope, a(px, MX - R)), a(py, MY - R)];
    for (let i = 0; i < 60; i++) for (let j = -i; j <= i; j++) for (const [px, py] of [[j, i], [j, -i], [i, j], [-i, j]]) {
        const [qx, qy] = limpio(x + px * R * 0.4, y + py * R * 0.4); if (cabe(m, qx, qy, propia)) return [qx, qy];
    }
    return limpio(x, y);
}

export const quieta = (b: Bola) => b.vx === 0 && b.vy === 0 && b.wx === 0 && b.wy === 0;
export function pegar(m: Mesa, t: Tiro): void {
    const b = m.bolas[0], k = (2.5 * t.v * 0.5) / R;
    b.vx = t.dx * t.v; b.vy = t.dy * t.v;
    // Pegarle a 0,8 de altura la hace rodar de inmediato; más abajo, gira hacia atrás.
    b.wx = -t.dy * t.alto * k; b.wy = t.dx * t.alto * k; b.wz = t.lado * k;
}

function rozar(b: Bola, dt: number) {
    if (b.wz) { const baja = GIRO_CAE * dt; b.wz = b.wz > baja ? b.wz - baja : b.wz < -baja ? b.wz + baja : 0; }
    let quedan = dt;
    const ux = b.vx - R * b.wy, uy = b.vy + R * b.wx, u = Math.sqrt(ux * ux + uy * uy);
    if (u > 1e-6) { // Se desliza: el paño la frena o la empuja hasta que rueda.
        const t = Math.min(quedan, u / (3.5 * ROCE * G)), ax = (-ux / u) * ROCE * G * t, ay = (-uy / u) * ROCE * G * t;
        b.vx += ax; b.vy += ay; b.wx += (2.5 / R) * ay; b.wy -= (2.5 / R) * ax; quedan -= t;
        if (quedan <= 0) return;
    }
    const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy), f = v - RODADURA * G * quedan;
    if (f <= 0.004) { b.vx = b.vy = b.wx = b.wy = 0; return; }
    b.vx *= f / v; b.vy *= f / v; b.wx = -b.vy / R; b.wy = b.vx / R;
}

function chocar(a: Bola, b: Bola): number {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1, nx = dx / d, ny = dy / d;
    const v = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; if (v <= 0) return 0;
    const j = (v * (1 + REBOTE)) / 2;
    a.vx -= j * nx; a.vy -= j * ny; b.vx += j * nx; b.vy += j * ny;
    return v;
}
/** Rebote en la goma: devuelve menos mientras más fuerte llega, y el giro de lado cambia el ángulo de salida. */
function rebotar(b: Bola, nx: number, ny: number): number {
    const v = -(b.vx * nx + b.vy * ny); if (v <= 0) return 0;
    const e = Math.max(0.6, 0.86 - 0.028 * v), j = v * (1 + e), tx = -ny, ty = nx;
    b.vx += j * nx; b.vy += j * ny;
    // La superficie de la bola contra la goma, a lo largo de la banda.
    const roza = b.vx * tx + b.vy * ty - R * b.wz, tope = 0.17 * j, q = Math.max(-tope, Math.min(tope, -roza / 3.5));
    b.vx += q * tx; b.vy += q * ty; b.wz -= (2.5 / R) * q;
    // La goma le quita la rodada con que venía hacia ella.
    const haciaBanda = b.wx * tx + b.wy * ty, queda = -haciaBanda * 0.25;
    b.wx += (queda - haciaBanda) * tx; b.wy += (queda - haciaBanda) * ty;
    return v;
}

/** Si otra bola la empujó contra la goma, o la partida se guardó con la bola metida ahí, la deja apoyada en el filo. */
function salirDeLaGoma(b: Bola): void {
    if (Math.abs(b.x) < MX - R && Math.abs(b.y) < MY - R) return;
    for (const f of FILOS) {
        const ux = f.bx - f.ax, uy = f.by - f.ay, t = Math.max(0, Math.min(1, ((b.x - f.ax) * ux + (b.y - f.ay) * uy) / (f.largo * f.largo)));
        const ex = b.x - f.ax - ux * t, ey = b.y - f.ay - uy * t, d2 = ex * ex + ey * ey; if (d2 >= R * R) continue;
        const d = Math.sqrt(d2), detras = ex * f.nx + ey * f.ny <= 0, falta = detras ? R + d : R - d, nx = detras || d === 0 ? f.nx : ex / d, ny = detras || d === 0 ? f.ny : ey / d;
        b.x += nx * falta; b.y += ny * falta;
    }
}
const activas: Bola[] = [];
/** Avanza un PASO. Devuelve si algo se sigue moviendo. */
export function paso(m: Mesa, sucesos?: Suceso[]): boolean {
    let mueve = false; activas.length = 0;
    for (const b of m.bolas) if (!b.fuera) { activas.push(b); if (!quieta(b)) mueve = true; }
    if (!mueve) return false;
    let queda = PASO;
    // Se avanza de choque en choque: una bola rápida no atraviesa a otra ni le pega en el ángulo equivocado.
    for (let vueltas = 0; queda > 0 && vueltas < 160; vueltas++) {
        let t = queda, a: Bola | null = null, b: Bola | null = null, nx = 0, ny = 0;
        for (let i = 0; i < activas.length; i++) {
            const p = activas[i], pm = p.vx !== 0 || p.vy !== 0;
            for (let k = i + 1; k < activas.length; k++) {
                const q = activas[k]; if (!pm && q.vx === 0 && q.vy === 0) continue;
                const dx = q.x - p.x, dy = q.y - p.y; if (dx > 0.13 || dx < -0.13 || dy > 0.13 || dy < -0.13) continue;
                const wx = q.vx - p.vx, wy = q.vy - p.vy, h = dx * wx + dy * wy; if (h >= 0) continue;
                const c = dx * dx + dy * dy - D2, w = wx * wx + wy * wy, disc = h * h - w * c; if (disc < 0) continue;
                const cuando = c <= 0 ? 0 : c / (-h + Math.sqrt(disc));
                if (cuando < t) { t = cuando; a = p; b = q; }
            }
            if (!pm || (Math.abs(p.x) < MX - R - 0.04 && Math.abs(p.y) < MY - R - 0.04)) continue;
            for (const f of FILOS) {
                const vn = p.vx * f.nx + p.vy * f.ny, rx = p.x - f.ax, ry = p.y - f.ay;
                if (vn < 0) {
                    const d = rx * f.nx + ry * f.ny, cuando = (d - R) / -vn;
                    if (d > 0 && cuando < t) {
                        const s = Math.max(0, cuando), largo = ((rx + p.vx * s) * (f.bx - f.ax) + (ry + p.vy * s) * (f.by - f.ay)) / f.largo;
                        if (largo >= 0 && largo <= f.largo) { t = s; a = p; b = null; nx = f.nx; ny = f.ny; }
                    }
                }
                // La punta de la goma, donde empieza la tronera.
                const h = rx * p.vx + ry * p.vy; if (h >= 0) continue;
                const c = rx * rx + ry * ry - R * R, w = p.vx * p.vx + p.vy * p.vy, disc = h * h - w * c; if (disc < 0) continue;
                const cuando = c <= 0 ? 0 : c / (-h + Math.sqrt(disc));
                if (cuando < t) { const ex = rx + p.vx * cuando, ey = ry + p.vy * cuando, e = Math.sqrt(ex * ex + ey * ey) || 1; t = cuando; a = p; b = null; nx = ex / e; ny = ey / e; }
            }
        }
        for (const p of activas) { p.x += p.vx * t; p.y += p.vy * t; }
        queda -= t;
        if (!a) break;
        if (b) { const v = chocar(a, b); if (sucesos) sucesos.push({ que: "choque", a: a.n, b: b.n, v }); }
        else { const v = rebotar(a, nx, ny); if (sucesos) sucesos.push({ que: "banda", a: a.n, v }); }
    }
    for (const b of activas) {
        if (quieta(b)) continue;
        rozar(b, PASO);
        const fueraDeSi = Math.abs(b.x) > MX + 0.045 || Math.abs(b.y) > MY + 0.07;
        if (!fueraDeSi && Math.abs(b.x) < MX - 0.05 && Math.abs(b.y) < MY - 0.03) continue;
        let cual = -1, menor = Infinity;
        TRONERAS.forEach((q, i) => { const d = (b.x - q.x) ** 2 + (b.y - q.y) ** 2; if (d < menor) { menor = d; cual = i; } });
        if (menor < TRONERAS[cual].r ** 2 || fueraDeSi) { b.fuera = cual + 1; b.vx = b.vy = b.wx = b.wy = b.wz = 0; b.x = TRONERAS[cual].x; b.y = TRONERAS[cual].y; if (sucesos) sucesos.push({ que: "entra", a: b.n, tronera: cual }); }
    }
    // Lo que quedó encimado por redondeo se separa por igual.
    for (let i = 0; i < activas.length; i++) for (let k = i + 1; k < activas.length; k++) {
        const p = activas[i], q = activas[k]; if (p.fuera || q.fuera) continue;
        const dx = q.x - p.x, dy = q.y - p.y; if (dx > 2 * R || dx < -2 * R || dy > 2 * R || dy < -2 * R) continue;
        const d2 = dx * dx + dy * dy; if (d2 >= D2 || d2 === 0) continue;
        const d = Math.sqrt(d2), s = (2 * R - d) / 2 + 1e-9; p.x -= (dx / d) * s; p.y -= (dy / d) * s; q.x += (dx / d) * s; q.y += (dy / d) * s;
    }
    for (const b of activas) if (!b.fuera) salirDeLaGoma(b);
    return true;
}
/** Juega el tiro hasta que todo se detiene. Con tope: ningún tiro dura más de 40 segundos. */
export function hastaQuieta(m: Mesa, sucesos?: Suceso[]): number { let n = 0; while (n < 12_000 && paso(m, sucesos)) n++; return n; }

export interface Mira { /** Dónde queda la blanca al llegar. */ x: number; y: number; /** A qué bola le pega; 0 si llega a la banda. */ bola: number; /** Hacia dónde sale esa bola y hacia dónde sigue la blanca. */ sale: [number, number] | null; sigue: [number, number] | null; largo: number }
/** Lo que se ve al apuntar: hasta dónde llega la blanca y qué pasa ahí. */
export function mirar(m: Mesa, dx: number, dy: number): Mira {
    const o = m.bolas[0]; let t = Infinity, cual: Bola | null = null;
    for (const b of m.bolas) {
        if (b.n === 0 || b.fuera) continue;
        const ex = b.x - o.x, ey = b.y - o.y, h = ex * dx + ey * dy, c = ex * ex + ey * ey - D2, disc = h * h - c; if (h <= 0 || disc < 0) continue;
        const s = h - Math.sqrt(disc); if (s < t) { t = Math.max(0, s); cual = b; }
    }
    const tx = dx > 0 ? (MX - R - o.x) / dx : dx < 0 ? (-MX + R - o.x) / dx : Infinity, ty = dy > 0 ? (MY - R - o.y) / dy : dy < 0 ? (-MY + R - o.y) / dy : Infinity, banda = Math.max(0, Math.min(tx, ty));
    if (!cual || banda < t) return { x: o.x + dx * banda, y: o.y + dy * banda, bola: 0, sale: null, sigue: null, largo: banda };
    const x = o.x + dx * t, y = o.y + dy * t, nx = (cual.x - x) / (2 * R), ny = (cual.y - y) / (2 * R), k = dx * nx + dy * ny, sx = dx - k * nx, sy = dy - k * ny;
    return { x, y, bola: cual.n, sale: [nx * k, ny * k], sigue: [sx, sy], largo: t };
}
