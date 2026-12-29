/**
 * El mapa: un canvas 2D con teselas de OpenStreetMap servidas por este sitio.
 *
 * El fondo (tierra, agua, caminos) se dibuja aparte, con margen, y mientras el mapa se mueve solo se corre o se estira esa imagen. Se rehace
 * al detenerse o cuando el margen se acaba. Los datos y los nombres se dibujan en cada cuadro.
 */
import { abreGz } from "@/lib/abrir-gz";
import { sinMovimiento } from "@/lib/movimiento";
import { leeTesela, type Figura } from "./tesela";

export type Punto = readonly [la: number, lo: number];
export type Caja = readonly [x0: number, y0: number, x1: number, y1: number];

export interface Pintura {
    /** Bajo los nombres. */
    bajo?(c: CanvasRenderingContext2D, m: Lienzo): void;
    /** Sobre los nombres. */
    alto?(c: CanvasRenderingContext2D, m: Lienzo): void;
    /** Lo que no debe tapar ningún nombre. */
    ocupa?(m: Lienzo): Caja[];
}

/** Lo que va entre la tierra y el agua: el relieve, los árboles, la gente. */
export interface Relleno { /** El verde de OpenStreetMap se confundiría con lo suyo. */ sinVerde: boolean; pinta(c: CanvasRenderingContext2D, m: Lienzo, ancho: number, alto: number): void }

interface Tesela {
    lista: boolean;
    vacia: boolean;
    tierra?: Path2D; agua?: Path2D; rio?: Path2D; verde?: Path2D; via?: Path2D; calle?: Path2D; pais?: Path2D; region?: Path2D;
    lugares: { nombre: string; x: number; y: number; rango: number }[];
}

const CAPAS = new Set(["earth", "water", "landuse", "roads", "boundaries", "places"]);
const PROPIEDADES = new Set(["name", "name:es", "kind", "population_rank"]);
const VERDE = new Set(["forest", "wood", "nature_reserve", "national_park", "protected_area", "park"]);
const COLORES = ["mar", "tierra", "verde", "via", "calle", "limite", "nombre", "velo", "fuego", "brasa", "sismo", "agua", "luz", "aire", "viento", "azul", "amarilla", "roja", "marca", "tinta"] as const;
/** Cuánto sobra del fondo a cada lado, en fracción de la pantalla. */
const MARGEN = 0.3;
const MAX_TESELAS = 64;
const MAX_NOMBRES = 28;

