import { nitidez } from "../comun/nitidez";
import { azarCon } from "../comun/azar";
import type { Estado, Suceso, Volantin } from "./motor";

/**
 * El cielo en un canvas: la cordillera, la ciudad y el cerro se pintan una vez; los hilos, los volantines y el papel que
 * salta van encima. El mundo mide lo que diga el estado (más ancho o más alto según la pantalla) y se apoya en el suelo.
 */
type Ctx = CanvasRenderingContext2D;
/** Los colores de cada volantín: mitad de arriba, mitad de abajo y el dibujo del centro. Los dos primeros son de las personas. */
export const PINTAS = [
    { a: "#19c3af", b: "#eafffb", c: "#0b5d54", f: "estrella" }, { a: "#f2643d", b: "#fff1e8", c: "#8a2a10", f: "estrella" },
    { a: "#e63946", b: "#ffffff", c: "#1d3f8f", f: "franja" }, { a: "#7b5cd6", b: "#ffd166", c: "#3a2580", f: "sol" }, { a: "#2f6fd0", b: "#f4f7fb", c: "#e63946", f: "franja" },
    { a: "#f4b41a", b: "#2b2d42", c: "#ffffff", f: "sol" }, { a: "#d94f9a", b: "#ffe3f1", c: "#6b1545", f: "franja" }, { a: "#3fae5a", b: "#f7ffe0", c: "#14532d", f: "sol" },
] as const;
const PAPEL = ["#ffffff", "#ffd166", "#ef476f", "#4cc9f0", "#19c3af"];
interface Particula { x: number; y: number; vx: number; vy: number; g: number; giro: number; vida: number; total: number; color: string; r: number }
interface Letrero { x: number; y: number; texto: string; t: number; color: string }

export class Dibujo {
    private c: Ctx; private fondo = document.createElement("canvas"); private k = 1; private ox = 0; private w = 1; private h = 1;
    private noche = true; private temporada: string | null = null; private azar = azarCon(5); private sacude = 0; private antes = 0;
    private papeles: Particula[] = []; private letreros: Letrero[] = []; private colas = new Map<number, { x: number; y: number }[]>();
    constructor(private readonly lienzo: HTMLCanvasElement, private readonly quieto: boolean) { this.c = lienzo.getContext("2d")!; }

    medir(ancho: number, alto: number, mundo: [number, number]) {
        const dpr = nitidez(ancho, alto);
        this.w = this.lienzo.width = Math.max(1, Math.round(ancho * dpr)); this.h = this.lienzo.height = Math.max(1, Math.round(alto * dpr));
        this.k = Math.min(this.w / mundo[0], this.h / mundo[1]); this.ox = (this.w - mundo[0] * this.k) / 2;
        this.preparar();
    }
    ambiente(noche: boolean, temporada: string | null) { this.noche = noche; this.temporada = temporada; this.preparar(); }
    private X = (x: number) => this.ox + x * this.k;
    private Y = (y: number) => this.h - y * this.k;

