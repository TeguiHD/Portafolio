import { nitidez } from "../comun/nitidez";
import { ALTO, ANCHO, ARCO, AUTO, CARGA_LLENA, ESPERA_PIQUE, ESQUINA, FONDO, R_BALON, type Estado, type Suceso } from "./motor";
import { azarCon } from "../comun/azar";

/**
 * La cancha en un canvas: lo quieto (asfalto, tiza, veredas) se pinta una vez y lo que se mueve va encima. El mundo se ve
 * un poco inclinado; en una pantalla alta la cancha se para y se ataca hacia arriba, y a quien juega del otro lado se le da
 * vuelta: cada quien ataca siempre hacia el mismo lugar.
 */
const BORDE_X = 72, BORDE_Y = 60, INCLINA = 0.9;
export const PROPORCION = (ANCHO + 2 * BORDE_X) / ((ALTO + 2 * BORDE_Y) * INCLINA);
export const PROPORCION_ALTA = (ALTO + 2 * BORDE_Y) / ((ANCHO + 2 * BORDE_X) * INCLINA);
export const COLORES = ["#17b8a6", "#f2643d"] as const;

type Ctx = CanvasRenderingContext2D;
interface Particula { x: number; y: number; z: number; vx: number; vy: number; vz: number; vida: number; total: number; color: string; r: number }
const GENTE = [{ piel: "#e8b48c", pelo: "#2b1d16" }, { piel: "#c98a5e", pelo: "#14100e" }, { piel: "#f0c6a0", pelo: "#7a4a22" }, { piel: "#a96b45", pelo: "#1a1210" }];
const PAPEL = ["#ffffff", "#ffd166", "#ef476f", "#118ab2", "#06d6a0"];

export class Dibujo {
    private c: Ctx; private suelo = document.createElement("canvas"); private encima = document.createElement("canvas");
    private k = 1; private dpr = 1; private vertical = false; private volteada = false; private noche = true; private temporada: string | null = null;
    private particulas: Particula[] = []; private rastro: { x: number; y: number }[] = []; private azar = azarCon(9);
    private sacude = 0; private fiesta = 0; private pasoDe = [0, 0, 0, 0]; private giro = [1, 0, 0, 0, 1, 0, 0, 0, 1]; private antes = { x: 0, y: 0 };
    constructor(private readonly lienzo: HTMLCanvasElement, private readonly quieto: boolean) { this.c = lienzo.getContext("2d")!; }

    medir(ancho: number, alto: number, vertical: boolean, volteada: boolean) {
        this.dpr = nitidez(ancho, alto); this.vertical = vertical; this.volteada = volteada;
        this.lienzo.width = Math.round(ancho * this.dpr); this.lienzo.height = Math.round(alto * this.dpr);
        this.k = this.lienzo.width / ((vertical ? ALTO : ANCHO) + 2 * (vertical ? BORDE_Y : BORDE_X));
        this.preparar();
    }
    ambiente(noche: boolean, temporada: string | null) { if (this.noche === noche && this.temporada === temporada) return; this.noche = noche; this.temporada = temporada; if (this.lienzo.width) this.preparar(); }

    /** Del mundo a la pantalla (px del lienzo). z es la altura sobre el suelo. */
    private p(x: number, y: number, z = 0): [number, number] {
        const X = this.volteada ? ANCHO - x : x, Y = this.volteada ? ALTO - y : y, k = this.k;
        return this.vertical ? [(Y + BORDE_Y) * k, (ANCHO - X + BORDE_X) * k * INCLINA - z * k] : [(X + BORDE_X) * k, (Y + BORDE_Y) * k * INCLINA - z * k];
    }
    /** Una dirección del mundo, en la pantalla. */
    private d(x: number, y: number): [number, number] { const s = this.volteada ? -1 : 1; return this.vertical ? [y * s, -x * s * INCLINA] : [x * s, y * s * INCLINA]; }
    /** De la pantalla al mundo, para la palanca táctil. */
    haciaMundo(x: number, y: number): [number, number] { const s = this.volteada ? -1 : 1; return this.vertical ? [-y * s, x * s] : [x * s, y * s]; }
    /** El lienzo en coordenadas del mundo, a una altura. */
    private mundo(c: Ctx, z = 0) {
        const [ox, oy] = this.p(0, 0, z), [ax, ay] = this.p(1, 0, z), [bx, by] = this.p(0, 1, z);
        c.setTransform(ax - ox, ay - oy, bx - ox, by - oy, ox, oy);
    }

