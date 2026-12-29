/**
 * Lo que pasó en la última hora late tres veces al llegar, y se queda quieto. Va en el lienzo de encima: hacerlo en el del mapa obligaba a
 * dibujarlo entero en cada cuadro, justo mientras la página abre.
 */
import { sinMovimiento } from "@/lib/movimiento";
import type { Minuto } from "../tipos";
import type { Lienzo } from "./lienzo";
import type { Marca } from "./marcas";

const LATE = 1300, VECES = 3, MS = 40, RECIEN = 60;

export class Latido {
    private readonly vistos = new Set<string>();
    private vivos: { x: Marca; desde: number }[] = [];
    private cuadro = 0; private antes = 0;

    constructor(private readonly l: HTMLCanvasElement, private readonly m: Pick<Lienzo, "w" | "h" | "aPantalla" | "colores">) {}

    /** Las que están escritas ahora en el mapa. Cada una late una sola vez, aunque el dato se vuelva a pedir. */
    llegan(marcas: readonly Marca[], ahora: Minuto): void {
        const ya = new Set(marcas.map((x) => x.id)), quieto = sinMovimiento(), t = performance.now();
        this.vivos = quieto ? [] : this.vivos.filter((v) => ya.has(v.x.id));
        for (const x of marcas) if (x.t !== null && ahora - x.t < RECIEN && !this.vistos.has(x.id)) { this.vistos.add(x.id); if (!quieto) this.vivos.push({ x, desde: t }); }
        if (this.vivos.length && !this.cuadro) this.cuadro = requestAnimationFrame(this.paso);
    }
    para(): void { cancelAnimationFrame(this.cuadro); this.cuadro = 0; this.vivos = []; }

    private readonly paso = (t: number) => {
        this.cuadro = 0;
        if (t - this.antes >= MS && this.m.w) {
            this.antes = t;
            const { l, m } = this, dpr = Math.min(2, devicePixelRatio || 1), W = Math.round(m.w * dpr), H = Math.round(m.h * dpr), c = l.getContext("2d")!;
            if (l.width !== W || l.height !== H) { l.width = W; l.height = H; }
            c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, m.w, m.h); c.lineWidth = 2;
            this.vivos = this.vivos.filter((v) => t - v.desde < LATE * VECES);
            for (const { x, desde } of this.vivos) {
                const q = (Math.max(0, t - desde) / LATE) % 1, [px, py] = m.aPantalla(x.la, x.lo);
                c.globalAlpha = 0.7 * (1 - q); c.strokeStyle = m.colores[x.tono]; c.beginPath(); c.arc(px, py, 5 + q * 22, 0, Math.PI * 2); c.stroke();
            }
            c.globalAlpha = 1;
        }
        if (this.vivos.length) this.cuadro = requestAnimationFrame(this.paso);
    };
}
