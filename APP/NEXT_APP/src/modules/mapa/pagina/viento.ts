/**
 * El viento en movimiento: hebras que siguen el pronóstico, en un canvas propio sobre el mapa para no redibujarlo todo.
 * Muestran la dirección y cuál va más rápido; no la velocidad real.
 */
import type { Lienzo } from "./lienzo";
import { lee, type Campo } from "./malla";
import { orilla } from "./pinturas";

const LARGO = 9, MS = 33;
interface Hebra { la: number[]; lo: number[]; vida: number }

export class Viento {
    private hebras: Hebra[] = [];
    private cuadro = 0; private antes = 0;
    campo: Campo | null = null;

    constructor(private readonly l: HTMLCanvasElement, private readonly m: Lienzo) {}

    sopla(campo: Campo | null): void {
        this.campo = campo;
        if (campo && !this.cuadro) { this.antes = 0; this.cuadro = requestAnimationFrame(this.paso); }
        if (!campo) this.para();
    }
    para(): void {
        cancelAnimationFrame(this.cuadro); this.cuadro = 0;
        this.l.getContext("2d")!.clearRect(0, 0, this.l.width, this.l.height);
    }

    private nace(): Hebra {
        let la = 0, lo = 0;
        // Cerca del borde de la malla nacen menos: así el viento se va apagando y no se corta en línea recta.
        for (let i = 0; i < 6; i++) { [la, lo] = this.m.aMundo(Math.random() * this.m.w, Math.random() * this.m.h); if (Math.random() < orilla(this.campo!.malla, la, lo)) break; }
        return { la: [la], lo: [lo], vida: 30 + Math.random() * 70 };
    }

    private readonly paso = (t: number) => {
        this.cuadro = requestAnimationFrame(this.paso);
        if (t - this.antes < MS || !this.campo || !this.m.w) return;
        this.antes = t;
        const { l, m, campo } = this, dpr = Math.min(2, devicePixelRatio || 1), W = Math.round(m.w * dpr), H = Math.round(m.h * dpr), c = l.getContext("2d")!;
        if (l.width !== W || l.height !== H) { l.width = W; l.height = H; }
        const cuantas = Math.round(Math.min(700, (m.w * m.h) / 900));
        while (this.hebras.length < cuantas) this.hebras.push(this.nace());
        this.hebras.length = cuantas;
        c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, m.w, m.h);
        // Un trazo por tramo de la cola, del más tenue al más firme.
        const tramos = Array.from({ length: LARGO }, () => new Path2D()), grados = 360 / m.escala;
        this.hebras.forEach((h, i) => {
            const la = h.la.at(-1)!, lo = h.lo.at(-1)!, u = lee(campo, la, lo, 0), v = lee(campo, la, lo, 1), [px, py] = m.aPantalla(la, lo);
            if (u === null || v === null || h.vida-- < 0 || px < -20 || py < -20 || px > m.w + 20 || py > m.h + 20) { this.hebras[i] = this.nace(); return; }
            h.lo.push(lo + u * 0.075 * grados); h.la.push(la + v * 0.075 * grados * Math.cos((la * Math.PI) / 180));
            if (h.la.length > LARGO + 1) { h.la.shift(); h.lo.shift(); }
            let [ax, ay] = m.aPantalla(h.la[0]!, h.lo[0]!);
            const falta = LARGO + 1 - h.la.length;
            for (let k = 1; k < h.la.length; k++) { const [bx, by] = m.aPantalla(h.la[k]!, h.lo[k]!), p = tramos[k - 1 + falta]!; p.moveTo(ax, ay); p.lineTo(bx, by); ax = bx; ay = by; }
        });
        c.strokeStyle = m.colores.viento; c.lineWidth = 1.6; c.lineCap = "round";
        tramos.forEach((p, k) => { c.globalAlpha = ((k + 1) / LARGO) ** 1.6 * 0.9; c.stroke(p); });
        c.globalAlpha = 1;
    };
}