    private preparar() {
        for (const l of [this.suelo, this.encima]) { l.width = this.lienzo.width; l.height = this.lienzo.height; }
        this.pintarSuelo(this.suelo.getContext("2d")!); this.pintarEncima(this.encima.getContext("2d")!);
    }
    private pintarSuelo(c: Ctx) {
        const n = this.noche, z = azarCon(4), W = ANCHO + 2 * BORDE_X, x0 = -BORDE_X, tiza = n ? "rgb(232 241 250 / .78)" : "rgb(255 255 255 / .86)";
        this.mundo(c);
        // Veredas, soleras y calzada.
        c.fillStyle = n ? "#38415a" : "#cfc8ba"; c.fillRect(x0, -BORDE_Y, W, ALTO + 2 * BORDE_Y);
        c.strokeStyle = n ? "rgb(0 0 0 / .28)" : "rgb(90 78 60 / .22)"; c.lineWidth = 1.4; c.beginPath();
        for (let x = x0; x < ANCHO + BORDE_X; x += 34) { c.moveTo(x, -BORDE_Y); c.lineTo(x, 0); c.moveTo(x + 17, ALTO); c.lineTo(x + 17, ALTO + BORDE_Y); }
        for (const y of [-34, ALTO + 34]) { c.moveTo(x0, y); c.lineTo(ANCHO + BORDE_X, y); }
        c.stroke();
        c.fillStyle = n ? "#262e43" : "#74797f"; c.fillRect(x0, 0, W, ALTO);
        for (let i = 0; i < 1500; i++) { c.fillStyle = z() < 0.5 ? `rgb(255 255 255 / ${0.02 + z() * 0.05})` : `rgb(0 0 0 / ${0.04 + z() * 0.1})`; const r = 0.6 + z() * 1.8; c.fillRect(x0 + z() * W, z() * ALTO, r, r); }
        c.fillStyle = n ? "rgb(0 0 0 / .17)" : "rgb(0 0 0 / .1)"; for (const [x, y, w, h] of [[150, 300, 130, 74], [610, 60, 96, 120], [420, 408, 150, 60]]) c.fillRect(x, y, w, h);
        c.strokeStyle = n ? "rgb(0 0 0 / .4)" : "rgb(0 0 0 / .24)"; c.lineWidth = 1.6;
        for (let g = 0; g < 5; g++) { let x = 90 + z() * 720, y = 40 + z() * 420; c.beginPath(); c.moveTo(x, y); for (let i = 0; i < 6; i++) { x += (z() - 0.35) * 44; y += (z() - 0.5) * 40; c.lineTo(x, y); } c.stroke(); }
        c.beginPath(); c.arc(262, 408, 19, 0, 7); c.fillStyle = n ? "#121724" : "#5a5f65"; c.fill(); c.strokeStyle = n ? "#323b50" : "#8b9096"; c.lineWidth = 2.4; c.stroke(); c.beginPath(); for (let i = -10; i <= 10; i += 5) { c.moveTo(262 + i, 396); c.lineTo(262 + i, 420); } c.lineWidth = 1.4; c.stroke();
        c.fillStyle = n ? "#66728f" : "#e6e1d6"; c.fillRect(x0, -9, W, 9); c.fillRect(x0, ALTO, W, 9);
        c.fillStyle = "rgb(0 0 0 / .22)"; c.fillRect(x0, 0, W, 4);

        // Luz: focos de farol en la noche, sombra de árbol en el día.
        if (n) for (const [x, y, r] of [[215, -30, 330], [690, ALTO + 26, 350]]) { const g = c.createRadialGradient(x, y, 10, x, y, r); g.addColorStop(0, "rgb(255 208 132 / .42)"); g.addColorStop(0.5, "rgb(255 190 110 / .15)"); g.addColorStop(1, "transparent"); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
        else { // Un solo trazo: donde las hojas se tapan, la sombra no se oscurece dos veces.
            c.fillStyle = "rgb(24 34 54 / .2)"; c.beginPath();
            for (let i = 0; i < 60; i++) { const a = z() * 6.28, r = Math.sqrt(z()) * 104, x = 700 + Math.cos(a) * r * 1.25, y = 34 + Math.sin(a) * r, g = z() * 3, rx = 13 + z() * 17; c.moveTo(x + Math.cos(g) * rx, y + Math.sin(g) * rx); c.ellipse(x, y, rx, 10 + z() * 12, g, 0, 6.2832); }
            c.fill();
        }

        // La cancha, a tiza y a pulso: dos pasadas con temblor.
        c.strokeStyle = tiza; c.lineCap = "round"; c.lineJoin = "round";
        const raya = (pts: [number, number][]) => { for (let v = 0; v < 2; v++) { c.lineWidth = v ? 2 : 3.6; c.globalAlpha = v ? 0.5 : 1; c.beginPath(); pts.forEach(([x, y], i) => { const [px, py] = i ? pts[i - 1] : [x, y], t = Math.max(1, Math.round(Math.hypot(x - px, y - py) / 22)); for (let q = i ? 1 : 0; q <= (i ? t : 0); q++) { const f = i ? q / t : 0; c[i || q ? "lineTo" : "moveTo"](px + (x - px) * f + (z() - 0.5) * 2, py + (y - py) * f + (z() - 0.5) * 2); } }); c.stroke(); } c.globalAlpha = 1; };
        raya([[ANCHO / 2, 6], [ANCHO / 2, ALTO - 6]]);
        raya(Array.from({ length: 33 }, (_, i) => [ANCHO / 2 + Math.cos(i / 32 * 6.283) * 72, ALTO / 2 + Math.sin(i / 32 * 6.283) * 72]));
        raya([[1, ARCO[0]], [1, ARCO[1]]]); raya([[ANCHO - 1, ARCO[0]], [ANCHO - 1, ARCO[1]]]);
        raya([[4, 138], [104, 138], [104, 362], [4, 362]]); raya([[ANCHO - 4, 138], [ANCHO - 104, 138], [ANCHO - 104, 362], [ANCHO - 4, 362]]);
        // Un luche en la vereda.
        c.globalAlpha = 0.8; c.save(); c.translate(372, ALTO + 12); for (let i = 0; i < 7; i++) c.strokeRect(i * 22, i === 2 || i === 5 ? 0 : 11, 22, 22); for (const i of [2, 5]) c.strokeRect(i * 22, 22, 22, 22); c.restore(); c.globalAlpha = 1;
        // Neumáticos en las esquinas.
        for (const sx of [0, 1]) for (const sy of [0, 1]) for (let i = 0; i < 4; i++) {
            const t = 5 + i * 13, x = sx ? ANCHO - t : t, y0 = ESQUINA - 9 - t, y = sy ? ALTO - y0 : y0;
            c.fillStyle = "rgb(0 0 0 / .3)"; c.beginPath(); c.arc(x + 2, y + 4, 12, 0, 7); c.fill(); c.fillStyle = "#15171c"; c.beginPath(); c.arc(x, y, 11.5, 0, 7); c.fill(); c.strokeStyle = i % 2 ? "#e9eef5" : "#e5484d"; c.lineWidth = 2.6; c.beginPath(); c.arc(x, y, 9, 0, 7); c.stroke(); c.fillStyle = n ? "#262d3d" : "#6a6f75"; c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill();
        }
    }
    /** Lo que tapa a los jugadores: arcos, faroles y los adornos de la temporada. */
    private pintarEncima(c: Ctx) {
        c.setTransform(1, 0, 0, 1, 0, 0); c.lineCap = "round"; const k = this.k, n = this.noche, L = (a: [number, number], b: [number, number]) => { c.moveTo(...a); c.lineTo(...b); };
        for (const s of [0, 1]) {
            const x = s ? ANCHO : 0, f = s ? ANCHO + FONDO : -FONDO, H = 40;
            c.strokeStyle = n ? "rgb(220 232 245 / .3)" : "rgb(255 255 255 / .62)"; c.lineWidth = 1 * k; c.beginPath();
            for (let i = 0; i <= 10; i++) { const y = ARCO[0] + (ARCO[1] - ARCO[0]) * i / 10; L(this.p(x, y, H), this.p(f, y, 4)); }
            for (let i = 1; i <= 4; i++) { const t = i / 4, xx = x + (f - x) * t, h = H + (4 - H) * t; L(this.p(xx, ARCO[0], h), this.p(xx, ARCO[1], h)); for (const y of ARCO) L(this.p(xx, y, 0), this.p(xx, y, h)); }
            c.stroke();
            c.strokeStyle = n ? "#dfe8f2" : "#ffffff"; c.lineWidth = 5 * k; c.beginPath(); L(this.p(x, ARCO[0]), this.p(x, ARCO[0], H)); L(this.p(x, ARCO[1]), this.p(x, ARCO[1], H)); L(this.p(x, ARCO[0], H), this.p(x, ARCO[1], H)); c.stroke();
        }
        for (const [x, y] of [[215, -30], [690, ALTO + 26]]) {
            const [bx, by] = this.p(x, y), [tx, ty] = this.p(x, y, 104);
            c.strokeStyle = n ? "#0d111b" : "#4a5058"; c.lineWidth = 5 * k; c.beginPath(); c.moveTo(bx, by); c.lineTo(tx, ty); c.stroke();
            if (n) { const g = c.createRadialGradient(tx, ty, 0, tx, ty, 46 * k); g.addColorStop(0, "rgb(255 226 160 / .95)"); g.addColorStop(0.2, "rgb(255 205 120 / .42)"); g.addColorStop(1, "transparent"); c.fillStyle = g; c.fillRect(tx - 46 * k, ty - 46 * k, 92 * k, 92 * k); }
            c.fillStyle = n ? "#fff3cf" : "#d9dde2"; c.beginPath(); c.ellipse(tx, ty, 11 * k, 7 * k, 0, 0, 7); c.fill();
        }
        // Una guirnalda al fondo de la calle, fuera del juego; en Fiestas Patrias, banderines tricolores.
        if (!this.temporada) return;
        const dieciocho = this.temporada === "fiestas-patrias", tonos = { navidad: ["#ff4d5e", "#ffc83d", "#34d399", "#5eead4"], "anio-nuevo": ["#ffd166", "#ffffff"], "san-valentin": ["#ff5d8f", "#ffc2d4"], pascua: ["#f9a8d4", "#fde68a", "#a7f3d0", "#c4b5fd"], halloween: ["#ff8a1f", "#8b5cf6"], "fiestas-patrias": ["#d52b1e", "#ffffff", "#0039a6"] }[this.temporada] ?? ["#ffffff"];
        const W = this.lienzo.width, tramos = this.vertical ? 2 : 4, alto = this.vertical ? 14 * k : 40 * k, P = (t: number): [number, number] => [W * t, alto + Math.abs(Math.sin(t * Math.PI * tramos)) * 17 * k], N = tramos * 11;
        c.strokeStyle = n ? "rgb(10 14 22 / .8)" : "rgb(60 66 74 / .8)"; c.lineWidth = 1.6 * k; c.beginPath(); for (let i = 0; i <= 80; i++) c[i ? "lineTo" : "moveTo"](...P(i / 80)); c.stroke();
        for (let i = 0; i < N; i++) {
            const [x, y] = P((i + 0.5) / N); c.fillStyle = tonos[i % tonos.length];
            if (dieciocho) { c.beginPath(); c.moveTo(x - 8 * k, y); c.lineTo(x + 8 * k, y); c.lineTo(x, y + 17 * k); c.fill(); }
            else { if (n) { c.globalAlpha = 0.25; c.beginPath(); c.arc(x, y + 5 * k, 11 * k, 0, 7); c.fill(); c.globalAlpha = 1; } c.beginPath(); c.arc(x, y + 5 * k, 4 * k, 0, 7); c.fill(); }
        }
    }

    suceso(s: Suceso, e: Estado) {
        const polvo = (x: number, y: number, n: number, f: number) => { if (!this.quieto) for (let i = 0; i < n; i++) { const a = this.azar() * 6.28, v = this.azar() * f; this.particulas.push({ x, y, z: 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 0.4 + this.azar(), vida: 26, total: 26, color: this.noche ? "#aab4c6" : "#e9e2d4", r: 2.6 }); } };
        if (s.que === "patada") { polvo(s.x, s.y, 3 + Math.round(s.fuerza * 6), 1.6); if (!this.quieto) this.sacude = Math.max(this.sacude, s.fuerza * 3); }
        else if (s.que === "rebote" && s.fuerza > 3) polvo(s.x, s.y, 5, 1.8);
        else if (s.que === "pique") { const j = e.jugadores[s.quien]; polvo(j.x, j.y, 8, 1.7); }
        else if (s.que === "gol") {
            this.fiesta = 120; if (this.quieto) return; this.sacude = 9;
            const x = s.equipo ? 0 : ANCHO;
            for (let i = 0; i < 110; i++) this.particulas.push({ x, y: ALTO / 2 + (this.azar() - 0.5) * 220, z: 10 + this.azar() * 40, vx: (s.equipo ? 1 : -1) * this.azar() * 5, vy: (this.azar() - 0.5) * 5, vz: 2 + this.azar() * 4.5, vida: 110, total: 110, color: PAPEL[Math.floor(this.azar() * PAPEL.length)], r: 4.4 });
        }
        if (this.particulas.length > 260) this.particulas.splice(0, this.particulas.length - 260);
    }

    private persona(x: number, y: number, mx: number, my: number, fase: number, rapidez: number, camiseta: string, quien: number, salto = 0, talla = 1) {
        const c = this.c, k = this.k * talla, g = GENTE[quien % 4], [dx, dy] = this.d(mx, my), corre = Math.min(1, rapidez / 2.4), z = (h: number): [number, number] => { const [a, b] = this.p(x, y, h * talla + salto); return [a, b]; };
        const [sx, sy] = this.p(x, y); c.fillStyle = "rgb(0 0 0 / .32)"; c.beginPath(); c.ellipse(sx + 3 * k, sy + 1 * k, 15 * k, 8 * k, 0, 0, 7); c.fill();
        c.lineCap = "round";
        const [hx, hy] = z(17), [tx, ty] = z(36), pie = (s: number) => { const a = Math.sin(fase + (s > 0 ? Math.PI : 0)), lado = 4.6 * s * k; return [sx + dx * a * 9 * corre * k + lado * Math.abs(dy || 0.3), sy - salto * this.k + dy * a * 9 * corre * k - Math.max(0, Math.cos(fase + (s > 0 ? Math.PI : 0))) * 5 * corre * k] as const; };
        for (const s of [-1, 1]) { const [px, py] = pie(s); c.strokeStyle = g.piel; c.lineWidth = 5.4 * k; c.beginPath(); c.moveTo(hx + s * 4 * k, hy); c.lineTo(px, py - 3 * k); c.stroke(); c.fillStyle = "#f7f9fc"; c.beginPath(); c.ellipse(px + dx * 2 * k, py - 1.5 * k, 5 * k, 3.4 * k, 0, 0, 7); c.fill(); }
        c.strokeStyle = "#1b2233"; c.lineWidth = 12 * k; c.beginPath(); c.moveTo(hx, hy + 1 * k); c.lineTo(hx, hy - 1 * k); c.stroke();
        const b = Math.sin(fase) * 6 * corre * k;
        for (const s of [-1, 1]) { c.strokeStyle = camiseta; c.lineWidth = 5.4 * k; c.beginPath(); c.moveTo(tx + s * 8 * k, ty + 4 * k); c.lineTo(tx + s * 11 * k, ty + 10 * k); c.stroke(); c.strokeStyle = g.piel; c.lineWidth = 4.2 * k; c.beginPath(); c.moveTo(tx + s * 11 * k, ty + 10 * k); c.lineTo(tx + s * 11 * k + dx * b * s, ty + 16 * k + dy * b * s - (salto ? 14 * k : 0)); c.stroke(); }
        c.fillStyle = camiseta; c.beginPath(); c.roundRect(tx - 9.5 * k, ty, 19 * k, hy - ty + 1 * k, 5 * k); c.fill();
        c.fillStyle = "rgb(255 255 255 / .92)"; c.font = `800 ${11 * k}px Archivo, system-ui, sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; if (talla === 1) c.fillText(["10", "7", "4", "9"][quien], tx, (ty + hy) / 2 + 0.5 * k);
        const [cx, cy] = z(45); c.fillStyle = g.piel; c.beginPath(); c.arc(cx, cy, 8.6 * k, 0, 7); c.fill();
        // El pelo tapa la nuca: de frente se ven los ojos, de espaldas no.
        c.fillStyle = g.pelo; c.beginPath(); c.arc(cx - dx * 1.6 * k, cy - (dy > 0.3 ? 2.2 : 0.6) * k, 9 * k, dy < -0.35 ? 0 : Math.PI * 1.02 + dx * 0.35, dy < -0.35 ? 7 : Math.PI * 1.98 + dx * 0.35); c.fill();
        if (dy >= -0.35) { c.fillStyle = "#1b1410"; for (const s of [-1, 1]) { c.beginPath(); c.arc(cx + dx * 4 * k + s * 3 * k, cy + (1.6 + dy) * k, 1.25 * k, 0, 7); c.fill(); } }
    }

    private balon(x: number, y: number) {
        const c = this.c, k = this.k, r = R_BALON * k, [vx, vy] = this.d(x - this.antes.x, y - this.antes.y), l = Math.hypot(vx, vy); this.antes = { x, y };
        if (l > 0.02 && l < 60) { // Rueda de verdad: gira sobre el eje perpendicular a su avance.
            const a = l / R_BALON, s = Math.sin(a), q = 1 - Math.cos(a), ux = -vy / l, uy = vx / l, m = [1 - uy * uy * q, ux * uy * q, uy * s, ux * uy * q, 1 - ux * ux * q, -ux * s, -uy * s, ux * s, 1 - q], g = this.giro;
            this.giro = [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => m[i * 3] * g[j] + m[i * 3 + 1] * g[3 + j] + m[i * 3 + 2] * g[6 + j]));
        }
        const [sx, sy] = this.p(x, y); c.fillStyle = "rgb(0 0 0 / .36)"; c.beginPath(); c.ellipse(sx + 3 * k, sy + 2 * k, r, r * 0.6, 0, 0, 7); c.fill();
        const cy = sy - r * 0.8; c.save(); c.beginPath(); c.arc(sx, cy, r, 0, 7); c.fillStyle = "#fbfcfe"; c.fill(); c.clip(); c.fillStyle = "#1a2030"; const F = 1.618, N = Math.hypot(1, F), g = this.giro;
        for (const [a, b, d] of [[0, 1, F], [0, -1, F], [0, 1, -F], [0, -1, -F], [1, F, 0], [-1, F, 0], [1, -F, 0], [-1, -F, 0], [F, 0, 1], [-F, 0, 1], [F, 0, -1], [-F, 0, -1]]) { const X = (g[0] * a + g[1] * b + g[2] * d) / N, Y = (g[3] * a + g[4] * b + g[5] * d) / N, Z = (g[6] * a + g[7] * b + g[8] * d) / N; if (Z < 0.05) continue; c.beginPath(); c.ellipse(sx + X * r, cy + Y * r, r * 0.33, r * 0.33 * Math.max(0.25, Z), Math.atan2(Y, X) + Math.PI / 2, 0, 7); c.fill(); }
        c.restore(); c.strokeStyle = "rgb(20 28 44 / .5)"; c.lineWidth = 1 * k; c.beginPath(); c.arc(sx, cy, r, 0, 7); c.stroke();
    }

    private colectivo(a: NonNullable<Estado["auto"]>) {
        const c = this.c, L = AUTO.largo, A = AUTO.ancho, y = AUTO.carriles[a.carril];
        const caja = (x: number, w: number, h: number, z: number, r: number, color: string | CanvasGradient) => { this.mundo(c, z); c.translate(a.x, y); c.scale(a.dir, 1); c.fillStyle = color; c.beginPath(); c.roundRect(x - w / 2, -h / 2, w, h, r); c.fill(); };
        if (this.noche) { this.mundo(c); c.translate(a.x, y); c.scale(a.dir, 1); for (const s of [-24, 24]) { const g = c.createRadialGradient(L / 2, s, 4, L / 2 + 60, s, 190); g.addColorStop(0, "rgb(255 244 205 / .55)"); g.addColorStop(1, "transparent"); c.fillStyle = g; c.beginPath(); c.moveTo(L / 2 - 4, s); c.lineTo(L / 2 + 230, s - 62); c.lineTo(L / 2 + 230, s + 62); c.fill(); } }
        caja(6, L + 8, A + 12, 0, 22, "rgb(0 0 0 / .38)");
        for (const z of [5, 8, 11, 14]) caja(0, L, A, z, 20, z < 14 ? "#0b0d12" : this.noche ? "#363d4c" : "#23262e");
        caja(L / 2 - 8, 9, A - 26, 14, 4, "#fff2c4"); caja(-L / 2 + 6, 7, A - 24, 14, 3, "#e5383b");
        for (const z of [20, 25]) caja(-10, L * 0.62, A - 12, z, 16, "#9fb7cc"); caja(-10, L * 0.62, A - 12, 27, 16, "#2a3340");
        caja(-14, L * 0.42, A - 16, 30, 12, this.noche ? "#3d4557" : "#23262e"); for (const z of [33, 36]) caja(-10, 17, 60, z, 4, "#c99700"); caja(-10, 17, 60, 39, 4, "#ffcf33");
        this.mundo(c, 40); c.translate(a.x - 10 * a.dir, y); const d = this.d(1, 0); c.fillStyle = "#16181d"; c.font = "800 9px Archivo, system-ui, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; if (this.volteada) c.rotate(Math.PI); if (d[0] !== 0) c.rotate(Math.PI / 2); c.fillText("COLECTIVO", 0, 0.4); c.setTransform(1, 0, 0, 1, 0, 0);
    }

    pintar(e: Estado, o: { corrido?: { x: number; y: number }[]; marcas: (string | null)[]; ms: number }) {
        const c = this.c, k = this.k, cor = (i: number) => o.corrido?.[i] ?? { x: 0, y: 0 };
        c.setTransform(1, 0, 0, 1, 0, 0); if (this.sacude > 0.2) { c.translate((this.azar() - 0.5) * this.sacude * k, (this.azar() - 0.5) * this.sacude * k); this.sacude *= 0.86; }
        c.drawImage(this.suelo, 0, 0);
        const base = c.getTransform(), bx = e.balon.x + cor(0).x, by = e.balon.y + cor(0).y;

        if (e.auto) { // El carril se marca mientras avisa.
            const y = AUTO.carriles[e.auto.carril], late = this.quieto ? 0.5 : 0.5 + 0.5 * Math.sin(e.t * 0.22), falta = e.t - e.auto.desde < AUTO.aviso;
            if (falta) { this.mundo(c); c.save(); c.beginPath(); c.rect(-BORDE_X, y - AUTO.ancho / 2 - 6, ANCHO + 2 * BORDE_X, AUTO.ancho + 12); c.clip(); c.strokeStyle = `rgb(255 196 61 / ${0.16 + 0.24 * late})`; c.lineWidth = 15; c.beginPath(); for (let x = -160; x < ANCHO + 160; x += 44) { const s = e.auto.dir; c.moveTo(x - 40 * s, y - 60); c.lineTo(x, y); c.lineTo(x - 40 * s, y + 60); } c.stroke(); c.restore(); }
        }
        c.setTransform(base);

        if (Math.hypot(e.balon.vx, e.balon.vy) > 4.5) this.rastro.push({ x: bx, y: by }); else this.rastro.shift(); if (this.rastro.length > 9) this.rastro.shift();
        this.rastro.forEach((r, i) => { const [x, y] = this.p(r.x, r.y, 8); c.fillStyle = `rgb(255 255 255 / ${0.03 + i * 0.022})`; c.beginPath(); c.arc(x, y, (3 + i * 0.7) * k, 0, 7); c.fill(); });

        // Público en las veredas, que salta con los goles.
        if (this.fiesta > 0) this.fiesta--;
        for (let i = 0; i < 9; i++) { const arriba = i < 5, x = arriba ? 70 + i * 168 + (i % 2) * 26 : 130 + (i - 5) * 205, h = this.fiesta && !this.quieto ? Math.abs(Math.sin(o.ms / 95 + i * 1.7)) * 15 : 0; if (Math.abs(x - (arriba ? 215 : 690)) > 34) this.persona(x, arriba ? -17 : ALTO + 44, 0, this.vertical === this.volteada && arriba === !this.volteada ? 0.8 : arriba ? 0.7 : -0.7, 0, 0, ["#5b7fd6", "#c65f8a", "#d9a441", "#6a9e5b", "#8a6ac2"][i % 5], i + 1, h, 0.74); }

        // Anillos bajo quienes juegan personas, y la carga del tiro.
        e.jugadores.forEach((j, i) => {
            if (!o.marcas[i]) return;
            const [x, y] = this.p(j.x + cor(i + 1).x, j.y + cor(i + 1).y);
            c.strokeStyle = COLORES[i % 2]; c.lineWidth = 3 * k; c.globalAlpha = 0.95; c.beginPath(); c.ellipse(x, y, 22 * k, 22 * k * INCLINA * 0.8, 0, 0, 7); c.stroke();
            if (j.pique) { c.globalAlpha = 0.4; c.strokeStyle = "#0b1220"; c.beginPath(); c.ellipse(x, y, 22 * k, 22 * k * INCLINA * 0.8, 0, -Math.PI / 2, -Math.PI / 2 + 6.283 * (j.pique / ESPERA_PIQUE)); c.stroke(); }
            c.globalAlpha = 1;
            if (j.carga > 2) { c.strokeStyle = "#ffd166"; c.lineWidth = 5 * k; c.beginPath(); c.ellipse(x, y, 28 * k, 28 * k * INCLINA * 0.8, 0, -Math.PI / 2, -Math.PI / 2 + 6.283 * Math.min(1, j.carga / CARGA_LLENA)); c.stroke(); }
        });

        // Lo que está más abajo en la pantalla va adelante.
        const capas: { y: number; f: () => void }[] = [{ y: this.p(bx, by)[1], f: () => this.balon(bx, by) }];
        e.jugadores.forEach((j, i) => { const x = j.x + cor(i + 1).x, y = j.y + cor(i + 1).y, v = Math.hypot(j.vx, j.vy); this.pasoDe[i] += v * 0.115; const celebra = e.fase === "gol" && e.toco >= 0 && i % 2 === (e.balon.x > ANCHO / 2 ? 0 : 1) && !this.quieto; capas.push({ y: this.p(x, y)[1], f: () => this.persona(x, y, j.mx, j.my, this.pasoDe[i], v, COLORES[i % 2], i, celebra ? Math.abs(Math.sin(o.ms / 110 + i)) * 14 : 0) }); });
        if (e.auto && e.t - e.auto.desde >= AUTO.aviso) { const a = e.auto; capas.push({ y: this.p(a.x, AUTO.carriles[a.carril])[1] + 10 * k, f: () => { this.colectivo(a); c.setTransform(base); } }); }
        capas.sort((a, b) => a.y - b.y).forEach((x) => x.f());

        c.drawImage(this.encima, 0, 0);
        this.particulas = this.particulas.filter((q) => { q.vida--; q.x += q.vx; q.y += q.vy; q.z = Math.max(0, q.z + q.vz); q.vx *= 0.95; q.vy *= 0.95; q.vz = q.z > 0 ? Math.max(-1.5, q.vz - 0.13) : 0; const [x, y] = this.p(q.x, q.y, q.z); c.globalAlpha = Math.min(1, q.vida / (q.total * 0.5)); c.fillStyle = q.color; const w = q.r * k; c.fillRect(x - w / 2, y - w / 2, w, w * (q.total > 60 ? 0.35 + 0.65 * Math.abs(Math.sin(q.vida * 0.2 + q.y)) : 1)); return q.vida > 0; }); c.globalAlpha = 1;

        // Nombres sobre las personas.
        c.font = `700 ${Math.max(11 * this.dpr, 13 * k)}px Archivo, system-ui, sans-serif`; c.textAlign = "center"; c.textBaseline = "alphabetic"; c.lineJoin = "round";
        e.jugadores.forEach((j, i) => { const t = o.marcas[i]; if (!t) return; const [x, y] = this.p(j.x + cor(i + 1).x, j.y + cor(i + 1).y, 60); c.strokeStyle = this.noche ? "rgb(8 12 20 / .8)" : "rgb(255 255 255 / .85)"; c.lineWidth = 4 * this.dpr; c.strokeText(t, x, y); c.fillStyle = this.noche ? "#ffffff" : "#0d1422"; c.fillText(t, x, y); });
    }
}
