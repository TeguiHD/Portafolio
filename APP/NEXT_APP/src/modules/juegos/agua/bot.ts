import { ALCANCE, BALDE, blanco, CAJAS, equipoDe, llave, MX, MY, QUIETO, R, RANGO, REVIENTA, RUEDAS, seVen, vivo, type Entrada, type Estado } from "./motor";

/**
 * Los bots de la Guerra de agua: van a cargar agua, buscan a quién mojar, rodean lo que tapa y se corren de los globos. Ven lo mismo
 * que una persona. El nivel cambia lo rápido que corren, cada cuánto lo piensan y cuánto se equivocan al apuntar.
 */
export type NivelBot = "facil" | "medio" | "dificil";
const NIVEL: Record<NivelBot, { corre: number; cada: number; error: number; globo: number; aguanta: number }> = {
    facil: { corre: 0.74, cada: 30, error: 0.42, globo: 0.05, aguanta: 0.45 }, medio: { corre: 0.9, cada: 16, error: 0.2, globo: 0.2, aguanta: 0.78 }, dificil: { corre: 1, cada: 8, error: 0.06, globo: 0.45, aguanta: 1 },
};
export interface Cerebro { espera: number; hx: number; hy: number; x: number; y: number; quien: number; riega: boolean; lanza: number; error: number; lado: number; carga: boolean }
export const nuevoCerebro = (): Cerebro => ({ espera: 0, hx: 0, hy: 0, x: 0, y: 0, quien: -1, riega: false, lanza: 0, error: 0, lado: 1, carga: false });

// Una cuadrícula de medio metro para rodear autos y jardineras.
const G = 0.5, NX = Math.floor((2 * MX) / G), NY = Math.floor((2 * MY) / G), celda = (x: number, y: number) => Math.max(0, Math.min(NX - 1, Math.floor((x + MX) / G))) + NX * Math.max(0, Math.min(NY - 1, Math.floor((y + MY) / G)));
const centro = (c: number): [number, number] => [((c % NX) + 0.5) * G - MX, (Math.floor(c / NX) + 0.5) * G - MY];
const TAPADA = Uint8Array.from({ length: NX * NY }, (_, c) => { const [x, y] = centro(c), m = R + 0.04; return +(CAJAS.some((b) => Math.abs(x - b.x) < b.w / 2 + m && Math.abs(y - b.y) < b.h / 2 + m) || RUEDAS.some((b) => Math.hypot(x - b.x, y - b.y) < b.r + m)); });
const lejos = new Int16Array(NX * NY), fila = new Int16Array(NX * NY);
/** Hacia dónde dar el próximo paso para llegar a (hx, hy). */
export function camino(x: number, y: number, hx: number, hy: number): [number, number] {
    const de = celda(x, y); let a = celda(hx, hy); if (TAPADA[a]) { let d = Infinity; for (let c = 0; c < TAPADA.length; c++) if (!TAPADA[c]) { const [u, v] = centro(c), l = Math.hypot(u - hx, v - hy); if (l < d) { d = l; a = c; } } }
    if (de === a || seVen({ x, y }, { x: hx, y: hy })) { const l = Math.hypot(hx - x, hy - y), nx = -(hy - y) / (l || 1) * R, ny = ((hx - x) / (l || 1)) * R; if (l < 0.7 || (seVen({ x: x + nx, y: y + ny }, { x: hx + nx, y: hy + ny }) && seVen({ x: x - nx, y: y - ny }, { x: hx - nx, y: hy - ny }))) return [hx - x, hy - y]; }
    lejos.fill(-1); lejos[a] = 0; fila[0] = a;
    for (let i = 0, n = 1; i < n && lejos[de] < 0; i++) { const c = fila[i]!, cx = c % NX, cy = Math.floor(c / NX); for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const px = cx + u, py = cy + v, k = px + py * NX; if (px < 0 || py < 0 || px >= NX || py >= NY || lejos[k]! >= 0 || (TAPADA[k] && k !== de)) continue; lejos[k] = lejos[c]! + 1; fila[n++] = k; } }
    let mejor = a, d = Infinity; const cx = de % NX, cy = Math.floor(de / NX);
    for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const px = cx + u, py = cy + v, k = px + py * NX; if ((!u && !v) || px < 0 || py < 0 || px >= NX || py >= NY || lejos[k]! < 0 || (u && v && (TAPADA[cx + u + cy * NX] || TAPADA[cx + py * NX]))) continue; const l = lejos[k]! + (u && v ? 0.4 : 0); if (l < d) { d = l; mejor = k; } }
    const [mx, my] = centro(mejor); return [mx - x, my - y];
}

