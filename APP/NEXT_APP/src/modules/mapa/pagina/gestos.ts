/**
 * Dedo, rueda y teclado.
 *
 * El mapa no atrapa a quien solo va bajando por la página: mientras no se use, la rueda y el dedo hacia abajo siguen de largo. Se empieza a usar al
 * tocarlo, con dos dedos, con sus botones o con Ctrl y la rueda, y se deja de usar al tocar afuera o con Escape.
 */
import { sinMovimiento } from "@/lib/movimiento";
import { entre } from "../mercator";
import type { Lienzo } from "./lienzo";

export interface Avisos {
    alTocar?: (la: number, lo: number, x: number, y: number) => void;
    alPasar?: (la: number, lo: number) => void;
    /** Alguien pasó de largo con la rueda o el dedo sobre el mapa sin usarlo: es el momento de decirle cómo. */
    alSeguir?: (con: "rueda" | "dedo") => void;
}
/** En milisegundos: cuánto demora en frenar y en alcanzar el acercamiento pedido. */
const FRENA = 240, ALCANZA = 70, FLECHA = 110;

export class Gestos {
    private readonly dedos = new Map<number, [number, number]>();
    private usando = false;
    private cuadro = 0;
    private meta: { z: number; x: number; y: number } | null = null;

    constructor(private readonly m: Lienzo, private readonly l: HTMLCanvasElement, private readonly o: Avisos, señal: AbortSignal) {
        const s = { signal: señal }, { dedos } = this, marco = l.parentElement ?? l;
        let inicio: { x: number; y: number; t: number } | null = null, vx = 0, vy = 0, antes = 0, toque = { x: 0, y: 0, t: -1e4 };
        const aqui = (e: PointerEvent): [number, number] => { const r = l.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
        l.style.touchAction = "pan-y";
        document.addEventListener("pointerdown", (e) => { if (!marco.contains(e.target as Node)) this.usa(false); }, { ...s, capture: true });
        // Con un segundo dedo el gesto es del mapa: sin esto, el navegador lo tomaría como desplazar la página.
        l.addEventListener("touchstart", (e) => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { ...s, passive: false });
        l.addEventListener("pointerdown", (e) => {
            if (e.pointerType === "mouse" && e.button) return;
            this.para(); m.para();
            l.setPointerCapture(e.pointerId);
            const p = aqui(e);
            dedos.set(e.pointerId, p);
            inicio = dedos.size === 1 ? { x: p[0], y: p[1], t: e.timeStamp } : null;
            if (dedos.size > 1 || e.pointerType === "mouse") this.usa(true);
            vx = vy = 0; antes = e.timeStamp;
        }, s);
        l.addEventListener("pointermove", (e) => {
            const a = dedos.get(e.pointerId), n = aqui(e);
            if (!a) { if (e.pointerType === "mouse") o.alPasar?.(...m.aMundo(...n)); return; }
            const otro = [...dedos].find(([k]) => k !== e.pointerId)?.[1];
            dedos.set(e.pointerId, n);
            if (otro) {
                const d0 = Math.hypot(a[0] - otro[0], a[1] - otro[1]), d1 = Math.hypot(n[0] - otro[0], n[1] - otro[1]);
                m.corre((a[0] - n[0]) / 2, (a[1] - n[1]) / 2);
                if (d0 > 8 && d1 > 8) m.estira(Math.log2(d1 / d0), (n[0] + otro[0]) / 2, (n[1] + otro[1]) / 2);
                return;
            }
            const dt = Math.max(1, e.timeStamp - antes), dx = a[0] - n[0], dy = a[1] - n[1];
            antes = e.timeStamp;
            vx = vx * 0.6 + (dx / dt) * 0.4; vy = vy * 0.6 + (dy / dt) * 0.4;
            m.corre(dx, dy);
        }, s);
        const suelta = (e: PointerEvent) => {
            if (!dedos.delete(e.pointerId)) return;
            // El navegador se quedó con el dedo para bajar por la página.
            if (e.type !== "pointerup") { if (inicio && e.pointerType === "touch" && !this.usando) o.alSeguir?.("dedo"); inicio = null; return; }
            const [x, y] = aqui(e);
            if (inicio && Math.hypot(x - inicio.x, y - inicio.y) < 6 && e.timeStamp - inicio.t < 500) {
                const doble = e.timeStamp - toque.t < 320 && Math.hypot(x - toque.x, y - toque.y) < 30;
                toque = { x, y, t: doble ? -1e4 : e.timeStamp };
                this.usa(true);
                if (doble) this.acerca(1, x, y); else o.alTocar?.(...m.aMundo(x, y), x, y);
            } else if (inicio && e.timeStamp - antes < 60 && Math.hypot(vx, vy) > 0.15) this.resbala(vx, vy);
            inicio = null;
        };
        l.addEventListener("pointerup", suelta, s);
        l.addEventListener("pointercancel", suelta, s);
        l.addEventListener("wheel", (e) => {
            // Si la página no se desplaza, no hay a quién dejar pasar.
            if (!this.usando && !e.ctrlKey && !e.metaKey && document.documentElement.scrollHeight > innerHeight + 4) { o.alSeguir?.("rueda"); return; }
            e.preventDefault(); m.para();
            const r = l.getBoundingClientRect(), d = e.deltaMode === 1 ? e.deltaY * 18 : e.deltaY;
            this.acerca(-entre(d, -90, 90) / (e.ctrlKey && Math.abs(d) < 40 ? 60 : 180), e.clientX - r.left, e.clientY - r.top);
        }, { ...s, passive: false });
        l.addEventListener("keydown", (e) => {
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            const flecha = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
            if (flecha) { this.para(); m.para(); if (sinMovimiento()) m.corre(flecha[0]! * FLECHA, flecha[1]! * FLECHA); else this.resbala((flecha[0]! * FLECHA) / FRENA, (flecha[1]! * FLECHA) / FRENA); }
            else if (e.key === "+" || e.key === "=") this.acerca(1);
            else if (e.key === "-") this.acerca(-1);
            else if (e.key === "Enter") o.alTocar?.(...m.aMundo(m.w / 2, m.h / 2), m.w / 2, m.h / 2);
            else if (e.key === "Escape") { this.usa(false); return; }
            else return;
            e.preventDefault();
        }, s);
        // La mira del centro aparece y se va con el foco.
        for (const k of ["focus", "blur"] as const) l.addEventListener(k, () => m.pinta(), s);
        señal.addEventListener("abort", () => this.para());
    }

    private usa(v: boolean): void { if (v !== this.usando) { this.usando = v; this.l.style.touchAction = v ? "none" : "pan-y"; } }
    para(): void { cancelAnimationFrame(this.cuadro); this.cuadro = 0; this.meta = null; }

    /** Suma niveles a lo ya pedido y llega frenando, siempre sobre el mismo punto. */
    acerca(d: number, x = this.m.w / 2, y = this.m.h / 2): void {
        const { m } = this, z = entre((this.meta?.z ?? m.z) + d, m.zmin, m.zmax);
        if (sinMovimiento()) { this.para(); m.estira(z - m.z, x, y); return; }
        if (!this.meta) this.para();
        const corre = this.meta !== null;
        this.meta = { z, x, y };
        if (corre) return;
        let t0 = performance.now();
        const paso = (t: number) => {
            const v = this.meta!, falta = v.z - m.z, k = 1 - Math.exp(-Math.max(0, Math.min(50, t - t0)) / ALCANZA);
            t0 = t;
            if (Math.abs(falta) < 0.004) { m.estira(falta, v.x, v.y); this.para(); return; }
            m.estira(falta * k, v.x, v.y);
            this.cuadro = requestAnimationFrame(paso);
        };
        this.cuadro = requestAnimationFrame(paso);
    }
    /** Al soltar, el mapa sigue un poco y frena. */
    private resbala(vx: number, vy: number): void {
        if (sinMovimiento()) return;
        let t0 = performance.now();
        const paso = (t: number) => {
            const dt = Math.max(0, Math.min(50, t - t0)), f = Math.exp(-dt / FRENA);
            t0 = t;
            // El recorrido exacto de una velocidad que se apaga: no depende de cuántos cuadros haya.
            this.m.corre(vx * FRENA * (1 - f), vy * FRENA * (1 - f));
            vx *= f; vy *= f;
            this.cuadro = Math.hypot(vx, vy) > 0.02 ? requestAnimationFrame(paso) : 0;
        };
        this.cuadro = requestAnimationFrame(paso);
    }
}