    /** Lo quieto: cielo, sol o luna, cordillera, techos y el cerro. */
    private preparar() {
        const f = this.fondo, c = f.getContext("2d")!, { w, h, k, noche } = this, azar = azarCon(21); f.width = w; f.height = h;
        const cielo = c.createLinearGradient(0, 0, 0, h);
        for (const [p, color] of noche ? [[0, "#101a3c"], [0.42, "#3a2f63"], [0.7, "#a3566a"], [0.86, "#f0a070"], [1, "#f7c98b"]] as const : [[0, "#5fb0e8"], [0.55, "#a9d8f3"], [0.86, "#e8f4ef"], [1, "#fff1d0"]] as const) cielo.addColorStop(p, color);
        c.fillStyle = cielo; c.fillRect(0, 0, w, h);
        if (noche) { c.fillStyle = "#fff"; for (let i = 0; i < 60; i++) { c.globalAlpha = 0.15 + azar() * 0.5; const r = (0.12 + azar() * 0.16) * k; c.fillRect(azar() * w, azar() * h * 0.4, r, r); } c.globalAlpha = 1; }
        const sx = w * 0.8, sy = h - 40 * k, sol = c.createRadialGradient(sx, sy, 0, sx, sy, 44 * k);
        sol.addColorStop(0, noche ? "rgba(255,214,150,.75)" : "rgba(255,250,220,.95)"); sol.addColorStop(0.16, noche ? "rgba(255,190,120,.42)" : "rgba(255,248,214,.5)"); sol.addColorStop(1, "rgba(255,200,140,0)");
        c.fillStyle = sol; c.fillRect(0, 0, w, h);
        if (!noche) { c.fillStyle = "rgba(255,255,255,.75)"; for (const [x, y, s] of [[0.16, 0.2, 1], [0.52, 0.12, 0.7], [0.86, 0.3, 0.9]] as const) for (const [dx, dy, r] of [[0, 0, 5], [6, 1, 6.4], [12.5, 0.4, 4.6], [6, 2.6, 5]] as const) { c.beginPath(); c.ellipse(w * x + dx * k * s, h * y + dy * k * s, r * k * s, r * 0.55 * k * s, 0, 0, 7); c.fill(); } }
        // La cordillera, con nieve arriba; el perfil sale de sumar ondas con filo.
        const pico = (x: number) => 1 - Math.abs(Math.sin(x)), cresta = (x: number, base: number, alto: number, semilla: number) => base + alto * (0.46 * pico(x * 0.027 + semilla) + 0.3 * pico(x * 0.066 + semilla * 2.3) + 0.16 * pico(x * 0.17 + semilla * 5) + 0.08 * pico(x * 0.43 + semilla));
        const cerro = (base: number, alto: number, semilla: number, color: string | CanvasGradient) => { c.fillStyle = color; c.beginPath(); c.moveTo(0, h); for (let px = 0; px <= w + 2; px += 2) c.lineTo(px, this.Y(cresta((px - this.ox) / k, base, alto, semilla))); c.lineTo(w, h); c.fill(); };
        const nieve = c.createLinearGradient(0, this.Y(43), 0, this.Y(20)); nieve.addColorStop(0, noche ? "#e9c7cf" : "#ffffff"); nieve.addColorStop(0.32, noche ? "#8d6b93" : "#c9dbe8"); nieve.addColorStop(1, noche ? "#5c4a7d" : "#8fb2cc");
        cerro(14, 31, 1.7, nieve);
        cerro(9, 17, 4.1, noche ? "#43375f" : "#7d9fb0");
        // Techos y edificios, con algunas ventanas prendidas de noche.
        for (let x = -this.ox / k - 4; x < (w - this.ox) / k + 4;) {
            const ancho = 4 + azar() * 7, alto = 9 + azar() * 7 + (azar() < 0.12 ? 9 : 0), px = this.X(x), py = this.Y(alto);
            c.fillStyle = noche ? ["#2c2547", "#332a50", "#262040"][Math.floor(azar() * 3)]! : ["#b9a99a", "#c9b7a2", "#a89f9c", "#c78f74"][Math.floor(azar() * 4)]!;
            c.fillRect(px, py, ancho * k + 1, h - py);
            if (azar() < 0.5 && alto < 15) { c.beginPath(); c.moveTo(px - 0.5 * k, py); c.lineTo(px + (ancho / 2) * k, py - 2.4 * k); c.lineTo(px + (ancho + 0.5) * k, py); c.fill(); }
            c.fillStyle = noche ? "#ffcf87" : "rgba(60,70,90,.4)";
            for (let vy = alto - 2.2; vy > 7; vy -= 2.4) for (let vx = 1.1; vx < ancho - 1.4; vx += 2) if (azar() < (noche ? 0.36 : 0.8)) c.fillRect(px + vx * k, this.Y(vy), 0.8 * k, 1.1 * k);
            x += ancho + azar() * 1.2;
        }
        // El cerro donde se paran todos: pasto con briznas.
        const loma = (px: number) => this.Y(6.4 + 1.1 * Math.sin((px / w) * Math.PI) + 0.25 * Math.sin(px * 0.02)), pasto = c.createLinearGradient(0, this.Y(8), 0, h);
        pasto.addColorStop(0, noche ? "#2f5540" : "#7fbf5a"); pasto.addColorStop(1, noche ? "#16301f" : "#4f8f3c");
        c.fillStyle = pasto; c.beginPath(); c.moveTo(0, h); for (let px = 0; px <= w + 6; px += 6) c.lineTo(px, loma(px)); c.lineTo(w, h); c.fill();
        c.strokeStyle = noche ? "#3f6e52" : "#97d36d"; c.lineWidth = Math.max(1, 0.16 * k);
        for (let i = 0; i < w / k; i++) { const px = azar() * w, py = loma(px) + azar() * 4 * k; c.beginPath(); c.moveTo(px, py + 0.4 * k); c.lineTo(px + (azar() - 0.5) * k, py - 0.7 * k); c.stroke(); }
        if (this.temporada === "fiestas-patrias") { // La guirnalda de la ramada.
            const n = Math.round(w / (7 * k)), y = (i: number) => (2 + 4 * Math.sin((((i / n) * 3) % 1) * Math.PI)) * k; c.strokeStyle = "rgba(255,255,255,.7)"; c.beginPath(); for (let i = 0; i <= n * 4; i++) c.lineTo((i / (n * 4)) * w, y(i / 4)); c.stroke();
            for (let i = 0; i < n; i++) { const px = ((i + 0.5) / n) * w, py = y(i + 0.5); c.fillStyle = ["#e63946", "#ffffff", "#1d3f8f"][i % 3]!; c.beginPath(); c.moveTo(px - 1.7 * k, py); c.lineTo(px + 1.7 * k, py); c.lineTo(px, py + 4 * k); c.fill(); }
        }
    }

