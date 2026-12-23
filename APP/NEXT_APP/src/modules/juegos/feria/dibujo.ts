import { nitidez } from "../comun/nitidez";
import { ALTO, ANCHO, apuro, FRUTAS, LINEA, MANO, type Estado, type Suceso } from "./motor";

/**
 * La Feria en un canvas 2D. Cada fruta son dos dibujos hechos una vez: el cuerpo, que gira con ella, y la luz, que se queda quieta
 * porque el sol no gira. Con eso un círculo pintado se lee como una pelota que rueda.
 */
type G = CanvasRenderingContext2D;
const TAU = Math.PI * 2, MARGEN = 1.42;
export const TINTE = ["#7a4bc4", "#e8364c", "#8f2350", "#ffd23a", "#ff8b22", "#d02a35", "#ffb07c", "#86b25c", "#ecdca4", "#dd7a2a", "#3f9a4c"];

function disco(g: G, x: number, y: number, r: number, color: string) { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
function linea(g: G, color: string, ancho: number, ...p: number[]) {
    g.strokeStyle = color; g.lineWidth = ancho; g.lineCap = "round"; g.beginPath(); g.moveTo(p[0]!, p[1]!);
    if (p.length === 4) g.lineTo(p[2]!, p[3]!); else g.quadraticCurveTo(p[2]!, p[3]!, p[4]!, p[5]!); g.stroke();
}
function hoja(g: G, x: number, y: number, giro: number, largo: number, color = "#4c9a45") {
    g.save(); g.translate(x, y); g.rotate(giro); g.fillStyle = color; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(largo * 0.5, -largo * 0.42, largo, 0); g.quadraticCurveTo(largo * 0.5, largo * 0.42, 0, 0); g.fill();
    linea(g, "#ffffff40", 0.035, 0, 0, largo * 0.85, 0); g.restore();
}
/** Pecas repartidas parejo sobre la esfera, más juntas hacia el borde, como se verían en una pelota. */
function pecas(g: G, n: number, r: number, color: string, alto = 1) {
    for (let i = 0; i < n; i++) { const a = i * 2.39996, d = Math.sin((Math.sqrt((i + 0.5) / n) * Math.PI) / 2) * 0.9; g.fillStyle = color; g.beginPath(); g.ellipse(Math.cos(a) * d, Math.sin(a) * d, r * Math.sqrt(1 - d * d * 0.7), r * alto, a, 0, TAU); g.fill(); }
}
/** Gajos: meridianos de polo a polo, para el zapallo, el melón y la sandía. */
function gajos(g: G, n: number, pinta: (x: number, i: number) => void) { for (let i = 0; i <= n; i++) pinta(Math.cos((i / n) * Math.PI), i); }

const CUERPO: ((g: G) => void)[] = [
    (g) => { disco(g, 0, 0, 1, TINTE[0]!); disco(g, -0.2, 0.25, 0.62, "#8a5cd466"); linea(g, "#5b3d23", 0.16, 0, -0.9, 0.05, -1.1, 0.22, -1.24); },
    (g) => {
        disco(g, 0, 0, 1, TINTE[1]!); pecas(g, 26, 0.075, "#ffd98a", 1.5);
        for (let i = -2; i <= 2; i++) hoja(g, 0, -0.82, -Math.PI / 2 + i * 0.95, i ? 0.62 : 0.4, i % 2 ? "#3f8f3d" : "#57ab4a"); linea(g, "#3f8f3d", 0.12, 0, -0.85, 0.04, -1.2);
    },
    (g) => { disco(g, 0, 0, 1, TINTE[2]!); disco(g, 0.3, 0.2, 0.55, "#b0366633"); linea(g, "#5e1233", 0.07, 0, -0.95, 0.42, 0, 0.06, 0.94); linea(g, "#5b3d23", 0.13, 0, -0.9, 0.02, -1.08, 0.12, -1.24); },
    (g) => { g.fillStyle = TINTE[3]!; g.beginPath(); g.ellipse(0, 0, 1, 1, 0, 0, TAU); g.fill(); pecas(g, 46, 0.035, "#e0a90c88"); disco(g, 0.98, 0, 0.17, "#f4c224"); disco(g, 1.08, 0, 0.07, "#c99a10"); disco(g, -0.99, 0, 0.12, "#f4c224"); hoja(g, -0.96, -0.02, -2.2, 0.5); },
    (g) => { disco(g, 0, 0, 1, TINTE[4]!); pecas(g, 70, 0.03, "#d9630988"); for (let i = 0; i < 5; i++) hoja(g, 0, -0.72, i * 1.2566 - 0.3, 0.2, "#4c8f3a"); disco(g, 0, -0.72, 0.07, "#6f4a22"); },
    (g) => {
        disco(g, 0, 0, 1, TINTE[5]!); for (let i = 0; i < 9; i++) { const a = -2.4 + i * 0.22; linea(g, "#ffcf6a3a", 0.06, Math.cos(a) * 0.2, -0.62 + Math.sin(a) * 0.1, Math.cos(a) * 0.8, -0.1, Math.cos(a) * 0.72, 0.62); }
        g.fillStyle = "#7c1620"; g.beginPath(); g.ellipse(0, -0.78, 0.34, 0.13, 0, 0, TAU); g.fill(); linea(g, "#5b3d23", 0.1, 0, -0.76, 0, -1.04, 0.14, -1.26); hoja(g, 0.07, -1.02, -0.35, 0.58);
    },
    (g) => { disco(g, 0, 0, 1, TINTE[6]!); disco(g, 0.32, 0.22, 0.72, "#ff6f6855"); disco(g, 0.5, 0.36, 0.42, "#f2485033"); linea(g, "#e2795d", 0.055, 0.02, -0.94, 0.5, -0.1, 0.1, 0.92); linea(g, "#5b3d23", 0.1, 0, -0.92, 0.06, -1.14); hoja(g, 0.03, -0.98, 0.25, 0.7); hoja(g, 0, -0.98, 2.75, 0.52, "#57ab4a"); },
    (g) => {
        disco(g, 0, 0, 1, TINTE[7]!); g.save(); g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.clip();
        for (let f = -4; f <= 4; f++) for (let c = -4; c <= 4; c++) {
            const u = (c + (f % 2 ? 0.5 : 0)) * 0.3, v = f * 0.26, d = Math.hypot(u, v); if (d > 1.15) continue; const k = 1 + d * d * -0.16;
            g.fillStyle = (f + c) % 2 ? "#97c26c" : "#7ba553"; g.strokeStyle = "#567f3a"; g.lineWidth = 0.035; g.beginPath(); g.moveTo(u * k - 0.14, v * k - 0.1); g.quadraticCurveTo(u * k - 0.13, v * k + 0.15, u * k, v * k + 0.17); g.quadraticCurveTo(u * k + 0.13, v * k + 0.15, u * k + 0.14, v * k - 0.1); g.closePath(); g.fill(); g.stroke();
        }
        g.restore(); linea(g, "#5b3d23", 0.12, 0, -0.95, 0.03, -1.17);
    },
    (g) => {
        disco(g, 0, 0, 1, TINTE[8]!); g.save(); g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.clip();
        for (let i = 0; i < 26; i++) { const a = i * 2.39996, d = Math.sqrt((i + 0.5) / 26); linea(g, "#fffbe6b0", 0.028, Math.cos(a) * d, Math.sin(a) * d, Math.cos(a + 0.5) * d * 0.8, Math.sin(a + 0.4) * d, Math.cos(a + 0.9) * d, Math.sin(a + 0.8) * d); }
        gajos(g, 7, (x) => { g.strokeStyle = "#8fa864"; g.lineWidth = 0.05; g.beginPath(); g.ellipse(0, 0, Math.abs(x), 1, 0, x > 0 ? -Math.PI / 2 : Math.PI / 2, x > 0 ? Math.PI / 2 : Math.PI * 1.5); g.stroke(); });
        g.restore(); linea(g, "#7d8d4a", 0.13, 0, -0.94, 0.02, -1.1); linea(g, "#7d8d4a", 0.09, -0.16, -1.14, 0.2, -1.14);
    },
    (g) => {
        disco(g, 0, 0, 1, TINTE[9]!); gajos(g, 6, (x) => { for (const [d, c, w] of [[0, "#a8531a", 0.06], [0.05, "#f3a052", 0.05]] as const) { const e = Math.max(0.01, Math.abs(x) - d); g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.ellipse(0, 0, e, 0.99, 0, x > 0 ? -Math.PI / 2 : Math.PI / 2, x > 0 ? Math.PI / 2 : Math.PI * 1.5); g.stroke(); } });
        linea(g, "#6d7a34", 0.2, 0, -0.92, 0.02, -1.08, 0.16, -1.2); disco(g, 0, -0.92, 0.14, "#6d7a34");
    },
    (g) => {
        disco(g, 0, 0, 1, TINTE[10]!); g.save(); g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.clip();
        gajos(g, 7, (x, i) => { g.strokeStyle = "#1c5a30"; g.lineWidth = 0.1 * Math.sqrt(1.05 - x * x) + 0.03; g.beginPath(); for (let k = 0; k <= 14; k++) { const a = -Math.PI / 2 + (k / 14) * Math.PI, y = Math.sin(a), xx = x * Math.cos(a) + (k % 2 ? 0.045 : -0.045) * (i % 2 ? 1 : -1) * Math.cos(a); if (k) g.lineTo(xx, y); else g.moveTo(xx, y); } g.stroke(); });
        g.restore(); linea(g, "#6d7a34", 0.1, 0, -0.95, 0.08, -1.12, 0.24, -1.1);
    },
];
function luz(g: G) {
    g.save(); g.beginPath(); g.arc(0, 0, 1.005, 0, TAU); g.clip();
    const s = g.createRadialGradient(-0.3, -0.36, 0.25, -0.12, -0.14, 1.18); s.addColorStop(0, "#1a0b2e00"); s.addColorStop(0.62, "#1a0b2e1c"); s.addColorStop(1, "#1a0b2ea0"); g.fillStyle = s; g.fillRect(-1.1, -1.1, 2.2, 2.2);
    const b = g.createRadialGradient(-0.4, -0.46, 0, -0.4, -0.46, 0.62); b.addColorStop(0, "#ffffffb0"); b.addColorStop(0.28, "#ffffff50"); b.addColorStop(1, "#ffffff00"); g.fillStyle = b; g.fillRect(-1.1, -1.1, 2.2, 2.2);
    g.strokeStyle = "#ffd9a24a"; g.lineWidth = 0.09; g.beginPath(); g.arc(0, 0, 0.94, 0.35, 1.9); g.stroke(); g.restore();
}
const guardados = new Map<string, HTMLCanvasElement>();
function lamina(clave: string, r: number, pinta: (g: G) => void) {
    const k = `${clave}|${r}`; let c = guardados.get(k);
    if (!c) { c = document.createElement("canvas"); c.width = c.height = Math.ceil(r * MARGEN * 2); const g = c.getContext("2d")!; g.translate(c.width / 2, c.height / 2); g.scale(r, r); pinta(g); guardados.set(k, c); }
    return c;
}
/** Una fruta suelta (los pedidos, la que sigue, el ícono). */
export function pintarFruta(g: G, t: number, x: number, y: number, r: number, giro = 0) {
    const px = Math.max(4, Math.round(FRUTAS[t]!.r * 8)), m = r * MARGEN;
    g.save(); g.translate(x, y); g.rotate(giro); g.drawImage(lamina(`c${t}`, px, CUERPO[t]!), -m, -m, m * 2, m * 2); g.restore();
    g.drawImage(lamina("luz", 96, luz), x - m, y - m, m * 2, m * 2);
}

interface Gota { x: number; y: number; vx: number; vy: number; r: number; color: string; vida: number; dura: number }
interface Letra { x: number; y: number; texto: string; vida: number; grande: boolean }
interface Viaje { t: number; x: number; y: number; r: number; hx: number; hy: number; vida: number; atraso: number }

export class Dibujo {
    private g: G; private w = 0; private h = 0; private z = 1; private ox = 0; private oy = 0; private fondo: HTMLCanvasElement | null = null; private noche = true;
    private gotas: Gota[] = []; private letras: Letra[] = []; private viajes: Viaje[] = []; private antes = 0; private temblor = 0; private metas: [number, number][] = [[0, 0], [0, 0]];
    constructor(private lienzo: HTMLCanvasElement, private quieto: boolean) { this.g = lienzo.getContext("2d")!; }

    /** El escenario entero, dónde queda el cajón dentro de él y adónde vuelan las frutas vendidas, en px de CSS. */
    medir(w: number, h: number, cajon: { x: number; y: number; w: number; h: number }, metas: [number, number][]) {
        const dpr = nitidez(w, h); this.w = w; this.h = h;
        const cw = Math.round(w * dpr), ch = Math.round(h * dpr); if (this.lienzo.width !== cw || this.lienzo.height !== ch) { this.lienzo.width = cw; this.lienzo.height = ch; }
        this.z = Math.min(cajon.w / (ANCHO + 8), cajon.h / (ALTO + 7)); this.ox = cajon.x + (cajon.w - ANCHO * this.z) / 2; this.oy = cajon.y + (cajon.h - (ALTO + 7) * this.z); this.fondo = null;
        this.metas = metas;
    }
    ambiente(noche: boolean) { if (noche !== this.noche) { this.noche = noche; this.fondo = null; } }
    /** De px de CSS dentro del escenario a la medida del cajón. */
    aMundo(x: number) { return (x - this.ox) / this.z; }

    private pintarFondo() {
        const c = document.createElement("canvas"); c.width = this.lienzo.width; c.height = this.lienzo.height; const g = c.getContext("2d")!, { w, h, z, ox, oy, noche } = this, k = c.width / w; g.scale(k, k);
        const cielo = g.createLinearGradient(0, 0, 0, h); (noche ? ["#1b2c52", "#33406b", "#6a4a5e"] : ["#9fd4ee", "#cfe9f0", "#f6e7c8"]).forEach((x, i) => cielo.addColorStop(i / 2, x)); g.fillStyle = cielo; g.fillRect(0, 0, w, h);
        // La cuadra detrás del puesto, y otros toldos.
        const suelo = h * 0.84; for (let i = 0, x = -20; x < w + 40; i++) { const a = 60 + ((i * 53) % 70), b = h * (0.2 + ((i * 37) % 5) * 0.05); g.fillStyle = noche ? ["#223358", "#1d2b4d", "#283a62"][i % 3]! : ["#e9c9a4", "#cfdcc6", "#e8b7a2"][i % 3]!; g.fillRect(x, suelo - b, a, b); for (let v = 0; v < 6; v++) { g.fillStyle = noche ? ((i + v) % 3 ? "#31477a" : "#ffcf7a") : "#ffffff90"; g.fillRect(x + 12 + (v % 2) * (a / 2 - 6), suelo - b + 14 + Math.floor(v / 2) * 34, 14, 18); } x += a + 4; }
        g.fillStyle = noche ? "#2a2a45" : "#c9bba6"; g.fillRect(0, suelo, w, h);
        // El toldo a rayas.
        const alto = Math.min(46, h * 0.075), franja = Math.max(26, w / 22); for (let i = 0, x = 0; x < w; i++, x += franja) { g.fillStyle = i % 2 ? (noche ? "#e8dcc6" : "#fff6e6") : (noche ? "#c23f3a" : "#e2483f"); g.beginPath(); g.moveTo(x, 0); g.lineTo(x + franja, 0); g.lineTo(x + franja, alto - franja / 3); g.arc(x + franja / 2, alto - franja / 3, franja / 2, 0, Math.PI); g.closePath(); g.fill(); }
        const s = g.createLinearGradient(0, 0, 0, alto * 1.7); s.addColorStop(0, "#0000"); s.addColorStop(0.55, "#00000030"); s.addColorStop(1, "#0000"); g.fillStyle = s; g.fillRect(0, 0, w, alto * 1.7);
        // El mesón y el cajón: fondo de tablas, dos parantes y las esquinas.
        const X = (x: number) => ox + x * z, Y = (y: number) => oy + y * z; g.fillStyle = noche ? "#5a3c2c" : "#a8713f"; g.fillRect(0, Y(ALTO + 3.4), w, h); g.fillStyle = "#ffffff1c"; g.fillRect(0, Y(ALTO + 3.4), w, 2);
        g.fillStyle = "#00000038"; g.beginPath(); g.ellipse(X(ANCHO / 2), Y(ALTO + 4), (ANCHO / 2 + 9) * z, 3.4 * z, 0, 0, TAU); g.fill();
        const tabla = (x: number, y: number, a: number, b: number, color: string) => { g.fillStyle = color; g.fillRect(X(x), Y(y), a * z, b * z); g.fillStyle = "#ffffff22"; g.fillRect(X(x), Y(y), a * z, Math.max(1, 0.35 * z)); g.fillStyle = "#0000002a"; g.fillRect(X(x), Y(y + b) - Math.max(1, 0.35 * z), a * z, Math.max(1, 0.35 * z)); };
        g.fillStyle = noche ? "#3b2618" : "#7d5229"; g.fillRect(X(-1), Y(LINEA + 1), (ANCHO + 2) * z, (ALTO - LINEA) * z);
        const n = 5, paso = (ALTO - LINEA - 1) / n; for (let i = 0; i < n; i++) tabla(-1, LINEA + 1.5 + i * paso, ANCHO + 2, paso - 2.4, noche ? ["#7a5232", "#74502f", "#80573a"][i % 3]! : ["#c99359", "#c28b50", "#d09b62"][i % 3]!);
        const o = g.createLinearGradient(0, Y(LINEA), 0, Y(ALTO)); o.addColorStop(0, "#00000012"); o.addColorStop(1, "#00000058"); g.fillStyle = o; g.fillRect(X(-1), Y(LINEA + 1), (ANCHO + 2) * z, (ALTO - LINEA) * z);
        for (const x of [-4, ANCHO]) tabla(x, LINEA - 1, 4, ALTO - LINEA + 4, noche ? "#9a6b42" : "#e0ae74");
        tabla(-4, ALTO, ANCHO + 8, 4, noche ? "#8d6039" : "#d6a267");
        for (const x of [-2, ANCHO + 2]) for (const y of [LINEA + 4, ALTO - 6, ALTO + 2]) disco(g, X(x), Y(y), 0.55 * z, "#00000055");
        return c;
    }

    suceso(s: Suceso, aQuien = 0) {
        if (s.que === "junta") {
            const n = this.quieto ? 0 : 10 + s.t * 2, r = FRUTAS[s.t]!.r, color = TINTE[Math.max(0, s.t - 1)]!;
            for (let i = 0; i < n; i++) { const a = (i / n) * TAU + s.x, v = 26 + ((i * 7) % 5) * 9; this.gotas.push({ x: s.x + Math.cos(a) * r * 0.6, y: s.y + Math.sin(a) * r * 0.6, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 16, r: 0.7 + ((i * 3) % 4) * 0.35, color, vida: 0, dura: 0.55 + (i % 3) * 0.12 }); }
            this.letras.push({ x: s.x, y: s.y - r * 0.4, texto: s.racha > 1 ? `+${s.puntos} ×${Math.min(5, s.racha)}` : `+${s.puntos}`, vida: 0, grande: s.racha > 1 || s.t > 6 }); if (s.t > 6 && !this.quieto) this.temblor = 0.3;
        } else if (s.que === "entrega") { const [hx, hy] = this.metas[aQuien] ?? [0, 0]; s.de.forEach((f, i) => this.viajes.push({ t: f.t, x: this.ox + f.x * this.z, y: this.oy + f.y * this.z, r: f.r * this.z, hx, hy, vida: 0, atraso: i * 0.07 })); }
        else if (s.que === "fin") { this.gotas = []; this.temblor = 0; }
    }

    pintar(e: Estado, ms: number, conMano: boolean) {
        const g = this.g, { w, z, ox, oy } = this, k = this.lienzo.width / (w || 1), dt = Math.min(0.05, (ms - this.antes) / 1000); this.antes = ms; if (!w) return;
        this.fondo ??= this.pintarFondo(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.fondo, 0, 0); g.scale(k, k);
        this.temblor = Math.max(0, this.temblor - dt); const t = this.temblor * 5; g.translate(ox + Math.sin(ms / 17) * t, oy + Math.cos(ms / 13) * t); g.scale(z, z);
        const prisa = apuro(e); if (prisa > 0.05) { g.strokeStyle = `rgba(255,92,72,${0.35 + prisa * 0.6})`; g.lineWidth = 0.9 + Math.sin(ms / 90) * 0.3; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(0, LINEA); g.lineTo(ANCHO, LINEA); g.stroke(); g.setLineDash([]); }
        for (const f of e.frutas) { g.fillStyle = "#0000002e"; g.beginPath(); g.ellipse(f.x + f.r * 0.1, f.y + f.r * 0.16, f.r, f.r, 0, 0, TAU); g.fill(); }
        for (const f of e.frutas) pintarFruta(g, f.t, f.x, f.y, f.r, f.a);
        if (conMano && !e.fin) {
            const R = FRUTAS[e.ahora]!.r, lista = e.espera <= 0; let suelo = ALTO - R; for (const f of e.frutas) { const dx = Math.abs(f.x - e.mano), s = f.r + R; if (dx < s) suelo = Math.min(suelo, f.y - Math.sqrt(s * s - dx * dx)); }
            if (lista) { g.strokeStyle = this.noche ? "#fff6dc66" : "#3a240f55"; g.lineWidth = 0.6; g.setLineDash([1.6, 2.6]); g.beginPath(); g.moveTo(e.mano, MANO + R); g.lineTo(e.mano, Math.max(MANO + R, suelo)); g.stroke(); g.setLineDash([]); g.globalAlpha = 0.16; pintarFruta(g, e.ahora, e.mano, suelo, R); g.globalAlpha = 1; }
            const sale = Math.min(1, (0.5 - e.espera) / 0.28); if (sale > 0.05) pintarFruta(g, e.ahora, e.mano, MANO + (this.quieto || !lista ? 0 : Math.sin(ms / 420) * 0.5), R * Math.min(1, sale), 0);
        }
        this.gotas = this.gotas.filter((p) => (p.vida += dt) < p.dura); for (const p of this.gotas) { p.vy += 130 * dt; p.x += p.vx * dt; p.y += p.vy * dt; g.globalAlpha = 1 - p.vida / p.dura; disco(g, p.x, p.y, p.r, p.color); } g.globalAlpha = 1;
        this.letras = this.letras.filter((l) => (l.vida += dt) < 0.95); g.textAlign = "center"; g.lineJoin = "round";
        for (const l of this.letras) { const u = l.vida / 0.95, y = l.y - u * 9, n = l.grande ? 8.5 : 6; g.globalAlpha = u < 0.7 ? 1 : (1 - u) / 0.3; g.font = `850 ${n * Math.min(1, 0.5 + u * 5)}px Archivo, sans-serif`; g.strokeStyle = "#2b160bcc"; g.lineWidth = 1.5; g.strokeText(l.texto, l.x, y); g.fillStyle = l.grande ? "#ffd766" : "#fff"; g.fillText(l.texto, l.x, y); } g.globalAlpha = 1;
        g.setTransform(k, 0, 0, k, 0, 0);
        this.viajes = this.viajes.filter((v) => (v.vida += dt) < 0.62 + v.atraso); for (const v of this.viajes) { const u = Math.max(0, (v.vida - v.atraso) / 0.62), s = 1 - (1 - u) ** 2, r = v.r * (1 - s) + 15 * s; pintarFruta(g, v.t, v.x + (v.hx - v.x) * s, v.y + (v.hy - v.y) * s - Math.sin(u * Math.PI) * 60, Math.min(v.r, r), u * 5); }
    }
    get ocupado() { return this.gotas.length + this.letras.length + this.viajes.length > 0 || this.temblor > 0; }
}