export function pensar(e: Estado, i: number, nivel: NivelBot, c: Cerebro, azar: () => number): Entrada {
    const j = e.jugadores[i]!, n = NIVEL[nivel]; if (e.fase !== "juego" || !vivo(j)) { c.espera = 0; c.carga = false; return QUIETO; }
    if (--c.espera <= 0) {
        c.espera = n.cada + Math.floor(azar() * 6); c.error = (azar() - 0.5) * 2 * n.error; if (azar() < 0.25) c.lado = -c.lado;
        c.quien = blanco(e, i, 30, true); const r = c.quien >= 0 ? e.jugadores[c.quien]! : null, d = r ? Math.hypot(r.x - j.x, r.y - j.y) : 99, ve = !!r && seVen(j, r), [lx, ly] = llave(equipoDe(i));
        // Se queda cargando hasta tener bastante: no se devuelve con dos gotas.
        if (j.agua < 18) c.carga = true; else if (j.agua > 82) c.carga = false;
        if (c.carga) { const alGrifo = Math.hypot(j.x, j.y) + (j.mojado > 45 ? 9 : 0) + 1.5 < Math.hypot(j.x - lx, j.y - ly); [c.hx, c.hy] = alGrifo ? [Math.sign(j.x || 1) * 0.85, 0.3 * c.lado] : [lx, ly]; }
        else if (j.mojado > 74 && d < 6 && nivel !== "facil") [c.hx, c.hy] = [lx, ly + c.lado * 1.6];
        else if (r) { const lejosDe = ve ? 3 : 1.2, k = d > 1e-6 ? lejosDe / d : 0, px = -(r.y - j.y) / (d || 1), py = (r.x - j.x) / (d || 1); c.hx = r.x + (j.x - r.x) * k + px * c.lado * 1.3; c.hy = r.y + (j.y - r.y) * k + py * c.lado * 1.3; }
        else { c.hx = 0; c.hy = c.lado * 1.8; }
        // De un globo o del balde se arranca, si alcanza a verlo.
        const cae = [...e.globos.filter((g) => equipoDe(g.de) !== equipoDe(i)).map((g) => ({ x: g.hx, y: g.hy, r: REVIENTA })), ...(e.balde ? [{ x: e.balde.x, y: e.balde.y, r: BALDE }] : [])].find((g) => Math.hypot(g.x - j.x, g.y - j.y) < g.r + 0.35);
        if (cae && azar() < n.aguanta) { const dx = j.x - cae.x, dy = j.y - cae.y, l = Math.hypot(dx, dy) || 1; c.hx = j.x + (dx / l) * 2 + (l < 0.05 ? c.lado : 0); c.hy = j.y + (dy / l) * 2; c.espera = 14; }
        [c.x, c.y] = camino(j.x, j.y, Math.max(-MX + R, Math.min(MX - R, c.hx)), Math.max(-MY + R, Math.min(MY - R, c.hy)));
        c.riega = !!r && ve && d < RANGO - 0.3 && j.agua > (c.riega ? 1 : 12) && azar() < n.aguanta + 0.2;
        c.lanza = r && j.globos > 0 && d < ALCANCE && d > 1.6 && azar() < n.globo * (ve ? 0.6 : 1) * (r.mojado > 40 ? 1.5 : 1) ? 2 : 0;
    }
    const l = Math.hypot(c.x, c.y), v = l < 0.12 ? 0 : (n.corre * 100) / l, r = c.quien >= 0 ? e.jugadores[c.quien]! : null; let mx = 0, my = 0;
    if (r && vivo(r) && (c.riega || c.lanza)) { const ade = c.lanza ? 38 : 7, dx = r.x + r.vx * ade - j.x, dy = r.y + r.vy * ade - j.y, a = Math.atan2(dy, dx) + c.error, k = Math.min(1, Math.hypot(dx, dy) / ALCANCE) * 100; mx = Math.cos(a) * Math.max(8, k); my = Math.sin(a) * Math.max(8, k); }
    const lanza = c.lanza > 0; if (c.lanza) c.lanza--;
    return { x: Math.round(c.x * v), y: Math.round(c.y * v), mx: Math.round(mx), my: Math.round(my), riega: c.riega, lanza };
}