    suceso(s: Suceso) {
        const saltar = (x: number, y: number, n: number, fuerza: number) => { if (this.quieto) n = Math.ceil(n / 4); for (let i = 0; i < n; i++) { const a = this.azar() * 7, v = fuerza * (0.3 + this.azar()); this.papeles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 4, g: 26, giro: this.azar() * 7, vida: 0.7 + this.azar() * 0.8, total: 1.5, color: PAPEL[Math.floor(this.azar() * 5)]!, r: 0.5 + this.azar() * 0.6 }); } };
        if (s.que === "corte") {
            saltar(s.x, s.y, 26, 26); if (!this.quieto) this.sacude = s.a === 0 && !s.puntos ? 1 : 0.55;
            if (s.puntos) this.letreros.push({ x: s.x, y: s.y + 5, texto: `${s.racha > 1 ? `x${Math.min(5, s.racha)}  ` : ""}+${s.puntos}`, t: 0, color: "#ffe08a" });
        } else if (s.que === "pillado") { saltar(s.x, s.y, 12, 16); this.letreros.push({ x: s.x, y: s.y + 6, texto: `+${s.puntos}`, t: 0, color: "#9ff5e8" }); }
    }

    private volantin(x: number, y: number, ang: number, pinta: number, escala = 1) {
        const { c, k } = this, p = PINTAS[pinta % PINTAS.length]!, u = k * escala;
        c.save(); c.translate(this.X(x), this.Y(y)); c.rotate(-ang);
        const cara = () => { c.beginPath(); c.moveTo(5 * u, 0); c.lineTo(0, 4.7 * u); c.lineTo(-4.4 * u, 0); c.lineTo(0, -4.7 * u); c.closePath(); };
        c.shadowColor = "rgba(0,0,0,.28)"; c.shadowBlur = 1.6 * u; c.shadowOffsetY = 0.8 * u; cara(); c.fillStyle = p.b; c.fill(); c.shadowColor = "transparent";
        c.save(); cara(); c.clip(); c.fillStyle = p.a; c.fillRect(-5 * u, -5 * u, 11 * u, 5 * u);
        if (p.f === "franja") { c.fillStyle = p.c; c.fillRect(-0.9 * u, -5 * u, 1.8 * u, 10 * u); }
        else if (p.f === "sol") { c.fillStyle = p.c; c.beginPath(); c.arc(0.2 * u, 0, 1.6 * u, 0, 7); c.fill(); }
        else { c.fillStyle = p.c; c.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, r = (i % 2 ? 0.8 : 2) * u; c.lineTo(0.2 * u + Math.cos(a) * r, Math.sin(a) * r); } c.fill(); }
        c.restore();
        // Los palillos: el derecho y el arqueado.
        c.strokeStyle = "rgba(40,26,14,.62)"; c.lineWidth = Math.max(1, 0.26 * u); c.beginPath(); c.moveTo(5 * u, 0); c.lineTo(-4.4 * u, 0); c.moveTo(0, -4.7 * u); c.quadraticCurveTo(2.6 * u, 0, 0, 4.7 * u); c.stroke();
        c.strokeStyle = "rgba(255,255,255,.6)"; c.lineWidth = Math.max(1, 0.18 * u); cara(); c.stroke();
        c.restore();
    }

    private cola(id: number, x: number, y: number, ang: number, color: string, dt: number) {
        let l = this.colas.get(id); const n = 9, largo = 1.5, ax = x - Math.cos(ang) * 4.4, ay = y - Math.sin(ang) * 4.4;
        if (!l) this.colas.set(id, (l = Array.from({ length: n }, (_, i) => ({ x: ax, y: ay - i * largo }))));
        l[0]!.x = ax; l[0]!.y = ay;
        for (let i = 1; i < n; i++) { const p = l[i]!, q = l[i - 1]!; p.y -= 9 * dt; const dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy) || 1; if (d > largo) { p.x = q.x + (dx / d) * largo; p.y = q.y + (dy / d) * largo; } }
        const { c, k } = this; c.strokeStyle = color; c.lineWidth = 0.55 * k; c.lineCap = "round"; c.lineJoin = "round"; c.beginPath(); for (const p of l) c.lineTo(this.X(p.x), this.Y(p.y)); c.stroke();
    }

    private gente(x: number, v: Volantin | undefined, color: string, chica: boolean) {
        const { c, k } = this, px = this.X(x), py = this.Y(6.6), u = k * (chica ? 0.8 : 1), lado = v ? Math.sign(v.x - x) || 1 : 1, tira = v?.tira ? 1 : 0;
        c.lineCap = "round"; c.strokeStyle = "#20202c"; c.lineWidth = 1 * u; c.beginPath(); c.moveTo(px - 0.7 * u, py + 1.6 * u); c.lineTo(px, py - 0.8 * u); c.lineTo(px + 0.8 * u, py + 1.6 * u); c.stroke();
        c.strokeStyle = color; c.lineWidth = 1.7 * u; c.beginPath(); c.moveTo(px, py - 1 * u); c.lineTo(px - lado * tira * 0.4 * u, py - 3 * u); c.stroke();
        c.lineWidth = 0.75 * u; c.beginPath(); c.moveTo(px - lado * tira * 0.4 * u, py - 2.8 * u); c.lineTo(px + lado * (1.5 - tira) * u, py - (4.2 - tira * 0.9) * u); c.stroke();
        c.fillStyle = "#e0a984"; c.beginPath(); c.arc(px - lado * tira * 0.4 * u, py - 4.6 * u, 1.05 * u, 0, 7); c.fill();
        c.fillStyle = "#2b1d16"; c.beginPath(); c.arc(px - lado * tira * 0.4 * u, py - 4.9 * u, 1.05 * u, Math.PI, 0); c.fill();
    }

    pintar(e: Estado, ms: number, corre: boolean) {
        const { c, k } = this, dt = corre ? Math.min(0.05, Math.max(0, (ms - this.antes) / 1000)) : 0; this.antes = ms;
        c.setTransform(1, 0, 0, 1, 0, 0);
        this.sacude = Math.max(0, this.sacude - dt * 2.6);
        if (this.sacude) c.translate((this.azar() - 0.5) * this.sacude * 1.6 * k, (this.azar() - 0.5) * this.sacude * 1.6 * k);
        c.drawImage(this.fondo, 0, 0);
        // El viento se ve: rayitas que cruzan el cielo hacia donde sopla.
        if (!this.quieto && Math.abs(e.viento) > 1.5) { c.strokeStyle = this.noche ? "rgba(255,255,255,.16)" : "rgba(255,255,255,.6)"; c.lineWidth = Math.max(1, 0.2 * k); c.lineCap = "round"; for (let i = 0; i < 9; i++) { const largo = Math.abs(e.viento) * 0.9, paso = e.ancho + 40, x = ((((i * 47 + e.t * e.viento * 3.2) % paso) + paso) % paso) - 20, y = e.alto * (0.3 + ((i * 0.37) % 0.62)); c.beginPath(); c.moveTo(this.X(x), this.Y(y)); c.lineTo(this.X(x + largo), this.Y(y)); c.stroke(); } }
        for (const s of e.sueltos) { // Los cortados, con una pista de que se pueden pillar.
            if (e.modo === "solo" && s.de !== 0) { c.strokeStyle = `rgba(255,224,138,${0.35 + 0.25 * Math.sin(ms / 130)})`; c.lineWidth = 0.4 * k; c.setLineDash([1.6 * k, 1.4 * k]); c.beginPath(); c.arc(this.X(s.x), this.Y(s.y), 7.4 * k, 0, 7); c.stroke(); c.setLineDash([]); }
            c.globalAlpha = 0.85; this.volantin(s.x, s.y, s.ang, s.pinta, 0.92); c.globalAlpha = 1;
        }
        for (const v of e.volantines) {
            const persona = v.bando < 2, color = PINTAS[v.pinta % PINTAS.length]!.a, mx = v.ancla, my = 11;
            this.gente(mx, v, color, !persona);
            // El hilo: tenso al recoger, con panza al soltar; enrojece a medida que se gasta.
            const gasto = 1 - v.hilo, panza = v.tira ? 0.6 : 5; c.lineCap = "round";
            c.strokeStyle = gasto > 0.02 ? `rgb(255 ${Math.round(236 - 190 * gasto)} ${Math.round(220 - 190 * gasto)} / .95)` : persona ? (this.noche ? "rgb(255 255 255 / .92)" : "rgb(20 40 60 / .8)") : this.noche ? "rgb(255 255 255 / .5)" : "rgb(20 40 60 / .42)";
            c.lineWidth = (persona ? 0.42 : 0.3) * k * (1 - 0.45 * gasto) + 0.4; c.beginPath(); c.moveTo(this.X(mx), this.Y(my)); c.quadraticCurveTo(this.X((mx + v.x) / 2), this.Y((my + v.y) / 2 - panza), this.X(v.x), this.Y(v.y)); c.stroke();
        }
        for (const v of e.volantines) {
            const titila = v.nuevo > 0 && Math.floor(ms / 90) % 2 === 0, p = PINTAS[v.pinta % PINTAS.length]!;
            c.globalAlpha = titila && !this.quieto ? 0.55 : 1;
            this.cola(v.id, v.x, v.y, v.ang, p.a, dt);
            if (v.bando < 2 && !v.tira) { // Hacia dónde saldría si recoge ahora.
                c.fillStyle = this.noche ? "rgba(255,255,255,.75)" : "rgba(20,40,60,.6)"; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(this.X(v.x + Math.cos(v.ang) * (8 + i * 3)), this.Y(v.y + Math.sin(v.ang) * (8 + i * 3)), (0.55 - i * 0.07) * k, 0, 7); c.fill(); }
            }
            this.volantin(v.x, v.y, v.ang, v.pinta, v.bando < 2 ? 1.12 : 1); c.globalAlpha = 1;
            if (v.hilo < 0.98) { c.strokeStyle = "rgba(0,0,0,.35)"; c.lineWidth = 0.9 * k; c.beginPath(); c.arc(this.X(v.x), this.Y(v.y), 7 * k, 0, 7); c.stroke(); c.strokeStyle = v.hilo < 0.4 ? "#ff5d5d" : "#ffe08a"; c.beginPath(); c.arc(this.X(v.x), this.Y(v.y), 7 * k, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, v.hilo)); c.stroke(); }
        }
        for (const id of [...this.colas.keys()]) if (!e.volantines.some((v) => v.id === id)) this.colas.delete(id);
        for (const z of e.cruces) { // Donde se lijan, saltan chispas.
            const px = this.X(z.x), py = this.Y(z.y), brillo = c.createRadialGradient(px, py, 0, px, py, (3 + 3 * z.fuerza) * k); brillo.addColorStop(0, "rgba(255,240,190,.95)"); brillo.addColorStop(0.3, "rgba(255,190,90,.5)"); brillo.addColorStop(1, "rgba(255,160,60,0)");
            c.fillStyle = brillo; c.beginPath(); c.arc(px, py, (3 + 3 * z.fuerza) * k, 0, 7); c.fill();
            if (corre && !this.quieto && this.azar() < 0.5 * z.fuerza) { const a = this.azar() * 7; this.papeles.push({ x: z.x, y: z.y, vx: Math.cos(a) * 22, vy: Math.sin(a) * 22, g: 40, giro: 0, vida: 0.3, total: 0.3, color: "#ffe9a8", r: 0.3 }); }
        }
        this.papeles = this.papeles.filter((p) => { p.vida -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.giro += dt * 7; if (p.vida <= 0) return false; c.save(); c.globalAlpha = Math.min(1, p.vida * 3); c.translate(this.X(p.x), this.Y(p.y)); c.rotate(p.giro); c.fillStyle = p.color; c.fillRect(-p.r * k, -p.r * 0.6 * k, 2 * p.r * k, 1.2 * p.r * k); c.restore(); return true; });
        c.textAlign = "center"; c.lineJoin = "round";
        this.letreros = this.letreros.filter((l) => { l.t += dt; if (l.t > 1.2) return false; const sube = this.quieto ? 0 : l.t * 7; c.globalAlpha = Math.min(1, (1.2 - l.t) * 3); c.font = `800 ${5.4 * k}px ${getComputedStyle(this.lienzo).fontFamily}`; c.strokeStyle = "rgba(9,13,22,.65)"; c.lineWidth = 1.2 * k; const x = Math.min(e.ancho - 16, Math.max(16, l.x)); c.strokeText(l.texto, this.X(x), this.Y(l.y + sube)); c.fillStyle = l.color; c.fillText(l.texto, this.X(x), this.Y(l.y + sube)); c.globalAlpha = 1; return true; });
    }
}