export const proyecta = (la: number, lo: number): [number, number] => [(lo + 180) / 360, (1 - Math.asinh(Math.tan((la * Math.PI) / 180)) / Math.PI) / 2];
export const desproyecta = (x: number, y: number): [number, number] => [(Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI, x * 360 - 180];
const entre = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const suave = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

export interface Opciones {
    centro: Punto;
    zoom: number;
    url: (z: number, x: number, y: number) => string;
    /** Contorno de Chile en [lo, la]: lo de afuera se ve apagado. */
    contorno?: readonly (readonly (readonly [number, number])[])[];
    alMover?: (m: Lienzo) => void;
    alTocar?: (la: number, lo: number, x: number, y: number) => void;
    alPasar?: (la: number, lo: number) => void;
}

export class Lienzo {
    x: number; y: number; z: number;
    w = 0; h = 0;
    capas: Pintura[] = [];
    colores = {} as Record<(typeof COLORES)[number], string>;
    readonly zmin = 3; readonly zmax = 14; readonly zdatos = 11;

    private bajo: Relleno | null = null;
    private readonly c: CanvasRenderingContext2D;
    private readonly fondo = document.createElement("canvas");
    private dpr = 1;
    /** Dónde estaba la cámara al dibujar el fondo. */
    private foto: { x: number; y: number; z: number } | null = null;
    private viejo = true;
    private readonly teselas = new Map<string, Tesela>();
    private readonly dedos = new Map<number, [number, number]>();
    private cuadro = 0; private reposo = 0; private viaje = 0;
    private readonly chile: Path2D | null;
    private readonly fin = new AbortController();
    private readonly mide: ResizeObserver;
    private readonly tema: MutationObserver;

    constructor(readonly lienzo: HTMLCanvasElement, private readonly o: Opciones) {
        this.c = lienzo.getContext("2d", { alpha: false })!;
        [this.x, this.y] = proyecta(...o.centro);
        this.z = o.zoom;
        this.chile = o.contorno ? this.trazaContorno(o.contorno) : null;
        this.mide = new ResizeObserver(() => this.ajusta());
        this.mide.observe(lienzo);
        this.tema = new MutationObserver(() => this.releeColores());
        this.tema.observe(document.documentElement, { attributes: true, attributeFilter: ["data-tema"] });
        matchMedia("(prefers-color-scheme: light)").addEventListener("change", () => this.releeColores(), { signal: this.fin.signal });
        this.escucha();
        this.releeColores();
    }

    cierra(): void {
        this.fin.abort(); this.mide.disconnect(); this.tema.disconnect();
        cancelAnimationFrame(this.cuadro); cancelAnimationFrame(this.viaje); clearTimeout(this.reposo);
        this.teselas.clear();
    }

    /** Cambia lo que va bajo las calles; sin argumento, vuelve a dibujar lo que ya había porque llegó otra parte. */
    rellena(r: Relleno | null = this.bajo): void { this.bajo = r; this.viejo = true; this.pinta(); }

    /* La cámara */

    /** Píxeles por vuelta al mundo. */
    get escala(): number { return 256 * 2 ** this.z; }
    aPantalla(la: number, lo: number): [number, number] {
        const [x, y] = proyecta(la, lo);
        return [(x - this.x) * this.escala + this.w / 2, (y - this.y) * this.escala + this.h / 2];
    }
    aMundo(px: number, py: number): [number, number] {
        return desproyecta(this.x + (px - this.w / 2) / this.escala, this.y + (py - this.h / 2) / this.escala);
    }
    corre(dx: number, dy: number): void {
        this.x = entre(this.x + dx / this.escala, 0.18, 0.37);
        this.y = entre(this.y + dy / this.escala, 0.53, 0.71);
        this.pinta();
    }
    acerca(d: number, px = this.w / 2, py = this.h / 2): void {
        const ax = this.x + (px - this.w / 2) / this.escala, ay = this.y + (py - this.h / 2) / this.escala;
        this.z = entre(this.z + d, this.zmin, this.zmax);
        this.x = ax - (px - this.w / 2) / this.escala;
        this.y = ay - (py - this.h / 2) / this.escala;
        this.corre(0, 0);
    }
    /** Va a un lugar; si queda lejos, se aleja por el camino para no perder de vista dónde está. */
    va(la: number, lo: number, z = this.z, alInstante = sinMovimiento()): void {
        cancelAnimationFrame(this.viaje);
        const [x1, y1] = proyecta(la, lo), { x: x0, y: y0, z: z0 } = this;
        if (alInstante || !this.w) { Object.assign(this, { x: x1, y: y1, z }); this.pinta(); return; }
        const pantallas = (Math.hypot(x1 - x0, y1 - y0) * 256 * 2 ** Math.min(z0, z)) / this.w;
        const baja = Math.min(3, Math.log2(1 + pantallas)), dura = entre(380 + 260 * baja, 380, 1100), t0 = performance.now();
        const paso = (t: number) => {
            const k = Math.min(1, (t - t0) / dura), s = suave(k);
            this.x = x0 + (x1 - x0) * s; this.y = y0 + (y1 - y0) * s;
            this.z = entre(z0 + (z - z0) * s - baja * Math.sin(Math.PI * s), this.zmin, this.zmax);
            this.pinta();
            if (k < 1) this.viaje = requestAnimationFrame(paso);
        };
        this.viaje = requestAnimationFrame(paso);
    }

    /* Dedo, rueda y teclado */

    private escucha(): void {
        const { lienzo: l, dedos } = this, s = { signal: this.fin.signal };
        let inicio: { x: number; y: number; t: number } | null = null, vx = 0, vy = 0, antes = 0, toque = { x: 0, y: 0, t: 0 };
        l.addEventListener("pointerdown", (e) => {
            cancelAnimationFrame(this.viaje);
            l.setPointerCapture(e.pointerId);
            dedos.set(e.pointerId, [e.offsetX, e.offsetY]);
            inicio = dedos.size === 1 ? { x: e.offsetX, y: e.offsetY, t: e.timeStamp } : null;
            vx = vy = 0; antes = e.timeStamp;
        }, s);
        l.addEventListener("pointermove", (e) => {
            const a = dedos.get(e.pointerId);
            if (!a) { if (e.pointerType === "mouse") this.o.alPasar?.(...this.aMundo(e.offsetX, e.offsetY)); return; }
            const n: [number, number] = [e.offsetX, e.offsetY], otro = [...dedos].find(([k]) => k !== e.pointerId)?.[1];
            dedos.set(e.pointerId, n);
            if (otro) {
                const d0 = Math.hypot(a[0] - otro[0], a[1] - otro[1]), d1 = Math.hypot(n[0] - otro[0], n[1] - otro[1]);
                this.corre((a[0] - n[0]) / 2, (a[1] - n[1]) / 2);
                if (d0 > 8 && d1 > 8) this.acerca(Math.log2(d1 / d0), (n[0] + otro[0]) / 2, (n[1] + otro[1]) / 2);
                return;
            }
            const dt = Math.max(1, e.timeStamp - antes), dx = a[0] - n[0], dy = a[1] - n[1];
            antes = e.timeStamp;
            vx = vx * 0.6 + (dx / dt) * 0.4; vy = vy * 0.6 + (dy / dt) * 0.4;
            this.corre(dx, dy);
        }, s);
        const suelta = (e: PointerEvent) => {
            if (!dedos.delete(e.pointerId) || e.type !== "pointerup") return;
            const quieto = inicio && Math.hypot(e.offsetX - inicio.x, e.offsetY - inicio.y) < 6 && e.timeStamp - inicio.t < 500;
            if (quieto) {
                const doble = e.timeStamp - toque.t < 320 && Math.hypot(e.offsetX - toque.x, e.offsetY - toque.y) < 30;
                toque = { x: e.offsetX, y: e.offsetY, t: doble ? 0 : e.timeStamp };
                if (doble) this.va(...this.aMundo((e.offsetX + this.w / 2) / 2, (e.offsetY + this.h / 2) / 2), Math.min(this.zmax, this.z + 1));
                else this.o.alTocar?.(...this.aMundo(e.offsetX, e.offsetY), e.offsetX, e.offsetY);
            } else if (inicio && e.timeStamp - antes < 60 && Math.hypot(vx, vy) > 0.15 && !sinMovimiento()) this.resbala(vx, vy);
        };
        l.addEventListener("pointerup", suelta, s);
        l.addEventListener("pointercancel", suelta, s);
        l.addEventListener("wheel", (e) => {
            e.preventDefault();
            cancelAnimationFrame(this.viaje);
            const d = e.deltaMode === 1 ? e.deltaY * 18 : e.deltaY;
            this.acerca(-entre(d, -90, 90) / (e.ctrlKey ? 60 : 180), e.offsetX, e.offsetY);
        }, { passive: false, ...s });
        l.addEventListener("keydown", (e) => {
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            const flecha = { ArrowLeft: [-90, 0], ArrowRight: [90, 0], ArrowUp: [0, -90], ArrowDown: [0, 90] }[e.key];
            if (flecha) this.corre(flecha[0]!, flecha[1]!);
            else if (e.key === "+" || e.key === "=") this.acerca(0.5);
            else if (e.key === "-") this.acerca(-0.5);
            else if (e.key === "Enter") this.o.alTocar?.(...this.aMundo(this.w / 2, this.h / 2), this.w / 2, this.h / 2);
            else return;
            e.preventDefault();
        }, s);
    }

    /** Al soltar, el mapa sigue un poco y frena. */
    private resbala(vx: number, vy: number): void {
        let t0 = performance.now();
        const paso = (t: number) => {
            const dt = Math.min(40, t - t0), f = Math.exp(-dt / 240);
            t0 = t;
            this.corre(vx * dt, vy * dt);
            vx *= f; vy *= f;
            if (Math.hypot(vx, vy) > 0.02) this.viaje = requestAnimationFrame(paso);
        };
        this.viaje = requestAnimationFrame(paso);
    }

    /* El dibujo */

    pinta(): void {
        if (this.cuadro || !this.w) return;
        this.cuadro = requestAnimationFrame(() => { this.cuadro = 0; this.dibuja(); this.o.alMover?.(this); });
    }

    private ajusta(): void {
        const r = this.lienzo.getBoundingClientRect();
        if (!r.width || !r.height) return;
        // El centro del mundo no cambia al girar el teléfono o abrir el teclado.
        this.w = this.lienzo.clientWidth; this.h = this.lienzo.clientHeight;
        this.dpr = Math.min(2, devicePixelRatio || 1);
        this.lienzo.width = Math.round(this.w * this.dpr); this.lienzo.height = Math.round(this.h * this.dpr);
        this.fondo.width = Math.round(this.w * (1 + 2 * MARGEN) * this.dpr); this.fondo.height = Math.round(this.h * (1 + 2 * MARGEN) * this.dpr);
        this.foto = null;
        // El tamaño nuevo deja el canvas en blanco: se pinta en el mismo cuadro.
        cancelAnimationFrame(this.cuadro); this.cuadro = 0;
        this.dibuja(); this.o.alMover?.(this);
    }

    private releeColores(): void {
        const s = getComputedStyle(this.lienzo);
        for (const k of COLORES) this.colores[k] = s.getPropertyValue(`--mp-${k}`).trim() || "#888";
        this.viejo = true;
        this.pinta();
    }

    private dibuja(): void {
        const { c, w, h, dpr } = this;
        const f = this.foto, cambioZoom = f ? Math.abs(f.z - this.z) : 9, k = f ? 2 ** (this.z - f.z) : 1;
        const dx = f ? (f.x - this.x) * this.escala : 0, dy = f ? (f.y - this.y) * this.escala : 0;
        const ancho = w * (1 + 2 * MARGEN) * k, alto = h * (1 + 2 * MARGEN) * k;
        const cubre = f && Math.abs(dx) <= (ancho - w) / 2 && Math.abs(dy) <= (alto - h) / 2;
        if (!f || !cubre || cambioZoom > 0.6) { this.rehaceFondo(); this.dibuja(); return; }
        if (this.viejo || cambioZoom > 0.001) {
            clearTimeout(this.reposo);
            this.reposo = window.setTimeout(() => { this.rehaceFondo(); this.pinta(); }, 90);
        }
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.drawImage(this.fondo, w / 2 + dx - ancho / 2, h / 2 + dy - alto / 2, ancho, alto);
        for (const capa of this.capas) { c.save(); capa.bajo?.(c, this); c.restore(); }
        this.nombres();
        for (const capa of this.capas) { c.save(); capa.alto?.(c, this); c.restore(); }
    }

    private rehaceFondo(): void {
        clearTimeout(this.reposo);
        this.viejo = false;
        this.foto = { x: this.x, y: this.y, z: this.z };
        const c = this.fondo.getContext("2d", { alpha: false })!, W = this.w * (1 + 2 * MARGEN), H = this.h * (1 + 2 * MARGEN), E = this.escala, { colores: col, dpr } = this;
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.fillStyle = col.mar; c.fillRect(0, 0, W, H);
        const visibles = [...this.visibles(W, H)];
        for (const agua of [false, true]) {
            if (agua) this.bajo?.pinta(c, this, W, H);
            for (const { t, px, py, lado: l } of visibles) {
                c.save();
                // Medio píxel de más: sin él se ve la costura entre teselas.
                c.beginPath(); c.rect(px.clip, py.clip, l.clip + 0.5, l.clip + 0.5); c.clip();
                c.translate(px.tesela, py.tesela); c.scale(l.tesela, l.tesela);
                const llena = (p: Path2D | undefined, color: string) => { if (p) { c.fillStyle = color; c.fill(p, "evenodd"); } };
                const traza = (p: Path2D | undefined, color: string, grosor: number) => { if (p) { c.strokeStyle = color; c.lineWidth = grosor / l.tesela; c.stroke(p); } };
                if (!agua) { llena(t.tierra, col.tierra); if (!this.bajo?.sinVerde) llena(t.verde, col.verde); c.restore(); continue; }
                llena(t.agua, col.mar); traza(t.rio, col.mar, this.z < 8 ? 0.7 : 1.2);
                if (this.z >= 11) traza(t.calle, col.calle, 0.8);
                if (this.z >= 5.5) traza(t.via, col.via, this.z < 8 ? 0.7 : 1.3);
                traza(t.region, col.limite, 0.6); traza(t.pais, col.limite, 1.2);
                c.restore();
            }
        }
        if (this.chile) {
            c.save();
            c.translate(W / 2 - (this.x - 0.3) * E, H / 2 - (this.y - 0.6) * E); c.scale(E, E);
            c.clip(this.sinVelo, "evenodd");
            c.fillStyle = col.velo; c.fill(this.chile, "evenodd");
            c.restore();
        }
    }

    /** Las teselas que caen en pantalla. Si una no ha llegado, o no existe fuera de Chile, se agranda la de un nivel más lejano. */
    private *visibles(W: number, H: number) {
        const Z = entre(Math.round(this.z) - 1, 0, this.zdatos), n = 2 ** Z, L = this.escala / n;
        const x0 = Math.floor((this.x - W / 2 / this.escala) * n), x1 = Math.floor((this.x + W / 2 / this.escala) * n);
        const y0 = Math.floor((this.y - H / 2 / this.escala) * n), y1 = Math.floor((this.y + H / 2 / this.escala) * n);
        for (let y = Math.max(0, y0); y <= Math.min(n - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(n - 1, x1); x++) {
            let t = this.tesela(Z, x, y), q = 1, ox = x, oy = y;
            for (let z = Z; (!t.lista || t.vacia) && z > 0;) {
                const falta = t.vacia;
                z--; ox >>= 1; oy >>= 1; q *= 2;
                const arriba = falta ? this.tesela(z, ox, oy) : this.teselas.get(`${z}/${ox}/${oy}`);
                if (arriba && (falta || (arriba.lista && !arriba.vacia))) t = arriba;
            }
            if (!t.lista || t.vacia) continue;
            const X = (x / n - this.x) * this.escala + W / 2, Y = (y / n - this.y) * this.escala + H / 2;
            yield { t, propia: q === 1, px: { clip: X, tesela: X - (x - ox * q) * L }, py: { clip: Y, tesela: Y - (y - oy * q) * L }, lado: { clip: L, tesela: L * q } };
        }
    }

    private tesela(z: number, x: number, y: number): Tesela {
        const k = `${z}/${x}/${y}`, ya = this.teselas.get(k);
        if (ya) { this.teselas.delete(k); this.teselas.set(k, ya); return ya; }
        const t: Tesela = { lista: false, vacia: false, lugares: [] };
        this.teselas.set(k, t);
        if (this.teselas.size > MAX_TESELAS) this.teselas.delete(this.teselas.keys().next().value!);
        fetch(this.o.url(z, x, y), { signal: this.fin.signal })
            .then(async (r) => { if (!r.ok && r.status !== 404) throw new Error(String(r.status)); return r.status === 200 ? abreGz(r) : null; })
            .then((b) => { if (b?.length) prepara(t, leeTesela(b, CAPAS, PROPIEDADES), z); else t.vacia = true; t.lista = true; this.viejo = true; this.pinta(); })
            // Si falla se vuelve a pedir, pero no antes de un rato: cada cuadro que se dibuja pregunta por ella.
            .catch(() => { setTimeout(() => { if (this.fin.signal.aborted) return; this.teselas.delete(k); this.viejo = true; this.pinta(); }, 10_000); });
        return t;
    }

    private nombres(): void {
        const { c, w, h } = this, vistos = new Set<string>(), lugares: { nombre: string; x: number; y: number; rango: number }[] = [];
        for (const v of this.visibles(w, h)) {
            if (!v.propia) continue;
            for (const l of v.t.lugares) lugares.push({ nombre: l.nombre, rango: l.rango, x: v.px.tesela + l.x * v.lado.tesela, y: v.py.tesela + l.y * v.lado.tesela });
        }
        lugares.sort((a, b) => b.rango - a.rango || (a.nombre < b.nombre ? -1 : 1));
        const cajas: Caja[] = this.capas.flatMap((k) => k.ocupa?.(this) ?? []);
        let puestos = 0;
        c.font = `600 12.5px ${getComputedStyle(this.lienzo).fontFamily}`;
        c.textBaseline = "middle"; c.lineJoin = "round"; c.lineWidth = 3.5; c.strokeStyle = this.colores.tierra; c.fillStyle = this.colores.nombre;
        for (const { nombre, x, y } of lugares) {
            if (puestos >= MAX_NOMBRES) break;
            if (vistos.has(nombre) || !this.enChile(x, y)) continue;
            const a = c.measureText(nombre).width, b: Caja = [x - a / 2 - 6, y - 10, x + a / 2 + 6, y + 10];
            if (b[0] < 2 || b[1] < 2 || b[2] > w - 2 || b[3] > h - 2) continue;
            if (cajas.some((q) => q[0] < b[2] && q[2] > b[0] && q[1] < b[3] && q[3] > b[1])) continue;
            cajas.push(b); vistos.add(nombre); puestos++;
            c.strokeText(nombre, x - a / 2, y); c.fillText(nombre, x - a / 2, y);
        }
    }

    /** El velo cubre lo que no es Chile, así que un punto dentro del velo está afuera. */
    private enChile(px: number, py: number): boolean {
        if (!this.chile) return true;
        this.c.save(); this.c.setTransform(1, 0, 0, 1, 0, 0);
        const fuera = this.c.isPointInPath(this.chile, this.x + (px - this.w / 2) / this.escala - 0.3, this.y + (py - this.h / 2) / this.escala - 0.6, "evenodd");
        this.c.restore();
        return !fuera;
    }

    private readonly adentro = new Path2D();
    /**
     * El tramo del Campo de Hielo Sur que Chile y Argentina dejaron sin demarcar en el Acuerdo de 1998 (49°10' a 49°47'30" sur, 72°59' a
     * 73°38' oeste). Ninguna comuna lo cubre: sin este hueco, el velo lo daría por ajeno.
     */
    private readonly sinVelo = (() => {
        const p = new Path2D(), [x0, y0] = proyecta(-49.1667, -73.6333), [x1, y1] = proyecta(-49.7917, -72.9833);
        p.rect(-0.3, -0.6, 1, 1); p.rect(x0 - 0.3, y0 - 0.6, x1 - x0, y1 - y0);
        return p;
    })();

    /** Los anillos del contorno, solos. Con el marco de afuera agregado, el relleno par-impar deja pintado todo lo que no es Chile. */
    private trazaContorno(anillos: NonNullable<Opciones["contorno"]>): Path2D {
        for (const a of anillos) {
            a.forEach(([lo, la], i) => { const [x, y] = proyecta(la, lo); if (i) this.adentro.lineTo(x - 0.3, y - 0.6); else this.adentro.moveTo(x - 0.3, y - 0.6); });
            this.adentro.closePath();
        }
        const p = new Path2D(this.adentro);
        p.rect(-0.3, -0.6, 1, 1);
        return p;
    }
    /** Dibuja con las coordenadas de los contornos, y al salir deja el lienzo como estaba. */
    enMundo(c: CanvasRenderingContext2D, dibuja: () => void): void {
        c.save();
        c.translate(this.w / 2 - (this.x - 0.3) * this.escala, this.h / 2 - (this.y - 0.6) * this.escala); c.scale(this.escala, this.escala);
        dibuja();
        c.restore();
    }
    /** Lo que se dibuje después queda solo dentro de Chile. */
    recortaChile(c: CanvasRenderingContext2D): void {
        const t = c.getTransform();
        c.translate(this.w / 2 - (this.x - 0.3) * this.escala, this.h / 2 - (this.y - 0.6) * this.escala); c.scale(this.escala, this.escala);
        c.clip(this.adentro, "evenodd");
        c.setTransform(t);
    }
    /** Dentro de `enMundo`. */
    llenaChile(c: CanvasRenderingContext2D, color: string): void { c.fillStyle = color; c.fill(this.adentro, "evenodd"); }
    tono(k: (typeof COLORES)[number]): string { return this.colores[k]; }
}

function prepara(t: Tesela, capas: Record<string, Figura[]>, z: number): void {
    const junta = (l: Figura[] | undefined, sirve: (f: Figura) => boolean) => {
        const p = new Path2D();
        for (const f of l ?? []) if (sirve(f)) for (const { xy, cerrado } of f.trazos) {
            p.moveTo(xy[0]!, xy[1]!);
            for (let i = 2; i < xy.length; i += 2) p.lineTo(xy[i]!, xy[i + 1]!);
            if (cerrado) p.closePath();
        }
        return p;
    };
    const via = (...k: string[]) => (f: Figura) => f.tipo === 2 && k.includes(String(f.p.kind));
    t.tierra = junta(capas.earth, (f) => f.tipo === 3);
    t.agua = junta(capas.water, (f) => f.tipo === 3);
    t.rio = junta(capas.water, (f) => f.tipo === 2);
    t.verde = junta(capas.landuse, (f) => f.tipo === 3 && VERDE.has(String(f.p.kind)));
    t.via = junta(capas.roads, via("highway", "major_road"));
    if (z >= 10) t.calle = junta(capas.roads, via("medium_road", "minor_road"));
    t.pais = junta(capas.boundaries, (f) => f.p.kind === "country");
    t.region = junta(capas.boundaries, (f) => f.p.kind === "region");
    t.lugares = (capas.places ?? []).filter((f) => f.tipo === 1 && f.p.kind === "locality" && f.p.name)
        .map((f) => ({ nombre: String(f.p["name:es"] || f.p.name), x: f.trazos[0]!.xy[0]!, y: f.trazos[0]!.xy[1]!, rango: Number(f.p.population_rank) || 0 }));
}
